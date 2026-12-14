import { usarCuenta } from "./almacen.js";

// Cuentas propias de la app (pantalla de entrar, invitaciones, menú del usuario y Administración).
// Si la nube no tiene cuentas activadas (sin base de datos), nada de esto aparece y la app funciona como antes.

const API = { headers: { "X-Contraplano": "1", "Content-Type": "application/json" }, credentials: "same-origin" };
let cuentas = { activas: false, usuario: null };

export const cuentaActual = () => cuentas.usuario;
export const cuentasActivas = () => cuentas.activas;

async function api(ruta, { metodo = "GET", datos } = {}) {
  const response = await fetch(ruta, { ...API, method: metodo, body: datos === undefined ? undefined : JSON.stringify(datos), redirect: "manual" });
  const json = response.headers.get("Content-Type")?.includes("json") ? await response.json().catch(() => null) : null;
  if (!response.ok) throw new Error(json?.error?.message || "La nube respondió " + response.status + ". Intenta otra vez.");
  return json || {};
}

// ---------- Utilidades de interfaz (sin depender de app.js) ----------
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

function campo(id, etiqueta, atributos) {
  return nodo("div", {}, nodo("label", { for: id, class: "field-label" }, etiqueta), nodo("input", { id, ...atributos }));
}

function aviso(elemento, texto = "", tono = "") {
  elemento.textContent = texto;
  if (tono) elemento.dataset.tone = tono;
  else delete elemento.dataset.tone;
}

async function enviar(formulario, estado, tarea) {
  const boton = formulario.querySelector("button[type=submit]");
  boton.disabled = true;
  aviso(estado, "Un momento…", "busy");
  try {
    await tarea();
  } catch (error) {
    aviso(estado, error.message, "error");
    boton.disabled = false;
  }
}

const usd = (valor) => "US$ " + Number(valor || 0).toFixed(2);
const fecha = (segundos) => segundos ? new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(segundos * 1000)) : "Nunca";

// ---------- Pantalla de entrar (bloquea la app hasta tener sesión) ----------
function pantallaEntrada(contenido) {
  document.querySelector("#cuenta-dialog")?.remove();
  const dialogo = nodo("dialog", { id: "cuenta-dialog", class: "cuenta-dialog", "aria-labelledby": "cuenta-titulo" },
    nodo("p", { class: "cuenta-marca" }, "contraplano", nodo("span", {}, ".")), contenido);
  // No se puede cerrar con Escape: sin sesión la app no funciona.
  dialogo.addEventListener("cancel", (evento) => evento.preventDefault());
  document.body.append(dialogo);
  dialogo.showModal();
  dialogo.querySelector("input")?.focus();
  return dialogo;
}

function formularioEntrar(mensaje = "") {
  const estado = nodo("p", { class: "status", role: "status" });
  const formulario = nodo("form", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, "Entrar"),
    mensaje ? nodo("p", { class: "help" }, mensaje) : null,
    campo("cuenta-email", "Correo", { type: "email", autocomplete: "username", required: true, maxlength: 200 }),
    campo("cuenta-clave", "Contraseña", { type: "password", autocomplete: "current-password", required: true, maxlength: 200 }),
    nodo("button", { type: "submit", class: "button primary" }, "Entrar"),
    estado,
    nodo("p", { class: "help" }, "¿Olvidaste tu contraseña? Pide a la administradora un enlace para crear una nueva."));
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, async () => {
      await api("/api/auth/entrar", { metodo: "POST", datos: { email: formulario.querySelector("#cuenta-email").value, clave: formulario.querySelector("#cuenta-clave").value } });
      location.reload();
    });
  });
  return formulario;
}

function formularioPrimerAdmin() {
  const estado = nodo("p", { class: "status", role: "status" });
  const formulario = nodo("form", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, "Crea tu cuenta de administradora"),
    nodo("p", { class: "help" }, "Es la primera vez que se usan cuentas en Contraplano. Esta cuenta podrá invitar a otras personas. Tu conexión con Google Drive pasa a esta cuenta."),
    campo("cuenta-nombre", "Nombre", { autocomplete: "name", maxlength: 80 }),
    campo("cuenta-email", "Correo", { type: "email", autocomplete: "username", required: true, maxlength: 200 }),
    campo("cuenta-clave", "Contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10, maxlength: 200 }),
    nodo("button", { type: "submit", class: "button primary" }, "Crear cuenta y entrar"),
    estado);
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, async () => {
      await api("/api/auth/primer-admin", { metodo: "POST", datos: { nombre: formulario.querySelector("#cuenta-nombre").value, email: formulario.querySelector("#cuenta-email").value, clave: formulario.querySelector("#cuenta-clave").value } });
      location.reload();
    });
  });
  return formulario;
}

