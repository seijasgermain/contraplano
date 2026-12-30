// Pantallas de las cuentas (entrar, invitaciones, menú del usuario y Administración).
// Solo pintan y avisan: cada acción la hace el caso de uso «sesion» (src/casos/sesion.js), que llega desde main.js.
// Si la nube no tiene cuentas activadas, nada de esto aparece y la app funciona como antes.
import { usaClave } from "../dominio/cuentas.js";
import { abrirLlaves, seccionDispositivo } from "./llave.js";
import { abrirClaves } from "./claves.js";

/** @type {ReturnType<typeof import("../casos/sesion.js").crearSesion>} */
let sesion;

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
  (dialogo.querySelector(".cuenta-google") || dialogo.querySelector("input"))?.focus();
  return dialogo;
}

// Botón «Entrar con Google»: lleva a Google y vuelve con la sesión abierta.
function botonGoogle(texto = "Entrar con Google") {
  return nodo("button", { type: "button", class: "button primary cuenta-google", onclick: () => sesion.entrarConGoogle() },
    nodo("span", { class: "cuenta-google-g", "aria-hidden": "true" }, "G"), texto);
}

function formularioEntrar(mensaje = "") {
  const google = sesion.google();
  const estado = nodo("p", { class: "status", role: "status" });
  if (mensaje) aviso(estado, mensaje, "error");
  const formulario = nodo("form", { class: "cuenta-form" + (google ? " cuenta-respaldo" : "") },
    google ? null : nodo("h2", { id: "cuenta-titulo" }, "Entrar"),
    campo("cuenta-email", "Correo", { type: "email", autocomplete: "username", required: true, maxlength: 200 }),
    campo("cuenta-clave", "Contraseña", { type: "password", autocomplete: "current-password", required: true, maxlength: 200 }),
    nodo("button", { type: "submit", class: google ? "button" : "button primary" }, "Entrar"),
    google ? null : estado,
    nodo("p", { class: "help" }, "¿Olvidaste tu contraseña? Pide un enlace a quien administra Contraplano para crear una nueva."));
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, () => sesion.entrar(formulario.querySelector("#cuenta-email").value, formulario.querySelector("#cuenta-clave").value));
  });
  if (!google) return formulario;
  // Con Google, la contraseña queda plegada: es solo el respaldo de la administradora.
  return nodo("div", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, "Entrar"),
    nodo("p", { class: "help" }, "Entra con la cuenta de Google (Gmail) a la que te invitaron."),
    botonGoogle(),
    estado,
    nodo("details", { class: "cuenta-plegado" }, nodo("summary", {}, "Entrar con contraseña (administración)"), formulario));
}

function formularioPrimerAdmin(mensaje = "") {
  const estado = nodo("p", { class: "status", role: "status" });
  if (mensaje) aviso(estado, mensaje, "error");
  const formulario = nodo("form", { class: "cuenta-form" },
    sesion.google() ? null : nodo("h2", { id: "cuenta-titulo" }, "Crea tu cuenta de administración"),
    sesion.google() ? null : nodo("p", { class: "help" }, "Es la primera vez que se usan cuentas en Contraplano. Esta cuenta podrá invitar a otras personas. Tu conexión con Google Drive pasa a esta cuenta."),
    campo("cuenta-nombre", "Nombre", { autocomplete: "name", maxlength: 80 }),
    campo("cuenta-email", "Correo", { type: "email", autocomplete: "username", required: true, maxlength: 200 }),
    campo("cuenta-clave", "Contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10, maxlength: 200 }),
    nodo("button", { type: "submit", class: sesion.google() ? "button" : "button primary" }, "Crear cuenta y entrar"),
    sesion.google() ? null : estado);
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, () => sesion.crearPrimeraAdmin({
      nombre: formulario.querySelector("#cuenta-nombre").value, email: formulario.querySelector("#cuenta-email").value, clave: formulario.querySelector("#cuenta-clave").value,
    }));
  });
  if (!sesion.google()) return formulario;
  return nodo("div", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, "Crea tu cuenta de administración"),
    nodo("p", { class: "help" }, "Es la primera vez que se usan cuentas en Contraplano. Entra con tu Gmail: esta cuenta podrá invitar a otras personas y tu conexión con Google Drive pasa a ella."),
    botonGoogle("Crear mi cuenta con Google"),
    estado,
    nodo("details", { class: "cuenta-plegado" }, nodo("summary", {}, "Crearla con correo y contraseña"), formulario));
}

