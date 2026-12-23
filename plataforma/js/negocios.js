import * as S from './store.js';
import { esc, ic, ini, setBrand, tilt } from './ui.js';
import { img3d } from './tres.js';

/* Los planes dicen lo mismo que la página principal: salen de S.FUNCION, la misma lista que abre o cierra cada función. */
const PARA = { Personal: 'Tu app, reservas, recordatorios, tarjeta de sellos y ficha de clientes', 'Básico': 'Todo lo de Personal, y además', Pro: 'Todo lo de Básico, y además', Business: 'Todo lo de Pro, y además' };
const incluye = P => [P.pros ? (P.pros === 1 ? 'Para 1 persona' : `Hasta ${P.pros} personas atendiendo`) : 'Personas sin límite y hasta 3 sucursales', `${P.wa.toLocaleString('es-PA')} recordatorios por WhatsApp al mes`,
  ...Object.values(S.FUNCION).filter(([k]) => k === P.k).map(([, n]) => n), ...(P.camp ? [`${P.camp} mensajes de campaña al mes`] : []), ...(P.k === 'Business' ? ['Inventario y reportes por sucursal', 'Soporte prioritario'] : [])];
export function render(el) {
  setBrand(null);
  const ts = ['barberia-ejemplo', 'nails-ejemplo', 'spa-ejemplo'].map(S.tenant).filter(Boolean);
  const f = [
    ['cal', 'Reservas 24/7', 'Tus clientes reservan solos, en 3 toques, a cualquier hora.'],
    ['bell', 'Menos plantones', 'Recordatorios automáticos y confirmación con un toque.'],
    ['cash', 'Caja con ITBMS', 'Cobra con Yappy, tarjeta o efectivo y cierra el día en segundos.'],
    ['gift', 'Clientes que vuelven', 'Tarjeta de sellos, premios y campañas para los que no regresan.'],
    ['chart', 'Tus números claros', 'Ingresos, ocupación, servicios estrella y quién rinde más.'],
    ['spark', 'Con tu marca', 'Tu nombre, tus colores y tu link. Instalable como app.'],
  ];
  el.innerHTML = `
  <header class="top"><div class="wide in-top">
    <a class="logo" href="#/"><img src="img/glow-logo-dark.png" alt="Glow" style="height:28px;display:block"></a><div class="g"></div>
    <a class="btn ghost sm hide-m" href="#/">${ic('search', 17)} Buscar negocios</a><a class="btn ghost sm hide-m" href="#/guia">${ic('book', 17)} Guía</a>
    <a class="btn sm" href="#/crear">Crear mi app</a>
  </div></header>
  <main class="wide" style="padding-bottom:80px">
    <section class="c" style="padding:34px 0 10px">
      <div class="ng-arco" aria-hidden="true">${['cafeteria', 'unas', 'dental', 'barberia', 'spa', 'mascotas', 'autolavado'].map((k, i) => `<span style="--i:${i - 3}">${img3d(k, 120)}</span>`).join('')}</div>
      <h1 class="in2" style="margin:14px auto 10px;max-width:720px">Citas, caja y clientes en un solo lugar.</h1>
      <p class="mut in3" style="max-width:520px;margin:0 auto 22px;font-size:16.5px">Hecho para tu oficio: barberías, salones, clínicas, talleres, mascotas y más. ¿No das citas? También hay tarjeta de sellos para cafeterías y tiendas.</p>
      <div class="row in4" style="justify-content:center;flex-wrap:wrap">
        <a class="btn" href="#/crear">${ic('plus', 18)} Crear mi negocio</a>
        <a class="btn ghost" href="#/guia">${ic('play', 16)} Cómo funciona</a>
      </div>
    </section>

    <section style="margin-top:46px">
      <div class="row sp" style="margin-bottom:12px"><h2>Pruébalo con un negocio de ejemplo</h2></div>
      <p class="mut sm" style="margin:-4px 0 16px">Abre la app del cliente y reserva. Luego entra como dueño: la cita aparece al instante.</p>
      <div class="grid g3 stagger">
        ${ts.map(t => `
        <div class="card tilt glass" style="--brand:${t.color};--brand2:${t.color2};--grad:linear-gradient(135deg,${t.color2},${t.color})">
          <div class="row pop"><div class="av" style="--c:linear-gradient(135deg,${t.color2},${t.color})">${esc(ini(t.nombre))}</div>
            <div class="g"><h3>${esc(t.nombre)}</h3><div class="mut xs">${esc(S.TIPOS[t.tipo] || '')} · ${esc(t.zona)}</div></div>
            ${t.demo ? '<span class="pill warn">ejemplo</span>' : ''}</div>
          <div class="col" style="margin-top:16px;gap:8px">
            <a class="btn w sm" href="#/s/${t.slug}">${ic('user', 16)} App del cliente</a>
            <div class="row"><a class="btn ghost sm g" href="#/s/${t.slug}/equipo">${ic('scissors', 16)} Equipo</a><a class="btn ghost sm g" href="#/s/${t.slug}/panel">${ic('chart', 16)} Dueño</a></div>
          </div>
        </div>`).join('')}
      </div>
    </section>


    <section style="margin-top:46px"><a class="card flat" href="#/" style="display:flex;gap:16px;align-items:center;text-decoration:none;color:inherit">${img3d('cafeteria', 84)}<div class="g"><h2 style="font-size:22px">También sales en el mapa de Glow</h2><p class="mut sm" style="margin:4px 0 0">Quien busca cerca ve tus precios, tu horario y reserva. Va incluido en todos los planes, y tu panel cuenta los clientes nuevos que llegan por ahí.</p></div>${ic('next', 20)}</a></section>

    <section style="margin-top:46px">
      <h2 style="margin-bottom:16px">Todo lo que tu negocio necesita</h2>
      <div class="grid g3 stagger">
        ${f.map(([i, t, d]) => `<div class="card tilt flat"><div class="ico pop" style="background:var(--grad);color:var(--ink);border:0">${ic(i)}</div><h3 style="margin:14px 0 4px">${t}</h3><p class="mut sm" style="margin:0">${d}</p></div>`).join('')}
      </div>
    </section>

    <section style="margin-top:46px" id="planes">
      <h2>Planes</h2><p class="mut sm" style="margin:4px 0 16px">${S.PRUEBA_DIAS} días gratis. Sin contrato de permanencia. Paga mensual o anual (2 meses gratis).</p>
      <div class="grid g2 rsp stagger">${S.PLANES.map(P => `<div class="card flat"><h3>${P.k}</h3><p class="xs mut" style="margin:4px 0 10px">${P.d}</p>
        <div style="font-size:38px;font-weight:700;letter-spacing:-.03em">$${P.p}<span class="sm mut" style="font-weight:500">/mes</span></div><div class="xs mut">o $${S.anual(P.k)} al año, con 2 meses gratis</div>
        <p class="sm b" style="margin:16px 0 8px">${PARA[P.k]}</p><div class="col" style="gap:7px;margin:0 0 16px">${incluye(P).map(x => `<div class="row sm" style="gap:8px;align-items:flex-start"><span style="color:var(--ok)">${ic('check', 16)}</span>${esc(x)}</div>`).join('')}</div><a class="btn ${P.k === 'Básico' ? '' : 'ghost'} w" href="#/crear">Probar ${S.PRUEBA_DIAS} días gratis</a></div>`).join('')}</div>
      <div class="card flat" style="margin-top:14px"><h3 style="margin:0 0 6px">Sin instalación ni contrato</h3><p class="sm mut" style="margin:0">Creas tu app tú mismo en menos de 10 minutos con la guía paso a paso. Pruébala ${S.PRUEBA_DIAS} días gratis con tus clientes reales y te ayudamos gratis por WhatsApp.</p></div>
    </section>

    <section class="card glass c" style="margin-top:46px;padding:30px 20px">
      <h2>Tu app lista hoy mismo</h2>
      <p class="mut" style="margin:8px auto 18px;max-width:460px">Dinos el nombre, el tipo de negocio y tus colores. En menos de 10 minutos tienes tu link para compartir.</p>
      <a class="btn" href="#/crear">${ic('bolt', 18)} Crear mi negocio gratis</a>
    </section>
    <p class="c dim xs" style="margin-top:30px">Glow, hecho en Panamá. Los negocios marcados como ejemplo son de muestra.</p>
  </main>`;
  tilt(el);
}