function formularioEnlace(token, enlace) {
  const invitacion = enlace.tipo === "invitacion";
  const estado = nodo("p", { class: "status", role: "status" });
  const formulario = nodo("form", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, invitacion ? "Te invitaron a Contraplano" : "Crea una nueva contraseña"),
    nodo("p", { class: "help" }, (invitacion ? "Tu cuenta será " : "Cuenta: ") + enlace.email),
    invitacion ? campo("cuenta-nombre", "Tu nombre", { autocomplete: "name", maxlength: 80 }) : null,
    campo("cuenta-clave", "Contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10, maxlength: 200 }),
    nodo("button", { type: "submit", class: "button primary" }, invitacion ? "Crear mi cuenta" : "Guardar y entrar"),
    estado);
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, async () => {
      await api("/api/auth/enlace", { metodo: "POST", datos: { token, nombre: formulario.querySelector("#cuenta-nombre")?.value || "", clave: formulario.querySelector("#cuenta-clave").value } });
      quitarEnlaceDeLaDireccion();
      location.reload();
    });
  });
  return formulario;
}

function quitarEnlaceDeLaDireccion() {
  const url = new URL(location.href);
  url.searchParams.delete("enlace");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
}

// ---------- Si la sesión termina mientras se usa la app ----------
function vigilarSesion() {
  const original = window.fetch.bind(window);
  window.fetch = async (...argumentos) => {
    const response = await original(...argumentos);
    if (response.status === 401) {
      const destino = new URL(argumentos[0] instanceof Request ? argumentos[0].url : String(argumentos[0]), location.href);
      if (destino.origin === location.origin && destino.pathname.startsWith("/api/") && !destino.pathname.startsWith("/api/auth/")) {
        const datos = await response.clone().json().catch(() => null);
        if (datos?.error?.code === "sin-sesion" && !document.querySelector("#cuenta-dialog")) {
          pantallaEntrada(formularioEntrar("Tu sesión terminó. Vuelve a entrar; tu trabajo quedó guardado en este navegador."));
        }
      }
    }
    return response;
  };
}

// ---------- Menú del usuario ----------
function menuUsuario(usuario) {
  const acciones = document.querySelector(".topbar .nav-actions");
  if (!acciones) return;
  const inicial = (usuario.nombre || usuario.email).trim().charAt(0).toUpperCase();
  const boton = nodo("button", { type: "button", class: "button ghost icon-button cuenta-boton", id: "cuenta-menu", "aria-label": "Tu cuenta", title: usuario.email, onclick: () => abrirCuenta(usuario) }, nodo("span", { class: "cuenta-inicial", "aria-hidden": "true" }, inicial));
  // La inicial de la cuenta queda arriba, junto al menú ≡.
  acciones.insertBefore(boton, acciones.querySelector("#open-menu"));
}

function dialogoSimple(id, titulo, ...contenido) {
  document.querySelector("#" + id)?.remove();
  const cerrar = nodo("button", { type: "button", class: "button ghost", "aria-label": "Cerrar", onclick: () => dialogo.close() }, "Cerrar");
  const dialogo = nodo("dialog", { id, class: "cuenta-panel", "aria-labelledby": id + "-titulo" },
    nodo("div", { class: "dialog-head" }, nodo("h2", { id: id + "-titulo" }, titulo), cerrar), ...contenido);
  dialogo.addEventListener("close", () => dialogo.remove());
  document.body.append(dialogo);
  dialogo.showModal();
  return dialogo;
}

