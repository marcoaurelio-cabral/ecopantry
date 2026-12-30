(function(){
"use strict";
const API = (window.ECOPANTRY_API || "").replace(/\/$/, "");

// Días orientativos de conservación en nevera (tablas de FoodSafety.gov, simplificadas)
const FOODS = {
  "Espinacas":["🥬",5],"Lechuga":["🥬",7],"Tomates":["🍅",7],"Zanahorias":["🥕",21],"Pimientos":["🫑",7],"Pepino":["🥒",7],
  "Brócoli":["🥦",5],"Champiñones":["🍄",5],"Puerro":["🌿",10],"Patatas":["🥔",21],"Cebolla":["🧅",30],"Aguacate":["🥑",4],
  "Plátanos":["🍌",5],"Manzanas":["🍎",21],"Peras":["🍐",5],"Fresas":["🍓",3],"Naranjas":["🍊",21],"Limones":["🍋",21],"Uvas":["🍇",7],
  "Pechuga de pollo":["🍗",2],"Carne picada":["🥩",2],"Pescado fresco":["🐟",2],"Huevos":["🥚",21],"Leche semidesnatada":["🥛",7],
  "Leche":["🥛",7],"Yogur natural":["🥣",10],"Yogur":["🥣",10],"Queso fresco":["🧀",7],"Queso":["🧀",21],"Pan":["🍞",4],"Arroz cocido":["🍚",4],
  "Sobras":["🍲",3],"Hummus":["🫘",5],"Galletas":["🍪",60],"Jamón cocido":["🥓",5],"Mantequilla":["🧈",30]
};
// Recetas sencillas: se proponen las que se pueden hacer con lo que hay, empezando por lo que caduca antes
const RECIPES = [
  {name:"Tortilla de espinacas",icon:"🍳",min:"15 min",ing:["Huevos","Espinacas"]},
  {name:"Ensalada con salsa de yogur",icon:"🥗",min:"10 min",ing:["Tomates","Yogur natural","Lechuga"]},
  {name:"Pollo al horno con patatas",icon:"🍗",min:"45 min",ing:["Pechuga de pollo","Patatas","Cebolla"]},
  {name:"Batido de fresas y plátano",icon:"🥤",min:"5 min",ing:["Fresas","Plátanos","Leche semidesnatada"]},
  {name:"Crema de verduras",icon:"🥣",min:"30 min",ing:["Zanahorias","Puerro","Patatas"]},
  {name:"Revuelto de champiñones",icon:"🍄",min:"15 min",ing:["Champiñones","Huevos"]},
  {name:"Sándwich mixto",icon:"🥪",min:"10 min",ing:["Pan","Queso","Jamón cocido"]},
  {name:"Tostadas con tomate y aguacate",icon:"🥑",min:"10 min",ing:["Pan","Tomates","Aguacate"]}
];
const MONTHS=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const COLORS=["var(--ana)","var(--luis)","var(--marta)","#8A5A2B","#2F6F73","#6B4FA0","#9C3D54","#4A6A2A"];
const todayD=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const addDays=(n)=>{const d=todayD();d.setDate(d.getDate()+n);return d};
const iso=(d)=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const parseIso=(s)=>{const [y,m,dd]=s.split("-").map(Number);return new Date(y,m-1,dd)};
const daysFrom=(s)=>Math.round((parseIso(s)-todayD())/86400000);
const fmt=(s)=>{const d=parseIso(s);return d.getDate()+" "+MONTHS[d.getMonth()]};
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=(s)=>String(s).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
const foodKey=(name)=>Object.keys(FOODS).find(f=>norm(f)===norm(name));
const iconOf=(name)=>{const k=foodKey(name);return k?FOODS[k][0]:"🥫"};
const estimateFor=(name)=>{const k=foodKey(name);return k?FOODS[k][1]:null};
const store={get:(k)=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};

const state = {
  token: store.get("ecopantry-token"), user:null, household:null, loaded:false, offline:false,
  items:[], history:[], inbox:[], sent:[],
  tab:"inicio", screen:"inicio", param:null, filter:"todos", query:"", avisosTab:"caducidad", histFilter:"todos",
  draft:null, lastAdded:null, authMode:"login", busy:false, autoSync: store.get("ecopantry-sync")!=="off"
};
try{const d=store.get("ecopantry-draft");if(d)state.draft=JSON.parse(d)}catch(e){}
const saveDraft=()=>store.set("ecopantry-draft",state.draft?JSON.stringify(state.draft):null);

/* ---------- API ---------- */
async function api(path,{method="GET",body}={}){
  let res;
  try{
    res=await fetch(API+"/api"+path,{method,headers:{"content-type":"application/json",...(state.token?{authorization:"Bearer "+state.token}:{})},body:body!==undefined?JSON.stringify(body):undefined});
  }catch(e){ state.offline=true; throw new Error("No hay conexión con el servidor. Inténtalo de nuevo en un momento."); }
  state.offline=false;
  const data=await res.json().catch(()=>({}));
  if(res.status===401&&state.token){ logout(); throw new Error(data.error||"Tu sesión ha caducado. Vuelve a entrar."); }
  if(!res.ok) throw new Error(data.error||"Algo ha fallado. Inténtalo de nuevo.");
  return data;
}
function logout(){ state.token=null; store.set("ecopantry-token",null); state.user=null; state.household=null; state.items=[]; state.history=[]; state.inbox=[]; state.sent=[]; state.screen="inicio"; render(); }

async function refresh({silent=false}={}){
  if(!state.token){ state.loaded=true; render(); return; }
  try{
    const me=await api("/me"); state.user=me.user; state.household=me.household;
    if(state.household){
      const [items,history,notes]=await Promise.all([api("/items"),api("/history"),api("/notifications")]);
      state.items=items.map(normItem); state.history=history; state.inbox=notes.inbox; state.sent=notes.sent;
    }
    state.loaded=true;
    if(!silent||!isEditing()) render();
  }catch(e){ state.loaded=true; if(!silent){ render(); toast(e.message); } }
}
const normItem=(i)=>({...i, owner: i.owner_id==null ? "comun" : i.owner_id});
// No repintar mientras alguien escribe o tiene un panel abierto
const isEditing=()=>state.screen==="manual"||state.screen==="ticket"||state.screen==="codigo"||!!screenEl.querySelector("#panel-slot .panel")||document.activeElement?.id==="q";

/* ---------- Personas ---------- */
const ME=()=>state.user?.id;
function person(id){
  if(id==="comun"||id==null) return {name:"Común",color:"var(--comun)"};
  const ms=state.household?.members||[]; const i=ms.findIndex(m=>m.id===id);
  return i<0 ? {name:"Antiguo miembro",color:"var(--comun)"} : {name:ms[i].name,color:COLORS[i%COLORS.length]};
}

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
const ownerChip=(o)=>{const p=person(o);return `<span class="owner"><span class="av" style="background:${p.color}" aria-hidden="true">${esc(p.name[0])}</span>${o===ME()?"Tuyo":esc(p.name)}</span>`};
const num=(v)=>Number.isInteger(v)?v:Math.round(v*100)/100;
const qtyText=(it)=>it.unit==="ud"?num(it.qty)+" ud":num(it.qty)+" "+it.unit;
const sorted=(arr)=>[...arr].sort((a,b)=>daysFrom(a.date)-daysFrom(b.date));

/* ---------- Navegación ---------- */
const screenEl=document.getElementById("screen");
function go(screen,param){
  if(state.screen==="manual" && screen!=="manual") stashDraft();
  state.screen=screen; state.param=param??null;
  const tabFor={inicio:"inicio",nevera:"nevera",detalle:"nevera",anadir:"anadir",manual:"anadir",codigo:"anadir",ticket:"anadir",avisos:"avisos",recetas:"recetas",historial:"inicio",hogar:"inicio"};
  state.tab=tabFor[screen]||"inicio";
  stopCamera();
  render(); window.scrollTo(0,0); screenEl.focus({preventScroll:true});
  if(screen==="avisos"&&state.avisosTab==="hogar") markSeen();
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.tab)));
document.querySelector("[data-go]").addEventListener("click",()=>go("hogar"));

