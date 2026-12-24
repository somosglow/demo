/* De dónde viene la visita (reel, comentario, anuncio). Va aquí y no en el HTML porque la política de seguridad bloquea scripts dentro de la página. */
(function(){try{var q=new URLSearchParams(location.search);if(q.get('utm_source')||q.get('utm_medium')||q.get('utm_content')){localStorage.setItem('glowFuente',JSON.stringify({source:q.get('utm_source')||'',medium:q.get('utm_medium')||'',content:q.get('utm_content')||'',campaign:q.get('utm_campaign')||'',fecha:new Date().toISOString().slice(0,10)}))}}catch(e){}})();
/* Glow · página principal. Todo el código de la página vive aquí (sin JavaScript en el HTML) para poder usar
   una política de seguridad estricta (Content-Security-Policy: script-src 'self'). */
/* Seguridad (clickjacking): la página no se deja mostrar dentro de otra. */
if (window.top !== window.self) { try { window.top.location.replace(window.self.location.href); } catch (e) { document.documentElement.style.display = 'none'; } }
window.GLOW_CRM = "https://script.google.com/macros/s/AKfycbw53Kj6yjSGP7bxH1mQsHP_DSMHkise9vzxW_GFCITxDwkmiIdaWBCOIVE7i9s49AI/exec";

let FREQ="Mensual";window.PLAN="";
function tab(id){document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("on",p.id===id));document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.t===id));document.getElementById("tabs").scrollIntoView({behavior:"smooth",block:"start"})}
document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>tab(b.dataset.t));
function elegir(p){window.PLAN=p+" · "+FREQ;document.getElementById("planName").textContent=window.PLAN;document.getElementById("planpick").classList.add("set");tab("pn3")}

document.querySelectorAll(".comp-sel button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".comp-sel button").forEach(x=>x.classList.toggle("on",x===b));document.querySelector(".comp-t").dataset.p=b.dataset.cp});document.querySelectorAll(".vertodo").forEach((a,i)=>a.addEventListener("click",()=>{const b=document.querySelector('.comp-sel [data-cp="'+(i+1)+'"]');b&&b.click()}))

document.querySelectorAll(".tog button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tog button").forEach(x=>x.classList.toggle("on",x===b));const k=b.dataset.p;FREQ=k==="a"?"Anual":"Mensual";document.querySelectorAll("#planes [data-m]").forEach(e=>e.textContent=e.dataset[k])})

const ENDPOINT="https://formsubmit.co/ajax/somosglowapp@gmail.com";
const CRM="https://script.google.com/macros/s/AKfycbw53Kj6yjSGP7bxH1mQsHP_DSMHkise9vzxW_GFCITxDwkmiIdaWBCOIVE7i9s49AI/exec";
const WA_GLOW="50760029723";// WhatsApp de Glow (Wander) con 507, respaldo si falla el envío// URL del Apps Script de Glow Ventas (se llena al instalarlo)
const TZ="America/Panama";
const HORAS=["09:00","09:30","10:00","10:30","11:00","11:30","14:00","14:30","15:00","15:30","16:00","16:30","17:00","17:30"];
const DIAS=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"],MESES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const $=id=>document.getElementById(id);
let sel={dia:null,hora:null,tipo:"",modo:""};

for(let i=0;i<18;i++){const s=document.createElement("i");s.className="spark";s.style.left=Math.random()*100+"vw";s.style.top=(40+Math.random()*60)+"vh";s.style.animationDuration=(5+Math.random()*6)+"s";s.style.animationDelay=(-Math.random()*8)+"s";document.body.appendChild(s)}

function ahoraPanama(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());const g=t=>p.find(x=>x.type===t).value;return{fecha:`${g("year")}-${g("month")}-${g("day")}`,min:(+g("hour")%24)*60+ +g("minute")}}
function h12(h){const[a,b]=h.split(":").map(Number);return`${a%12||12}:${String(b).padStart(2,"0")} ${a<12?"AM":"PM"}`}
function fechaLarga(d){const[y,m,dd]=d.split("-").map(Number);const dt=new Date(Date.UTC(y,m-1,dd,12));return`${["domingo","lunes","martes","miércoles","jueves","viernes","sábado"][dt.getUTCDay()]} ${dd} de ${["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][m-1]}`}

