(function(){
const M = window.MGPI, C = M.criterios, n = C.length;
const DRAFT = "mgpi-panel-borrador-v4";
let st = { top:null, mx:{}, ivc:{}, marks:{}, aplic:0 };
try { st = Object.assign(st, JSON.parse(localStorage.getItem(DRAFT)) || {}); } catch(e){}
const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(st)); } catch(e){} };

/* Los cinco criterios: pertinencia (IVC) + importancia (Max100) en una tarjeta por criterio */
st.top = st.top || null; st.mx = st.mx || {};
const PERT = [[4,"Sí, tal como está"],[3,"Sí, con ajustes menores"],[2,"Solo con cambios importantes"],[1,"No, sobra"]];
const MIRA = { financiera:"¿El proyecto es rentable o, si es público, cabe en el presupuesto aprobado?",
  costos:"¿Cuánto cuesta esta alternativa frente a lo que se planeó gastar?",
  riesgo:"¿Qué tan definido está el anteproyecto y cuántas sorpresas puede traer en obra?",
  normativo:"¿Cumple la NSR-10, el POT y las licencias, o habrá que rediseñar?",
  constructiva:"¿Se puede construir con los materiales y la mano de obra disponibles en la región?" };
const nomTop = () => (C.find(c=>c.id===st.top)||{}).nombre || "";
const chips = document.getElementById("mx-chips"), cards = document.getElementById("cards");
chips.innerHTML = C.map(c => `<button type="button" data-top="${c.id}" aria-pressed="${st.top===c.id}" title="${MIRA[c.id]}">${c.nombre}</button>`).join("");
cards.innerHTML = C.map(c => `<div class="ccard" data-id="${c.id}">
  <div class="ccard-h"><h3>${c.nombre}</h3><span class="ref-tag">Su referencia</span></div>
  <p class="mira">Responde a la pregunta: <em>${MIRA[c.id]}</em></p>
  <p class="help">Se califica con: ${c.componentes.map(k=>k.nombre.toLowerCase()).join("; ")}.</p>
  <div class="q"><p class="ql"><span class="qn">1</span> ¿Este criterio debe tenerse en cuenta para comparar alternativas de anteproyecto?</p>
    <div class="seg pert" role="group" aria-label="Pertinencia de ${c.nombre}">${PERT.map(([v,t])=>`<button type="button" data-ivc="${c.id}" data-v="${v}" aria-pressed="${st.ivc[c.id]===v}">${t}</button>`).join("")}</div>
    <details class="small comps"><summary>Opcional: marque lo que sobra en la lista de «se califica con»</summary>${c.componentes.map(k => `<label><input type="checkbox" data-mark="${k.id}"${st.marks[k.id]?" checked":""}> ${k.nombre}</label>`).join("")}</details></div>
  <div class="q wq"><p class="ref-note small">Es su criterio de referencia: cuenta 100. Los otros cuatro se comparan con este.</p><p class="ql"><span class="qn">2</span> <span class="q2t">En la nota final, ¿cuánto debería contar comparado con su referencia?</span></p>
    <div class="mx-ctrl"><input type="range" min="0" max="100" step="5" data-mx="${c.id}" aria-label="Peso de ${c.nombre} frente al más importante" value="${st.mx[c.id] ?? 50}"><output class="num" data-out="${c.id}"></output></div>
    <p class="small muted mx-help">0 = no cuenta nada · 50 = la mitad · 100 = lo mismo que su referencia</p></div>
</div>`).join("");
function paintMx(){
  chips.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.top===st.top));
  C.forEach(c => {
    const card = cards.querySelector(`.ccard[data-id="${c.id}"]`), r = card.querySelector("input[type=range]"), o = card.querySelector("output");
    const isTop = st.top === c.id;
    card.classList.toggle("is-top", isTop);
    r.disabled = isTop || !st.top;
    const q2 = card.querySelector(".q2t");
    q2.textContent = st.top ? `En la nota final, ¿cuánto debería contar comparado con ${nomTop().toLowerCase()}?` : "En la nota final, ¿cuánto debería contar comparado con su referencia?";
    if (isTop){ r.value = 100; o.textContent = "100"; }
    else if (!st.top){ o.textContent = "Primero escoja arriba su referencia"; }
    else if (st.mx[c.id] === undefined){ o.textContent = "Mueva la barra"; }
    else { r.value = st.mx[c.id]; o.textContent = st.mx[c.id] === 100 ? "100 · cuenta lo mismo" : st.mx[c.id] === 0 ? "0 · no cuenta" : `${st.mx[c.id]} · cuenta el ${st.mx[c.id]} % de lo que cuenta ${nomTop().toLowerCase()}`; }
    card.classList.toggle("untouched", !isTop && st.mx[c.id] === undefined);
  });
  updMx();
}
chips.querySelectorAll("[data-top]").forEach(b => b.onclick = () => { st.top = b.dataset.top; delete st.mx[st.top]; keep(); chips.classList.remove("miss"); paintMx(); });
cards.querySelectorAll("[data-mx]").forEach(r => r.oninput = () => { st.mx[r.dataset.mx] = +r.value; keep(); r.closest(".ccard").classList.remove("miss"); paintMx(); });
cards.querySelectorAll("[data-ivc]").forEach(b => b.onclick = () => {
  const id = b.dataset.ivc; st.ivc[id] = +b.dataset.v; keep();
  b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x===b)); b.closest(".ccard").classList.remove("miss"); });
