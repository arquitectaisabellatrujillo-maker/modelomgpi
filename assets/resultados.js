(function(){
const M = window.MGPI, C = M.criterios;
const umbral = N => N >= 6 ? 0.78 : 1.0;

const MIN_N = 6;
function compute(rows){
  const recibidas = rows.map(r => {
    const imp = safe(r.importancia), ok = imp && C.every(c => imp[c.id] >= 1 && imp[c.id] <= 5);
    const motivo = !ok ? "Formato anterior del formulario (no comparable)" : r.anios === "Menos de 5" ? "Menos de 5 años de experiencia" : "";
    return { fecha: (r.fecha||"").slice(0,10), profesion: r.profesion||"—", anios: r.anios||"—", sector: r.sector||"—", imp: ok ? imp : null, valida: ok && !motivo, motivo };
  });
  const all = rows.map(r => ({ ...r, imp: safe(r.importancia), util: +r.utilidad }))
                  .filter(r => r.imp && C.every(c => r.imp[c.id] >= 1 && r.imp[c.id] <= 5));
  const list = all.filter(r => r.anios !== "Menos de 5");
  const N = list.length;
  if (!N) return { n:0, recibidas, excluidos: rows.length };
  const media = {}, de = {}, ivc = {};
  C.forEach(c => { const v = list.map(r => +r.imp[c.id]); const m = v.reduce((a,b)=>a+b,0)/N;
    media[c.id] = +m.toFixed(2); de[c.id] = +(N>1 ? Math.sqrt(v.reduce((a,x)=>a+(x-m)**2,0)/(N-1)) : 0).toFixed(2);
    ivc[c.id] = +(v.filter(x => x>=3).length / N).toFixed(3); });
  const sm = C.reduce((a,c)=>a+media[c.id],0);
  const pesos = Object.fromEntries(C.map(c => [c.id, +(media[c.id]/sm*100).toFixed(2)]));
  return {
    metodo: "Calificación directa de 1 a 5", n: N, minimo: MIN_N, recibidas, excluidos: rows.length - N, fecha: new Date().toISOString().slice(0,10),
    media, de, pesos, ivc, scviAve: +(C.reduce((a,c)=>a+ivc[c.id],0)/C.length).toFixed(3),
    utilidad: +(list.filter(r => r.util >= 4).length / N * 100).toFixed(1),
    perfil: { profesiones: count(list.map(r=>r.profesion)), anios: count(list.map(r=>r.anios)), sectores: count(list.map(r=>r.sector)) },
    comentarios: list.map(r => r.comentarios).filter(x => x && x.trim()),
    individuales: list.map((r,i) => ({ experto: "X"+(i+1), profesion: r.profesion, anios: r.anios, imp: r.imp }))
  };
}
function safe(s){ try { return typeof s === "string" ? JSON.parse(s) : s; } catch(e){ return null; } }
function count(a){ return a.reduce((o,x)=>{ if(x) o[x]=(o[x]||0)+1; return o; },{}); }
const lista = o => Object.entries(o||{}).map(([k,v])=>`${esc(k)}: ${v}`).join(" · ");

function view(d){
  const out = document.getElementById("out");
  const tablaRec = d && d.recibidas ? `<div class="sheet" style="margin-top:20px"><h3>Todas las respuestas recibidas</h3><div class="scroll-x"><table class="tbl"><thead><tr><th>Fecha</th><th>Profesión</th><th>Experiencia</th><th>Sector</th>${C.map(c=>`<th class="r">${c.corto}</th>`).join("")}<th>¿Cuenta?</th></tr></thead><tbody>
      ${d.recibidas.map(r=>`<tr><td>${esc(r.fecha)}</td><td>${esc(r.profesion)}</td><td>${esc(r.anios)}</td><td>${esc(r.sector)}</td>${C.map(c=>`<td class="r num">${r.imp?r.imp[c.id]:"—"}</td>`).join("")}<td>${r.valida?'<span class="tag ok">Sí</span>':`<span class="tag warn">No</span> <span class="small">${esc(r.motivo)}</span>`}</td></tr>`).join("")}</tbody></table></div>
      <p class="small muted">Los nombres no se publican. Calificaciones de 1 (nada importante) a 5 (muy importante).</p></div>` : "";
  if (!d || !d.n){
    if (d && d.recibidas){ out.innerHTML = `<div class="notice warn">Panel en curso: ${d.recibidas.length} respuestas recibidas y ninguna válida todavía. Se necesitan al menos ${MIN_N}.</div>` + tablaRec; return; }
    out.innerHTML = `<div class="notice">El procedimiento de validación está listo y publicado. Todavía no hay respuestas consolidadas, así que la herramienta usa las ponderaciones del documento.</div>
      <div class="sheet"><h3>Ponderaciones del documento</h3>${hbarChart({rows:C.map(c=>({label:c.nombre,values:[{v:c.peso,color:"#B9C4C3",name:"Documento",d:0}]})),max:40,ticks:[0,10,20,30,40],unit:" %",labelW:180,width:620})}
      <p><a class="btn" href="/validacion/">Participar en el panel</a></p></div>`;
    Tip.bind(out); return;
  }
  const t = umbral(d.n);
  const chart = hbarChart({ rows: C.map(c => ({label:c.nombre, values:[{v:d.pesos[c.id],color:"#1F62A8",name:"Panel",d:1},{v:c.peso,color:"#B9C4C3",name:"Documento",d:0}]})), max:50, ticks:[0,10,20,30,40,50], unit:" %", labelW:180, width:640 });
  const rev = C.filter(c => d.ivc[c.id] < t);
  const enCurso = d.n < (d.minimo || MIN_N);
  out.innerHTML = `
    ${enCurso ? `<div class="notice warn"><strong>Panel en curso.</strong> Hay ${d.n} ${d.n===1?"respuesta válida":"respuestas válidas"} de las ${d.minimo || MIN_N} mínimas. Los resultados de abajo son preliminares y todavía no validan el instrumento.</div>` : ""}
    <div class="result" style="--cols:4">
      <div><div class="k">Expertos válidos</div><div class="v num">${d.n}</div></div>
      <div><div class="k">Respuestas no válidas</div><div class="v num">${d.excluidos||0}</div></div>
      <div><div class="k">IVC promedio</div><div class="v num">${fmt(d.scviAve,2)}</div></div>
      <div><div class="k">La consideran útil (4 o 5)</div><div class="v num">${fmt(d.utilidad,0)}<small> %</small></div></div>
    </div>
    <p class="small muted">Actualizado: ${esc(d.fecha)}. Cada experto calificó de 1 a 5 la importancia de cada criterio. Peso del panel = promedio del criterio dividido por la suma de los cinco promedios. DE = desviación estándar de las calificaciones; con 1,0 o más se hace una segunda ronda. Una diferencia de 5 puntos o más frente al documento indica que hay que ajustar el peso. IVC = proporción de expertos que calificaron 3, 4 o 5; umbral con ${d.n} expertos: ${fmt(t,2)}.</p>
    <div class="layout2">
      <div class="sheet"><h3>Ponderaciones de los criterios</h3>
        <div class="legend"><span><i style="background:#1F62A8"></i>Panel</span><span><i style="background:#B9C4C3"></i>Ponderación del documento</span></div>${chart}
        <div class="scroll-x"><table class="tbl" style="margin-top:12px"><thead><tr><th>Criterio</th><th class="r">Promedio (1–5)</th><th class="r">DE</th><th class="r">Documento</th><th class="r">Panel</th><th class="r">Diferencia</th><th class="r">IVC</th></tr></thead><tbody>
        ${C.map(c=>{const df=d.pesos[c.id]-c.peso;return `<tr><td>${c.nombre}</td><td class="r num">${fmt(d.media[c.id],2)}</td><td class="r num">${fmt(d.de[c.id],2)}${d.de[c.id]>=1?' <span class="tag warn">Segunda ronda</span>':''}</td><td class="r num">${c.peso} %</td><td class="r num">${fmt(d.pesos[c.id],1)} %</td><td class="r num">${(df>0?"+":"")+fmt(df,1)}${Math.abs(df)>=5?' <span class="tag warn">Ajustar</span>':''}</td><td class="r num">${fmt(d.ivc[c.id],2)} ${d.ivc[c.id]>=t?'<span class="ivc-ok">Aceptado</span>':'<span class="ivc-bad">Revisar</span>'}</td></tr>`}).join("")}</tbody></table></div></div>
      <div class="sheet"><h3>Perfil del panel</h3>
        <p class="small">${lista(d.perfil.profesiones)}</p><p class="small">Experiencia: ${lista(d.perfil.anios)}</p><p class="small">Sector: ${lista(d.perfil.sectores)}</p>
        ${rev.length?`<h3 style="margin-top:16px">Criterios por revisar</h3><ul class="critical-list">${rev.map(c=>`<li><span class="tag warn">${fmt(d.ivc[c.id],2)}</span>${esc(c.nombre)}</li>`).join("")}</ul>`:`<p><span class="tag ok">Todos los criterios superan el umbral del IVC</span></p>`}
        ${d.comentarios&&d.comentarios.length?`<h3 style="margin-top:16px">Comentarios</h3><ul>${d.comentarios.map(x=>`<li class="small">${esc(x)}</li>`).join("")}</ul>`:""}
      </div>
    </div>
    <div class="sheet" style="margin-top:20px"><h3>Calificaciones individuales</h3><div class="scroll-x"><table class="tbl"><thead><tr><th>Experto</th><th>Profesión</th><th>Experiencia</th>${C.map(c=>`<th class="r">${c.corto}</th>`).join("")}</tr></thead><tbody>
      ${d.individuales.map(r=>`<tr><td>${r.experto}</td><td>${esc(r.profesion)}</td><td>${esc(r.anios)}</td>${C.map(c=>`<td class="r num">${r.imp[c.id]}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>` + tablaRec;
  Tip.bind(out);
}

fetch("/resultados/resultados.json", {cache:"no-store"}).then(r => r.json()).then(view).catch(() => view(null));

/* CSV de Netlify → consolidado */
function parseCSV(t){
  const rows = []; let row = [], f = "", q = false;
  for (let i=0;i<t.length;i++){ const ch = t[i];
    if (q){ if (ch === '"'){ if (t[i+1] === '"'){ f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === ","){ row.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r"){ if (ch === "\r" && t[i+1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += ch; }
  if (f || row.length){ row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim());
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k,i)=>[k, r[i]])));
}
let last = null;
document.getElementById("csv").onchange = e => {
  const file = e.target.files[0]; if (!file) return;
  file.text().then(t => { const msg = document.getElementById("calc-msg");
    try { last = compute(parseCSV(t)); if (!last.recibidas || !last.recibidas.length) throw 0; view(last); msg.textContent = `Consolidado calculado: ${last.recibidas.length} respuestas recibidas, ${last.n||0} válidas. Revise la vista y descargue el archivo.`; document.getElementById("dl").hidden = false; }
    catch(err){ msg.textContent = "El archivo no tiene respuestas válidas del formulario panel-expertos."; } });
};
document.getElementById("dl").onclick = () => { const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:"application/json"})); a.download = "resultados.json"; a.click(); };
})();