const hoy=ahoraPanama();
(function dias(){const[y,m,d]=hoy.fecha.split("-").map(Number);const base=Date.UTC(y,m-1,d,12);let n=0;for(let i=0;n<14&&i<21;i++){const dt=new Date(base+i*864e5);if(dt.getUTCDay()===0)continue;const iso=dt.toISOString().slice(0,10);if(i===0&&hoy.min>=17*60)continue;n++;const b=document.createElement("button");b.className="day";b.type="button";b.innerHTML=`<small>${i===0?"Hoy":i===1?"Mañana":DIAS[dt.getUTCDay()]}</small><strong>${dt.getUTCDate()}</strong><small>${MESES[dt.getUTCMonth()]}</small>`;b.onclick=()=>{document.querySelectorAll(".day").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");sel.dia=iso;sel.hora=null;$("next1").disabled=true;slots()};$("days").appendChild(b)}})();

function slots(){const box=$("slots");box.innerHTML="";let libres=0;HORAS.forEach((h,i)=>{const[a,b]=h.split(":").map(Number);const pasada=sel.dia===hoy.fecha&&a*60+b<=hoy.min+90;const sab=new Date(sel.dia+"T12:00:00Z").getUTCDay()===6&&a>=14;if(sab)return;const el=document.createElement("button");el.type="button";el.className="slot";el.textContent=h12(h);el.style.animationDelay=i*.03+"s";el.disabled=pasada;if(!pasada)libres++;el.onclick=()=>{document.querySelectorAll(".slot").forEach(x=>x.classList.remove("sel"));el.classList.add("sel");sel.hora=h;$("next1").disabled=false};box.appendChild(el)});if(!libres)box.innerHTML='<p class="empty">Ya no quedan horas este día. Elige otro 👆</p>'}

function paso(n){["s1","s2","s3"].forEach((s,i)=>$(s).classList.toggle("on",i===n-1));["p1","p2","p3"].forEach((p,i)=>$(p).classList.toggle("on",i<n));$("card").scrollIntoView({behavior:"smooth",block:"start"})}
$("next1").onclick=()=>{$("resume").textContent=`📅 ${fechaLarga(sel.dia)} · ${h12(sel.hora)}`;paso(2)};
$("back").onclick=()=>paso(1);
function chips(id,key){$(id).querySelectorAll(".chip").forEach(c=>c.onclick=()=>{$(id).querySelectorAll(".chip").forEach(x=>x.classList.remove("sel"));c.classList.add("sel");sel[key]=c.textContent;$("err").textContent=""})}
chips("tipo","tipo");chips("modo","modo");
["nombre","negocio","zona","tel"].forEach(id=>$(id).addEventListener("input",()=>$("err").textContent=""));

const q=new URLSearchParams(location.search);if(q.get("negocio"))$("negocio").value=q.get("negocio").slice(0,80);

$("send").onclick=async()=>{
  const v={nombre:$("nombre").value.trim(),negocio:$("negocio").value.trim(),zona:$("zona").value.trim(),tel:$("tel").value.replace(/[^\d+]/g,""),equipo:$("equipo").value,email:$("email").value.trim()};
  if(!v.nombre)return $("err").textContent="Escribe tu nombre.";
  if(!v.negocio)return $("err").textContent="Escribe el nombre de tu negocio.";
  if(!sel.tipo)return $("err").textContent="Elige el tipo de negocio.";
  if(!v.zona)return $("err").textContent="Dinos en qué zona estás.";
  if(v.tel.replace(/\D/g,"").length<7)return $("err").textContent="Escribe un WhatsApp válido.";
  if(!sel.modo)return $("err").textContent="Elige cómo prefieres la demo.";
  if(v.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email))return $("err").textContent="Revisa tu correo.";
  if(!$("acepta").checked)return $("err").textContent="Marca la casilla para poder confirmarte la demo.";
  const btn=$("send");btn.disabled=true;btn.textContent="Agendando…";
  const datos={_subject:`🗓️ Nueva demo Glow: ${v.negocio} — ${fechaLarga(sel.dia)} ${h12(sel.hora)}`,_template:"table",_captcha:"false",Fecha:fechaLarga(sel.dia),Hora:h12(sel.hora),"Fecha ISO":`${sel.dia} ${sel.hora} (Panamá)`,Nombre:v.nombre,Negocio:v.negocio,Tipo:sel.tipo,Zona:v.zona,WhatsApp:v.tel,Correo:v.email||"—","Cómo":sel.modo,Equipo:v.equipo||"—",Origen:q.get("o")||"directo",Plan:window.PLAN||"Por definir"};
  const lead={action:"nuevo",origen:q.get("o")||"directo",nombre:v.nombre,negocio:v.negocio,tipo:sel.tipo,zona:v.zona,whatsapp:v.tel,modo:sel.modo,equipo:v.equipo,email:v.email,acepta:true,fecha:sel.dia,hora:sel.hora,notas:window.PLAN?"Plan elegido: "+window.PLAN:""};
  const aCRM=CRM?fetch(CRM,{method:"POST",body:JSON.stringify(lead)}).then(r=>r.json()).then(j=>j.ok===true).catch(()=>false):Promise.resolve(false);
  const aMail=fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(datos)}).then(async r=>{const j=await r.json().catch(()=>({}));return r.ok&&String(j.success)==="true"}).catch(()=>false);
  try{const[okC,okM]=await Promise.all([aCRM,aMail]);if(!okC&&!okM)throw 0;
    $("okName").textContent=v.nombre.split(" ")[0];$("okText").textContent=`Tu demo de ${v.negocio} quedó para el ${fechaLarga(sel.dia)} a las ${h12(sel.hora)} (${sel.modo.toLowerCase()}).`;
    const[y,m,d]=sel.dia.split("-");const[hh,mm]=sel.hora.split(":").map(Number);const pad=n=>String(n).padStart(2,"0");const ini=`${y}${m}${d}T${pad(hh+5)}${pad(mm)}00Z`;const fm=hh*60+mm+20;const fin=`${y}${m}${d}T${pad(Math.floor(fm/60)+5)}${pad(fm%60)}00Z`;
    $("gcal").href=`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Demo de Glow · "+v.negocio)}&dates=${ini}/${fin}&details=${encodeURIComponent("Demo de tu app de citas Glow ("+sel.modo+"). El equipo te escribe por WhatsApp.")}`;
    $("pres").href=`presentacion/?negocio=${encodeURIComponent(v.negocio)}&nombre=${encodeURIComponent(v.nombre)}&tipo=${encodeURIComponent(sel.tipo)}&zona=${encodeURIComponent(v.zona)}&equipo=${encodeURIComponent(v.equipo||"")}&fecha=${sel.dia}&hora=${sel.hora}&modo=${encodeURIComponent(sel.modo)}`;
    $("papp").href=`app/?negocio=${encodeURIComponent(v.negocio)}&tipo=${encodeURIComponent(sel.tipo)}&zona=${encodeURIComponent(v.zona)}`;
    paso(3);confeti();
  }catch(e){btn.disabled=false;btn.textContent="Agendar mi demo gratis ✨";
    const t=`Hola Glow 👋 Quiero mi demo gratis.\nNombre: ${v.nombre}\nNegocio: ${v.negocio} (${sel.tipo})\nZona: ${v.zona}\nWhatsApp: ${v.tel}\nDía: ${sel.dia} ${sel.hora}\nCómo: ${sel.modo}`;
    $("err").innerHTML=WA_GLOW?`No pudimos guardar tu solicitud automáticamente. <a style="color:#FFB547;font-weight:600" href="https://wa.me/${WA_GLOW}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Toca aquí para enviárnosla por WhatsApp 👉</a>`:"No se pudo enviar. Intenta otra vez o escríbenos por Instagram a @glowapp.oficial."}
};

function confeti(){const c=$("conf"),x=c.getContext("2d");c.width=innerWidth;c.height=innerHeight;const cols=["#FFB547","#FF7A59","#4DD98C","#ffffff"];const P=Array.from({length:140},()=>({x:innerWidth/2,y:innerHeight/3,vx:(Math.random()-.5)*14,vy:Math.random()*-12-4,s:4+Math.random()*6,c:cols[Math.random()*4|0],r:Math.random()*6}));let t=0;(function f(){x.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.r+=.1;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6);x.restore()});if(++t<150)requestAnimationFrame(f);else x.clearRect(0,0,c.width,c.height)})()}