cards.querySelectorAll("[data-mark]").forEach(i => i.onchange = () => { if (i.checked) st.marks[i.dataset.mark] = 1; else delete st.marks[i.dataset.mark]; keep(); });
function curMx(){
  if (!st.top) return null;
  const pts = Object.fromEntries(C.map(c => [c.id, c.id===st.top ? 100 : st.mx[c.id]]));
  if (C.some(c => pts[c.id] === undefined)) return { pts, done:false };
  const sum = C.reduce((a,c)=>a+pts[c.id],0);
  return { pts, done:true, w: Object.fromEntries(C.map(c => [c.id, sum ? pts[c.id]/sum*100 : 0])) };
}
function updMx(){
  const r = curMx(), el = document.getElementById("mx-chart");
  if (!r || !r.done){ el.innerHTML = `<p class="small muted">Cuando indique el peso de los cinco criterios verá aquí los porcentajes que resultan, junto a los del documento.</p>`; return; }
  el.innerHTML = `<div class="legend"><span><i style="background:#1F62A8"></i>Sus pesos</span><span><i style="background:#B9C4C3"></i>Ponderación del documento</span></div>` +
    hbarChart({ rows: C.map(c=>({label:c.corto, values:[{v:r.w[c.id], color:"#1F62A8", name:"Su peso", d:1},{v:c.peso, color:"#B9C4C3", name:"Documento", d:0}]})),
      max:50, ticks:[0,10,20,30,40,50], unit:" %", labelW:100, width:480, fs:13 }) +
    `<p class="small muted">Cada porcentaje es el valor del criterio dividido por la suma de los cinco valores.</p>`;
  Tip.bind(el);
}
paintMx();

/* aplicabilidad */
const ap = document.getElementById("aplic");
ap.innerHTML = [1,2,3,4].map(v=>`<button type="button" data-v="${v}" aria-pressed="${st.aplic===v}">${v}</button>`).join("");
ap.querySelectorAll("button").forEach(b => b.onclick = () => { st.aplic = +b.dataset.v; keep(); ap.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed", x===b)); ap.classList.remove("miss"); });

/* persistir campos de perfil */
const form = document.getElementById("pf");
["nombre","profesion","anios","sector","comentarios"].forEach(id => {
  const el = document.getElementById(id); if (st["f_"+id]) el.value = st["f_"+id];
  el.addEventListener("input", () => { st["f_"+id] = el.value; keep(); });
});

/* envío */
form.addEventListener("submit", async e => {
  e.preventDefault();
  const msg = document.getElementById("form-msg"); msg.textContent = "";
  const missing = [];
  ["nombre","profesion","anios","sector"].forEach(id => { const el = document.getElementById(id); if (!el.value.trim()){ missing.push(el); el.setAttribute("aria-invalid","true"); } else el.removeAttribute("aria-invalid"); });
  if (!st.top){ chips.classList.add("miss"); missing.push(chips); }
  C.forEach(c => { const card = cards.querySelector(`.ccard[data-id="${c.id}"]`);
    const sinPeso = st.top && c.id !== st.top && st.mx[c.id] === undefined;
    if (!st.ivc[c.id] || sinPeso){ card.classList.add("miss"); missing.push(card); } });
  if (!st.aplic){ ap.classList.add("miss"); missing.push(ap); }
  if (missing.length){ msg.textContent = `Faltan ${missing.length} respuestas, marcadas en rojo. Complete y vuelva a enviar.`; missing[0].scrollIntoView({behavior:"smooth", block:"center"}); return; }

  const r = curMx();
  const data = {
    "form-name":"panel-expertos", "bot-field":"",
    nombre: v("nombre"), profesion: v("profesion"), anios: v("anios"), sector: v("sector"),
    max100_top: st.top,
    max100_puntajes: JSON.stringify(r.pts),
    pesos: JSON.stringify(Object.fromEntries(C.map(c=>[c.id, +r.w[c.id].toFixed(2)]))),
    ivc: JSON.stringify(st.ivc), aplicabilidad: String(st.aplic),
    componentes_marcados: JSON.stringify(Object.keys(st.marks)), comentarios: v("comentarios"), fecha: new Date().toISOString()
  };
  const btn = document.getElementById("send"); btn.disabled = true; btn.textContent = "Enviando…";
  try {
    const res = await fetch("/", { method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"}, body: new URLSearchParams(data).toString() });
    if (!res.ok) throw new Error(res.status);
    try { localStorage.removeItem(DRAFT); } catch(e){}
    form.hidden = true; document.getElementById("thanks").hidden = false; window.scrollTo({top:0});
  } catch(err){
    btn.disabled = false; btn.textContent = "Enviar respuestas";
    msg.textContent = "No se pudo enviar. Revise su conexión e intente de nuevo; sus respuestas siguen guardadas en este navegador.";
  }
});
function v(id){ return document.getElementById(id).value.trim(); }
})();