let rendering=false;
function render(){
  // Quitar el control con foco dispara su «blur», que a su vez quiere repintar: se ignora ese repintado anidado
  if(rendering) return; rendering=true;
  try{ renderNow(); } finally{ rendering=false; }
}
function renderNow(){
  const inApp=!!(state.user&&state.household);
  document.querySelector(".tabbar").hidden=!inApp;
  const chip=document.querySelector(".home-chip");
  chip.hidden=!inApp;
  if(inApp){ chip.querySelector(".hc-name").textContent=`${state.household.name} · ${state.household.members.length}`; }
  const unseen=state.inbox.filter(n=>!n.seen).length;
  const avTab=document.querySelector('[data-tab="avisos"]'); avTab.classList.toggle("has-dot",unseen>0);
  avTab.querySelector(".tab-extra").textContent=unseen?`, ${unseen} sin leer`:"";
  document.querySelectorAll("[data-tab]").forEach(b=>b.dataset.tab===state.tab?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  let html;
  if(!state.loaded) html=vLoading();
  else if(!state.user) html=vAuth();
  else if(!state.household) html=vOnboarding();
  else html=({inicio:vInicio,nevera:vNevera,detalle:vDetalle,anadir:vAnadir,manual:vManual,codigo:vCodigo,ticket:vTicket,avisos:vAvisos,recetas:vRecetas,historial:vHistorial,hogar:vHogar}[state.screen]||vInicio)();
  const keep=focusKey();
  screenEl.innerHTML=html;
  document.title=pageTitle()+" · EcoPantry";
  bind();
  if(keep){ const el=screenEl.querySelector(keep); if(el) el.focus({preventScroll:true}); }
}
// 2.4.2: cada pantalla tiene su título
function pageTitle(){
  if(!state.loaded) return "Conectando";
  if(!state.user) return state.authMode==="register"?"Crear cuenta":"Entrar";
  if(!state.household) return "Únete a un hogar";
  if(state.screen==="detalle") return state.items.find(i=>i.id===state.param)?.name||"Alimento";
  return {inicio:"Inicio",nevera:"La nevera",anadir:"Añadir",manual:"Añadir a mano",codigo:"Escanear código",ticket:ticketLines?"Revisar el ticket":"Escanear ticket",avisos:"Avisos",recetas:"Recetas",historial:"Historial del hogar",hogar:state.household.name}[state.screen]||"Inicio";
}
// 2.4.3: al repintar, el foco vuelve al mismo control en vez de perderse
const FOCUS_KEYS=["id","data-filter","data-av","data-hf","data-nm","data-short","data-goto","data-open","data-qstep","data-step"];
function focusKey(){
  const a=document.activeElement; if(!a||a===screenEl||!screenEl.contains(a)) return null;
  for(const k of FOCUS_KEYS){ const v=k==="id"?a.id:a.getAttribute(k); if(v) return k==="id"?"#"+CSS.escape(v):`[${k}="${CSS.escape(v)}"]`; }
  return null;
}
// 4.1.3: mensajes de estado que no mueven el foco
function announce(text){ const a=document.getElementById("announcer"); a.textContent=""; setTimeout(()=>{a.textContent=text},60); }

/* ---------- Toast con Deshacer ---------- */
let toastTimer,undoFn=null;
function toast(text,undo){
  const t=document.getElementById("toast"),u=document.getElementById("toast-undo");
  document.getElementById("toast-text").textContent=text;
  undoFn=undo||null; u.hidden=!undo; document.getElementById("toast-close").hidden=!undo; t.classList.add("show");
  document.documentElement.style.setProperty("--toast-space",t.offsetHeight+"px");
  clearTimeout(toastTimer);
  // Sin acción: se oculta solo. Con «Deshacer»: no hay límite de tiempo, se queda hasta que se cierra o llega otro aviso.
  if(!undo) toastTimer=setTimeout(hideToast,6000);
}
document.getElementById("toast-undo").addEventListener("click",()=>{const f=undoFn;undoFn=null;hideToast();if(f)f()});
document.getElementById("toast-close").addEventListener("click",()=>{undoFn=null;hideToast()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("toast").classList.contains("show")){undoFn=null;hideToast()}});
function hideToast(){const t=document.getElementById("toast");if(t.contains(document.activeElement))screenEl.focus({preventScroll:true});t.classList.remove("show");document.documentElement.style.setProperty("--toast-space","0px")}
async function run(fn){ if(state.busy) return; state.busy=true; try{ await fn(); }catch(e){ toast(e.message); } finally{ state.busy=false; } }

/* ---------- Cuenta y hogar ---------- */
function vLoading(){
  return `<div class="empty"><div class="spinner" aria-hidden="true"></div><p>Conectando con EcoPantry…</p><p class="hint">La primera vez el servidor puede tardar hasta un minuto en despertar.</p></div>`;
}
function vAuth(){
  const reg=state.authMode==="register";
  return `<h1 class="title">${reg?"Crea tu cuenta":"Entra en tu cuenta"}</h1>
  <p class="req-note">Todos los campos son obligatorios.</p>
  <form id="auth-form" novalidate>
    ${reg?`<div><label class="label" for="a-name">Nombre</label><input class="input" id="a-name" autocomplete="name" required></div>`:""}
    <div><label class="label" for="a-email">Correo</label><input class="input" id="a-email" type="email" autocomplete="email" required></div>
    <div><label class="label" for="a-pass">Contraseña</label><input class="input" id="a-pass" type="password" autocomplete="${reg?"new-password":"current-password"}" required minlength="8"${reg?' aria-describedby="a-pass-h"':""}>${reg?'<p class="hint" id="a-pass-h">Mínimo 8 caracteres.</p>':""}</div>
    <div id="auth-err"></div>
    <button class="btn btn-primary" type="submit">${reg?"Crear cuenta":"Entrar"}</button>
  </form>
  <button class="btn btn-secondary" id="auth-switch" style="margin-top:10px">${reg?"Ya tengo cuenta":"Crear una cuenta nueva"}</button>`;
}
function vOnboarding(){
  return `<h1 class="title">Hola, ${esc(state.user.name)}</h1>
  <h2 class="sec">Únete a tu hogar</h2>
  <form id="join-form" novalidate class="inline-form">
    <div><label class="label" for="j-code">Código de invitación</label><input class="input code-input" id="j-code" autocomplete="off" autocapitalize="characters" required aria-describedby="j-code-h"><p class="hint" id="j-code-h">Te lo da quien creó el hogar. Se puede pegar.</p><div id="j-err"></div></div>
    <button class="btn btn-primary" type="submit">Unirme</button>
  </form>
  <h2 class="sec">O crea uno nuevo</h2>
  <form id="create-form" novalidate class="inline-form">
    <div><label class="label" for="h-name">Nombre del hogar</label><input class="input" id="h-name" required aria-describedby="h-name-h"><p class="hint" id="h-name-h">Por ejemplo, «Piso Lavapiés».</p><div id="h-err"></div></div>
    <button class="btn btn-secondary" type="submit">Crear hogar</button>
  </form>
  <button class="link" id="logout" style="margin-top:22px">Cerrar sesión</button>`;
}

/* ---------- Vistas ---------- */
function itemRow(it){
  const isNew=state.lastAdded===it.id, p=person(it.owner);
  const s=status(it);
  return `<li class="row" data-row="${it.id}">
    <div class="row-actions" aria-hidden="true"><button class="ra-used" data-quick="consumido" data-id="${it.id}" tabindex="-1">Consumido</button><button class="ra-thrown" data-quick="tirado" data-id="${it.id}" tabindex="-1">Tirado</button></div>
    <button class="item${isNew?" new":""}${["urgente","caducado"].includes(s.k)?" urg":""}" data-open="${it.id}">
      <span class="thumb" aria-hidden="true">${iconOf(it.name)}</span>
      <span style="min-width:0"><span class="item-name">${esc(it.name)}${isNew?'<span class="badge-new">Nuevo</span>':""}</span>
        <span class="item-meta">${ownerChip(it.owner)}<span>· ${qtyText(it)} · ${fmt(it.date)}</span>${it.dtype==="estimada"?'<span class="est">estimada</span>':""}</span></span>
      ${statusChip(it)}${s.t!==s.short?`<span class="sr">. ${esc(s.t)}</span>`:""}
    </button></li>`;
}
const emptyFridge=()=>`<div class="card empty-card"><p>La nevera está vacía.</p><button class="btn btn-primary" data-goto="anadir">Añadir el primer alimento</button></div>`;

