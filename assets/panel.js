(function(){
const C = window.MGPI.criterios;
const PREG = {
  financiera:  "¿Qué tan importante es que el proyecto sea rentable o que no se salga del presupuesto aprobado?",
  costos:      "¿Qué tan importante es cuánto cuesta construir cada opción frente a lo que se planeó gastar?",
  riesgo:      "¿Qué tan importante es que la opción esté bien definida y no traiga sorpresas durante la obra?",
  normativo:   "¿Qué tan importante es que la opción cumpla la norma (NSR-10, POT, licencias) desde el diseño?",
  constructiva:"¿Qué tan importante es que la opción se pueda construir con materiales y mano de obra de la región?"
};
const SITU = "Su equipo debe escoger entre dos opciones de diseño para un edificio.";
const STEPS = [
  { id:"profesion", kind:"opts", q:"¿Cuál es su profesión?", opts:["Arquitecto(a)","Ingeniero(a) civil","Gerente de proyectos","Otra"] },
  { id:"anios", kind:"opts", q:"¿Cuántos años de experiencia tiene en proyectos de construcción?", opts:["Menos de 5","5 a 10","11 a 20","Más de 20"] },
  { id:"sector", kind:"opts", q:"¿En qué sector trabaja?", opts:["Público","Privado","Ambos"] },
  ...C.map(c => ({ id:"imp_"+c.id, crit:c.id, kind:"scale", situ:SITU, q:PREG[c.id], lo:"Nada importante", hi:"Muy importante" })),
  { id:"utilidad", kind:"scale", q:"¿Qué tan útil le parecería una herramienta así en un proyecto real?", lo:"Nada útil", hi:"Muy útil" },
  { id:"final", kind:"final" }
];
const DRAFT = "mgpi-panel-v5";
let st = { i:-1, a:{} };
try { st = Object.assign(st, JSON.parse(localStorage.getItem(DRAFT)) || {}); } catch(e){}
const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(st)); } catch(e){} };
const root = document.getElementById("wz");
const nQ = STEPS.length - 1;

function pesos(){
  const s = C.reduce((t,c)=>t+(st.a["imp_"+c.id]||0),0);
  return Object.fromEntries(C.map(c => [c.id, s ? (st.a["imp_"+c.id]||0)/s*100 : 0]));
}
function bar(){ const k = Math.max(0, Math.min(st.i, nQ)); return `<div class="wz-top"><div class="wz-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${nQ}" aria-valuenow="${k}"><i style="width:${k/nQ*100}%"></i></div><span class="wz-count">${st.i < nQ ? `Pregunta ${st.i+1} de ${nQ}` : "Último paso"}</span></div>`; }
function nav(){ return st.i > 0 ? `<button type="button" class="wz-back" id="back">← Anterior</button>` : ""; }

