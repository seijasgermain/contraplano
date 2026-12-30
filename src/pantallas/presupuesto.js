// Presupuesto de IA en Guion, bajo la propuesta y antes de los prompts (lienzo «Presupuesto de IA por video», v3).
// Arriba la base y el total con margen, cuánto recargar en cada proveedor y lo que se lee de la propuesta.
// Los modelos y el margen van plegados. Un botón «Aprobar presupuesto · US$ …»; ya aprobado, queda en una fila.
// Y en Gastos IA, la barra del presupuesto aprobado contra lo gastado. La app arma los datos (api); aquí solo se dibuja.

import { MARGEN_MAX, NOMBRE_TAREA, dolares } from "../dominio/presupuesto.js";

function nodo(tag, cls, ...hijos) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const h of hijos) if (h !== null && h !== undefined && h !== false && h !== "") n.append(h);
  return n;
}
function boton(cls, texto, alPulsar, etiqueta) {
  const b = nodo("button", cls, texto);
  b.type = "button";
  if (etiqueta) b.setAttribute("aria-label", etiqueta);
  b.addEventListener("click", alPulsar);
  return b;
}
const veces = (a, b) => (b > 0 ? (a / b).toFixed(1).replace(".", ",") : "1");
const MARGEN_TEXTO = { referencias: "repetición por foto", imagen: "fallos por imagen", video: "fallo por video", lipsync: "fallo por corte", voces: "repetición por línea", sonido: "repetición" };

function plegable(clave, titulo, dato, cuerpo, api) {
  const d = nodo("details", "budget-fold");
  d.open = Boolean(api.abiertas?.[clave]);
  d.dataset.fold = clave;
  d.append(nodo("summary", "", nodo("strong", "", titulo), nodo("span", "budget-fold-data", dato)), cuerpo);
  d.addEventListener("toggle", () => api.alPlegar?.(clave, d.open));
  return d;
}

// Tomas largas (diseño 17-dic-2026): elegir entre un video por corte y tomas de MAGI-2 de hasta 10 s, y ver cuáles.
function tomasDelVideo(t, tomas) {
  const grupo = nodo("div", "budget-takes");
  grupo.setAttribute("role", "group");
  grupo.setAttribute("aria-label", "Cómo animar los cortes");
  const elegir = (on, texto, id) => {
    const b = boton("button budget-take" + (tomas.activo === on ? " on" : ""), texto, () => tomas.alElegir(on));
    b.id = id;
    b.setAttribute("aria-pressed", String(tomas.activo === on));
    return b;
  };
  grupo.append(elegir(false, "Un video por corte", "budget-takes-off"), elegir(true, "Tomas largas · recomendado", "budget-takes-on"));
  const out = [grupo];
  // Dónde se animan las tomas: WaveSpeed al momento o Sand AI por lote (más barato, llega en horas).
  if (tomas.activo && tomas.lote) {
    const donde = nodo("div", "budget-takes");
    donde.setAttribute("role", "group");
    donde.setAttribute("aria-label", "Dónde se animan las tomas");
    const ir = (on, texto, id) => {
      const b = boton("button budget-take" + (tomas.lote.activo === on ? " on" : ""), texto, () => tomas.lote.alElegir(on));
      b.id = id;
      b.setAttribute("aria-pressed", String(tomas.lote.activo === on));
      return b;
    };
    donde.append(ir(false, "WaveSpeed al momento", "budget-batch-off"), ir(true, "Sand AI por lote · US$ 0,05/s", "budget-batch-on"));
    out.push(donde);
    if (tomas.lote.activo) out.push(nodo("p", "budget-sub", "Llega en horas y la imagen es una guía (no el primer cuadro exacto). Los cortes solos siguen en WaveSpeed." + (tomas.lote.clave ? "" : " Falta registrar la clave de Sand AI en Administración › Claves de servicios.")));
  }
  const juntas = (t.tomas || []).filter((x) => x.cortes.length > 1);
  if (tomas.activo && juntas.length) {
    const lista = nodo("ul", "budget-take-list");
    for (const x of juntas) lista.append(nodo("li", "", "Cortes " + x.cortes.map((n) => String(n).padStart(2, "0")).join(", ") + (x.lip ? " · con lipsync" : "") + " → " + x.seg + " s"));
    const solos = t.tomas.length - juntas.length;
    if (solos) lista.append(nodo("li", "", solos + (solos === 1 ? " corte solo" : " cortes solos") + ", un video cada uno"));
    const d = nodo("details", "budget-take-fold");
    d.append(nodo("summary", "", t.tomas.length + (t.tomas.length === 1 ? " video" : " videos") + " · " + t.tomas.reduce((a, x) => a + x.seg, 0) + " s en vez de " + t.separado + " s"), lista,
      nodo("p", "budget-sub", "Agrupados según la propuesta (lugar y personajes). Al escribir los prompts se arman con fichas y looks, y cada toma se puede separar."));
    out.push(d);
  }
  return out;
}