function vInicio(){
  const urgent=state.items.filter(i=>{const k=status(i).k;return k==="urgente"||k==="caducado"});
  const h=new Date().getHours(); const hi=h<14?"Buenos días":h<21?"Buenas tardes":"Buenas noches";
  const rec=suggestRecipes()[0];
  return `<h1 class="title">${hi}, ${esc(state.user.name)}</h1>
  <div class="home-grid"><div>
  <div class="summary" role="group" aria-label="Resumen de la nevera">
    <div><b>${urgent.length}</b><span>caducan ya</span></div>
    <div><b>${state.items.length}</b><span>en la nevera</span></div>
  </div>
  ${rec?`<div class="sec-row"><h2 class="sec">De la nevera a la mesa</h2><button class="link" data-goto="recetas">Todas las recetas</button></div>
  <button class="card method" data-goto="recetas" style="width:100%"><span class="ico" aria-hidden="true" style="font-size:24px">${rec.icon}</span><span><b>${esc(rec.name)}</b><span>${rec.have.map(x=>esc(x.name)).join(" · ")}</span></span>${ICONS.chev}</button>`:""}
  <button class="card method" data-goto="historial" style="width:100%;margin-top:14px"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></span><span><b>Historial</b></span>${ICONS.chev}</button>
  </div><div>
  <div class="sec-row"><h2 class="sec">Primero, estos</h2><button class="link" data-goto="nevera">Ver toda la nevera</button></div>
  ${state.items.length?`<ul class="list">${sorted(state.items).slice(0,4).map(itemRow).join("")}</ul>`:emptyFridge()}
  </div></div>`;
}

function vNevera(){
  const f=state.filter,q=norm(state.query);
  let list=state.items.filter(i=>f==="todos"||(f==="mios"&&i.owner===ME())||(f==="otros"&&i.owner!==ME()&&i.owner!=="comun")||(f==="comun"&&i.owner==="comun"));
  if(q) list=list.filter(i=>norm(i.name).includes(q));
  state.lastCount=list.length;
  const labels={todos:"Todos",mios:"Míos",otros:"De otros",comun:"Común"};
  return `<h1 class="title">La nevera</h1>
  <label class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
    <span class="sr">Buscar un alimento</span><input id="q" type="search" placeholder="Buscar un alimento…" value="${esc(state.query)}" autocomplete="off"></label>
  <div class="chips" role="group" aria-label="Filtrar por propietario">${Object.keys(labels).map(k=>`<button class="chip" data-filter="${k}" aria-pressed="${f===k}">${labels[k]}</button>`).join("")}</div>
  <div class="filter-note"><span>Mostrando: ${labels[f]}${q?" · «"+esc(state.query)+"»":""} · ${list.length} de ${state.items.length}</span>${f!=="todos"||q?'<button class="link" data-clear>Quitar filtro</button>':""}</div>
  ${!state.items.length?emptyFridge():list.length?`<ul class="list grid">${sorted(list).map(itemRow).join("")}</ul>`:`<div class="card" style="padding:18px;text-align:center;color:var(--muted)">No hay alimentos con este filtro.</div>`}`;
}

function messagesFor(itemId){
  return state.sent.filter(m=>m.item_id===itemId).reverse().map(m=>({text:m.text,status:m.reaction?"Respondido":m.seen?"Visto":"Enviado",reply:m.reaction}));
}
function vDetalle(){
  const it=state.items.find(i=>i.id===state.param);
  if(!it) return `<button class="back" data-goto="nevera">${ICONS.back}La nevera</button><p>Este alimento ya no está en la nevera.</p>`;
  const mine=it.owner===ME(), common=it.owner==="comun", p=person(it.owner);
  const msgs=messagesFor(it.id);
  const dt={caducidad:"Fecha de caducidad (impresa)",preferente:"Consumo preferente (impresa)",estimada:"Fecha estimada"}[it.dtype];
  return `<div class="narrow"><button class="back" data-goto="nevera">${ICONS.back}La nevera</button>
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
  ${msgs.length?`<section class="card panel" aria-labelledby="th-h"><h2 id="th-h">Avisos a ${esc(p.name)}</h2><div class="thread">${msgs.map(m=>`<div class="bubble">${esc(m.text)}</div><div class="delivery">${m.status}</div>${m.reply?`<div class="bubble them"><span class="sr">${esc(p.name)} responde: </span>${esc(m.reply)}</div>`:""}`).join("")}</div></section>`:""}</div>`;
}

function retirePanel(it){
  const mine=it.owner===ME(),common=it.owner==="comun",multi=it.unit==="ud"&&it.qty>1;
  return `<section class="card panel" aria-labelledby="rt"><h2 id="rt">Retirar ${esc(it.name.toLowerCase())}</h2>
    <fieldset><legend>¿Qué ha pasado?</legend><div class="seg">
      <label><input type="radio" name="motivo" value="consumido" checked><span class="check"></span><span>Consumido</span></label>
      <label><input type="radio" name="motivo" value="tirado"><span class="check"></span><span>Tirado</span></label>
    </div></fieldset>
    ${multi?`<div><span class="label" id="rq-l">¿Cuántas?</span><div class="stepper" style="max-width:200px"><button type="button" data-step="-1" aria-label="Una menos">−</button><input id="rq" inputmode="numeric" value="${it.qty}" aria-labelledby="rq-l" aria-describedby="rq-h"><button type="button" data-step="1" aria-label="Una más">+</button></div><p class="hint" id="rq-h">Entre 1 y ${it.qty}.</p><div id="rq-err"></div></div>`:""}
    ${!mine&&!common?`<div class="msg msg-warn">${ICONS.info}<span>Es de ${esc(person(it.owner).name)}. Se le notificará que lo has usado.</span></div>`:""}
    <div class="btn-row"><button class="btn btn-secondary" id="rt-cancel">Cancelar</button><button class="btn btn-primary" id="rt-ok">Confirmar</button></div>
  </section>`;
}
function notifyPanel(it){
  const n=it.unit==="ud"?Math.min(2,it.qty):null,rel=status(it).t.toLowerCase();
  const txt=n?`Voy a usar ${n} de tus ${it.name.toLowerCase()}, ${rel.startsWith("caduca")?rel:"caducan en "+rel}.`:`Voy a usar un poco de tu ${it.name.toLowerCase()}, ${rel}.`;
  return `<section class="card panel" aria-labelledby="nt"><h2 id="nt">Avisar a ${esc(person(it.owner).name)}</h2>
    <div><label class="label" for="nt-text">Mensaje</label><textarea id="nt-text" class="input" rows="3" maxlength="280" required aria-describedby="nt-h">${esc(txt)}</textarea><p class="hint" id="nt-h">Máximo 280 caracteres.</p><div id="nt-err"></div></div>
    <div class="btn-row"><button class="btn btn-secondary" id="nt-cancel">Cancelar</button><button class="btn btn-primary" id="nt-send">Enviar aviso</button></div>
  </section>`;
}

function vAnadir(){
  return `<div class="narrow"><h1 class="title">Añadir a la nevera</h1>
  <div class="methods">
    <button class="method" data-goto="manual"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/></svg></span><span><b>Añadir a mano</b></span>${ICONS.chev}</button>
    <button class="method" data-goto="codigo"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6v12M7 6v12M11 6v12M14 6v12M18 6v12M20 6v12"/></svg></span><span><b>Escanear código</b></span>${ICONS.chev}</button>
    <button class="method" data-goto="ticket"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg></span><span><b>Escanear ticket</b></span>${ICONS.chev}</button>
  </div>
  ${state.draft?`<div class="banner" style="margin-top:16px"><span>Tienes un alimento a medias: ${esc(state.draft.name||"sin nombre")}</span><button data-goto="manual">Seguir con el borrador</button></div>`:""}</div>`;
}