function formularioEnlace(enlace) {
  const invitacion = enlace.tipo === "invitacion";
  const estado = nodo("p", { class: "status", role: "status" });
  const conClave = enlace.clave !== false;
  const formulario = conClave ? nodo("form", { class: "cuenta-form" },
    invitacion ? campo("cuenta-nombre", "Tu nombre", { autocomplete: "name", maxlength: 80 }) : null,
    campo("cuenta-clave", "Contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10, maxlength: 200 }),
    nodo("button", { type: "submit", class: enlace.google && invitacion ? "button" : "button primary" }, invitacion ? "Crear mi cuenta" : "Guardar y entrar")) : null;
  formulario?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(formulario, estado, () => sesion.usarEnlace(enlace.token, { nombre: formulario.querySelector("#cuenta-nombre")?.value || "", clave: formulario.querySelector("#cuenta-clave").value }));
  });
  const google = enlace.google && invitacion;
  return nodo("div", { class: "cuenta-form" },
    nodo("h2", { id: "cuenta-titulo" }, invitacion ? "Te invitaron a Contraplano" : "Crea una nueva contraseña"),
    nodo("p", { class: "help" }, (invitacion ? "Tu cuenta será " : "Cuenta: ") + enlace.email + (google ? ". Entra con esa misma cuenta de Google." : "")),
    google ? botonGoogle() : null,
    google && conClave ? nodo("details", { class: "cuenta-plegado" }, nodo("summary", {}, "Usar contraseña"), formulario) : formulario,
    estado);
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

// Contraseña: cambiarla, o crear una de respaldo (administradora que entró con Google). Sin Google, como siempre.
function formularioClave(usuario) {
  if (!usaClave(usuario, sesion.google())) return null;
  const crear = !usuario.clave;
  const estado = nodo("p", { class: "status", role: "status" });
  const cambio = nodo("form", { class: "cuenta-form" },
    nodo("h3", {}, crear ? "Contraseña de respaldo" : "Cambiar contraseña"),
    crear ? nodo("p", { class: "help" }, "Por si un día no puedes entrar con Google.") : campo("clave-actual", "Contraseña actual", { type: "password", autocomplete: "current-password", required: true }),
    campo("clave-nueva", "Nueva contraseña (mínimo 10 caracteres)", { type: "password", autocomplete: "new-password", required: true, minlength: 10 }),
    nodo("button", { type: "submit", class: "button" }, crear ? "Crear contraseña" : "Cambiar contraseña"),
    estado);
  cambio.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(cambio, estado, async () => {
      await sesion.cambiarClave({ actual: cambio.querySelector("#clave-actual")?.value, nueva: cambio.querySelector("#clave-nueva").value });
      cambio.reset();
      aviso(estado, "Listo. Se cerró la sesión en tus otros equipos.", "success");
      cambio.querySelector("button[type=submit]").disabled = false;
    });
  });
  return cambio;
}

async function abrirCuenta(usuario) {
  const gasto = nodo("p", { class: "help" }, "Calculando tu gasto del mes…");
  const formas = [usuario.google ? "Google" : "", usuario.clave ? "contraseña" : ""].filter(Boolean).join(" y ");
  dialogoSimple("cuenta-panel", usuario.nombre || "Tu cuenta",
    nodo("p", {}, usuario.email + (usuario.rol === "admin" ? " · administración" : "")),
    formas ? nodo("p", { class: "help" }, "Entras con " + formas + ".") : null,
    gasto,
    usuario.rol === "admin" ? nodo("button", { type: "button", class: "button primary", onclick: abrirAdministracion }, "Administración")
      : nodo("p", { class: "help", id: "cuenta-sin-admin" }, "Esta cuenta no administra Contraplano. Para ver Administración, sal y entra con la cuenta que administra."),
    seccionDispositivo(),
    formularioClave(usuario),
    nodo("div", { class: "cuenta-salir" },
      nodo("button", { type: "button", class: "button ghost", onclick: () => sesion.salir() }, "Salir"),
      nodo("button", { type: "button", class: "button ghost", onclick: () => sesion.salir(true) }, "Salir en todos los equipos")));
  try {
    const mio = await sesion.miGasto();
    gasto.textContent = "Gasto de IA este mes: " + usd(mio.mes) + (mio.limite_usd === null ? " (sin límite)." : " de " + usd(mio.limite_usd) + ".");
  } catch (error) {
    gasto.textContent = error.message;
  }
}

