(function(){
"use strict";
const ME = "ana";
const PEOPLE = {
  ana:{name:"Ana", short:"Tú", color:"var(--ana)"},
  luis:{name:"Luis", short:"Luis", color:"var(--luis)"},
  marta:{name:"Marta", short:"Marta", color:"var(--marta)"},
  comun:{name:"Común", short:"Común", color:"var(--comun)"}
};
// Días orientativos de conservación en nevera (tablas de FoodSafety.gov, simplificadas)
const FOODS = {
  "Espinacas":["🥬",5],"Lechuga":["🥬",7],"Tomates":["🍅",7],"Zanahorias":["🥕",21],"Pimientos":["🫑",7],"Pepino":["🥒",7],
  "Brócoli":["🥦",5],"Champiñones":["🍄",5],"Puerro":["🌿",10],"Patatas":["🥔",21],"Cebolla":["🧅",30],"Aguacate":["🥑",4],
  "Plátanos":["🍌",5],"Manzanas":["🍎",21],"Peras":["🍐",5],"Fresas":["🍓",3],"Naranjas":["🍊",21],"Limones":["🍋",21],"Uvas":["🍇",7],
  "Pechuga de pollo":["🍗",2],"Carne picada":["🥩",2],"Pescado fresco":["🐟",2],"Huevos":["🥚",21],"Leche semidesnatada":["🥛",7],
  "Yogur natural":["🥣",10],"Queso fresco":["🧀",7],"Pan":["🍞",4],"Arroz cocido":["🍚",4],"Sobras":["🍲",3],"Hummus":["🫘",5],"Galletas":["🍪",60]
};
const MONTHS=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const today = (()=>{const d=new Date();d.setHours(0,0,0,0);return d})();
const addDays=(n)=>{const d=new Date(today);d.setDate(d.getDate()+n);return d};
const iso=(d)=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const parseIso=(s)=>{const [y,m,dd]=s.split("-").map(Number);return new Date(y,m-1,dd)};
const daysFrom=(s)=>Math.round((parseIso(s)-today)/86400000);
const fmt=(s)=>{const d=parseIso(s);return d.getDate()+" "+MONTHS[d.getMonth()]};
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iconOf=(name)=>{const k=Object.keys(FOODS).find(f=>f.toLowerCase()===String(name).trim().toLowerCase());return k?FOODS[k][0]:"🥫"};
let uid=100;

const state = {
  tab:"inicio", screen:"inicio", param:null, filter:"todos", query:"", avisosTab:"caducidad", histFilter:"todos", notifyMode:"todos",
  draft:null, lastAdded:null,
  items:[
    {id:1,name:"Espinacas",owner:"ana",qty:150,unit:"g",date:iso(addDays(0)),dtype:"caducidad"},
    {id:2,name:"Huevos",owner:"luis",qty:6,unit:"ud",date:iso(addDays(1)),dtype:"caducidad"},
    {id:3,name:"Tomates",owner:"ana",qty:4,unit:"ud",date:iso(addDays(1)),dtype:"estimada"},
    {id:4,name:"Yogur natural",owner:"marta",qty:2,unit:"ud",date:iso(addDays(2)),dtype:"caducidad"},
    {id:5,name:"Leche semidesnatada",owner:"comun",qty:1,unit:"l",date:iso(addDays(4)),dtype:"caducidad"},
    {id:6,name:"Pechuga de pollo",owner:"luis",qty:400,unit:"g",date:iso(addDays(3)),dtype:"caducidad"},
    {id:7,name:"Queso fresco",owner:"marta",qty:1,unit:"ud",date:iso(addDays(6)),dtype:"caducidad"},
    {id:8,name:"Zanahorias",owner:"comun",qty:1,unit:"kg",date:iso(addDays(14)),dtype:"estimada"},
    {id:9,name:"Galletas",owner:"luis",qty:1,unit:"paquete",date:iso(addDays(-3)),dtype:"preferente"},
    {id:10,name:"Hummus",owner:"ana",qty:1,unit:"ud",date:iso(addDays(-1)),dtype:"caducidad"}
  ],
  history:[
    {id:51,name:"Tomates",by:"luis",owner:"ana",action:"consumido",qty:2,unit:"ud",date:iso(addDays(-1))},
    {id:52,name:"Pan",by:"ana",owner:"comun",action:"consumido",qty:1,unit:"ud",date:iso(addDays(-2))},
    {id:53,name:"Fresas",by:"marta",owner:"marta",action:"tirado",qty:250,unit:"g",date:iso(addDays(-3))},
    {id:54,name:"Pechuga de pollo",by:"ana",owner:"ana",action:"consumido",qty:300,unit:"g",date:iso(addDays(-4))},
    {id:55,name:"Yogur natural",by:"marta",owner:"marta",action:"consumido",qty:2,unit:"ud",date:iso(addDays(-5))}
  ],
  notes:[
    {id:71,kind:"consumo",text:"Luis ha usado 2 de tus 4 tomates · quedan 2",date:iso(addDays(-1)),reaction:null},
    {id:72,kind:"mensaje",from:"marta",text:"Voy a usar 1 de tus espinacas para la cena, caducan hoy. ¿Te parece?",date:iso(addDays(0)),reaction:null}
  ],
  messages:{} // itemId -> [{text,status}]
};
try{const d=localStorage.getItem("ecopantry-draft");if(d)state.draft=JSON.parse(d)}catch(e){}
const saveDraft=()=>{try{state.draft?localStorage.setItem("ecopantry-draft",JSON.stringify(state.draft)):localStorage.removeItem("ecopantry-draft")}catch(e){}};

/* Estado de caducidad: color + icono + texto (T5) */
const ICONS = {
  caducado:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17v.5"/></svg>',
  urgente:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2 1.5M4.5 5.5 7 3.5M19.5 5.5 17 3.5"/></svg>',
  pronto:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5"/></svg>',
  bien:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  revisar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  error:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>',
  back:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  chev:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>'
};
function status(it){
  const n=daysFrom(it.date);
  if(it.dtype==="preferente"&&n<0) return {k:"revisar",t:"Revisar: consumo preferente pasado",short:"Revisar"};
  if(n<0) return {k:"caducado",t:"Caducado hace "+(-n)+(n===-1?" día":" días"),short:"Caducado"};
  if(n===0) return {k:"urgente",t:"Caduca hoy",short:"Hoy"};
  if(n===1) return {k:"urgente",t:"Caduca mañana",short:"Mañana"};
  if(n<=2) return {k:"urgente",t:"En "+n+" días",short:n+" días"};
  if(n<=5) return {k:"pronto",t:n+" días",short:n+" días"};
  return {k:"bien",t:n+" días",short:n+" días"};
}
const statusChip=(it,long)=>{const s=status(it);return `<span class="status st-${s.k}">${ICONS[s.k]}${esc(long?s.t:s.short)}</span>`};
const ownerChip=(o)=>{const p=PEOPLE[o];return `<span class="owner"><span class="av" style="background:${p.color}" aria-hidden="true">${p.name[0]}</span>${o===ME?"Tuyo":esc(p.name)}</span>`};
const qtyText=(it)=>it.unit==="ud"?it.qty+" ud":it.qty+" "+it.unit;
const sorted=(arr)=>[...arr].sort((a,b)=>daysFrom(a.date)-daysFrom(b.date));
const dateLabel=(it)=>it.dtype==="estimada"?"Estimada":it.dtype==="preferente"?"Consumo pref.":"Caduca";

/* ---------- Navegación ---------- */
const screenEl=document.getElementById("screen");
function go(screen,param){
  if(state.screen==="manual" && screen!=="manual") stashDraft();
  state.screen=screen; state.param=param??null;
  const tabFor={inicio:"inicio",nevera:"nevera",detalle:"nevera",anadir:"anadir",manual:"anadir",codigo:"anadir",ticket:"anadir",avisos:"avisos",recetas:"recetas",historial:"inicio",hogar:"inicio"};
  state.tab=tabFor[screen]||"inicio";
  render(); screenEl.scrollTop=0; screenEl.focus({preventScroll:true});
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));

function render(){
  document.querySelectorAll("[data-tab]").forEach(b=>b.dataset.tab===state.tab?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  const fn={inicio:vInicio,nevera:vNevera,detalle:vDetalle,anadir:vAnadir,manual:vManual,codigo:vCodigo,ticket:vTicket,avisos:vAvisos,recetas:vRecetas,historial:vHistorial,hogar:vHogar}[state.screen];
  screenEl.innerHTML=fn();
  bind();
}

/* ---------- Toast con Deshacer ---------- */
let toastTimer,undoFn=null;
function toast(text,undo){
  const t=document.getElementById("toast"),u=document.getElementById("toast-undo");
  document.getElementById("toast-text").textContent=text;
  undoFn=undo||null; u.hidden=!undo; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove("show"),6000);
}
document.getElementById("toast-undo").addEventListener("click",()=>{if(undoFn){undoFn();undoFn=null}document.getElementById("toast").classList.remove("show")});

/* ---------- Vistas ---------- */
function itemRow(it){
  const isNew=state.lastAdded===it.id;
  return `<div class="row" data-row="${it.id}">
    <div class="row-actions" aria-hidden="true"><button class="ra-used" data-quick="consumido" data-id="${it.id}" tabindex="-1">Consumido</button><button class="ra-thrown" data-quick="tirado" data-id="${it.id}" tabindex="-1">Tirado</button></div>
    <button class="item${isNew?" new":""}${["urgente","caducado"].includes(status(it).k)?" urg":""}" data-open="${it.id}" aria-label="${esc(it.name)}, ${it.owner===ME?"tuyo":"de "+PEOPLE[it.owner].name}, ${esc(status(it).t)}">
      <span class="thumb" aria-hidden="true">${iconOf(it.name)}</span>
      <span style="min-width:0"><span class="item-name">${esc(it.name)}</span>
        <span class="item-meta">${ownerChip(it.owner)}<span>· ${qtyText(it)} · ${fmt(it.date)}</span>${it.dtype==="estimada"?'<span class="est">estimada</span>':""}</span></span>
      ${statusChip(it)}
    </button></div>`;
}

function vInicio(){
  const urgent=state.items.filter(i=>{const k=status(i).k;return k==="urgente"||k==="caducado"});
  const h=new Date().getHours(); const hi=h<14?"Buenos días":h<21?"Buenas tardes":"Buenas noches";
  const d=new Date(); const days=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
  return `<h1 class="title">${hi}, Ana</h1>
  <div class="summary" role="group" aria-label="Resumen de la nevera">
    <div><b>${urgent.length}</b><span>caducan ya</span></div>
    <div><b>${state.items.length}</b><span>en la nevera</span></div>
  </div>
  <h2 class="sec">Primero, estos <button class="link" data-goto="nevera">Ver la nevera</button></h2>
  <div class="list">${sorted(state.items).slice(0,4).map(itemRow).join("")}</div>
  <h2 class="sec">De la nevera a la mesa <button class="link" data-goto="recetas">Recetas</button></h2>
  <button class="card method" data-goto="recetas" style="width:100%"><span class="ico" aria-hidden="true" style="font-size:24px">🍳</span><span><b>Tortilla de espinacas</b><span>Espinacas · Huevos de Luis</span></span>${ICONS.chev}</button>
  <button class="card method" data-goto="historial" style="width:100%;margin-top:14px"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></span><span><b>Historial</b></span>${ICONS.chev}</button>`;
}

function vNevera(){
  const f=state.filter,q=state.query.trim().toLowerCase();
  let list=state.items.filter(i=>f==="todos"||(f==="mios"&&i.owner===ME)||(f==="otros"&&i.owner!==ME&&i.owner!=="comun")||(f==="comun"&&i.owner==="comun"));
  if(q) list=list.filter(i=>i.name.toLowerCase().includes(q));
  const labels={todos:"Todos",mios:"Míos",otros:"De otros",comun:"Común"};
  return `<h1 class="title">La nevera</h1>
  <label class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
    <span class="sr">Buscar un alimento</span><input id="q" type="search" placeholder="Buscar un alimento…" value="${esc(state.query)}" autocomplete="off"></label>
  <div class="chips" role="group" aria-label="Filtrar por propietario">${Object.keys(labels).map(k=>`<button class="chip" data-filter="${k}" aria-pressed="${f===k}">${labels[k]}</button>`).join("")}</div>
  <div class="filter-note"><span>Mostrando: ${labels[f]}${q?" · «"+esc(state.query)+"»":""} · ${list.length} de ${state.items.length}</span>${f!=="todos"||q?'<button class="link" data-clear>Quitar filtro</button>':""}</div>
  <div class="list">${list.length?sorted(list).map(itemRow).join(""):`<div class="card" style="padding:18px;text-align:center;color:var(--muted)">No hay alimentos con este filtro.</div>`}</div>
  `;
}

function vDetalle(){
  const it=state.items.find(i=>i.id===state.param);
  if(!it) return `<button class="back" data-goto="nevera">${ICONS.back}La nevera</button><p>Este alimento ya no está en la nevera.</p>`;
  const mine=it.owner===ME, common=it.owner==="comun", p=PEOPLE[it.owner];
  const msgs=state.messages[it.id]||[];
  const dt={caducidad:"Fecha de caducidad (impresa)",preferente:"Consumo preferente (impresa)",estimada:"Fecha estimada"}[it.dtype];
  return `<button class="back" data-goto="nevera">${ICONS.back}La nevera</button>
  <div class="detail-head"><span class="thumb" aria-hidden="true">${iconOf(it.name)}</span>
    <div><h1 class="title" style="margin:0">${esc(it.name)}</h1><div class="item-meta" style="margin-top:6px">${ownerChip(it.owner)}${common?"<span>· de uso libre</span>":""}</div></div></div>
  <div class="card"><dl class="facts">
    <dt>Estado</dt><dd>${statusChip(it,true)}</dd>
    <dt>${esc(dt)}</dt><dd>${fmt(it.date)}${it.dtype==="estimada"?' <span class="est">estimada</span>':""}</dd>
    <dt>Cantidad</dt><dd>${qtyText(it)}</dd>
  </dl></div>
  ${it.dtype==="preferente"&&daysFrom(it.date)<0?`<div class="msg msg-info">${ICONS.info}<span>Puede seguir siendo apto: revísalo antes de tirarlo.</span></div>`:""}
  <div class="btn-row" style="margin-top:14px">
    <button class="btn btn-secondary" id="open-retire">Retirar</button>
    ${!mine&&!common?`<button class="btn btn-primary" id="open-notify">Avisar a ${esc(p.name)}</button>`:`<button class="btn btn-primary" data-goto="recetas">Ver recetas</button>`}
  </div>
  <div id="panel-slot"></div>
  ${msgs.length?`<section class="card panel" aria-label="Avisos enviados a ${esc(p.name)}"><h3>Avisos a ${esc(p.name)}</h3><div class="thread">${msgs.map(m=>`<div class="bubble">${esc(m.text)}</div><div class="delivery">${m.status}</div>${m.reply?`<div class="bubble them">${esc(m.reply)}</div>`:""}`).join("")}</div></section>`:""}`;
}

function retirePanel(it){
  const mine=it.owner===ME,common=it.owner==="comun",multi=it.unit==="ud"&&it.qty>1;
  return `<section class="card panel" aria-labelledby="rt"><h3 id="rt">Retirar ${esc(it.name.toLowerCase())}</h3>
    <fieldset><legend>¿Qué ha pasado?</legend><div class="seg">
      <label><input type="radio" name="motivo" value="consumido" checked><span class="check"></span><span>Consumido</span></label>
      <label><input type="radio" name="motivo" value="tirado"><span class="check"></span><span>Tirado</span></label>
    </div></fieldset>
    ${multi?`<div><span class="label" id="rq-l">¿Cuántas?</span><div class="stepper" style="max-width:200px"><button type="button" data-step="-1" aria-label="Una menos">−</button><input id="rq" inputmode="numeric" value="${it.qty}" aria-labelledby="rq-l"><button type="button" data-step="1" aria-label="Una más">+</button></div></div>`:""}
    ${!mine&&!common?`<div class="msg msg-warn">${ICONS.info}<span>Es de ${esc(PEOPLE[it.owner].name)}. Se le notificará que lo has usado.</span></div>`:""}
    <div class="btn-row"><button class="btn btn-secondary" id="rt-cancel">Cancelar</button><button class="btn btn-primary" id="rt-ok">Confirmar</button></div>
  </section>`;
}
function notifyPanel(it){
  const p=PEOPLE[it.owner],n=it.unit==="ud"?Math.min(2,it.qty):null,rel=status(it).t.toLowerCase();
  const txt=n?`Voy a usar ${n} de tus ${it.qty>1?it.name.toLowerCase():it.name.toLowerCase()}, ${rel.startsWith("caduca")?rel:"caducan en "+rel}.`:`Voy a usar un poco de tu ${it.name.toLowerCase()}, ${rel}.`;
  return `<section class="card panel" aria-labelledby="nt"><h3 id="nt">Avisar a ${esc(p.name)}</h3>
    <div><label class="label" for="nt-text">Mensaje</label><textarea id="nt-text" class="input" rows="3">${esc(txt)}</textarea>
    </div>
    <div class="btn-row"><button class="btn btn-secondary" id="nt-cancel">Cancelar</button><button class="btn btn-primary" id="nt-send">Enviar aviso</button></div>
  </section>`;
}

function vAnadir(){
  return `<h1 class="title">Añadir a la nevera</h1>
  <div class="methods">
    <button class="method" data-goto="manual"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/></svg></span><span><b>Añadir a mano</b></span>${ICONS.chev}</button>
    <button class="method" data-goto="codigo"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6v12M7 6v12M11 6v12M14 6v12M18 6v12M20 6v12"/></svg></span><span><b>Escanear código</b></span>${ICONS.chev}</button>
    <button class="method" data-goto="ticket"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg></span><span><b>Escanear ticket</b></span>${ICONS.chev}</button>
  </div>
  ${state.draft?`<div class="banner" style="margin-top:16px"><span>Tienes un alimento a medias: ${esc(state.draft.name||"sin nombre")}</span><button data-goto="manual">Seguir</button></div>`:""}`;
}

/* ---------- T2: Añadir a mano (formulario con validaciones) ---------- */
function blankForm(){return {name:"",owner:"mio",qty:"1",unit:"ud",hasDate:"",date:"",dtype:"",shortcut:null,confirmPast:false,fromScan:false}}
let F=blankForm(), errors={}, touched={};
function stashDraft(){
  const dirty=F.name.trim()||F.date||F.qty!=="1";
  state.draft=dirty?{...F}:null; saveDraft();
}
function estimateFor(name){const k=Object.keys(FOODS).find(f=>f.toLowerCase()===name.trim().toLowerCase());return k?FOODS[k][1]:null}
function effectiveDate(){
  if(F.hasDate==="si") return F.date;
  if(F.shortcut) return iso(addDays(F.shortcut));
  const e=estimateFor(F.name); return e!=null?iso(addDays(e)):"";
}
function validate(){
  const e={};
  const n=F.name.trim();
  if(!n) e.name="Escribe qué alimento es.";
  else if(n.length<2) e.name="El nombre es demasiado corto.";
  else if(n.length>40) e.name="Usa como máximo 40 caracteres.";
  const q=Number(String(F.qty).replace(",","."));
  const intUnit=["ud","paquete","g","ml"].includes(F.unit);
  const max={ud:99,paquete:99,g:5000,ml:5000,kg:50,l:50}[F.unit];
  if(String(F.qty).trim()===""||isNaN(q)) e.qty="Indica una cantidad.";
  else if(q<=0) e.qty="La cantidad tiene que ser mayor que 0.";
  else if(intUnit&&!Number.isInteger(q)) e.qty=`En ${F.unit} usa un número entero.`;
  else if(q>max) e.qty=`El máximo son ${max} ${F.unit}.`;
  if(!F.hasDate) e.hasDate="Indica si el envase trae fecha.";
  else if(F.hasDate==="si"){
    if(!F.date) e.date="Elige la fecha que pone en el envase.";
    else{
      const d=daysFrom(F.date);
      if(d>365*3) e.date="Revisa el año: es más de 3 años desde hoy.";
      else if(F.dtype==="caducidad"&&d<0&&!F.confirmPast) e.date="Esta fecha de caducidad ya ha pasado. Confirma abajo si quieres guardarlo igualmente.";
    }
    if(!F.dtype) e.dtype="Indica qué tipo de fecha es.";
  } else if(!effectiveDate()) e.date="No conocemos este alimento. Elige un atajo para estimar la fecha.";
  return e;
}
function fieldMsg(key){return errors[key]&&(touched[key]||touched._submit)?`<div class="msg msg-error" id="err-${key}">${ICONS.error}<span>${esc(errors[key])}</span></div>`:""}
const inv=(k)=>errors[k]&&(touched[k]||touched._submit)?'aria-invalid="true" aria-describedby="err-'+k+'"':"";
function vManual(){
  if(state.param!=="keep"){ if(state.draft){F={...blankForm(),...state.draft}} else if(!F.fromScan) F=blankForm(); errors={}; touched={}; }
  state.param="keep";
  errors=validate();
  const est=estimateFor(F.name), eff=effectiveDate(), d=F.hasDate==="si"&&F.date?daysFrom(F.date):null;
  const known=Object.keys(FOODS).some(f=>f.toLowerCase()===F.name.trim().toLowerCase());
  return `<button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Un alimento más</h1>
  ${state.draft&&!F.fromScan?`<div class="banner"><span>Borrador recuperado</span><button id="discard">Descartar</button></div>`:""}
  ${F.fromScan?`<div class="msg msg-info" style="margin:0 0 14px">${ICONS.info}<span>Leído por código</span></div>`:""}
  <form id="food-form" novalidate>
    <div>
      <label class="label" for="f-name">¿Qué alimento es?</label>
      <input class="input" id="f-name" list="foods" autocomplete="off" placeholder="Ej.: Fresas" value="${esc(F.name)}" ${inv("name")}>
      <datalist id="foods">${Object.keys(FOODS).map(f=>`<option value="${esc(f)}"></option>`).join("")}</datalist>
      ${F.name.trim()?`<div class="preview"><span class="thumb" aria-hidden="true">${iconOf(F.name)}</span><b style="color:var(--ink)">${esc(F.name.trim())}</b></div>`:""}
      ${fieldMsg("name")}
    </div>

    <fieldset>
      <legend>¿De quién es?</legend>
      <div class="seg">
        <label><input type="radio" name="owner" value="mio" ${F.owner==="mio"?"checked":""}><span class="check"></span><span>Mío</span></label>
        <label><input type="radio" name="owner" value="comun" ${F.owner==="comun"?"checked":""}><span class="check"></span><span>Común</span></label>
      </div>
    </fieldset>

    <div>
      <span class="label" id="qty-l">¿Cuánto hay?</span>
      <div class="qty">
        <div class="stepper"><button type="button" data-qstep="-1" aria-label="Quitar uno">−</button><input id="f-qty" inputmode="decimal" value="${esc(F.qty)}" aria-labelledby="qty-l" ${inv("qty")}><button type="button" data-qstep="1" aria-label="Añadir uno">+</button></div>
        <select class="input" id="f-unit" aria-label="Unidad">${["ud","paquete","g","kg","ml","l"].map(u=>`<option value="${u}" ${F.unit===u?"selected":""}>${{ud:"Unidades",paquete:"Paquetes",g:"Gramos",kg:"Kilos",ml:"Mililitros",l:"Litros"}[u]}</option>`).join("")}</select>
      </div>
      ${fieldMsg("qty")}
    </div>

    <fieldset ${inv("hasDate")}>
      <legend>¿El envase trae fecha?</legend>
      <div class="seg">
        <label><input type="radio" name="hasDate" value="si" ${F.hasDate==="si"?"checked":""}><span class="check"></span><span>Sí</span></label>
        <label><input type="radio" name="hasDate" value="no" ${F.hasDate==="no"?"checked":""}><span class="check"></span><span>No</span></label>
      </div>
      ${fieldMsg("hasDate")}
    </fieldset>

    ${F.hasDate==="si"?`
    <div>
      <label class="label" for="f-date">Fecha del envase</label>
      <input class="input" type="date" id="f-date" value="${esc(F.date)}" ${inv("date")}>
      ${fieldMsg("date")}
      ${F.dtype==="caducidad"&&d!=null&&d<0?`<label class="confirm-line"><input type="checkbox" id="f-past" ${F.confirmPast?"checked":""}><span>Sí, está caducado y quiero registrarlo igualmente.</span></label>`:""}
      ${F.dtype==="preferente"&&d!=null&&d<0?`<div class="msg msg-info">${ICONS.info}<span>Quedará como «Revisar»</span></div>`:""}
    </div>
    <fieldset ${inv("dtype")}>
      <legend>¿Qué tipo de fecha es?</legend>
      <div class="seg">
        <label><input type="radio" name="dtype" value="caducidad" ${F.dtype==="caducidad"?"checked":""}><span class="check"></span><span>Caducidad</span></label>
        <label><input type="radio" name="dtype" value="preferente" ${F.dtype==="preferente"?"checked":""}><span class="check"></span><span>Consumo preferente</span></label>
      </div>
      ${fieldMsg("dtype")}
    </fieldset>`:""}

    ${F.hasDate==="no"?`
    <div>
      <span class="label">Fecha estimada</span>
      <div class="estimate">${ICONS.info}<div>${eff?`<b>${fmt(eff)} · en ${daysFrom(eff)} días <span class="est">estimada</span></b>`:`<b>Elige un atajo</b>`}</div></div>
      <div class="shortcuts" role="group" aria-label="Atajos de fecha">${[[3,"+3 días"],[7,"+1 semana"],[14,"+2 semanas"]].map(([n,l])=>`<button type="button" class="chip" data-short="${n}" aria-pressed="${F.shortcut===n}">${l}</button>`).join("")}${F.shortcut&&est!=null?`<button type="button" class="chip" data-short="0">Usar la estimada (${est} días)</button>`:""}</div>
      ${fieldMsg("date")}
    </div>`:""}

    
    <button class="btn btn-primary" type="submit">Guardar en la nevera</button>
  </form>`;
}

function submitForm(){
  touched._submit=true; errors=validate();
  if(Object.keys(errors).length){
    render();
    const first=screenEl.querySelector('[aria-invalid="true"]');
    if(first){ (first.matches("fieldset")?first.querySelector("input"):first).focus(); }
    toast("Revisa los campos marcados para poder guardar.");
    return;
  }
  const date=effectiveDate();
  const dtype=F.hasDate==="si"?F.dtype:"estimada";
  const it={id:++uid,name:F.name.trim().replace(/^./,c=>c.toUpperCase()),owner:F.owner==="comun"?"comun":ME,qty:Number(String(F.qty).replace(",",".")),unit:F.unit,date,dtype};
  state.items.push(it); state.lastAdded=it.id;
  F=blankForm(); state.draft=null; saveDraft(); errors={}; touched={};
  const n=daysFrom(date);
  go("nevera");
  toast(`Añadido: ${it.name} · ${n<0?"ya caducado":n===0?"caduca hoy":"caduca en "+n+(n===1?" día":" días")}${dtype==="estimada"?" (estimada)":""}`,()=>{state.items=state.items.filter(x=>x.id!==it.id);render();toast("Alta deshecha")});
}

/* ---------- T3 / T4 simulados ---------- */
function vCodigo(){
  return `<button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Escanear código</h1>
  <div class="viewfinder" role="img" aria-label="Visor de la cámara"></div>
  <div id="scan-out"></div>
  <div class="btn-row"><button class="btn btn-primary" id="scan-ok">Leer código de ejemplo</button><button class="btn btn-secondary" id="scan-ko">Código desconocido</button></div>
  <button class="btn btn-secondary" data-goto="manual" style="margin-top:8px">Añadir a mano</button>`;
}
const TICKET=[
  {raw:"YOG GRIEGO NAT 4X",guess:"Yogur natural",qty:4,unit:"ud",ok:true},
  {raw:"FRESON 500G",guess:"Fresas",qty:500,unit:"g",ok:true},
  {raw:"PECH POLLO FIL",guess:"Pechuga de pollo",qty:400,unit:"g",ok:true},
  {raw:"BOLSA PAPEL",guess:"",qty:1,unit:"ud",ok:false,skip:true},
  {raw:"LECH SEMI DESN",guess:"Leche semidesnatada",qty:1,unit:"l",ok:false}
];
function vTicket(){
  return `<button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Revisar el ticket</h1>
  <div class="card">${TICKET.map((l,i)=>`<div class="ticket-line"><input type="checkbox" id="tk${i}" ${l.skip?"":"checked"} aria-label="Incluir ${esc(l.guess||l.raw)}">
    <div><div class="raw">${esc(l.raw)}</div><input class="input" id="tkn${i}" value="${esc(l.guess)}" aria-label="Nombre del alimento ${i+1}" placeholder="No es un alimento">
    ${!l.ok&&!l.skip?`<div class="msg msg-warn">${ICONS.revisar}<span>Revisar</span></div>`:""}
    <p class="hint">${l.qty} ${l.unit}${l.guess?" · fecha estimada: "+fmt(iso(addDays(estimateFor(l.guess)||7))):""}</p></div></div>`).join("")}</div>
  <button class="btn btn-primary" id="tk-save" style="margin-top:14px">Guardar los marcados</button>
  `;
}

function vAvisos(){
  const urg=sorted(state.items.filter(i=>["urgente","caducado","revisar"].includes(status(i).k)));
  const sent=[];Object.entries(state.messages).forEach(([id,arr])=>arr.forEach(m=>sent.push({...m,id})));
  const t=state.avisosTab;
  return `<h1 class="title">Avisos</h1>
  <div class="chips" role="group" aria-label="Tipo de aviso"><button class="chip" data-av="caducidad" aria-pressed="${t==="caducidad"}">Caducidad · ${urg.length}</button><button class="chip" data-av="hogar" aria-pressed="${t==="hogar"}">Del hogar · ${state.notes.length+sent.length}</button></div>
  ${t==="caducidad"?`<div class="list">${urg.map(itemRow).join("")||'<p class="hint">Nada urgente.</p>'}</div>`:`
  <div class="list">
    ${state.notes.map(n=>`<div class="card note-item"><p>${n.kind==="mensaje"?`<b>${esc(PEOPLE[n.from].name)}:</b> `:""}${esc(n.text)}</p><time>${fmt(n.date)}</time>
      ${n.reaction?`<span class="hint" style="margin:0">Has respondido: «${esc(n.reaction)}»</span>`:`<div class="reacts">${(n.kind==="mensaje"?["Sin problema","Mejor no, lo uso yo"]:["Sin problema","Avísame la próxima vez"]).map(r=>`<button class="chip" data-react="${n.id}" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>`}</div>`).join("")}
    ${sent.map(m=>`<div class="card note-item"><p><b>Tú:</b> ${esc(m.text)}</p><time>${m.status}${m.reply?" · «"+esc(m.reply)+"»":""}</time></div>`).join("")}
  </div>
  <fieldset style="margin-top:18px"><legend>Avisos de consumo</legend><div class="chips">${[["todos","Todos"],["resumen","Resumen diario"],["ninguno","Ninguno"]].map(([k,l])=>`<button class="chip" data-nm="${k}" aria-pressed="${state.notifyMode===k}">${l}</button>`).join("")}</div></fieldset>`}`;
}

function vRecetas(){
  const ing=(name,owner)=>{const it=state.items.find(i=>i.name===name);return `<div class="ing"><span>${iconOf(name)} ${esc(name)} ${it?statusChip(it):""}</span>${ownerChip(owner)}${owner!==ME&&owner!=="comun"&&it?`<button class="mini" data-open="${it.id}">Avisar</button>`:""}</div>`};
  return `<h1 class="title">Cocina lo que tienes</h1>
  <div class="list" style="gap:14px">
  <article class="card recipe"><div class="recipe-hero" aria-hidden="true">🍳</div><div class="recipe-body">
    <div class="eyebrow">Caducan hoy y mañana</div><h2 class="sec" style="margin:0">Tortilla de espinacas</h2>
    ${ing("Espinacas","ana")}${ing("Huevos","luis")}
    
  </div></article>
  <article class="card recipe"><div class="recipe-hero" aria-hidden="true">🥗</div><div class="recipe-body">
    <div class="eyebrow">Caducan en 2 días</div><h2 class="sec" style="margin:0">Ensalada con salsa de yogur</h2>
    ${ing("Tomates","ana")}${ing("Yogur natural","marta")}${ing("Zanahorias","comun")}
  </div></article></div>`;
}

function vHistorial(){
  const f=state.histFilter;
  const list=state.history.filter(h=>f==="todos"||h.action===f);
  const used=state.history.filter(h=>h.action==="consumido"&&!h.annulled).length,thrown=state.history.filter(h=>h.action==="tirado"&&!h.annulled).length;
  return `<button class="back" data-goto="inicio">${ICONS.back}Inicio</button>
  <h1 class="title">Historial del hogar</h1>
  <div class="summary"><p>Esta semana en casa</p><div><b>${used}</b><span>consumidos</span></div><div><b>${thrown}</b><span>tirados</span></div></div>
  <div class="chips" role="group" aria-label="Filtrar historial" style="margin-top:14px">${[["todos","Todos"],["consumido","Consumidos"],["tirado","Tirados"]].map(([k,l])=>`<button class="chip" data-hf="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div>
  <div class="list">${list.map(h=>`<div class="card hist${h.annulled?" annulled":""}"><span class="thumb" aria-hidden="true">${iconOf(h.name)}</span>
    <span style="min-width:0"><span class="item-name">${esc(h.name)} · ${h.qty} ${h.unit}</span><span class="item-meta">${h.action==="consumido"?"Consumido":"Tirado"} por ${h.by===ME?"ti":esc(PEOPLE[h.by].name)} · ${fmt(h.date)}${h.annulled?" · anulado":""}</span></span>
    ${h.annulled?"":h.by===ME?`<button class="mini" data-undo-h="${h.id}">Deshacer</button>`:`<button class="mini" disabled title="Solo quien lo registró puede deshacerlo">Deshacer</button>`}</div>`).join("")}</div>
  `;
}

function vHogar(){
  return `<button class="back" data-goto="inicio">${ICONS.back}Inicio</button>
  <h1 class="title">Piso Lavapiés</h1>
  <div class="card">${["ana","luis","marta"].map(k=>`<div class="member"><span class="av lg" style="background:${PEOPLE[k].color}" aria-hidden="true">${PEOPLE[k].name[0]}</span><span><b>${PEOPLE[k].name}${k===ME?" (tú)":""}</b><span class="item-meta">${state.items.filter(i=>i.owner===k).length} alimentos en la nevera</span></span></div>`).join("")}</div>
  <h2 class="sec">Invitar a alguien</h2>
  <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px">
    <span class="code" id="invite">LAV-4821</span>
    <span class="hint" style="margin:0">Caduca en 48 h</span>
    <div class="btn-row"><button class="btn btn-secondary" id="copy-code">Copiar código</button><button class="btn btn-danger" id="revoke">Revocar</button></div>
  </div>`;
}

/* ---------- Eventos ---------- */
function retire(it,motivo,qty){
  const prev={...it}, idx=state.items.findIndex(i=>i.id===it.id);
  const h={id:++uid,name:it.name,by:ME,owner:it.owner,action:motivo,qty,unit:it.unit,date:iso(today)};
  state.history.unshift(h);
  if(it.unit==="ud"&&qty<it.qty) it.qty-=qty; else state.items=state.items.filter(i=>i.id!==it.id);
  const mine=it.owner===ME||it.owner==="comun";
  if(state.screen==="detalle"&&!state.items.find(i=>i.id===it.id)) state.screen="nevera";
  render();
  toast(`${it.name} ${motivo==="consumido"?"marcado como consumido":"registrado como tirado"}${mine?"":" · avisado "+PEOPLE[it.owner].name}`,()=>{
    state.history=state.history.filter(x=>x.id!==h.id);
    if(state.items.find(i=>i.id===prev.id)) Object.assign(state.items.find(i=>i.id===prev.id),prev); else state.items.splice(Math.max(0,idx),0,prev);
    render(); toast(`${prev.name} ha vuelto a la nevera`);
  });
}
function bind(){
  screenEl.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.goto)));
  screenEl.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",(e)=>{if(b.closest(".row")?.dataset.swiped==="1"){e.preventDefault();return}go("detalle",Number(b.dataset.open))}));
  screenEl.querySelectorAll("[data-quick]").forEach(b=>b.addEventListener("click",()=>{const it=state.items.find(i=>i.id===Number(b.dataset.id));if(!it)return;if(it.owner!==ME&&it.owner!=="comun"){go("detalle",it.id);openRetire(b.dataset.quick);return}retire(it,b.dataset.quick,it.qty)}));
  // Deslizar: solo muestra las opciones (T6); la alternativa visible está en el detalle
  screenEl.querySelectorAll(".row").forEach(row=>{
    const card=row.querySelector(".item");let x0=null,dx=0;
    card.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;x0=e.clientX;dx=0});
    card.addEventListener("pointermove",e=>{if(x0==null)return;dx=Math.min(0,e.clientX-x0);if(dx<-8){card.style.transform=`translateX(${Math.max(dx,-168)}px)`}});
    const end=()=>{if(x0==null)return;const open=dx<-60;card.style.transform=open?"translateX(-168px)":"";row.dataset.swiped=open||dx<-8?"1":"";
      row.querySelectorAll(".row-actions button").forEach(b=>b.tabIndex=open?0:-1);row.querySelector(".row-actions").setAttribute("aria-hidden",open?"false":"true");
      x0=null;setTimeout(()=>{if(!open)row.dataset.swiped=""},50)};
    card.addEventListener("pointerup",end);card.addEventListener("pointercancel",end);card.addEventListener("pointerleave",end);
  });
  const q=screenEl.querySelector("#q");
  if(q) q.addEventListener("input",()=>{state.query=q.value;const pos=q.selectionStart;render();const n=screenEl.querySelector("#q");n.focus();n.setSelectionRange(pos,pos)});
  screenEl.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;render()}));
  screenEl.querySelector("[data-clear]")?.addEventListener("click",()=>{state.filter="todos";state.query="";render()});
  screenEl.querySelectorAll("[data-av]").forEach(b=>b.addEventListener("click",()=>{state.avisosTab=b.dataset.av;render()}));
  screenEl.querySelectorAll("[data-nm]").forEach(b=>b.addEventListener("click",()=>{state.notifyMode=b.dataset.nm;render();toast({todos:"Recibirás cada aviso de consumo",resumen:"Recibirás un resumen a las 20:00",ninguno:"No recibirás avisos de consumo"}[b.dataset.nm])}));
  screenEl.querySelectorAll("[data-react]").forEach(b=>b.addEventListener("click",()=>{const n=state.notes.find(x=>x.id===Number(b.dataset.react));n.reaction=b.dataset.r;render();toast("Respuesta enviada")}));
  screenEl.querySelectorAll("[data-hf]").forEach(b=>b.addEventListener("click",()=>{state.histFilter=b.dataset.hf;render()}));
  screenEl.querySelectorAll("[data-undo-h]").forEach(b=>b.addEventListener("click",()=>{const h=state.history.find(x=>x.id===Number(b.dataset.undoH));h.annulled=true;
    const ex=state.items.find(i=>i.name===h.name&&i.owner===h.owner);if(ex&&ex.unit===h.unit)ex.qty+=h.qty;else state.items.push({id:++uid,name:h.name,owner:h.owner,qty:h.qty,unit:h.unit,date:iso(addDays(estimateFor(h.name)||3)),dtype:"estimada"});
    render();toast(`${h.name} devuelto a la nevera`)}));
  // Detalle
  screenEl.querySelector("#open-retire")?.addEventListener("click",()=>openRetire("consumido"));
  screenEl.querySelector("#open-notify")?.addEventListener("click",openNotify);
  // Añadir
  const scanOut=screenEl.querySelector("#scan-out");
  screenEl.querySelector("#scan-ok")?.addEventListener("click",()=>{if(navigator.vibrate)try{navigator.vibrate(60)}catch(e){};F={...blankForm(),name:"Yogur natural",qty:"4",fromScan:true};state.draft=null;toast("Código leído: Yogur natural, 4 ud");go("manual")});
  screenEl.querySelector("#scan-ko")?.addEventListener("click",()=>{scanOut.innerHTML=`<div class="msg msg-warn" style="margin:0 0 14px">${ICONS.error}<span>No encontramos este producto. Puedes <button class="link" data-goto="manual">añadirlo a mano</button>.</span></div>`;scanOut.querySelector("[data-goto]").addEventListener("click",()=>go("manual"))});
  screenEl.querySelector("#tk-save")?.addEventListener("click",()=>{let n=0;TICKET.forEach((l,i)=>{const on=screenEl.querySelector("#tk"+i).checked,name=screenEl.querySelector("#tkn"+i).value.trim();if(on&&name){n++;state.items.push({id:++uid,name,owner:ME,qty:l.qty,unit:l.unit,date:iso(addDays(estimateFor(name)||7)),dtype:"estimada"})}});
    if(!n){toast("Marca al menos un alimento con nombre");return}go("nevera");toast(`${n} alimentos añadidos · ${n} con fecha estimada`)});
  const copy=screenEl.querySelector("#copy-code");
  copy?.addEventListener("click",()=>{navigator.clipboard?.writeText("LAV-4821").then(()=>toast("Código copiado")).catch(()=>{const r=document.createRange();r.selectNodeContents(screenEl.querySelector("#invite"));getSelection().removeAllRanges();getSelection().addRange(r);toast("Código seleccionado: cópialo")})});
  screenEl.querySelector("#revoke")?.addEventListener("click",()=>{screenEl.querySelector("#invite").textContent="Revocado";toast("Invitación revocada")});
  bindForm();
}
function openRetire(motivo){
  const it=state.items.find(i=>i.id===state.param);if(!it)return;
  const slot=screenEl.querySelector("#panel-slot");slot.innerHTML=retirePanel(it);
  slot.querySelector(`input[value="${motivo}"]`).checked=true;
  const rq=slot.querySelector("#rq");
  slot.querySelectorAll("[data-step]").forEach(b=>b.addEventListener("click",()=>{rq.value=Math.min(it.qty,Math.max(1,(Number(rq.value)||1)+Number(b.dataset.step)))}));
  slot.querySelector("#rt-cancel").addEventListener("click",()=>{slot.innerHTML="";screenEl.querySelector("#open-retire").focus()});
  slot.querySelector("#rt-ok").addEventListener("click",()=>{const m=slot.querySelector('input[name="motivo"]:checked').value;let n=rq?Math.round(Number(rq.value)):it.qty;if(!(n>=1&&n<=it.qty)){toast(`Indica entre 1 y ${it.qty}`);rq.focus();return}retire(it,m,n)});
  slot.querySelector('input[name="motivo"]:checked').focus();
}
function openNotify(){
  const it=state.items.find(i=>i.id===state.param);if(!it)return;
  const slot=screenEl.querySelector("#panel-slot");slot.innerHTML=notifyPanel(it);
  slot.querySelector("#nt-cancel").addEventListener("click",()=>{slot.innerHTML=""});
  slot.querySelector("#nt-send").addEventListener("click",()=>{const text=slot.querySelector("#nt-text").value.trim();if(!text){toast("Escribe un mensaje");return}
    const m={text,status:"Enviado"};(state.messages[it.id]=state.messages[it.id]||[]).push(m);render();toast(`Aviso enviado a ${PEOPLE[it.owner].name}`);
    setTimeout(()=>{m.status="Visto";if(state.screen==="detalle"||state.screen==="avisos")render()},2500);
    setTimeout(()=>{m.status="Respondido";m.reply="Sin problema, úsalos 👍";if(state.screen==="detalle"||state.screen==="avisos")render();toast(`${PEOPLE[it.owner].name} ha respondido`)},5500)});
  slot.querySelector("#nt-text").focus();
}
function bindForm(){
  const form=screenEl.querySelector("#food-form");if(!form)return;
  const rerender=(focusSel)=>{const a=document.activeElement?.id;render();const el=screenEl.querySelector(focusSel||("#"+a));if(el){el.focus();if(el.setSelectionRange&&el.type!=="date"&&el.type!=="radio"&&el.type!=="checkbox"){const l=el.value.length;try{el.setSelectionRange(l,l)}catch(e){}}}};
  const name=form.querySelector("#f-name");
  name.addEventListener("input",()=>{F.name=name.value;if(F.hasDate==="no"&&!F.shortcut){}});
  name.addEventListener("change",()=>{F.name=name.value;touched.name=true;rerender("#f-name")});
  name.addEventListener("blur",()=>{if(!touched.name&&F.name){touched.name=true}});
  form.querySelectorAll('input[name="owner"]').forEach(r=>r.addEventListener("change",()=>{F.owner=r.value}));
  const qty=form.querySelector("#f-qty");
  qty.addEventListener("input",()=>{F.qty=qty.value});
  qty.addEventListener("blur",()=>{touched.qty=true;rerender()});
  form.querySelectorAll("[data-qstep]").forEach(b=>b.addEventListener("click",()=>{const step=["g","ml"].includes(F.unit)?50:["kg","l"].includes(F.unit)?0.5:1;let v=(Number(String(F.qty).replace(",","."))||0)+step*Number(b.dataset.qstep);v=Math.max(step,Math.round(v*10)/10);F.qty=String(v);touched.qty=true;rerender('[data-qstep="'+b.dataset.qstep+'"]')}));
  form.querySelector("#f-unit").addEventListener("change",e=>{F.unit=e.target.value;if(["g","ml"].includes(F.unit)&&Number(F.qty)<10)F.qty="100";if(["ud","paquete"].includes(F.unit)&&Number(F.qty)>99)F.qty="1";rerender("#f-unit")});
  form.querySelectorAll('input[name="hasDate"]').forEach(r=>r.addEventListener("change",()=>{F.hasDate=r.value;touched.hasDate=true;rerender('input[name="hasDate"][value="'+r.value+'"]')}));
  form.querySelectorAll('input[name="dtype"]').forEach(r=>r.addEventListener("change",()=>{F.dtype=r.value;touched.dtype=true;rerender('input[name="dtype"][value="'+r.value+'"]')}));
  const date=form.querySelector("#f-date");
  date?.addEventListener("change",()=>{F.date=date.value;F.confirmPast=false;touched.date=true;rerender("#f-date")});
  form.querySelector("#f-past")?.addEventListener("change",e=>{F.confirmPast=e.target.checked;rerender("#f-past")});
  form.querySelectorAll("[data-short]").forEach(b=>b.addEventListener("click",()=>{const n=Number(b.dataset.short);F.shortcut=n||null;touched.date=true;rerender('[data-short="'+b.dataset.short+'"]')}));
  screenEl.querySelector("#discard")?.addEventListener("click",()=>{F=blankForm();state.draft=null;saveDraft();errors={};touched={};state.param="keep";render();toast("Borrador descartado")});
  form.addEventListener("submit",e=>{e.preventDefault();F.name=name.value;submitForm()});
}

const clk=()=>{const d=new Date();document.getElementById("clock").textContent=d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")};clk();setInterval(clk,30000);
render();
setTimeout(()=>{const sp=document.getElementById("splash");sp.classList.add("out");setTimeout(()=>sp.remove(),400)},matchMedia("(prefers-reduced-motion: reduce)").matches?500:1300);
})();