async function abrirCuenta(usuario) {
  const gasto = nodo("p", { class: "help" }, "Calculando tu gasto del mes…");
  const estado = nodo("p", { class: "status", role: "status" });
  const cambio = nodo("form", { class: "cuenta-form" },
    nodo("h3", {}, "Cambiar contraseña"),
    campo("clave-actual", "Contraseña actual", { type: "password", autocomplete: "current-password", required: true }),
    campo("clave-nueva", "Nueva contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10 }),
    nodo("button", { type: "submit", class: "button" }, "Cambiar contraseña"),
    estado);
  cambio.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(cambio, estado, async () => {
      await api("/api/auth/clave", { metodo: "POST", datos: { actual: cambio.querySelector("#clave-actual").value, nueva: cambio.querySelector("#clave-nueva").value } });
      cambio.reset();
      aviso(estado, "Listo. Se cerró la sesión en tus otros equipos.", "success");
      cambio.querySelector("button[type=submit]").disabled = false;
    });
  });
  dialogoSimple("cuenta-panel", usuario.nombre || "Tu cuenta",
    nodo("p", {}, usuario.email + (usuario.rol === "admin" ? " · administradora" : "")),
    gasto,
    usuario.rol === "admin" ? nodo("button", { type: "button", class: "button primary", onclick: abrirAdministracion }, "Administración") : null,
    cambio,
    nodo("div", { class: "cuenta-salir" },
      nodo("button", { type: "button", class: "button ghost", onclick: () => salir("/api/auth/salir") }, "Salir"),
      nodo("button", { type: "button", class: "button ghost", onclick: () => salir("/api/auth/salir-todo") }, "Salir en todos los equipos")));
  try {
    const mio = await api("/api/auth/mi-gasto");
    gasto.textContent = "Gasto de IA este mes: " + usd(mio.mes) + (mio.limite_usd === null ? " (sin límite)." : " de " + usd(mio.limite_usd) + ".");
  } catch (error) {
    gasto.textContent = error.message;
  }
}

async function salir(ruta) {
  await api(ruta, { metodo: "POST" }).catch(() => {});
  location.reload();
}

// ---------- Administración ----------
async function abrirAdministracion() {
  document.querySelector("#cuenta-panel")?.close();
  const lista = nodo("div", { class: "cuenta-lista" }, nodo("p", { class: "help" }, "Cargando…"));
  const resultado = nodo("div", { class: "cuenta-enlace", hidden: true });
  const estado = nodo("p", { class: "status", role: "status" });
  const invitar = nodo("form", { class: "cuenta-form" },
    nodo("h3", {}, "Invitar a alguien"),
    campo("invitar-email", "Correo", { type: "email", required: true, maxlength: 200 }),
    campo("invitar-limite", "Límite de gasto al mes (US$, vacío = sin límite)", { type: "number", min: "0", step: "0.5", value: "10" }),
    nodo("div", {}, nodo("label", { for: "invitar-rol", class: "field-label" }, "Rol"),
      nodo("select", { id: "invitar-rol" }, nodo("option", { value: "usuario" }, "Usuario"), nodo("option", { value: "admin" }, "Administradora"))),
    nodo("button", { type: "submit", class: "button primary" }, "Crear enlace de invitación"),
    estado);
  invitar.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(invitar, estado, async () => {
      const limite = invitar.querySelector("#invitar-limite").value.trim();
      const datos = await api("/api/admin/invitar", { metodo: "POST", datos: { email: invitar.querySelector("#invitar-email").value, rol: invitar.querySelector("#invitar-rol").value, limite_usd: limite === "" ? null : Number(limite) } });
      mostrarEnlace(resultado, datos.enlace, "Envía este enlace a la persona (vence en 7 días, sirve una sola vez):");
      aviso(estado);
      invitar.reset();
      invitar.querySelector("button[type=submit]").disabled = false;
    });
  });
  dialogoSimple("admin-panel", "Administración", nodo("h3", {}, "Cuentas"), lista, resultado, invitar);

  async function cargar() {
    try {
      const { usuarios } = await api("/api/admin/usuarios");
      lista.replaceChildren(...usuarios.map((usuario) => filaUsuario(usuario, cargar, resultado)));
    } catch (error) {
      lista.replaceChildren(nodo("p", { class: "status", "data-tone": "error" }, error.message));
    }
  }
  await cargar();
}