(()=>{
const $=id=>document.getElementById(id);
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const qs=new URLSearchParams(location.search);
/* oficios del recorrido: palabra, nombre de ejemplo, servicios, color del celular y tono del fondo */
const OF={
 barberia:["barbería","Barbería El Tigre","Tu corte,|a tu hora.","Corte gratis","#FF7A59","#3A1512",[["Corte clásico","30 min","$12"],["Fade","40 min","$15"],["Barba","20 min","$8"],["Corte y barba","1 h","$22"]]],
 dental:["clínica dental","Clínica Sonrisa","Tu sonrisa,|con cita.","Limpieza gratis","#37A7D9","#0D2B3A",[["Evaluación","30 min","$25"],["Limpieza","45 min","$45"],["Resina","1 h","$60"],["Blanqueamiento","1 h","$150"]]],
 unas:["salón de uñas","Nails by Sofi","Uñas perfectas,|sin esperar.","Manicure gratis","#E8447A","#3B1023",[["Manicure","40 min","$15"],["Semipermanente","1 h","$25"],["Acrílicas","2 h","$45"],["Pedicure spa","1 h","$25"]]],
 cafeteria:["cafetería","Café Central","Cada café|suma.","Café gratis","#E4633B","#34190E",[["Espresso","Caliente","$2"],["Capuchino","Caliente","$3.50"],["Latte","Frío o caliente","$3.75"],["Croissant","Del día","$2.50"]]],
 spa:["spa","Oasis Spa","Tu momento|de calma.","Masaje gratis","#7FA58A","#1B2A21",[["Relajante","1 h","$55"],["Descontracturante","1 h","$65"],["Piedras calientes","1 h 15 min","$75"],["Facial","50 min","$50"]]],
 mascotas:["spa canino","Patitas","Guapo y|sin estrés.","Baño gratis","#F2783C","#3A1F0C",[["Baño pequeño","45 min","$15"],["Baño grande","1 h 15 min","$25"],["Baño y corte","1 h 30 min","$25"],["Corte de uñas","15 min","$5"]]],
 salon:["salón","Salón Aurora","Tu estilo,|a tu hora.","Blower gratis","#C98A3C","#33220D",[["Corte","45 min","$25"],["Tinte","2 h","$60"],["Keratina","2 h 30 min","$90"],["Blower","45 min","$20"]]],
 autolavado:["autolavado","Brillo Car Wash","Tu auto limpio,|sin fila.","Lavado gratis","#2F8FE0","#0C2440",[["Sencillo","30 min","$7"],["Con aspirado","45 min","$10"],["Camioneta","50 min","$12"],["Encerado","1 h 30 min","$35"]]]
};
const V=$("viaje"),pal=$("pal"),vivo=$("vivo");let act="barberia",color="",E=null,t=0,tocado=false,av=0;
const nombre=()=>vivo.value.trim().slice(0,24);
const datos=()=>{const o=OF[act];return{tipo:act,n:nombre()||o[1],lema:o[2],premio:o[3],c:color||o[4],sv:o[6],titulo:act==="cafeteria"?"Menú":"Servicios"}};
function poner(k,mano){if(!OF[k])return;act=k;const o=OF[k];
  V.style.setProperty("--fondo",o[5]);[...$("ofs").children].forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));
  if(pal.textContent!==o[0]){if(RM)pal.textContent=o[0];else{pal.classList.add("sale");setTimeout(()=>{pal.textContent=o[0];pal.classList.remove("sale");pal.classList.add("entra");void pal.offsetWidth;pal.classList.remove("entra")},190)}}
  $("escimg").src=`plataforma/img/3d/${k}.webp`;$("mki").src=`plataforma/img/3d/${k}.webp`;$("mkn").textContent=nombre()||"Tu negocio";plano();$("crear1").href=`plataforma/?nube=1&tipo=${k}#/crear`;E&&E.pon(datos());
  if(mano){tocado=true;clearInterval(t)}}
