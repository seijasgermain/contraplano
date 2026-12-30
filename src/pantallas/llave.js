// Pantallas de la llave del dispositivo: la ventana que pide la huella cuando la nube frena un gasto,
// el candado junto a la inicial, «Este dispositivo» en Tu cuenta y Administración › Llaves de gasto.
// Solo pintan: cada acción la hace el caso de uso «llave» (src/casos/llave.js), que llega desde main.js.
import { MOTIVOS_DE_LLAVE, pedidoDeLlave } from "../casos/llave.js";

/** @type {ReturnType<typeof import("../casos/llave.js").crearLlave>} */
let llave;

function nodo(tag, atributos = {}, ...hijos) {
  const elemento = document.createElement(tag);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (clave === "class") elemento.className = valor;
    else if (clave.startsWith("on")) elemento.addEventListener(clave.slice(2), valor);
    else if (valor === true) elemento.setAttribute(clave, "");
    else elemento.setAttribute(clave, valor);
  }
  elemento.append(...hijos.flat().filter((hijo) => hijo !== null && hijo !== undefined && hijo !== false));
  return elemento;
}

function aviso(elemento, texto = "", tono = "") {
  elemento.textContent = texto;
  if (tono) elemento.dataset.tone = tono;
  else delete elemento.dataset.tone;
}

const fecha = (segundos) => segundos ? new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(segundos * 1000)) : "—";
const ESTADOS = { activa: "Activa", vencida: "Vencida", pendiente: "Esperando aprobación", quitada: "Quitada" };

// ---------- Ventana que pide la huella ----------
// Devuelve true si quedó resuelto (el pedido se puede repetir), false si la persona cerró la ventana.
let abierta = null;
export function pedirLlave(motivo) {
  if (abierta) return abierta;
  abierta = new Promise((resolve) => {
    let pedido = pedidoDeLlave(motivo, { recordada: llave.recordada(), administra: llave.administra() });
    const estado = nodo("p", { class: "status", role: "status" });
    const titulo = nodo("h2", { id: "llave-dialog-titulo" }, pedido.titulo);
    const texto = nodo("p", { class: "help" }, pedido.texto);
    const principal = nodo("button", { type: "button", class: "button primary", id: "llave-confirmar" }, pedido.boton);
    const cerrar = nodo("button", { type: "button", class: "button ghost", id: "llave-cancelar" }, "Ahora no");
    const dialogo = nodo("dialog", { id: "llave-dialog", class: "cuenta-panel llave-dialog", "aria-labelledby": "llave-dialog-titulo" },
      nodo("div", { class: "llave-icono", "aria-hidden": "true" }, "🔒"), titulo, texto,
      llave.disponible() ? null : nodo("p", { class: "status", "data-tone": "error" }, "Este navegador no puede usar huella ni cara. Prueba con Chrome, Safari o Edge actualizados."),
      nodo("div", { class: "cuenta-acciones" }, principal, cerrar), estado);
    let resuelto = false;
    const terminar = (valor) => { resuelto = valor; dialogo.close(); };
    dialogo.addEventListener("close", () => { dialogo.remove(); abierta = null; resolve(resuelto); });
    cerrar.addEventListener("click", () => terminar(false));
    principal.addEventListener("click", async () => {
      principal.disabled = true;
      aviso(estado, "Sigue lo que pide tu dispositivo…", "busy");
      try {
        await llave.resolver(motivo);
        actualizarCandado();
        terminar(true);
      } catch (error) {
        principal.disabled = false;
        // Si cambió el motivo (por ejemplo, quedó esperando aprobación), la ventana lo explica.
        if (error.motivo && error.motivo !== motivo && MOTIVOS_DE_LLAVE.includes(error.motivo)) {
          motivo = error.motivo;
          pedido = pedidoDeLlave(motivo, { recordada: llave.recordada(), administra: llave.administra() });
          titulo.textContent = pedido.titulo;
          texto.textContent = pedido.texto;
          principal.textContent = pedido.boton;
          aviso(estado);
        } else {
          aviso(estado, error.message, "error");
        }
        actualizarCandado();
      }
    });
    document.body.append(dialogo);
    dialogo.showModal();
    principal.focus();
  });
  return abierta;
}