// ---------- Administración ----------
async function abrirAdministracion() {
  document.querySelector("#cuenta-panel")?.close();
  const lista = nodo("div", { class: "cuenta-lista" }, nodo("p", { class: "help" }, "Cargando…"));
  const resultado = nodo("div", { class: "cuenta-enlace", hidden: true });
  const estado = nodo("p", { class: "status", role: "status" });
  const invitar = nodo("form", { class: "cuenta-form" },
    nodo("h3", {}, "Invitar a alguien"),
    sesion.google() ? nodo("p", { class: "help" }, "Escribe su Gmail: podrá entrar con «Entrar con Google» usando ese correo, o abriendo el enlace.") : null,
    campo("invitar-email", sesion.google() ? "Correo de Google (Gmail)" : "Correo", { type: "email", required: true, maxlength: 200 }),
    campo("invitar-limite", "Límite de gasto al mes (US$, vacío = sin límite)", { type: "number", min: "0", step: "0.5", value: "10" }),
    nodo("div", {}, nodo("label", { for: "invitar-rol", class: "field-label" }, "Rol"),
      nodo("select", { id: "invitar-rol" }, nodo("option", { value: "usuario" }, "Usuario"), nodo("option", { value: "admin" }, "Administración"))),
    nodo("button", { type: "submit", class: "button primary" }, "Crear enlace de invitación"),
    estado);
  invitar.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviar(invitar, estado, async () => {
      const limite = invitar.querySelector("#invitar-limite").value.trim();
      const datos = await sesion.invitar({ email: invitar.querySelector("#invitar-email").value, rol: invitar.querySelector("#invitar-rol").value, limite_usd: limite === "" ? null : Number(limite) });
      mostrarEnlace(resultado, datos.enlace, "Envía este enlace a la persona (vence en 7 días, sirve una sola vez):");
      aviso(estado);
      invitar.reset();
      invitar.querySelector("button[type=submit]").disabled = false;
    });
  });
  dialogoSimple("admin-panel", "Administración",
    nodo("div", { class: "cuenta-acciones" }, nodo("button", { type: "button", class: "button", id: "abrir-llaves", onclick: abrirLlaves }, "🔒 Llaves de gasto"),
      nodo("button", { type: "button", class: "button", id: "abrir-claves", onclick: () => abrirClaves() }, "🔑 Claves de servicios")),
    nodo("h3", {}, "Cuentas"), lista, resultado, invitar);

  async function cargar() {
    try {
      const { usuarios } = await sesion.usuarios();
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
      await sesion.cambiarUsuario({ usuario_id: usuario.id, limite_usd: valor === "" ? null : Number(valor) });
      aviso(estado, "Límite guardado.", "success");
    } catch (error) {
      aviso(estado, error.message, "error");
    }
  };
  const formas = [usuario.google ? "Google" : "", usuario.clave ? "contraseña" : ""].filter(Boolean).join(" + ") || "aún no entra";
  return nodo("div", { class: "cuenta-fila" + (usuario.activo ? "" : " inactiva") },
    nodo("div", {}, nodo("b", {}, usuario.nombre || usuario.email), " ", nodo("span", { class: "help" }, usuario.email + " · " + (usuario.rol === "admin" ? "administración" : "usuario") + " · " + formas + (usuario.activo ? "" : " · desactivada"))),
    nodo("p", { class: "help" }, "Este mes: " + usd(usuario.gasto_mes) + (usuario.limite_usd === null ? " · sin límite" : " de " + usd(usuario.limite_usd)) + " · último acceso: " + fecha(usuario.ultimo_acceso)),
    nodo("div", { class: "cuenta-acciones" },
      limite,
      nodo("button", { type: "button", class: "button compact", onclick: guardarLimite }, "Guardar límite"),
      usaClave(usuario, sesion.google()) ? nodo("button", { type: "button", class: "button compact ghost", onclick: async () => {
        try {
          const datos = await sesion.enlaceClave(usuario.id);
          mostrarEnlace(resultado, datos.enlace, "Enlace para que " + usuario.email + " cree una nueva contraseña (vence en 24 horas):");
        } catch (error) { aviso(estado, error.message, "error"); }
      } }, "Enlace de nueva contraseña") : null,
      // Nadie puede desactivarse a sí misma (la nube también lo impide).
      usuario.id === sesion.usuario()?.id ? null : nodo("button", { type: "button", class: "button compact ghost", onclick: async () => {
        try {
          await sesion.cambiarUsuario({ usuario_id: usuario.id, activo: !usuario.activo });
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

// ---------- Arranque ----------
// Devuelve true si la app puede arrancar; false si primero hay que entrar (la pantalla ya está visible).
export async function iniciarCuentas(sesionDeLaApp) {
  sesion = sesionDeLaApp;
  const { pantalla, mensaje, enlace } = await sesion.iniciar();
  if (pantalla === "enlace") pantallaEntrada(formularioEnlace(enlace));
  if (pantalla === "primera-admin") pantallaEntrada(formularioPrimerAdmin(mensaje));
  if (pantalla === "entrar") pantallaEntrada(formularioEntrar(mensaje));
  if (pantalla !== "app") return false;
  if (sesion.usuario()) vigilarSesion();
  return true;
}

// El menú se agrega cuando la barra superior ya existe (después de arrancar la app).
export function mostrarMenuCuenta() {
  const usuario = sesion?.usuario();
  if (sesion?.activas() && usuario && !document.querySelector("#cuenta-menu")) menuUsuario(usuario);
}