function render(){
  if (st.i < 0){
    root.innerHTML = `<section class="wz-card wz-intro">
      <h1>Panel de expertos</h1>
      <p>Estamos validando una herramienta que ayuda a escoger entre opciones de diseño en el anteproyecto de un edificio.</p>
      <p><strong>Son ${nQ} preguntas rápidas. Toma unos 2 minutos.</strong></p>
      <button type="button" class="wz-go" id="go">Empezar</button>
      <p class="wz-fine">Maestría en Gerencia de Proyectos, UPB Palmira. Las respuestas se usan solo con fines académicos y se publican de forma agregada, sin nombres. Al enviarlas acepta ese uso.</p>
    </section>`;
    document.getElementById("go").onclick = () => { st.i = 0; keep(); render(); };
    return;
  }
  const s = STEPS[st.i];
  if (s.kind === "final"){
    root.innerHTML = `${bar()}<section class="wz-card">
      <h2 class="wz-q">¿Algo que quiera comentarnos?</h2>
      <p class="wz-sub">Es opcional.</p>
      <label class="wz-lbl" for="com">Comentario</label><textarea id="com" rows="4">${esc(st.a.comentarios||"")}</textarea>
      <label class="wz-lbl" for="nom">Su nombre (opcional, no se publica)</label><input id="nom" type="text" value="${esc(st.a.nombre||"")}">
      <button type="button" class="wz-go" id="send">Enviar respuestas</button>
      <p class="wz-msg" id="msg" aria-live="polite"></p>
      ${nav()}</section>`;
    document.getElementById("com").oninput = e => { st.a.comentarios = e.target.value; keep(); };
    document.getElementById("nom").oninput = e => { st.a.nombre = e.target.value; keep(); };
    document.getElementById("send").onclick = send;
  } else {
    const val = st.a[s.id];
    const btns = s.kind === "opts"
      ? `<div class="wz-opts">${s.opts.map(o=>`<button type="button" data-v="${esc(o)}" aria-pressed="${val===o}">${esc(o)}</button>`).join("")}</div>`
      : `<div class="wz-scale">${[1,2,3,4,5].map(v=>`<button type="button" data-v="${v}" aria-pressed="${val===v}" aria-label="${v}${v===1?" ("+s.lo+")":v===5?" ("+s.hi+")":""}">${v}</button>`).join("")}</div>
         <div class="wz-ends"><span>1 = ${esc(s.lo.toLowerCase())}</span><span>5 = ${esc(s.hi.toLowerCase())}</span></div>`;
    root.innerHTML = `${bar()}<section class="wz-card">
      ${s.situ ? `<p class="wz-situ">${esc(s.situ)}</p>` : ""}
      <h2 class="wz-q">${esc(s.q)}</h2>
      ${btns}
      ${nav()}</section>`;
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
      st.a[s.id] = s.kind === "scale" ? +b.dataset.v : b.dataset.v;
      root.querySelectorAll("[data-v]").forEach(x => x.setAttribute("aria-pressed", x===b));
      keep(); setTimeout(() => { st.i++; keep(); render(); }, 220);
    });
  }
  const bk = document.getElementById("back"); if (bk) bk.onclick = () => { st.i--; keep(); render(); };
  const h = root.querySelector(".wz-q"); if (h){ h.setAttribute("tabindex","-1"); h.focus({preventScroll:true}); }
  window.scrollTo({top:0});
}

async function send(){
  const faltan = STEPS.filter(s => s.kind !== "final" && st.a[s.id] === undefined);
  const msg = document.getElementById("msg");
  if (faltan.length){ msg.textContent = "Falta responder una pregunta. Lo llevamos a ella."; setTimeout(()=>{ st.i = STEPS.indexOf(faltan[0]); keep(); render(); }, 900); return; }
  const btn = document.getElementById("send"); btn.disabled = true; btn.textContent = "Enviando…";
  const w = pesos();
  const data = { "form-name":"panel-expertos", "bot-field":"",
    nombre: st.a.nombre||"", profesion: st.a.profesion, anios: st.a.anios, sector: st.a.sector,
    importancia: JSON.stringify(Object.fromEntries(C.map(c=>[c.id, st.a["imp_"+c.id]]))),
    pesos: JSON.stringify(Object.fromEntries(C.map(c=>[c.id, +w[c.id].toFixed(2)]))),
    utilidad: st.a.utilidad, comentarios: st.a.comentarios||"", fecha: new Date().toISOString() };
  try {
    const res = await fetch("/", { method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"}, body: new URLSearchParams(data).toString() });
    if (!res.ok) throw new Error(res.status);
    try { localStorage.removeItem(DRAFT); } catch(e){}
    thanks(w);
  } catch(err){
    btn.disabled = false; btn.textContent = "Enviar respuestas";
    msg.textContent = "No se pudo enviar. Revise su conexión e intente de nuevo; sus respuestas siguen guardadas.";
  }
}
function thanks(w){
  root.innerHTML = `<section class="wz-card wz-intro" id="thanks">
    <h1>¡Gracias!</h1><p>Sus respuestas quedaron registradas.</p>
    <p class="wz-sub">Así quedarían los pesos con sus respuestas, junto a los que propusimos:</p>
    <div class="legend"><span><i style="background:#1F62A8"></i>Sus respuestas</span><span><i style="background:#B9C4C3"></i>Propuesta del trabajo</span></div>
    ${hbarChart({ rows: C.map(c=>({label:c.corto, values:[{v:w[c.id], color:"#1F62A8", name:"Sus respuestas", d:1},{v:c.peso, color:"#B9C4C3", name:"Propuesta", d:0}]})), max:50, ticks:[0,10,20,30,40,50], unit:" %", labelW:100, width:480, fs:13 })}
    <p><a href="/herramienta/">Ver la herramienta</a></p></section>`;
  Tip.bind(root);
}
render();
})();