/**
 * @param {{
 *   calculo: ReturnType<typeof import("../dominio/presupuesto.js").calcularPresupuesto>,
 *   aprobado: null | { at: string, conMargen: number, base: number },
 *   cambio: boolean, puedeAprobar: boolean, plegado: boolean, fecha: (iso: string) => string,
 *   chips: string[], opciones: Record<string, Array<{ valor: string, texto: string, grupo?: string }>>,
 *   eleccion: Record<string, string>, margen: Record<string, number>, abiertas?: Record<string, boolean>,
 *   alElegir: (tarea: string, valor: string) => void, alMargen: (tarea: string, delta: number) => void,
 *   alAprobar: () => void, alAbrir: () => void, alPrecios: () => void, alPlegar?: (k: string, abierto: boolean) => void,
 *   nota?: string,
 * }} api
 * @returns {HTMLElement}
 */
export function pintarPresupuesto(api) {
  const { calculo: c, aprobado } = api;
  if (aprobado && !api.cambio && api.plegado) {
    const fila = boton("budget-line", "", api.alAbrir, "Presupuesto aprobado: " + dolares(aprobado.conMargen) + " con margen. Abrir para revisarlo");
    fila.id = "budget-line";
    fila.append(nodo("span", "budget-check", "✓"), nodo("span", "budget-line-text", nodo("strong", "", "Presupuesto"), " · " + dolares(aprobado.conMargen) + " con margen"),
      nodo("span", "badge green", "Aprobado"));
    return fila;
  }
  const card = nodo("section", "card budget-card");
  card.id = "budget-card";
  const estado = aprobado && !api.cambio ? ["Aprobado", "green"] : api.cambio ? ["Cambió", "amber"] : ["Por aprobar", "amber"];
  const titulo = nodo("h3", "budget-title", "Presupuesto antes de los prompts");
  card.append(nodo("div", "budget-head", titulo, nodo("span", "badge " + estado[1], estado[0])));
  if (api.cambio && aprobado) {
    card.append(nodo("p", "budget-warn", "Cambió desde que lo aprobaste el " + api.fecha(aprobado.at) + " (" + dolares(aprobado.conMargen) + "): ahora suma " + dolares(c.conMargen) + ". Lo ya generado no se toca."));
  }

  const totales = nodo("div", "budget-totals",
    nodo("div", "", nodo("span", "budget-label", "Base"), nodo("strong", "budget-base", dolares(c.base)), nodo("span", "budget-sub", "si todo sale a la primera")),
    nodo("div", "", nodo("span", "budget-label", "Con margen de error"), nodo("strong", "budget-margin", dolares(c.conMargen)), nodo("span", "budget-sub", veces(c.conMargen, c.base) + " veces la base")));
  totales.querySelector(".budget-base").id = "budget-base";
  totales.querySelector(".budget-margin").id = "budget-total";
  const recarga = nodo("ul", "budget-providers");
  for (const p of c.proveedores) {
    if (!p.conMargen && p.id !== "wavespeed") continue;
    recarga.append(nodo("li", "", nodo("span", "", p.nombre, nodo("span", "budget-sub", " · " + p.que)), nodo("strong", "", dolares(p.conMargen))));
  }
  card.append(nodo("div", "budget-box", totales, nodo("p", "budget-label", "Recargar antes de empezar (con margen)"), recarga));

  card.append(nodo("div", "budget-box", nodo("p", "budget-label", "Sale de tu propuesta, no hay que llenar nada"),
    nodo("div", "budget-chips", ...api.chips.map((t) => nodo("span", "budget-chip", t))),
    nodo("p", "budget-sub", "Si cambias la propuesta, el presupuesto se recalcula solo.")));

  const filas = nodo("div", "budget-rows");
  for (const t of c.tareas) {
    const fila = nodo("div", "budget-row");
    fila.dataset.task = t.id;
    const cabeza = nodo("div", "budget-row-head", nodo("strong", "", t.nombre), nodo("span", "budget-row-base", dolares(t.base)), nodo("span", "budget-row-margin", "→ " + dolares(t.conMargen)));
    fila.append(cabeza);
    const ops = api.opciones[t.id];
    if (ops?.length) {
      const id = "budget-model-" + t.id;
      const sel = nodo("select", "");
      sel.id = id;
      const grupos = new Map();
      for (const o of ops) {
        const opt = new Option(o.texto, o.valor);
        if (o.grupo) {
          if (!grupos.has(o.grupo)) { const g = document.createElement("optgroup"); g.label = o.grupo; grupos.set(o.grupo, g); sel.append(g); }
          grupos.get(o.grupo).append(opt);
        } else sel.append(opt);
      }
      sel.value = api.eleccion[t.id] || "";
      sel.addEventListener("change", () => api.alElegir(t.id, sel.value));
      const label = nodo("label", "budget-sub", t.detalle);
      label.htmlFor = id;
      fila.append(label, sel);
    } else fila.append(nodo("p", "budget-sub", t.detalle));
    if (t.id === "video" && api.tomas?.puede) fila.append(...tomasDelVideo(t, api.tomas));
    filas.append(fila);
  }
  card.append(plegable("modelos", "Modelos por tarea", "los mismos al generar", nodo("div", "budget-fold-body", filas,
    api.nota ? nodo("p", "budget-sub", api.nota) : null), api));

  const margen = nodo("div", "budget-fold-body budget-margins");
  for (const [k, texto] of Object.entries(MARGEN_TEXTO)) {
    const n = api.margen[k];
    const menos = boton("button ghost budget-step", "−", () => api.alMargen(k, -1), "Menos " + texto + " en " + NOMBRE_TAREA[k]);
    const mas = boton("button ghost budget-step", "+", () => api.alMargen(k, 1), "Más " + texto + " en " + NOMBRE_TAREA[k]);
    menos.disabled = n <= 0;
    mas.disabled = n >= MARGEN_MAX;
    const valor = nodo("strong", "budget-step-value", String(n));
    valor.dataset.margin = k;
    margen.append(nodo("div", "budget-margin-row", nodo("span", "", NOMBRE_TAREA[k], nodo("span", "budget-sub", " · " + texto)), menos, valor, mas));
  }
  margen.append(nodo("p", "budget-sub", "Cada fallo paga otra generación entera. Los textos no llevan margen."));
  card.append(plegable("margen", "Margen de error", "imagen " + api.margen.imagen + " · video " + api.margen.video + " · lipsync " + api.margen.lipsync, margen, api));

  const precios = boton("budget-link", "", api.alPrecios);
  precios.id = "budget-prices";
  precios.append(nodo("strong", "", "Precios y fuentes"), nodo("span", "budget-fold-data", "con fecha · editar"));
  card.append(precios);

  if (api.puedeAprobar) {
    const ok = boton("button primary budget-approve", "Aprobar presupuesto · " + dolares(c.conMargen), api.alAprobar);
    ok.id = "approve-budget";
    card.append(ok, nodo("p", "budget-sub budget-center", "Después de aprobarlo se abren los prompts. Solo informa: no detiene nada más."));
  } else if (!aprobado) {
    card.append(nodo("p", "budget-sub budget-center", "Lo apruebas después de aprobar la propuesta."));
  }
  return card;
}