const DIRECTO = ["firma", "llave-vencida"];
// Cuando la nube frena un gasto por la llave, se pide la huella y se repite el mismo pedido.
function vigilarGastos() {
  const original = window.fetch.bind(window);
  window.fetch = async (...argumentos) => {
    const response = await original(...argumentos);
    if (response.status !== 403 || argumentos[0] instanceof Request) return response;
    const destino = new URL(String(argumentos[0]), location.href);
    if (destino.origin !== location.origin || !(destino.pathname.startsWith("/api/ai/") || destino.pathname === "/api/trabajos/prompts")) return response;
    const codigo = (await response.clone().json().catch(() => null))?.error?.code;
    if (!MOTIVOS_DE_LLAVE.includes(codigo)) return response;
    // Con la llave ya creada en este equipo, se pide la huella directamente, sin la ventana de antes.
    // La ventana aparece solo si eso no funcionó (por ejemplo, si el navegador lo frenó o la llave cambió).
    if (DIRECTO.includes(codigo) && llave.recordada() && llave.disponible() && !abierta) {
      const desde = performance.now();
      try {
        await llave.resolver(codigo);
        actualizarCandado();
        return window.fetch(...argumentos);
      } catch (error) {
        // Si la persona cerró el pedido de huella, no se insiste. Si el navegador lo frenó al instante
        // (algunos piden tocar un botón antes), se muestra la ventana con su botón.
        if (error.cancelado && performance.now() - desde > 1500) return response;
        actualizarCandado();
      }
    }
    return (await pedirLlave(codigo)) ? window.fetch(...argumentos) : response;
  };
}

// ---------- Candado junto a la inicial ----------
export async function actualizarCandado() {
  const boton = document.querySelector("#cuenta-menu");
  if (!boton || !llave) return;
  let candado = boton.querySelector(".llave-candado");
  if (!candado) {
    candado = nodo("span", { class: "llave-candado", "aria-hidden": "true" });
    boton.append(candado);
  }
  try {
    const datos = await llave.estado();
    candado.dataset.estado = datos.estado;
    boton.title = boton.title.split(" · ")[0] + " · " + (datos.estado === "activa" ? "Este dispositivo puede gastar hasta el " + fecha(datos.vence) : "Este dispositivo todavía no puede gastar");
  } catch {
    candado.dataset.estado = "falta";
  }
}

/** Sección «Este dispositivo» de Tu cuenta. */
export function seccionDispositivo() {
  const estado = nodo("p", { class: "help", id: "llave-mio" }, "Revisando este dispositivo…");
  const boton = nodo("button", { type: "button", class: "button compact", id: "llave-activar", hidden: true });
  const caja = nodo("div", { class: "llave-mio" }, nodo("h3", {}, "Este dispositivo"), estado, boton);
  const pintar = async () => {
    try {
      const datos = await llave.estado();
      const textos = {
        activa: "Puede gastar hasta el " + fecha(datos.vence) + (datos.nombre ? " · " + datos.nombre : "") + ".",
        vencida: "Su permiso de gasto venció. Renuévalo con tu huella.",
        falta: llave.recordada() ? "Tiene su llave. Pon tu huella para poder gastar." : "Todavía no puede gastar. Actívalo una vez con tu huella o tu cara.",
        pendiente: "Espera que quien administra lo apruebe.",
        quitada: "Quitaron su llave. Crea una nueva.",
      };
      estado.textContent = textos[datos.estado] || textos.falta;
      const motivo = datos.estado === "activa" ? "" : datos.estado === "vencida" ? "llave-vencida" : datos.estado === "quitada" ? "llave-quitada" : datos.estado === "pendiente" ? "llave-pendiente" : "llave-falta";
      boton.hidden = !motivo;
      if (motivo) {
        boton.textContent = pedidoDeLlave(motivo, { recordada: llave.recordada(), administra: llave.administra() }).boton;
        boton.onclick = async () => { if (await pedirLlave(motivo)) pintar(); };
      }
    } catch (error) {
      estado.textContent = error.message;
    }
  };
  pintar();
  return caja;
}

