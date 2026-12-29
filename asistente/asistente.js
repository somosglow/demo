/* Asistente virtual de Glow 24/7 — burbuja de chat para las páginas de Glow.
   Contesta la misma IA que atiende el WhatsApp de Glow (/glow/ayuda), por escrito o hablando; sin conexión, usa las respuestas preparadas. */
(()=>{
const WA="50760029723";
const css=`#gx-btn{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:999;width:60px;height:60px;border-radius:50%;border:0;background:#FF7A59;box-shadow:0 8px 22px rgba(0,0,0,.35);color:#17120D;display:grid;place-items:center;transition:transform .35s cubic-bezier(.34,1.7,.5,1);cursor:pointer}
#gx-btn:hover{transform:scale(1.08) rotate(-6deg)}#gx-btn:active{transform:scale(.92)}
#gx-tip{position:fixed;right:84px;bottom:calc(30px + env(safe-area-inset-bottom));z-index:999;background:#2A251E;color:#fff;border:1px solid #4A4236;border-radius:14px 14px 4px 14px;padding:9px 12px;font:500 13px Poppins,system-ui,sans-serif;box-shadow:0 10px 25px rgba(0,0,0,.4);max-width:210px}
@media(max-width:700px){#gx-tip{display:none}} /* en el celular tapaba los botones */
#gx{position:fixed;right:12px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:1000;width:min(370px,calc(100vw - 24px));height:min(560px,calc(100vh - 120px));background:#1E1A15;border:1px solid #3A332A;border-radius:22px;box-shadow:0 25px 60px rgba(0,0,0,.6);display:none;flex-direction:column;overflow:hidden;font-family:Poppins,system-ui,sans-serif;color:#fff}
#gx.on{display:flex;animation:gxu .3s}@keyframes gxu{from{opacity:0;transform:translateY(16px)}}
#gx header{display:flex;align-items:center;gap:10px;padding:13px 14px;background:#26211B;border-bottom:1px solid #3A332A}
#gx header i{width:38px;height:38px;border-radius:12px;background:#FF7A59;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:19px}
#gx header b{font-size:14.5px;display:block}#gx header small{font-size:11.5px;color:#4DD98C}#gx header button{margin-left:auto;background:none;border:0;color:#B3AB9C;font-size:22px;cursor:pointer}
#gx header #gx-l{width:42px;height:42px;border-radius:50%;background:#FF7A59;color:#17120D;display:grid;place-items:center}#gx header #gx-l.on{background:#4DD98C}#gx header #gx-l+button{margin-left:0;min-width:40px;height:42px}
#gx-m{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px}
.gx-b{max-width:86%;padding:9px 12px;border-radius:16px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}
.gx-b.bot{background:#2A251E;border:1px solid #3A332A;border-bottom-left-radius:5px;align-self:flex-start}.gx-b.me{background:#FF7A59;color:#111;border-bottom-right-radius:5px;align-self:flex-end;font-weight:500}
.gx-b a{color:#FFB547;font-weight:600}
.gx-q{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}.gx-q button{background:#2A251E;border:1px solid #4A4236;color:#fff;border-radius:99px;padding:7px 11px;font:inherit;font-size:12.5px;cursor:pointer}
#gx form{display:flex;gap:8px;padding:10px;border-top:1px solid #3A332A}#gx input{flex:1;background:#2A251E;border:1px solid #4A4236;border-radius:14px;padding:11px 12px;color:#fff;font:inherit;font-size:15px;outline:none}
#gx form button{border:0;border-radius:14px;width:46px;background:#FF7A59;font-size:18px;cursor:pointer}
.gx-t{align-self:flex-start;color:#B3AB9C;font-size:12px}.gx-f{text-align:center;color:#8F8676;font-size:10.5px;padding:0 10px 8px}`;
document.head.insertAdjacentHTML("beforeend",`<style>${css}</style>`);
document.body.insertAdjacentHTML("beforeend",`<div id="gx-tip">¿Tienes dudas? Pregúntame, respondo al instante</div><button id="gx-btn" aria-label="Abrir asistente de Glow"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.6A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.7 11.6h.01M12.5 11.6h.01M16.3 11.6h.01"/></svg></button>
<div id="gx" role="dialog" aria-label="Asistente de Glow"><header><i style="color:#17120D"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.6A8.5 8.5 0 1 1 21 11.5Z"/></svg></i><div><b>Asistente de Glow</b><small id="gx-e" role="status">● En línea 24/7</small></div><button id="gx-l" type="button" aria-label="Hablar con el asistente"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.8a12 12 0 0 0 5.7 5.7L16 13l5 2v4a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.2 2 2 0 0 1 5 3Z"/></svg></button><button aria-label="Cerrar" id="gx-x">×</button></header>
<div id="gx-m"></div><div class="gx-q" id="gx-q"></div><form id="gx-f"><input id="gx-i" placeholder="Escribe tu pregunta…" maxlength="400" autocomplete="off"><button aria-label="Enviar">➤</button></form><div class="gx-f">Asistente virtual de Glow · Puede equivocarse. No escribas claves ni datos de pago</div></div>`);
const $=id=>document.getElementById(id),M=$("gx-m");
const neg=new URLSearchParams(location.search).get("negocio")||"";
const pagina=location.pathname.includes("presentacion")?"presentacion":location.pathname.includes("propuesta")?"propuesta":"demo";
const agendar=pagina==="demo"?`<a href="#" data-go="pn3">Agendar mi demo aquí</a>`:`<a href="https://somosglowapp.com/${neg?"?negocio="+encodeURIComponent(neg):""}">Agendar mi demo aquí</a>`;
const wa=`<a target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${encodeURIComponent("Hola Glow, tengo una pregunta"+(neg?" sobre "+neg:""))}">escríbenos por WhatsApp</a>`;
const K=[
 [/precio|cu[aá]nto|cuesta|costo|vale|tarifa|plan/i,`Así funciona el precio (15 días gratis, sin instalación y sin contrato):\n• Personal: $25 al mes, para quien trabaja solo.\n• Básico: $49 al mes, hasta 5 profesionales.\n• Pro: $79 al mes, hasta 12, con asistente con IA que agenda por WhatsApp, Instagram y Facebook.\n• Business: $119 al mes, varias sucursales.\nNo hay instalación: la creas tú en menos de 10 minutos. Pagando anual te regalamos 2 meses.\n\n¿Quieres verlo funcionando con tu negocio? ${agendar}`],
 [/instalaci|por qu[eé] (cobran|se paga|pago)|mensualidad|qu[eé] (cubre|incluye) (el|la) (pago|mensual|instal)/i,`⚡ No hay instalación: creas tu app tú mismo en menos de 10 minutos con la guía de tu panel, y si te trabas te ayudamos gratis por WhatsApp. Pruebas 15 días gratis y el primer cobro es el día 16. La mensualidad cubre tu app en línea, citas ilimitadas, recordatorios por WhatsApp, reportes, soporte y todas las mejoras.`],
 [/lanzamiento|cu[aá]ndo (salen|lanzan|empiezan)/i,`Glow empieza a operar el 1 de enero de 2027. Ya puedes agendar tu demo gratis y dejar tu app lista. ${agendar}`],
 [/fundador|cupo|descuento|oferta|promo/i,`Tienes 15 días gratis para probar Glow con tus clientes reales, sin instalación y sin contrato. Escríbenos y te ayudamos a empezar hoy.`],
 [/pro\b|whatsapp.*(ia|bot|asistente)|asistente.*(whatsapp|instagram|ia)|preventa/i,`El plan Pro ($79/mes) incluye todo lo de Básico, hasta 12 profesionales y un asistente con IA que responde a tus clientes y les agenda la cita solo, las 24 horas, por WhatsApp, Instagram y Facebook. También hace campañas para recuperar clientes y te da reportes. Si tienes varias sucursales, el Business ($119) incluye hasta 3.\n\n${agendar}`],
 [/qu[eé] (es|hace|incluye)|c[oó]mo funciona|funciones|servicios|incluye/i,`Glow es tu propia app de citas con tu logo, colores y precios:\n📲 Tus clientes reservan en 3 toques, sin registrarse\n⏰ Recordatorios automáticos antes de cada cita\n🎁 Tarjeta de fidelidad digital\n📍 Perfil de Google optimizado y QR para tu local\n👥 Agenda para todo tu equipo\n🤝 Nosotros lo montamos y capacitamos a tu equipo.`],
 [/demo|reuni[oó]n|cita|agendar|ver(lo)?|probar/i,`La demo es gratis y dura 20 minutos: te mostramos la app con el nombre de tu negocio, hacemos una reserva de prueba y ves los recordatorios y la tarjeta de fidelidad. Puede ser por videollamada, llamada o en tu local. ${agendar}`],
 [/pag(o|ar)|yappy|tarjeta|transferencia|factura/i,`Puedes pagar con tarjeta de crédito o débito, o por transferencia ACH, mensual o anual. Te enviamos tu comprobante de pago por correo.`],
 [/tiempo|cu[aá]ndo|demora|tarda|r[aá]pido|instal/i,`Hoy mismo. Creas tu app tú en menos de 10 minutos: subes tu logo, tus servicios y tu horario con la guía paso a paso, y te ayudamos gratis por WhatsApp.`],
 [/fresha|booksy|agendapro|otra app|ya uso|competencia|diferencia|cambiarme/i,`Con Glow tu cliente reserva en tu propia app, con tu nombre y tu marca. Nosotros pasamos tus clientes y servicios, dejamos el material en tu local y capacitamos a tu equipo, con soporte aquí en Panamá. ${agendar}`],
 [/descarg|app store|play store|instalar la app|registr/i,`Tus clientes no tienen que descargar nada: reservan desde un link o el QR de tu local en 3 toques, sin registrarse. Si quieren, la pueden agregar a su pantalla de inicio como una app.`],
 [/cancel|contrato|permanencia|salir|garant/i,`No hay contrato: cancelas cuando quieras, sin multa. Y tienes 15 días gratis: si no te sirve, lo cancelas antes del día 16 y no pagas nada.`],
 [/humano|persona|wander|hablar con|asesor|llamar/i,`¡Claro! Wander, de Glow, te atiende personalmente: ${wa} o ${agendar}.`],
 [/hola|buenas|hey|saludos/i,`¡Hola! 👋 Soy el asistente virtual de Glow. Te ayudo con precios, cómo funciona la app o a agendar tu demo gratis. ¿Qué te gustaría saber?`],
 [/gracias|perfecto|ok|genial|listo/i,`¡Con gusto! 😊 Si quieres verlo funcionando con tu negocio, ${agendar}.`],
];
function local(t){for(const[r,a]of K)if(r.test(t))return a;return `Buena pregunta. Para no darte una respuesta incorrecta, Wander te la responde personalmente: ${wa}. También puedes ${agendar.replace("Agendar","agendar")}.`}
function add(t,who){const d=document.createElement("div");d.className="gx-b "+who;if(who==="bot")d.innerHTML=t;else d.textContent=t;M.appendChild(d);M.scrollTop=M.scrollHeight;d.querySelectorAll("[data-go]").forEach(a=>a.onclick=e=>{e.preventDefault();cerrar();if(window.tab)tab(a.dataset.go)})}
const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
const SRV="https://glow-asistente.somosglowapp.workers.dev";let ID="",ocupado=false,llamada=false,oido=null,V=0;const Oir=window.SpeechRecognition||window.webkitSpeechRecognition;
try{ID=sessionStorage.getItem("glow.ayuda.id")||""}catch(e){}if(!ID){ID=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");try{sessionStorage.setItem("glow.ayuda.id",ID)}catch(e){}}
const estado=t=>{$("gx-e").textContent=t||"● En línea 24/7"};
async function responder(t){if(ocupado)return;ocupado=true;add(t,"me");const w=document.createElement("div");w.className="gx-t";w.textContent="Escribiendo…";M.appendChild(w);M.scrollTop=M.scrollHeight;if(llamada)estado("Un momento…");
 let r="",fin=false,dicho="";try{const x=await fetch(SRV+"/glow/ayuda",{method:"POST",signal:AbortSignal.timeout(45000),headers:{"content-type":"application/json"},body:JSON.stringify({id:ID,texto:t,donde:"web",negocio:neg,voz:llamada})}),j=await x.json();if(x.ok&&j.texto){dicho=j.texto;fin=!!j.fin;r=esc(j.texto).replace(/https?:\/\/[^\s<]+[^\s<.,;)]/g,u=>`<a target="_blank" rel="noopener" href="${u}">${u.replace(/^https?:\/\//,"")}</a>`)}else if(x.status===429&&j.error)r=esc(j.error)+" "+wa+"."}catch(e){}
 if(!r)r=local(t); // sin conexión con la IA: respuestas preparadas
 w.remove();ocupado=false;add(r,"bot");if(llamada)leer(dicho||M.lastChild.textContent,()=>fin?colgar():oye())}
/* Hablar en vez de escribir: el micrófono y la voz son los del navegador */
function calla(){V++;try{oido&&oido.abort()}catch(e){}oido=null;window.speechSynthesis&&speechSynthesis.cancel()}
function leer(t,luego){calla();const v=V;let ya=false;const sigue=()=>{if(ya||v!==V)return;ya=true;clearTimeout(tm);luego()},tm=setTimeout(sigue,2500+t.length*90);estado("Hablando…");if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{const u=new SpeechSynthesisUtterance(t),vs=speechSynthesis.getVoices();u.lang="es-MX";u.voice=vs.find(x=>/es[-_](PA|MX|US|419)/i.test(x.lang))||vs.find(x=>/^es/i.test(x.lang))||null;u.onend=u.onerror=sigue;speechSynthesis.speak(u)}catch(e){}}
function oye(){if(!llamada||ocupado)return;calla();let d="";const r=oido=new Oir();r.lang="es-PA";r.onresult=e=>{d=[...e.results].map(x=>x[0].transcript).join(" ").trim()};r.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){colgar();add("Permite el micrófono en tu navegador para hablar, o escríbeme aquí.","bot")}};r.onend=()=>{if(oido!==r)return;oido=null;if(d)responder(d);else if(llamada)estado("Toca el teléfono y dime")};estado("Te escucho…");try{r.start()}catch(e){colgar()}}
function colgar(){llamada=false;calla();estado();$("gx-l").classList.remove("on");$("gx-l").setAttribute("aria-label","Hablar con el asistente")}
function llamar(){if(ocupado)return;if(llamada){if(oido||speechSynthesis.speaking)return colgar();return oye()}llamada=true;$("gx-l").classList.add("on");$("gx-l").setAttribute("aria-label","Colgar");const h="Hola, gracias por llamar a Glow. Soy el asistente virtual. ¿En qué te ayudo?";add(h,"bot");leer(h,oye)}
if(Oir)$("gx-l").onclick=llamar;else $("gx-l").remove();
const Q=["¿Cuánto cuesta?","¿Qué incluye?","¿Cómo empiezo?","Quiero una demo"];
$("gx-q").innerHTML=Q.map(q=>`<button>${q}</button>`).join("");$("gx-q").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("gx-q").replaceChildren();responder(b.textContent)});
function abrir(){$("gx").classList.add("on");$("gx-tip")?.remove();if(!M.children.length)add(`¡Hola! 👋 Soy el asistente virtual de Glow${neg?", aquí para ayudarte con la app de <b>"+esc(neg)+"</b>":""}. Escríbeme o toca el teléfono y hablamos: precios, cómo funciona o cómo empezar.`,"bot");setTimeout(()=>$("gx-i").focus(),200)}
function cerrar(){colgar();$("gx").classList.remove("on")}
$("gx-btn").onclick=()=>$("gx").classList.contains("on")?cerrar():abrir();$("gx-x").onclick=cerrar;
$("gx-f").onsubmit=e=>{e.preventDefault();const t=$("gx-i").value.trim();if(!t)return;$("gx-i").value="";responder(t)};
setTimeout(()=>{const t=$("gx-tip");if(t)t.style.display="none"},9000);
})();
