(function(){
const M = window.MGPI, C = M.criterios, n = C.length;
const DRAFT = "mgpi-panel-borrador-v3";
let st = { top:null, mx:{}, ivc:{}, marks:{}, aplic:0 };
try { st = Object.assign(st, JSON.parse(localStorage.getItem(DRAFT)) || {}); } catch(e){}
const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(st)); } catch(e){} };

/* Max100: el criterio más importante vale 100 y los demás se califican frente a él */
st.top = st.top || null; st.mx = st.mx || {};
const box = document.getElementById("mx");
box.innerHTML = C.map(c => `<div class="mx-row" data-id="${c.id}">
  <div class="mx-name"><strong>${c.nombre}</strong><span class="help">${c.componentes.map(k=>k.nombre).join(" · ")}</span></div>
  <button type="button" class="mx-top" data-top="${c.id}" aria-pressed="${st.top===c.id}">Más importante</button>
  <div class="mx-ctrl"><input type="range" min="0" max="100" step="5" data-mx="${c.id}" aria-label="Importancia de ${c.nombre} frente al más importante" value="${st.mx[c.id] ?? 50}"><output class="num" data-out="${c.id}"></output></div>
</div>`).join("");
function paintMx(){
  C.forEach(c => {
    const row = box.querySelector(`.mx-row[data-id="${c.id}"]`), r = row.querySelector("input"), o = row.querySelector("output");
    const isTop = st.top === c.id;
    row.classList.toggle("is-top", isTop);
    row.querySelector(".mx-top").setAttribute("aria-pressed", isTop);
    r.disabled = isTop || !st.top;
    if (isTop){ r.value = 100; o.textContent = "100 · referencia"; }
    else if (st.mx[c.id] === undefined){ o.textContent = st.top ? "Mueva la barra" : "—"; row.classList.add("untouched"); }
    else { r.value = st.mx[c.id]; o.textContent = String(st.mx[c.id]); row.classList.remove("untouched"); }
  });
  document.getElementById("mx-hint").textContent = st.top
    ? `Ahora califique los otros cuatro criterios frente a ${C.find(c=>c.id===st.top).nombre.toLowerCase()} (100). Por ejemplo, 50 si pesa la mitad.`
    : "Empiece por marcar el criterio que considera más importante al decidir sobre un anteproyecto.";
  updMx();
}
box.querySelectorAll("[data-top]").forEach(b => b.onclick = () => { st.top = b.dataset.top; delete st.mx[st.top]; keep(); box.querySelectorAll(".mx-row").forEach(r=>r.classList.remove("miss")); paintMx(); });
box.querySelectorAll("[data-mx]").forEach(r => r.oninput = () => { st.mx[r.dataset.mx] = +r.value; keep(); r.closest(".mx-row").classList.remove("miss"); paintMx(); });
function curMx(){
  if (!st.top) return null;
  const pts = Object.fromEntries(C.map(c => [c.id, c.id===st.top ? 100 : st.mx[c.id]]));
  if (C.some(c => pts[c.id] === undefined)) return { pts, done:false };
  const sum = C.reduce((a,c)=>a+pts[c.id],0);
  return { pts, done:true, w: Object.fromEntries(C.map(c => [c.id, sum ? pts[c.id]/sum*100 : 0])) };
}
function updMx(){
  const r = curMx(), el = document.getElementById("mx-chart");
  if (!r || !r.done){ el.innerHTML = `<p class="small muted">Cuando califique los cinco criterios verá aquí los porcentajes que resultan, junto a los del documento.</p>`; return; }
  el.innerHTML = `<div class="legend"><span><i style="background:#1F62A8"></i>Sus pesos</span><span><i style="background:#B9C4C3"></i>Ponderación del documento</span></div>` +
    hbarChart({ rows: C.map(c=>({label:c.corto, values:[{v:r.w[c.id], color:"#1F62A8", name:"Su peso", d:1},{v:c.peso, color:"#B9C4C3", name:"Documento", d:0}]})),
      max:50, ticks:[0,10,20,30,40,50], unit:" %", labelW:100, width:480, fs:13 }) +
    `<p class="small muted">Cada porcentaje es la calificación del criterio dividida por la suma de las cinco calificaciones.</p>`;
  Tip.bind(el);
}
paintMx();

/* IVC: solo criterios; componentes marcables opcionalmente */
const relev = ["No relevante","Poco relevante","Relevante","Muy relevante"];
document.getElementById("ivc").innerHTML = C.map(c => `<div class="item ivc-item"><div><strong>${c.nombre}</strong><p class="help">${c.componentes.map(k=>k.nombre).join(" · ")}</p></div>
  <div><div class="seg" role="group" aria-label="Relevancia de ${c.nombre}">${[1,2,3,4].map(v=>`<button type="button" data-ivc="${c.id}" data-v="${v}" aria-pressed="${st.ivc[c.id]===v}" title="${relev[v-1]}">${v}</button>`).join("")}</div></div></div>`).join("") +
  `<details class="small" style="margin-top:14px"><summary><strong>Opcional:</strong> marque componentes que considere poco relevantes</summary>
   <div class="marks">${C.map(c => c.componentes.map(k => `<label><input type="checkbox" data-mark="${k.id}"${st.marks[k.id]?" checked":""}> ${k.nombre} <span class="muted">(${c.corto})</span></label>`).join("")).join("")}</div></details>`;
document.querySelectorAll("[data-ivc]").forEach(b => b.onclick = () => {
  const id = b.dataset.ivc; st.ivc[id] = +b.dataset.v; keep();
  b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x===b)); b.closest(".item").classList.remove("miss"); });
document.querySelectorAll("[data-mark]").forEach(i => i.onchange = () => { if (i.checked) st.marks[i.dataset.mark] = 1; else delete st.marks[i.dataset.mark]; keep(); });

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
  if (!st.top){ const f = box.querySelector(".mx-row"); box.querySelectorAll(".mx-row").forEach(x=>x.classList.add("miss")); missing.push(f); }
  else C.forEach(c => { if (c.id !== st.top && st.mx[c.id] === undefined){ const f = box.querySelector(`.mx-row[data-id="${c.id}"]`); f.classList.add("miss"); missing.push(f); } });
  const ivcIds = C.map(c => c.id);
  ivcIds.forEach(id => { if (!st.ivc[id]){ const b = document.querySelector(`[data-ivc="${id}"]`); b.closest(".item").classList.add("miss"); missing.push(b.closest(".item")); } });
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