function filaUsuario(usuario, recargar, resultado) {
  const estado = nodo("p", { class: "status", role: "status" });
  const limite = nodo("input", { type: "number", min: "0", step: "0.5", value: usuario.limite_usd ?? "", placeholder: "Sin límite", "aria-label": "Límite de " + usuario.email + " en US$" });
  const guardarLimite = async () => {
    const valor = limite.value.trim();
    try {
      await api("/api/admin/usuario", { metodo: "POST", datos: { usuario_id: usuario.id, limite_usd: valor === "" ? null : Number(valor) } });
      aviso(estado, "Límite guardado.", "success");
    } catch (error) {
      aviso(estado, error.message, "error");
    }
  };
  return nodo("div", { class: "cuenta-fila" + (usuario.activo ? "" : " inactiva") },
    nodo("div", {}, nodo("b", {}, usuario.nombre || usuario.email), " ", nodo("span", { class: "help" }, usuario.email + " · " + (usuario.rol === "admin" ? "administradora" : "usuario") + (usuario.activo ? "" : " · desactivada"))),
    nodo("p", { class: "help" }, "Este mes: " + usd(usuario.gasto_mes) + (usuario.limite_usd === null ? " · sin límite" : " de " + usd(usuario.limite_usd)) + " · último acceso: " + fecha(usuario.ultimo_acceso)),
    nodo("div", { class: "cuenta-acciones" },
      limite,
      nodo("button", { type: "button", class: "button compact", onclick: guardarLimite }, "Guardar límite"),
      nodo("button", { type: "button", class: "button compact ghost", onclick: async () => {
        try {
          const datos = await api("/api/admin/enlace-clave", { metodo: "POST", datos: { usuario_id: usuario.id } });
          mostrarEnlace(resultado, datos.enlace, "Enlace para que " + usuario.email + " cree una nueva contraseña (vence en 24 horas):");
        } catch (error) { aviso(estado, error.message, "error"); }
      } }, "Enlace de nueva contraseña"),
      // Nadie puede desactivarse a sí misma (la nube también lo impide).
      usuario.id === cuentas.usuario?.id ? null : nodo("button", { type: "button", class: "button compact ghost", onclick: async () => {
        try {
          await api("/api/admin/usuario", { metodo: "POST", datos: { usuario_id: usuario.id, activo: !usuario.activo } });
          await recargar();
        } catch (error) { aviso(estado, error.message, "error"); }
      } }, usuario.activo ? "Desactivar" : "Activar")),
    estado);
}

function mostrarEnlace(caja, enlace, texto) {
  const entrada = nodo("input", { type: "text", readonly: true, value: enlace, "aria-label": "Enlace" });
  const copiar = nodo("button", { type: "button", class: "button compact", onclick: async () => {
    try { await navigator.clipboard.writeText(enlace); copiar.textContent = "Copiado"; } catch { entrada.select(); }
  } }, "Copiar enlace");
  caja.replaceChildren(nodo("p", { class: "help" }, texto), nodo("div", { class: "field-row" }, entrada, copiar));
  caja.hidden = false;
}

// ---------- Gastos que calcula la app (imágenes, videos, audio) ----------
export function reportarGasto({ proveedor, modelo, costo, detalle }) {
  if (!cuentas.activas || !cuentas.usuario || !Number.isFinite(costo) || costo < 0) return;
  api("/api/auth/gasto", { metodo: "POST", datos: { proveedor, modelo, costo, detalle } }).catch(() => {});
}

// ---------- Arranque ----------
// Devuelve true si la app puede arrancar; false si primero hay que entrar (la pantalla ya está visible).
export async function iniciarCuentas() {
  if (!["https:", "http:"].includes(location.protocol)) return true;
  let estado = null;
  try {
    const response = await fetch("/api/auth/estado", { headers: { "X-Contraplano": "1" }, credentials: "same-origin", redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (response.ok && response.headers.get("Content-Type")?.includes("json")) estado = await response.json();
  } catch { /* Sin nube: la app funciona como antes. */ }
  if (!estado?.cuentas) return true;
  cuentas = { activas: true, usuario: estado.usuario || null };
  const token = new URL(location.href).searchParams.get("enlace");
  if (token) {
    try {
      const enlace = await api("/api/auth/enlace?token=" + encodeURIComponent(token));
      pantallaEntrada(formularioEnlace(token, enlace));
      return false;
    } catch (error) {
      quitarEnlaceDeLaDireccion();
      if (!cuentas.usuario) {
        pantallaEntrada(formularioEntrar(error.message));
        return false;
      }
    }
  }
  if (!cuentas.usuario) {
    pantallaEntrada(estado.primerAdmin ? formularioPrimerAdmin() : formularioEntrar());
    return false;
  }
  usarCuenta(cuentas.usuario);
  vigilarSesion();
  return true;
}

// El menú se agrega cuando la barra superior ya existe (después de arrancar la app).
export function mostrarMenuCuenta() {
  if (cuentas.activas && cuentas.usuario && !document.querySelector("#cuenta-menu")) menuUsuario(cuentas.usuario);
}