// ---------- Administración › Llaves de gasto ----------
// Cada cambio pide la huella de quien administra (la nube lo exige): si falta, se pide y se repite.
export async function conHuella(tarea) {
  try {
    return await tarea();
  } catch (error) {
    if (!MOTIVOS_DE_LLAVE.includes(error.code)) throw error;
    if (!(await pedirLlave(error.code))) throw new Error("No se hizo el cambio: falta confirmar con tu huella.", { cause: error });
    return tarea();
  }
}

export async function abrirLlaves() {
  document.querySelector("#admin-panel")?.close();
  document.querySelector("#llaves-panel")?.remove();
  const estado = nodo("p", { class: "status", role: "status" });
  const lista = nodo("div", { class: "cuenta-lista", id: "llaves-lista" }, nodo("p", { class: "help" }, "Cargando…"));
  const historial = nodo("div", { class: "llaves-historial", id: "llaves-historial" });
  const bloquear = nodo("button", { type: "button", class: "button compact danger", id: "llaves-bloquear" }, "Bloquear todo el gasto");
  let confirmar = false;
  bloquear.addEventListener("click", () => {
    if (!confirmar) {
      confirmar = true;
      bloquear.textContent = "Toca otra vez: quita todas las llaves menos la de este dispositivo";
      return;
    }
    confirmar = false;
    bloquear.textContent = "Bloquear todo el gasto";
    hacer({ accion: "bloquear-todo" }, "Listo: solo este dispositivo puede gastar.");
  });
  const cerrar = nodo("button", { type: "button", class: "button ghost", "aria-label": "Cerrar" }, "Cerrar");
  const dialogo = nodo("dialog", { id: "llaves-panel", class: "cuenta-panel", "aria-labelledby": "llaves-panel-titulo" },
    nodo("div", { class: "dialog-head" }, nodo("h2", { id: "llaves-panel-titulo" }, "Llaves de gasto"), cerrar),
    nodo("p", { class: "help" }, "Cada dispositivo que puede gastar tiene su llave. Aprobar, renovar o quitar pide tu huella."),
    estado, lista,
    nodo("div", { class: "cuenta-acciones" }, bloquear),
    nodo("h3", {}, "Historial de seguridad"), historial);
  cerrar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => dialogo.remove());
  document.body.append(dialogo);
  dialogo.showModal();

  async function hacer(datos, listo) {
    aviso(estado, "Un momento…", "busy");
    try {
      const respuesta = await conHuella(() => llave.accion(datos));
      pintar(respuesta.llaves);
      aviso(estado, listo, "success");
      cargarHistorial();
      actualizarCandado();
    } catch (error) {
      aviso(estado, error.message, "error");
    }
  }

  function fila(item, activos) {
    const botones = [];
    // El equipo que espera aprobación no se aprueba solo: en vez del botón, se dice desde cuál hacerlo.
    const esperaAqui = item.estado === "pendiente" && llave.esDeAqui(item.id);
    if (item.estado === "pendiente" && !esperaAqui) botones.push(["Aprobar", { accion: "aprobar", llave_id: item.id }, "Aprobada: ese dispositivo ya puede gastar."]);
    if (item.estado === "activa" || item.estado === "vencida") botones.push(["Renovar 30 días", { accion: "renovar", llave_id: item.id }, "Renovada por 30 días."]);
    if (item.estado !== "quitada" && !esperaAqui) botones.push(["Quitar", { accion: "quitar", llave_id: item.id }, "Quitada: ese dispositivo ya no puede gastar."]);
    return nodo("div", { class: "cuenta-fila llave-fila", "data-estado": item.estado },
      nodo("div", {}, nodo("b", {}, item.persona || item.email), " ", nodo("span", { class: "help" }, item.email + " · " + item.nombre)),
      nodo("p", { class: "help" }, nodo("span", { class: "llave-chip", "data-estado": item.estado }, ESTADOS[item.estado] || item.estado),
        " · creada " + fecha(item.creada) + (item.estado === "activa" || item.estado === "vencida" ? " · vence " + fecha(item.vence) : "") + " · último uso " + fecha(item.ultimo_uso)),
      esperaAqui ? nodo("p", { class: "help llave-aqui" }, "Es este dispositivo, y no puede aprobarse a sí mismo. " + (activos.length
        ? "Entra a Contraplano desde " + activos.join(" o ") + " y toca Aprobar ahí. Si ya no lo tienes, usa la variable LLAVE_ADMIN_LIBRE en Cloudflare."
        : "Ningún dispositivo de la administración está activo: usa la variable LLAVE_ADMIN_LIBRE en Cloudflare."),
        " ", nodo("button", { type: "button", class: "button compact", onclick: comprobarAqui }, "Ya está aprobado: usar mi huella")) : null,
      botones.length ? nodo("div", { class: "cuenta-acciones" }, botones.map(([texto, datos, listo]) =>
        nodo("button", { type: "button", class: "button compact" + (datos.accion === "quitar" ? " ghost" : ""), onclick: () => hacer(datos, listo) }, texto))) : null);
  }

  // Tras la aprobación (o con la variable de recuperación), la huella deja listo este equipo.
  async function comprobarAqui() {
    aviso(estado, "Sigue lo que pide tu dispositivo…", "busy");
    try {
      await llave.resolver("llave-pendiente");
      pintar((await llave.llaves()).llaves);
      aviso(estado, "Listo: este dispositivo ya está activo.", "success");
      cargarHistorial();
    } catch (error) {
      aviso(estado, error.code === "llave-pendiente" ? "Todavía no está aprobado. Apruébalo desde el dispositivo que figure «Activa»." : error.message, "error");
    }
    actualizarCandado();
  }

  function pintar(llaves) {
    const activos = llaves.filter((item) => item.estado === "activa" && item.rol === "admin").map((item) => item.nombre + " (" + item.email + ")");
    if (!llaves.length) {
      lista.replaceChildren(nodo("p", { class: "help" }, "Todavía no hay llaves. Cada persona activa su dispositivo la primera vez que gasta."));
      return;
    }
    // Agrupadas por persona, con «Quitar todas» si tiene más de una llave sin quitar.
    const personas = new Map();
    for (const item of llaves) personas.set(item.usuario_id, [...(personas.get(item.usuario_id) || []), item]);
    lista.replaceChildren(...[...personas.values()].map((suyas) => {
      const vivas = suyas.filter((item) => item.estado !== "quitada");
      return nodo("div", { class: "llaves-persona" }, suyas.map((item) => fila(item, activos)),
        vivas.length > 1 ? nodo("button", { type: "button", class: "button compact ghost", onclick: () => hacer({ accion: "quitar-todas", usuario_id: suyas[0].usuario_id }, "Se quitaron todas las llaves de " + suyas[0].email + ".") }, "Quitar todas las de " + (suyas[0].persona || suyas[0].email)) : null);
    }));
  }

  async function cargarHistorial() {
    try {
      const { eventos } = await llave.seguridad();
      const textos = {
        "llave-creada": "creó una llave (espera aprobación)", "llave-creada-activa": "activó su primer dispositivo", "llave-aprobada": "aprobó", "llave-recuperada": "activó con la variable de recuperación",
        "llave-renovada": "renovó 30 días", "llave-renovada-huella": "renovó con su huella", "llave-quitada": "quitó", "llaves-quitadas": "quitó todas las llaves de",
        "gasto-bloqueado": "bloqueó todo el gasto", "gasto-grande": "confirmó un gasto grande",
        "clave-guardada": "registró la clave de", "clave-borrada": "borró la clave de", "clave-cloudflare": "volvió a usar la de Cloudflare para",
      };
      historial.replaceChildren(...(eventos.length ? eventos.slice(0, 60).map((evento) => nodo("p", { class: "help" },
        fecha(evento.en) + " · " + (evento.email || "") + " " + (textos[evento.accion] || evento.accion) + (evento.detalle ? " · " + evento.detalle : ""))) : [nodo("p", { class: "help" }, "Sin cambios todavía.")]));
    } catch (error) {
      historial.replaceChildren(nodo("p", { class: "status", "data-tone": "error" }, error.message));
    }
  }

  try {
    pintar((await llave.llaves()).llaves);
  } catch (error) {
    lista.replaceChildren(nodo("p", { class: "status", "data-tone": "error" }, error.message));
  }
  cargarHistorial();
}

/** La llave del dispositivo (para otras pantallas de seguridad, como Claves de servicios). */
export const casoLlave = () => llave;

// ---------- Arranque ----------
export function iniciarLlave(llaveDeLaApp) {
  llave = llaveDeLaApp;
  vigilarGastos();
  actualizarCandado();
}