Object.entries(OF).forEach(([k,o])=>{const b=document.createElement("button");b.type="button";b.dataset.k=k;b.setAttribute("aria-pressed",k===act);b.setAttribute("aria-label",o[0]);b.innerHTML=`<img src="plataforma/img/3d/${k}.webp" width="64" height="64" alt="">`;b.onclick=()=>poner(k,true);$("ofs").append(b)});
/* nombre y color en vivo dentro del celular 3D */
function ponerNombre(){const n=nombre(),neg=$("negocio");if(neg&&n&&!neg.dataset.tocado)neg.value=n;const d=datos();$("mkn").textContent=n||"Tu negocio";plano();E&&E.pon({n:d.n})}
/* el oficio se adivina por el nombre: «Barbería Don Beto» se ve como barbería */
const porNombre=n=>(["barberia:barber|fade","unas:nail|u[ñn]a","dental:dent|sonrisa|odont","cafeteria:caf[eé]|coffee","mascotas:mascota|pet\\b|patit|canin|perr","autolavado:car ?wash|autolav|lavado","spa:\\bspa\\b|masaje","salon:sal[oó]n|beauty|peluquer|hair"].find(x=>new RegExp(x.split(":")[1],"i").test(n))||"").split(":")[0];
const ini=(qs.get("negocio")||"").slice(0,24);if(ini)vivo.value=ini;const adiv=!qs.get("tipo")&&porNombre(ini);if(adiv){act=adiv;tocado=true}
vivo.addEventListener("input",()=>{tocado=true;clearInterval(t);const k=porNombre(nombre());if(k&&k!==act)poner(k);ponerNombre()});
$("negocio")&&$("negocio").addEventListener("input",e=>e.target.dataset.tocado=1);
document.querySelectorAll(".sw button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".sw button").forEach(x=>x.setAttribute("aria-pressed",x===b));color=b.dataset.c;plano();E&&E.pon({c:color})});
/* celular plano: para computadoras y celulares sin 3D, así nadie ve solo el objeto suelto */
let F=null;const sin3D=()=>{if(F)return;F=document.createElement("div");F.className="cel";$("esc").appendChild(F);$("esc").classList.add("listo");plano()};
const e_=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function plano(){if(!F)return;const d=datos(),n=e_(d.n),q=[
 ()=>`<h4>${e_(d.titulo)}</h4>${d.sv.map(s=>`<div class="c-s"><span><b>${s[0]}</b><i>${s[1]}</i></span><b>${s[2]}</b></div>`).join("")}<div class="c-b">Reservar</div>`,
 ()=>`<h4>Elige tu hora</h4><div class="c-d"><b>Jue 7</b><i>Vie 8</i><i>Sáb 9</i></div><div class="c-h">${["9:00","9:45","10:30","11:15","2:00","2:45","3:30","4:15"].map((h,i)=>`<span class="${i===4?"on":""}">${h}</span>`).join("")}</div><div class="c-b">Confirmar 2:00</div>`,
 ()=>`<h4>WhatsApp</h4><div class="c-m">Hola, Ana. Tu cita en ${n} es mañana a las 2:00 p. m. ¿Vienes?</div><div class="c-m yo">Sí, ahí estaré</div><div class="c-m">Confirmada. Te esperamos.</div>`,
 ()=>`<h4>Tu tarjeta</h4><div class="c-t">${Array.from({length:10},(_,i)=>`<span class="${i<7?"on":""}"></span>`).join("")}</div><p>7 de 10 sellos<br><b>${e_(d.premio)}</b> al completarla</p>`,
 ()=>`<h4>Tu día</h4>${[["9:00","Ana",0],["10:30","Luis",1],["2:00","Marta",2],["3:30","Pedro",3]].map(([h,p,i])=>`<div class="c-s"><span><b>${h} · ${p}</b><i>${d.sv[i%d.sv.length][0]}</i></span><b>${d.sv[i%d.sv.length][2]}</b></div>`).join("")}`];
 const k=act+n+d.c+av;if(F.dataset.k===k)return;F.dataset.k=k;F.style.setProperty("--c",d.c);F.innerHTML=`<div class="c-c"><b>${n}</b><img src="plataforma/img/3d/${act}.webp" width="74" height="74" alt=""></div><div class="c-q">${q[act==="cafeteria"?[0,0,3,3,3][av]||0:Math.min(av,4)]()}</div>`}
/* el celular cuenta la historia con el scroll */
const P=[...document.querySelectorAll(".v-p")];let ped=false;
function medir(){ped=false;const m=innerHeight*(innerWidth<900?.74:.55);let a=0;P.forEach((p,i)=>{const r=p.getBoundingClientRect();if(r.top<m)a=i;p.classList.toggle("on",r.top<innerHeight*.86&&r.bottom>innerHeight*.12)});if(a!==av){av=a;plano();E&&E.avance(a)}}
addEventListener("scroll",()=>{if(!ped){ped=true;requestAnimationFrame(medir)}},{passive:true});addEventListener("resize",medir);
/* filas de oficios que se mueven con el scroll */
const filas=[...document.querySelectorAll(".gal-f")];if(!RM)addEventListener("scroll",()=>{const r=$("gal").getBoundingClientRect();if(r.bottom<-200||r.top>innerHeight+200)return;const q=(innerHeight-r.top)/(innerHeight+r.height);filas.forEach((f,i)=>{const m=Math.max(0,f.scrollWidth-f.parentElement.clientWidth);f.style.transform=`translate3d(${-m*Math.max(0,Math.min(1,i?1-q:q))}px,0,0)`})},{passive:true});
/* las secciones entran al llegar */
if(!RM&&"IntersectionObserver"in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("ya");io.unobserve(e.target)}}),{rootMargin:"0px 0px -8% 0px"});document.querySelectorAll(".sec>h2,.sec>.sub2,.pains>div,.feats>article,.flow>div,.safe li,.plan,.extras").forEach(e=>{e.classList.add("lle");io.observe(e)})}
if(Date.now()>=Date.parse("2027-01-01T00:00:00-05:00"))$("arranque").remove();
poner(OF[qs.get("tipo")]?qs.get("tipo"):act);medir();
if(!RM)t=setInterval(()=>{if(tocado||document.hidden||scrollY>innerHeight*.5)return;const k=Object.keys(OF);poner(k[(k.indexOf(act)+1)%k.length])},4200);
const cargar=()=>import("./plataforma/vendor/escena3d.mjs").then(async M=>{if(!M.puede3D()){sin3D();return}try{await Promise.all([document.fonts.load("700 20px Poppins"),document.fonts.load('600 20px "Hanken Grotesk"')])}catch(e){}$("esc").addEventListener("glow:lento",()=>{$("esc").classList.remove("listo");E&&E.destruir();E=null;sin3D()},{once:true});E=M.escenario($("esc"),datos());E.avance(av);$("esc").classList.add("listo")}).catch(e=>{console.warn("3d",e.message);sin3D()});
(window.requestIdleCallback||(f=>setTimeout(f,300)))(cargar,{timeout:1500});