/* ---------- T2: Añadir a mano (formulario con validaciones) ---------- */
function blankForm(){return {name:"",owner:"mio",qty:"1",unit:"ud",hasDate:"",date:"",dtype:"",shortcut:null,confirmPast:false,fromScan:false}}
let F=blankForm(), errors={}, touched={};
function stashDraft(){
  const dirty=F.name.trim()||F.date||F.qty!=="1";
  state.draft=dirty?{...F}:null; saveDraft();
}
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
function fieldMsg(key){return errors[key]&&touched[key]?`<div class="msg msg-error" id="err-${key}">${ICONS.error}<span>${esc(errors[key])}</span></div>`:""}
const inv=(k)=>errors[k]&&touched[k]?'aria-invalid="true" aria-describedby="err-'+k+'"':"";
function vManual(){
  if(state.param!=="keep"){ if(state.draft&&!F.fromScan){F={...blankForm(),...state.draft}} else if(!F.fromScan) F=blankForm(); errors={}; touched={}; }
  state.param="keep";
  errors=validate();
  const est=estimateFor(F.name), eff=effectiveDate(), d=F.hasDate==="si"&&F.date?daysFrom(F.date):null;
  return `<div class="narrow"><button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Un alimento más</h1>
  <p class="req-note">Todos los campos son obligatorios.</p>
  ${state.draft&&!F.fromScan?`<div class="banner"><span>Borrador recuperado</span><button id="discard">Descartar</button></div>`:""}
  ${F.fromScan?`<div class="msg msg-info" style="margin:0 0 14px">${ICONS.info}<span>Leído por código${F.scanCode?" · "+esc(F.scanCode):""}</span></div>`:""}
  <form id="food-form" novalidate>
    <div>
      <label class="label" for="f-name">¿Qué alimento es?</label>
      <input class="input" id="f-name" list="foods" autocomplete="off" required placeholder="Ej.: Fresas" value="${esc(F.name)}" ${inv("name")}>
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
        <div class="stepper"><button type="button" data-qstep="-1" aria-label="Quitar uno">−</button><input id="f-qty" inputmode="decimal" required value="${esc(F.qty)}" aria-labelledby="qty-l" ${inv("qty")}><button type="button" data-qstep="1" aria-label="Añadir uno">+</button></div>
        <select class="input" id="f-unit" aria-label="Unidad">${["ud","paquete","g","kg","ml","l"].map(u=>`<option value="${u}" ${F.unit===u?"selected":""}>${{ud:"Unidades",paquete:"Paquetes",g:"Gramos",kg:"Kilos",ml:"Mililitros",l:"Litros"}[u]}</option>`).join("")}</select>
      </div>
      ${fieldMsg("qty")}
    </div>
    <fieldset ${inv("hasDate")}>
      <legend>¿El envase trae fecha?</legend>
      <div class="seg">
        <label><input type="radio" name="hasDate" value="si" required ${F.hasDate==="si"?"checked":""}><span class="check"></span><span>Sí</span></label>
        <label><input type="radio" name="hasDate" value="no" ${F.hasDate==="no"?"checked":""}><span class="check"></span><span>No</span></label>
      </div>
      ${fieldMsg("hasDate")}
    </fieldset>
    ${F.hasDate==="si"?`
    <div>
      <label class="label" for="f-date">Fecha del envase</label>
      <input class="input" type="date" id="f-date" required value="${esc(F.date)}" ${inv("date")}>
      ${fieldMsg("date")}
      ${F.dtype==="caducidad"&&d!=null&&d<0?`<label class="confirm-line"><input type="checkbox" id="f-past" ${F.confirmPast?"checked":""}><span>Sí, está caducado y quiero registrarlo igualmente.</span></label>`:""}
      ${F.dtype==="preferente"&&d!=null&&d<0?`<div class="msg msg-info">${ICONS.info}<span>Quedará como «Revisar»</span></div>`:""}
    </div>
    <fieldset ${inv("dtype")}>
      <legend>¿Qué tipo de fecha es?</legend>
      <div class="seg">
        <label><input type="radio" name="dtype" value="caducidad" required ${F.dtype==="caducidad"?"checked":""}><span class="check"></span><span>Caducidad</span></label>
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
  </form></div>`;
}

async function submitForm(){
  errors=validate(); Object.keys(errors).forEach(k=>touched[k]=true); // solo los campos que había al pulsar Guardar
  if(Object.keys(errors).length){
    render();
    const first=screenEl.querySelector('[aria-invalid="true"]');
    if(first){ (first.matches("fieldset")?first.querySelector("input"):first).focus(); }
    toast("Revisa los campos marcados para poder guardar.");
    return;
  }
  const date=effectiveDate(), dtype=F.hasDate==="si"?F.dtype:"estimada";
  await run(async()=>{
    const it=await api("/items",{method:"POST",body:{name:F.name.trim(),qty:Number(String(F.qty).replace(",",".")),unit:F.unit,date,dtype,common:F.owner==="comun"}});
    F=blankForm(); state.draft=null; saveDraft(); errors={}; touched={};
    state.items.push(normItem(it)); state.lastAdded=it.id;
    const n=daysFrom(date);
    go("nevera");
    toast(`Añadido: ${it.name} · ${n<0?"ya caducado":n===0?"caduca hoy":"caduca en "+n+(n===1?" día":" días")}${dtype==="estimada"?" (estimada)":""}`,
      ()=>run(async()=>{ await api("/items/"+it.id,{method:"DELETE"}); await refresh(); toast("Alta deshecha"); }));
  });
}

/* ---------- T3: código de barras (cámara si el navegador lo permite + Open Food Facts) ---------- */
let camStream=null, scanTimer=null;
function stopCamera(){ if(scanTimer){clearInterval(scanTimer);scanTimer=null} if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null} }
const canDetect=()=>"BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia;
function vCodigo(){
  return `<div class="narrow"><button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Escanear código</h1>
  ${canDetect()?`<div class="viewfinder" id="vf"><video id="cam" playsinline muted></video></div>
  <button class="btn btn-primary" id="cam-start">Abrir la cámara</button>`:`<div class="msg msg-info" style="margin:0 0 12px">${ICONS.info}<span>Este navegador no puede leer códigos con la cámara. Escribe los números del código.</span></div>`}
  <form id="code-form" novalidate class="inline-form" style="margin-top:14px">
    <div><label class="label" for="c-code">Número del código</label><input class="input" id="c-code" inputmode="numeric" autocomplete="off" required aria-describedby="c-code-h"><p class="hint" id="c-code-h">Los números que hay debajo de las barras: entre 8 y 14 cifras.</p></div>
    <button class="btn btn-secondary" type="submit">Buscar producto</button>
  </form>
  <div id="scan-out" role="status" style="margin-top:12px"></div>
  <button class="btn btn-secondary" data-goto="manual" style="margin-top:8px">Añadir a mano</button></div>`;
}
async function lookupCode(code){
  const out=screenEl.querySelector("#scan-out");
  if(!/^\d{8,14}$/.test(code)){ out.innerHTML=`<div class="msg msg-error">${ICONS.error}<span>El código tiene que tener entre 8 y 14 números.</span></div>`; return; }
  out.innerHTML=`<p class="hint">Buscando ${esc(code)}…</p>`;
  try{
    const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_es,generic_name_es,brands,quantity`);
    const d=await r.json();
    const p=d.product, name=p&&(p.product_name_es||p.product_name||p.generic_name_es);
    if(d.status!==1||!name){ out.innerHTML=`<div class="msg msg-warn">${ICONS.error}<span>No encontramos este producto. Puedes añadirlo a mano.</span></div>`; F={...blankForm(),fromScan:false}; return; }
    if(navigator.vibrate) try{navigator.vibrate(60)}catch(e){}
    stopCamera();
    F={...blankForm(),name:String(name).slice(0,40),fromScan:true,scanCode:code};
    state.draft=null; toast(`Código leído: ${F.name}`); go("manual");
  }catch(e){ out.innerHTML=`<div class="msg msg-error">${ICONS.error}<span>No se ha podido consultar el producto. Revisa la conexión.</span></div>`; }
}
async function startCamera(){
  const btn=screenEl.querySelector("#cam-start");
  try{
    camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
    const v=screenEl.querySelector("#cam"); v.srcObject=camStream; await v.play(); btn.hidden=true;
    const det=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e"]});
    scanTimer=setInterval(async()=>{ try{ const c=await det.detect(v); if(c[0]){ clearInterval(scanTimer); scanTimer=null; lookupCode(c[0].rawValue); } }catch(e){} },400);
  }catch(e){ toast("No se ha podido abrir la cámara. Escribe el código a mano."); }
}