/**
 * Precios y fuentes: cada precio con su fecha, su enlace y «Editar». Uno cambiado a mano queda marcado «tuyo».
 * @param {HTMLElement} cuerpo
 * @param {{ grupos: Array<{ grupo: string, filas: Array<{ clave: string, url: string, revisado: string, nota?: string,
 *   precios: { nombre: string, unidad: string, valores: Array<{ res: string, valor: number }>, propio: boolean } }> }>,
 *   editando: string, fecha: (d: string) => string, hoy: string,
 *   alEditar: (clave: string) => void, alGuardar: (clave: string, valores: Record<string, number>) => void, alRestaurar: (clave: string) => void }} api
 */
export function pintarPrecios(cuerpo, api) {
  cuerpo.replaceChildren(nodo("p", "budget-sub", "US$ sin impuestos. ", nodo("span", "dot-today", "●"), " revisado hace poco · ", nodo("span", "dot-old", "●"), " revisar pronto."));
  for (const g of api.grupos) {
    const lista = nodo("ul", "price-list");
    for (const f of g.filas) {
      const p = f.precios;
      if (!p) continue;
      const li = nodo("li", "price-row");
      li.dataset.key = f.clave;
      const valores = p.valores.map((v) => (v.res && v.res !== "orig" ? v.res + " " : "") + String(v.valor).replace(".", ",")).join(" · ");
      li.append(nodo("div", "price-head", nodo("span", "price-name", p.nombre, nodo("span", "budget-sub", " · " + p.unidad)), nodo("strong", "", "US$ " + valores)));
      const reciente = Date.parse(api.hoy) - Date.parse(f.revisado) <= 7 * 864e5;
      const meta = nodo("div", "price-meta", nodo("span", reciente ? "dot-today" : "dot-old", "● " + api.fecha(f.revisado)));
      const a = nodo("a", "", "fuente");
      a.href = f.url; a.target = "_blank"; a.rel = "noopener";
      meta.append(a);
      if (p.propio) meta.append(nodo("span", "badge amber", "tuyo"), boton("button ghost price-btn", "Volver al de la fuente", () => api.alRestaurar(f.clave)));
      meta.append(boton("button ghost price-btn", api.editando === f.clave ? "Cancelar" : "Editar", () => api.alEditar(api.editando === f.clave ? "" : f.clave)));
      li.append(meta);
      if (f.nota) li.append(nodo("p", "budget-sub", f.nota));
      if (api.editando === f.clave) {
        const form = nodo("form", "price-form");
        for (const v of p.valores) {
          const id = "price-" + f.clave.replace(/[^a-z0-9]/gi, "-") + "-" + (v.res || "valor");
          const input = nodo("input", "");
          input.type = "number"; input.step = "any"; input.min = "0"; input.id = id; input.value = String(v.valor); input.name = v.res;
          const label = nodo("label", "field-label", v.res && v.res !== "orig" ? v.res : "Precio");
          label.htmlFor = id;
          form.append(nodo("div", "", label, input));
        }
        const guardar = nodo("button", "button primary", "Guardar");
        guardar.type = "submit";
        form.append(guardar);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          api.alGuardar(f.clave, Object.fromEntries([...form.querySelectorAll("input")].map((i) => [i.name, Number(i.value)])));
        });
        li.append(form);
      }
      lista.append(li);
    }
    cuerpo.append(nodo("h3", "price-group", g.grupo), lista);
  }
  cuerpo.append(nodo("p", "budget-sub", "Un precio cambiado aquí se usa en el presupuesto y en Gastos IA, solo en este navegador."));
}