/* calculadora de equipo */
const rg=$("cuantos"),ppl=$("ppl"),EM=["barberia","salon","unas","spa","mascotas"];
function calc(){const n=+rg.value;$("cN").textContent=n;const P=n===1?["Personal",25]:n<=5?["Básico",49]:n<=12?["Pro",79]:["Business",119],Q=n<=12?["Pro",79]:["Business",119];$("cE").textContent=P[0]+" · $"+P[1];$("cPr").textContent=Q[0]+" · $"+Q[1];$("cY").textContent="$"+P[1]*10;$("cY").nextElementSibling.textContent="al año, con 2 meses gratis";document.querySelectorAll(".cP").forEach(e=>e.textContent=n===1?"1 persona":n+" personas");
  while(ppl.children.length<n){const i=document.createElement("i");i.innerHTML=`<img src="plataforma/img/3d/${EM[ppl.children.length%EM.length]}.webp" width="44" height="44" alt="">`;ppl.appendChild(i)}
  while(ppl.children.length>n)ppl.lastChild.remove()}
rg.addEventListener("input",calc);calc();
/* barra superior */
/* la barra toma el color del oficio elegido mientras pasa por la portada */
const top=$("top"),tinte=()=>{top.classList.toggle("sc",scrollY>10);const c=V.getBoundingClientRect().bottom>70?getComputedStyle(V).getPropertyValue("--fondo").trim():"";if(top.dataset.c!==c){top.dataset.c=c;c?top.style.setProperty("--tb",c):top.style.removeProperty("--tb")}};addEventListener("scroll",tinte,{passive:true});new MutationObserver(tinte).observe(V,{attributes:true,attributeFilter:["style"]});tinte();
const links=[...document.querySelectorAll(".top nav a")];
new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle("on",a.dataset.s===e.target.id))}),{rootMargin:"-45% 0px -50% 0px"}).observe($("como"));
["pn2","pn3"].forEach(id=>new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle("on",a.dataset.s===id))}),{rootMargin:"-45% 0px -50% 0px"}).observe($(id)));
/* tab() ahora desplaza a la sección */
window.tab=id=>{const el=$(id);if(el)el.scrollIntoView({behavior:RM?"auto":"smooth",block:"start"})};
})();

/* botones de planes y "Cambiar" sin onclick en el HTML */
document.addEventListener('click', e => {
  const p = e.target.closest('[data-plan]'); if (p) { e.preventDefault(); elegir(p.dataset.plan); return; }
  const t = e.target.closest('[data-tab]'); if (t) { e.preventDefault(); tab(t.dataset.tab); }
});
/* resaltar en el menú la sección visible */
(() => { const links = [...document.querySelectorAll('.top nav a')]; ['oficios', 'mapa', 'como', 'seguridad', 'pn2', 'preguntas'].forEach(id => { const el = document.getElementById(id); if (el) new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) links.forEach(a => a.classList.toggle('on', a.dataset.s === id)); }), { rootMargin: '-45% 0px -50% 0px' }).observe(el); }); })();