/* ---------- T4: ticket (OCR en el navegador con Tesseract.js) ---------- */
let ticketLines=null;
const SKIP=/total|iva|tarjeta|efectivo|cambio|entregado|factura|nif|cif|importe|subtotal|descuento|bolsa|gracias|mercadona|carrefour|lidl|dia\b|alcampo|eroski|ticket|fecha|hora|caja/i;
function parseTicket(text){
  return text.split(/\n+/).map(l=>l.replace(/\s+\d+[.,]\d{2}\s*€?\s*$/,"").replace(/^\s*\d+\s*[xX]?\s+/,"").replace(/[^\p{L}\d\s.,%-]/gu,"").trim())
    .filter(l=>l.length>=3&&/\p{L}{3,}/u.test(l)&&!SKIP.test(l)).slice(0,30)
    .map(raw=>{const guess=Object.keys(FOODS).find(f=>norm(raw).includes(norm(f).slice(0,5)));return {raw,name:guess||raw.toLowerCase().replace(/^./,c=>c.toUpperCase()).slice(0,40),known:!!guess,on:!!guess}});
}
function vTicket(){
  if(!ticketLines) return `<div class="narrow"><button class="back" data-goto="anadir">${ICONS.back}Añadir</button>
  <h1 class="title">Escanear ticket</h1>
  <label class="btn btn-primary file-btn">Hacer foto del ticket<input type="file" id="tk-file" accept="image/*" capture="environment"></label>
  <div id="tk-status" style="margin-top:12px"></div>
  <details style="margin-top:14px"><summary class="link">Pegar el texto del ticket</summary>
    <label class="label" for="tk-text" style="margin-top:10px">Texto del ticket</label><textarea id="tk-text" class="input" rows="6" aria-describedby="tk-text-h"></textarea><p class="hint" id="tk-text-h">Una línea por producto.</p>
    <button class="btn btn-secondary" id="tk-parse" style="margin-top:8px">Revisar líneas</button></details></div>`;
  return `<div class="narrow"><button class="back" id="tk-back">${ICONS.back}Otro ticket</button>
  <h1 class="title">Revisar el ticket</h1>
  ${ticketLines.length?`<ul class="card plain">${ticketLines.map((l,i)=>`<li class="ticket-line"><input type="checkbox" id="tk${i}" ${l.on?"checked":""} aria-label="Incluir ${esc(l.name)}">
    <div><div class="raw">${esc(l.raw)}</div><input class="input" id="tkn${i}" value="${esc(l.name)}" aria-label="Nombre del alimento ${i+1}">
    ${!l.known?`<div class="msg msg-warn">${ICONS.revisar}<span>Revisar</span></div>`:""}
    <p class="hint">Fecha estimada: ${fmt(iso(addDays(estimateFor(l.name)||7)))}</p></div></li>`).join("")}</ul>
  <button class="btn btn-primary" id="tk-save" style="margin-top:14px">Guardar los marcados</button>`:`<div class="msg msg-warn">${ICONS.error}<span>No hemos encontrado productos en el ticket. Prueba con otra foto o pega el texto.</span></div>`}</div>`;
}
let tesseractLoading=null;
function loadTesseract(){
  if(window.Tesseract) return Promise.resolve();
  if(!tesseractLoading) tesseractLoading=new Promise((ok,ko)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";s.onload=ok;s.onerror=()=>ko(new Error("No se ha podido cargar el lector de tickets."));document.head.appendChild(s)});
  return tesseractLoading;
}
async function readTicket(file){
  const st=screenEl.querySelector("#tk-status");
  st.innerHTML=`<p class="hint" role="status">Leyendo el ticket… puede tardar unos segundos.</p>`;
  try{
    await loadTesseract();
    const {data}=await Tesseract.recognize(file,"spa",{logger:m=>{if(m.status==="recognizing text"){const p=st.querySelector("p");if(p)p.textContent=`Leyendo el ticket… ${Math.round(m.progress*100)} %`}}});
    ticketLines=parseTicket(data.text); render();
  }catch(e){ st.innerHTML=`<div class="msg msg-error">${ICONS.error}<span>${esc(e.message||"No se ha podido leer la foto.")} Prueba a pegar el texto.</span></div>`; }
}

/* ---------- Avisos ---------- */
function vAvisos(){
  const urg=sorted(state.items.filter(i=>["urgente","caducado","revisar"].includes(status(i).k)));
  const t=state.avisosTab, unseen=state.inbox.filter(n=>!n.seen).length;
  const itemName=(id)=>state.items.find(i=>i.id===id)?.name;
  return `<h1 class="title">Avisos</h1>
  <div class="chips" role="group" aria-label="Tipo de aviso"><button class="chip" data-av="caducidad" aria-pressed="${t==="caducidad"}">Caducidad · ${urg.length}</button><button class="chip" data-av="hogar" aria-pressed="${t==="hogar"}">Del hogar${unseen?" · "+unseen+" nuevos":""}</button></div>
  ${t==="caducidad"?(urg.length?`<ul class="list grid">${urg.map(itemRow).join("")}</ul>`:'<p class="hint">Nada urgente.</p>'):`
  ${state.inbox.length||state.sent.length?`<ul class="list narrow">
    ${state.inbox.map(n=>`<li class="card note-item${n.seen?"":" unseen"}"><p>${n.seen?"":'<span class="badge-new" style="margin:0 6px 0 0">Nuevo</span>'}${n.kind==="mensaje"?`<b>${esc(person(n.from_user).name)}:</b> `:""}${esc(n.text)}</p><time>${fmt(n.date)}</time>
      ${n.reaction?`<span class="hint" style="margin:0">Has respondido: «${esc(n.reaction)}»</span>`:`<div class="reacts">${(n.kind==="mensaje"?["Sin problema","Mejor no, lo uso yo"]:["Sin problema","Avísame la próxima vez"]).map(r=>`<button class="chip" data-react="${n.id}" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>`}</li>`).join("")}
    ${state.sent.map(m=>`<li class="card note-item"><p><b>Tú a ${esc(person(m.to_user).name)}:</b> ${esc(m.text)}</p><time>${m.reaction?"Respondido · «"+esc(m.reaction)+"»":m.seen?"Visto":"Enviado"}${itemName(m.item_id)?" · "+esc(itemName(m.item_id)):""}</time></li>`).join("")}
  </ul>`:'<p class="hint">Todavía no hay avisos del hogar.</p>'}
  <fieldset style="margin-top:18px"><legend>Avisos de consumo</legend><div class="chips">${[["todos","Todos"],["resumen","Resumen diario"],["ninguno","Ninguno"]].map(([k,l])=>`<button class="chip" data-nm="${k}" aria-pressed="${state.user.notify_mode===k}">${l}</button>`).join("")}</div></fieldset>`}`;
}
function markSeen(){ if(state.inbox.some(n=>!n.seen)) api("/notifications/seen",{method:"POST"}).then(()=>{state.inbox.forEach(n=>n.seen=true);render()}).catch(()=>{}); }

/* ---------- Recetas (T10) ---------- */
function suggestRecipes(){
  const byName=(n)=>state.items.find(i=>norm(i.name)===norm(n)||norm(i.name).startsWith(norm(n)));
  return RECIPES.map(r=>{const have=r.ing.map(byName).filter(Boolean);return {...r,have,missing:r.ing.filter(n=>!byName(n)),soon:have.length?Math.min(...have.map(i=>daysFrom(i.date))):99}})
    .filter(r=>r.have.length>=2||(r.have.length===1&&r.ing.length<=2)).sort((a,b)=>a.soon-b.soon||b.have.length-a.have.length);
}
function vRecetas(){
  const list=suggestRecipes();
  const ing=(it)=>`<li class="ing"><span>${iconOf(it.name)} ${esc(it.name)} ${statusChip(it)}</span>${ownerChip(it.owner)}${it.owner!==ME()&&it.owner!=="comun"?`<button class="mini" data-open="${it.id}">Avisar a ${esc(person(it.owner).name)}</button>`:""}</li>`;
  return `<h1 class="title">Cocina lo que tienes</h1>
  ${list.length?`<ul class="list grid recipes" style="gap:14px">${list.map(r=>`<li class="card recipe"><div class="recipe-hero" aria-hidden="true">${r.icon}</div><div class="recipe-body">
    <div class="eyebrow">${r.soon<=0?"Usa algo que caduca hoy":r.soon===1?"Usa algo que caduca mañana":"Usa "+r.have.length+(r.have.length===1?" alimento":" alimentos")+" de la nevera"} · ${r.min}</div><h2 class="sec" style="margin:0">${esc(r.name)}</h2>
    <ul class="plain">${r.have.map(ing).join("")}</ul>${r.missing.length?`<p class="hint" style="margin:6px 0 0">Te falta: ${r.missing.map(esc).join(", ")}</p>`:""}
  </div></li>`).join("")}</ul>`:`<div class="card empty-card"><p>Con lo que hay ahora no sale ninguna receta.</p><button class="btn btn-secondary" data-goto="anadir">Añadir alimentos</button></div>`}`;
}

/* ---------- Historial (T9) ---------- */
function vHistorial(){
  const f=state.histFilter;
  const list=state.history.filter(h=>f==="todos"||h.action===f);
  const week=iso(addDays(-7)), recent=state.history.filter(h=>!h.annulled&&h.date>=week);
  const used=recent.filter(h=>h.action==="consumido").length,thrown=recent.filter(h=>h.action==="tirado").length;
  return `<div class="narrow"><button class="back" data-goto="inicio">${ICONS.back}Inicio</button>
  <h1 class="title">Historial del hogar</h1>
  <div class="summary"><p>Últimos 7 días en casa</p><div><b>${used}</b><span>consumidos</span></div><div><b>${thrown}</b><span>tirados</span></div></div>
  <div class="chips" role="group" aria-label="Filtrar historial" style="margin-top:14px">${[["todos","Todos"],["consumido","Consumidos"],["tirado","Tirados"]].map(([k,l])=>`<button class="chip" data-hf="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div>
  ${list.length?`<ul class="list">${list.map(h=>`<li class="card hist${h.annulled?" annulled":""}"><span class="thumb" aria-hidden="true">${iconOf(h.name)}</span>
    <span style="min-width:0"><span class="item-name">${esc(h.name)} · ${num(h.qty)} ${h.unit}</span><span class="item-meta">${h.action==="consumido"?"Consumido":"Tirado"} por ${h.by_user===ME()?"ti":esc(person(h.by_user).name)} · ${fmt(h.date)}${h.annulled?" · anulado":""}</span></span>
    ${h.annulled?"":h.by_user===ME()?`<button class="mini" data-undo-h="${h.id}">Deshacer</button>`:`<span class="hint" style="margin:0;font-size:12.5px;max-width:11ch;text-align:right">Solo ${esc(person(h.by_user).name)} puede deshacerlo</span>`}</li>`).join("")}</ul>`:'<p class="hint">Aún no hay movimientos.</p>'}</div>`;
}

/* ---------- Hogar (T1) ---------- */
function vHogar(){
  const h=state.household;
  const hours=h.invite_expires?Math.max(1,Math.round((new Date(h.invite_expires)-Date.now())/3600000)):0;
  return `<div class="narrow"><button class="back" data-goto="inicio">${ICONS.back}Inicio</button>
  <h1 class="title">${esc(h.name)}</h1>
  <h2 class="sec">Quién vive aquí</h2>
  <ul class="card plain">${h.members.map(m=>{const p=person(m.id);return `<li class="member"><span class="av lg" style="background:${p.color}" aria-hidden="true">${esc(m.name[0])}</span><span><b>${esc(m.name)}${m.id===ME()?" (tú)":""}</b><span class="item-meta">${(n=>n+(n===1?" alimento":" alimentos"))(state.items.filter(i=>i.owner===m.id).length)} en la nevera</span></span></li>`}).join("")}</ul>
  <h2 class="sec">Invitar a alguien</h2>
  <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px">
    ${h.invite_code?`<span class="code" id="invite">${esc(h.invite_code)}</span><span class="hint" style="margin:0">Caduca en ${hours} h</span>
    <div class="btn-row"><button class="btn btn-secondary" id="copy-code">Copiar código</button><button class="btn btn-danger" id="revoke">Revocar código</button></div><div id="revoke-confirm"></div>`
    :`<span class="hint" style="margin:0">No hay ningún código activo.</span><button class="btn btn-primary" id="new-code">Generar código</button>`}
  </div>
  <h2 class="sec">Tu cuenta</h2>
  <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px">
    <span>${esc(state.user.name)} · <span class="hint">${esc(state.user.email)}</span></span>
    <div class="btn-row"><button class="btn btn-secondary" id="logout">Cerrar sesión</button><button class="btn btn-danger" id="leave">Salir del hogar</button></div>
  </div>
  <div id="leave-confirm"></div>
  <h2 class="sec">Actualización</h2>
  <div class="card" style="padding:16px">
    <label class="confirm-line" style="margin:0"><input type="checkbox" id="auto-sync" ${state.autoSync?"checked":""}><span>Actualizar la nevera automáticamente cada 15 segundos</span></label>
    <p class="hint">Si lo desactivas, los cambios de los demás aparecen al volver a la app o al cambiar de pantalla.</p>
  </div></div>`;
}

/* ---------- Acciones ---------- */
function retire(it,motivo,qty){
  run(async()=>{
    const r=await api(`/items/${it.id}/retire`,{method:"POST",body:{action:motivo,qty}});
    const ajeno=it.owner!==ME()&&it.owner!=="comun";
    if(state.screen==="detalle"&&r.remaining<=0) state.screen="nevera";
    await refresh();
    toast(`${it.name} ${motivo==="consumido"?"marcado como consumido":"registrado como tirado"}${ajeno?" · avisado "+person(it.owner).name:""}`,
      ()=>run(async()=>{ await api(`/history/${r.history_id}/undo`,{method:"POST"}); await refresh(); toast(`${it.name} ha vuelto a la nevera`); }));
  });
}
function bind(){
  screenEl.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.goto)));
  screenEl.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",(e)=>{if(b.closest(".row")?.dataset.swiped==="1"){e.preventDefault();return}go("detalle",Number(b.dataset.open))}));
  screenEl.querySelectorAll("[data-quick]").forEach(b=>b.addEventListener("click",()=>{const it=state.items.find(i=>i.id===Number(b.dataset.id));if(!it)return;if(it.owner!==ME()&&it.owner!=="comun"){go("detalle",it.id);openRetire(b.dataset.quick);return}retire(it,b.dataset.quick,it.qty)}));
  // Deslizar: solo muestra las opciones (T6); la alternativa visible está en el detalle
  screenEl.querySelectorAll(".row").forEach(row=>{
    const card=row.querySelector(".item");let x0=null,dx=0;
    card.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")return;x0=e.clientX;dx=0;row.classList.add("reveal")});
    card.addEventListener("pointermove",e=>{if(x0==null)return;dx=Math.min(0,e.clientX-x0);if(dx<-8){card.style.transform=`translateX(${Math.max(dx,-168)}px)`}});
    const end=()=>{if(x0==null)return;const open=dx<-60;card.style.transform=open?"translateX(-168px)":"";row.dataset.swiped=open||dx<-8?"1":"";
      row.querySelectorAll(".row-actions button").forEach(b=>b.tabIndex=open?0:-1);row.querySelector(".row-actions").setAttribute("aria-hidden",open?"false":"true");
      x0=null;setTimeout(()=>{if(!open){row.dataset.swiped="";row.classList.remove("reveal")}},open?0:200)};
    card.addEventListener("pointerup",end);card.addEventListener("pointercancel",end);card.addEventListener("pointerleave",end);
  });
  const q=screenEl.querySelector("#q");
  const count=()=>announce(state.lastCount===1?"1 alimento":`${state.lastCount} alimentos`);
  let qTimer;
  if(q) q.addEventListener("input",()=>{state.query=q.value;const pos=q.selectionStart;render();const n=screenEl.querySelector("#q");n.focus();n.setSelectionRange(pos,pos);clearTimeout(qTimer);qTimer=setTimeout(count,700)});
  screenEl.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;render();count()}));
  screenEl.querySelector("[data-clear]")?.addEventListener("click",()=>{state.filter="todos";state.query="";render();screenEl.querySelector('[data-filter="todos"]')?.focus();count()});
  screenEl.querySelectorAll("[data-av]").forEach(b=>b.addEventListener("click",()=>{state.avisosTab=b.dataset.av;render();if(b.dataset.av==="hogar")markSeen()}));
  screenEl.querySelectorAll("[data-nm]").forEach(b=>b.addEventListener("click",()=>run(async()=>{await api("/me",{method:"PATCH",body:{notify_mode:b.dataset.nm}});state.user.notify_mode=b.dataset.nm;render();toast({todos:"Recibirás cada aviso de consumo",resumen:"Recibirás un resumen diario",ninguno:"No recibirás avisos de consumo"}[b.dataset.nm])})));
  screenEl.querySelectorAll("[data-react]").forEach(b=>b.addEventListener("click",()=>run(async()=>{await api(`/notifications/${b.dataset.react}/react`,{method:"POST",body:{reaction:b.dataset.r}});await refresh();toast("Respuesta enviada")})));
  screenEl.querySelectorAll("[data-hf]").forEach(b=>b.addEventListener("click",()=>{state.histFilter=b.dataset.hf;render()}));
  screenEl.querySelectorAll("[data-undo-h]").forEach(b=>b.addEventListener("click",()=>run(async()=>{const h=state.history.find(x=>x.id===Number(b.dataset.undoH));await api(`/history/${h.id}/undo`,{method:"POST"});await refresh();toast(`${h.name} devuelto a la nevera`)})));
  // Detalle
  screenEl.querySelector("#open-retire")?.addEventListener("click",()=>openRetire("consumido"));
  screenEl.querySelector("#open-notify")?.addEventListener("click",openNotify);
  // Código de barras
  screenEl.querySelector("#cam-start")?.addEventListener("click",startCamera);
  screenEl.querySelector("#code-form")?.addEventListener("submit",e=>{e.preventDefault();lookupCode(screenEl.querySelector("#c-code").value.replace(/\D/g,""))});
  // Ticket
  screenEl.querySelector("#tk-file")?.addEventListener("change",e=>{const f=e.target.files[0];if(f)readTicket(f)});
  screenEl.querySelector("#tk-parse")?.addEventListener("click",()=>{ticketLines=parseTicket(screenEl.querySelector("#tk-text").value);render()});
  screenEl.querySelector("#tk-back")?.addEventListener("click",()=>{ticketLines=null;render()});
  screenEl.querySelector("#tk-save")?.addEventListener("click",()=>{
    const list=[];ticketLines.forEach((l,i)=>{const on=screenEl.querySelector("#tk"+i).checked,name=screenEl.querySelector("#tkn"+i).value.trim();if(on&&name)list.push({name,qty:1,unit:"ud",date:iso(addDays(estimateFor(name)||7)),dtype:"estimada"})});
    if(!list.length){toast("Marca al menos un alimento con nombre");return}
    run(async()=>{await api("/items/batch",{method:"POST",body:{items:list}});ticketLines=null;await refresh();go("nevera");toast(`${list.length} alimentos añadidos · ${list.length} con fecha estimada`)});
  });
  // Hogar
  screenEl.querySelector("#copy-code")?.addEventListener("click",()=>{const code=state.household.invite_code;navigator.clipboard?.writeText(code).then(()=>toast("Código copiado")).catch(()=>{const r=document.createRange();r.selectNodeContents(screenEl.querySelector("#invite"));getSelection().removeAllRanges();getSelection().addRange(r);toast("Código seleccionado: cópialo")})});
  // 3.3.4: revocar pide confirmación
  screenEl.querySelector("#revoke")?.addEventListener("click",()=>{const s=screenEl.querySelector("#revoke-confirm");s.innerHTML=`<div class="msg msg-warn" style="flex-direction:column;align-items:stretch"><span>Quien tenga el código ya no podrá unirse. ¿Revocarlo?</span><div class="btn-row"><button class="btn btn-secondary" id="revoke-no">Cancelar</button><button class="btn btn-danger" id="revoke-yes">Revocar código</button></div></div>`;
    s.querySelector("#revoke-no").addEventListener("click",()=>{s.innerHTML="";screenEl.querySelector("#revoke").focus()});
    s.querySelector("#revoke-yes").addEventListener("click",()=>run(async()=>{state.household=await api("/households/invite",{method:"DELETE"});render();screenEl.querySelector("#new-code")?.focus();toast("Código revocado")}));
    s.querySelector("#revoke-no").focus();});
  screenEl.querySelector("#auto-sync")?.addEventListener("change",e=>{state.autoSync=e.target.checked;store.set("ecopantry-sync",state.autoSync?null:"off");announce(state.autoSync?"Actualización automática activada":"Actualización automática desactivada")});
  screenEl.querySelector("#new-code")?.addEventListener("click",()=>run(async()=>{state.household=await api("/households/invite",{method:"POST"});render();toast("Código nuevo generado")}));
  screenEl.querySelector("#logout")?.addEventListener("click",()=>{logout();toast("Sesión cerrada")});
  screenEl.querySelector("#leave")?.addEventListener("click",()=>{const s=screenEl.querySelector("#leave-confirm");s.innerHTML=`<div class="card panel"><p style="margin:0">Dejarás de ver la nevera de ${esc(state.household.name)}. Tus alimentos se quedan en el hogar.</p><div class="btn-row"><button class="btn btn-secondary" id="leave-no">Cancelar</button><button class="btn btn-danger" id="leave-yes">Salir del hogar</button></div></div>`;
    s.querySelector("#leave-no").addEventListener("click",()=>{s.innerHTML="";screenEl.querySelector("#leave").focus()});
    s.querySelector("#leave-no").focus();
    s.querySelector("#leave-yes").addEventListener("click",()=>run(async()=>{await api("/households/leave",{method:"POST"});state.household=null;state.screen="inicio";await refresh();toast("Has salido del hogar")}));});
  // Cuenta
  const af=screenEl.querySelector("#auth-form");
  af?.addEventListener("submit",e=>{e.preventDefault();const reg=state.authMode==="register";
    const body={email:screenEl.querySelector("#a-email").value,password:screenEl.querySelector("#a-pass").value};if(reg)body.name=screenEl.querySelector("#a-name").value;
    const err=screenEl.querySelector("#auth-err");
    run(async()=>{try{const r=await api(reg?"/auth/register":"/auth/login",{method:"POST",body});state.token=r.token;store.set("ecopantry-token",r.token);await refresh()}catch(x){err.innerHTML=`<div class="msg msg-error" role="alert">${ICONS.error}<span>${esc(x.message)}</span></div>`}})});
  screenEl.querySelector("#auth-switch")?.addEventListener("click",()=>{state.authMode=state.authMode==="login"?"register":"login";render()});
  // 3.3.1: el error se muestra junto al campo que falla y el foco va a él
  const fieldError=(input,box,msg)=>{const el=screenEl.querySelector(input),b=screenEl.querySelector(box);b.innerHTML=`<div class="msg msg-error" id="${b.id}-m">${ICONS.error}<span>${esc(msg)}</span></div>`;el.setAttribute("aria-invalid","true");el.setAttribute("aria-describedby",el.getAttribute("aria-describedby").split(" ")[0]+" "+b.id+"-m");el.focus()};
  screenEl.querySelector("#join-form")?.addEventListener("submit",e=>{e.preventDefault();const code=screenEl.querySelector("#j-code").value.trim();
    if(!code){fieldError("#j-code","#j-err","Escribe el código de invitación.");return}
    run(async()=>{try{state.household=await api("/households/join",{method:"POST",body:{code}});await refresh();toast(`Te has unido a ${state.household.name}`)}catch(x){fieldError("#j-code","#j-err",x.message+" Pide un código nuevo a quien creó el hogar si ha caducado.")}})});
  screenEl.querySelector("#create-form")?.addEventListener("submit",e=>{e.preventDefault();const name=screenEl.querySelector("#h-name").value.trim();
    if(!name){fieldError("#h-name","#h-err","Escribe un nombre para el hogar.");return}
    run(async()=>{try{state.household=await api("/households",{method:"POST",body:{name}});await refresh();go("hogar");toast("Hogar creado. Comparte el código con quien vive contigo.")}catch(x){fieldError("#h-name","#h-err",x.message)}})});
  bindForm();
}
function openRetire(motivo){
  const it=state.items.find(i=>i.id===state.param);if(!it)return;
  const slot=screenEl.querySelector("#panel-slot");slot.innerHTML=retirePanel(it);
  slot.querySelector(`input[value="${motivo}"]`).checked=true;
  const rq=slot.querySelector("#rq");
  slot.querySelectorAll("[data-step]").forEach(b=>b.addEventListener("click",()=>{rq.value=Math.min(it.qty,Math.max(1,(Number(rq.value)||1)+Number(b.dataset.step)))}));
  slot.querySelector("#rt-cancel").addEventListener("click",()=>{slot.innerHTML="";screenEl.querySelector("#open-retire").focus()});
  slot.querySelector("#rt-ok").addEventListener("click",()=>{const m=slot.querySelector('input[name="motivo"]:checked').value;let n=rq?Math.round(Number(rq.value)):it.qty;
    if(!(n>=1&&n<=it.qty)){slot.querySelector("#rq-err").innerHTML=`<div class="msg msg-error" id="rq-m">${ICONS.error}<span>La cantidad tiene que estar entre 1 y ${it.qty}.</span></div>`;rq.setAttribute("aria-invalid","true");rq.setAttribute("aria-describedby","rq-h rq-m");rq.focus();return}retire(it,m,n)});
  slot.querySelector('input[name="motivo"]:checked').focus();
}
function openNotify(){
  const it=state.items.find(i=>i.id===state.param);if(!it)return;
  const slot=screenEl.querySelector("#panel-slot");slot.innerHTML=notifyPanel(it);
  slot.querySelector("#nt-cancel").addEventListener("click",()=>{slot.innerHTML="";screenEl.querySelector("#open-notify")?.focus()});
  slot.querySelector("#nt-send").addEventListener("click",()=>{const ta=slot.querySelector("#nt-text"),text=ta.value.trim();if(!text){slot.querySelector("#nt-err").innerHTML=`<div class="msg msg-error" id="nt-m">${ICONS.error}<span>Escribe un mensaje antes de enviarlo.</span></div>`;ta.setAttribute("aria-invalid","true");ta.setAttribute("aria-describedby","nt-h nt-m");ta.focus();return}
    run(async()=>{await api(`/items/${it.id}/notify`,{method:"POST",body:{text}});slot.innerHTML="";await refresh();toast(`Aviso enviado a ${person(it.owner).name}`)})});
  slot.querySelector("#nt-text").focus();
}
function bindForm(){
  const form=screenEl.querySelector("#food-form");if(!form)return;
  const rerender=(focusSel)=>{const a=document.activeElement?.id;render();const sel=focusSel||(a?"#"+CSS.escape(a):null);const el=sel&&screenEl.querySelector(sel);if(el){el.focus();if(el.setSelectionRange&&el.type!=="date"&&el.type!=="radio"&&el.type!=="checkbox"){const l=el.value.length;try{el.setSelectionRange(l,l)}catch(e){}}}};
  const name=form.querySelector("#f-name");
  name.addEventListener("input",()=>{F.name=name.value});
  name.addEventListener("change",()=>{F.name=name.value;touched.name=true;rerender("#f-name")});
  name.addEventListener("blur",()=>{if(!touched.name&&F.name){touched.name=true}});
  form.querySelectorAll('input[name="owner"]').forEach(r=>r.addEventListener("change",()=>{F.owner=r.value}));
  const qty=form.querySelector("#f-qty");
  qty.addEventListener("input",()=>{F.qty=qty.value});
  // Si el foco va a un botón (p. ej. Guardar), no repintar: se perdería ese clic
  qty.addEventListener("blur",e=>{touched.qty=true;if(e.relatedTarget&&e.relatedTarget.closest("button"))return;rerender()});
  form.querySelectorAll("[data-qstep]").forEach(b=>b.addEventListener("click",()=>{const step=["g","ml"].includes(F.unit)?50:["kg","l"].includes(F.unit)?0.5:1;let v=(Number(String(F.qty).replace(",","."))||0)+step*Number(b.dataset.qstep);v=Math.max(step,Math.round(v*10)/10);F.qty=String(v);touched.qty=true;rerender('[data-qstep="'+b.dataset.qstep+'"]')}));
  form.querySelector("#f-unit").addEventListener("change",e=>{F.unit=e.target.value;if(["g","ml"].includes(F.unit)&&Number(F.qty)<10)F.qty="100";if(["ud","paquete"].includes(F.unit)&&Number(F.qty)>99)F.qty="1";rerender("#f-unit")});
  form.querySelectorAll('input[name="hasDate"]').forEach(r=>r.addEventListener("change",()=>{F.hasDate=r.value;touched.hasDate=true;touched.date=false;touched.dtype=false;hideToast();rerender('input[name="hasDate"][value="'+r.value+'"]')}));
  form.querySelectorAll('input[name="dtype"]').forEach(r=>r.addEventListener("change",()=>{F.dtype=r.value;touched.dtype=true;rerender('input[name="dtype"][value="'+r.value+'"]')}));
  const date=form.querySelector("#f-date");
  date?.addEventListener("change",()=>{F.date=date.value;F.confirmPast=false;touched.date=true;rerender("#f-date")});
  form.querySelector("#f-past")?.addEventListener("change",e=>{F.confirmPast=e.target.checked;rerender("#f-past")});
  form.querySelectorAll("[data-short]").forEach(b=>b.addEventListener("click",()=>{const n=Number(b.dataset.short);F.shortcut=n||null;touched.date=true;rerender('[data-short="'+b.dataset.short+'"]')}));
  screenEl.querySelector("#discard")?.addEventListener("click",()=>{F=blankForm();state.draft=null;saveDraft();errors={};touched={};state.param="keep";render();toast("Borrador descartado")});
  form.addEventListener("submit",e=>{e.preventDefault();F.name=name.value;submitForm()});
}

/* ---------- Arranque y sincronización ---------- */
render();
refresh();
setInterval(()=>{ if(state.autoSync&&state.token&&state.household&&document.visibilityState==="visible") refresh({silent:true}); },15000);
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"&&state.token) refresh({silent:true}); });
setTimeout(()=>{const sp=document.getElementById("splash");sp.classList.add("out");setTimeout(()=>sp.remove(),400)},matchMedia("(prefers-reduced-motion: reduce)").matches?500:1300);
})();