/**
 * Presupuesto aprobado contra lo gastado desde la aprobación (arriba de Gastos IA).
 * @param {HTMLElement} caja
 * @param {null | {
 *   aprobado: { at: string, base: number, conMargen: number, tareas: Array<{ id: string, base: number, conMargen: number, fallos: number }>, proveedores: Array<{ id: string, nombre: string, base: number, conMargen: number }> },
 *   real: ReturnType<typeof import("../dominio/presupuesto.js").gastoReal>, estado: string, fecha: (iso: string) => string,
 *   saldos: Array<{ id: string, texto: string, accion: string, tono: string }>, cambio: boolean,
 * }} api
 */
export function pintarGastoContraPresupuesto(caja, api) {
  caja.hidden = !api;
  if (!api) { caja.replaceChildren(); return; }
  const { aprobado: a, real: r } = api;
  const pct = (v) => Math.max(0, Math.min(100, a.conMargen > 0 ? (v / a.conMargen) * 100 : 0)).toFixed(1) + "%";
  const barra = nodo("div", "budget-bar", nodo("div", "budget-bar-fill" + (api.estado === "ok" ? "" : " warn")), nodo("div", "budget-bar-base"));
  barra.firstChild.style.width = pct(r.total);
  barra.lastChild.style.left = pct(a.base);
  barra.setAttribute("role", "img");
  barra.setAttribute("aria-label", "Gastado " + dolares(r.total) + " de " + dolares(a.conMargen) + "; la base es " + dolares(a.base));
  const frase = api.estado === "margen" ? "Pasaste también el margen. Solo es un aviso: puedes seguir."
    : api.estado === "base" ? "Pasaste la base; todavía dentro del margen." : "Vas bajo la base.";
  const tareas = nodo("ul", "budget-tasks");
  for (const t of a.tareas) {
    const g = r.tareas.find((x) => x.id === t.id) || { gastado: 0, veces: 0, cortes: 0, reintentos: 0 };
    const pasa = g.gastado > t.conMargen + 0.005 ? "margen" : g.gastado > t.base + 0.005 ? "base" : "";
    const ancho = t.base > 0 ? Math.min(100, (g.gastado / t.base) * 100) : g.gastado > 0 ? 100 : 0;
    const li = nodo("li", "budget-task" + (pasa ? " warn" : ""), nodo("div", "budget-row-head", nodo("strong", "", NOMBRE_TAREA[t.id]),
      nodo("span", "", String(g.gastado.toFixed(2)).replace(".", ",") + " / " + String(t.base.toFixed(2)).replace(".", ","))));
    li.dataset.task = t.id;
    const mini = nodo("div", "budget-mini", nodo("div", ""));
    mini.firstChild.style.width = ancho.toFixed(1) + "%";
    li.append(mini);
    const notas = [];
    if (["imagen", "video", "lipsync"].includes(t.id) && g.cortes) notas.push(g.cortes + (g.cortes === 1 ? " corte · " : " cortes · ") + g.veces + (g.veces === 1 ? " generación · " : " generaciones · ") + g.reintentos + (g.reintentos === 1 ? " reintento" : " reintentos") + " de " + g.cortes * t.fallos + " previstos");
    if (pasa === "margen") notas.push("Pasó también el margen (" + dolares(t.conMargen) + "). Solo aviso: puedes seguir.");
    else if (pasa === "base") notas.push("Pasó la base; el margen llega a " + dolares(t.conMargen) + ".");
    if (notas.length) li.append(nodo("p", "budget-sub", notas.join(" ")));
    tareas.append(li);
  }
  const saldos = nodo("ul", "budget-providers");
  for (const s of api.saldos) saldos.append(nodo("li", "", nodo("span", "", s.texto), nodo("strong", s.tono ? "tone-" + s.tono : "", s.accion)));
  caja.replaceChildren(
    nodo("div", "budget-head", nodo("h3", "budget-title", "Presupuesto aprobado"), nodo("span", "budget-sub", api.fecha(a.at) + (api.cambio ? " · cambió después" : ""))),
    nodo("p", "budget-spent", nodo("strong", "", dolares(r.total)), " gastado de " + dolares(a.conMargen)),
    barra,
    nodo("div", "budget-legend", nodo("span", "", "gastado"), nodo("span", "", "base " + dolares(a.base)), nodo("span", "", "margen " + dolares(a.conMargen))),
    nodo("p", "budget-status", frase),
    nodo("p", "budget-label", "Por tarea · gastado / base"), tareas,
    nodo("p", "budget-label", "Saldo por proveedor · lo que falta con margen"), saldos,
  );
}
