// Administración › Claves de servicios: ver si cada clave de IA funciona, registrar o reemplazar una clave
// (la nube la prueba sin gastar antes de guardarla), borrarla o volver a la de Cloudflare.
// La clave nunca vuelve a mostrarse: solo sus últimos 4 caracteres. Cada cambio pide la huella.
import { casoLlave, conHuella } from "./llave.js";
import { aviso, fecha, nodo } from "./claves-piezas.js";
import { tarjetaHiggsfield } from "./higgsfield.js";

const ESTADOS = { funciona: "Funciona", rechazada: "Rechazada o vencida", "sin-saldo": "Sin saldo", "sin-probar": "Sin revisar", "sin-clave": "Sin clave" };
const ORIGEN = { app: "registrada en la app", cloudflare: "guardada en Cloudflare", apagada: "borrada: servicio apagado", ninguna: "sin clave" };
const TONO = { funciona: "activa", rechazada: "quitada", "sin-saldo": "vencida", "sin-probar": "pendiente", "sin-clave": "pendiente" };

/** vuelta: motivo con el que Higgsfield devolvió a la persona a la app ("conectado", "cancelado"…). */
export async function abrirClaves({ vuelta = "" } = {}) {
  const llave = casoLlave();
  document.querySelector("#admin-panel")?.close();
  document.querySelector("#claves-panel")?.remove();
  const estado = nodo("p", { class: "status", role: "status" });
  const lista = nodo("div", { class: "cuenta-lista", id: "claves-lista" }, nodo("p", { class: "help" }, "Cargando…"));
  const revisar = nodo("button", { type: "button", class: "button compact", id: "claves-revisar" }, "Revisar todas");
  const cerrar = nodo("button", { type: "button", class: "button ghost", "aria-label": "Cerrar" }, "Cerrar");
  const dialogo = nodo("dialog", { id: "claves-panel", class: "cuenta-panel", "aria-labelledby": "claves-panel-titulo" },
    nodo("div", { class: "dialog-head" }, nodo("h2", { id: "claves-panel-titulo" }, "Claves de servicios"), cerrar),
    nodo("p", { class: "help" }, "Las claves de IA que usa Contraplano. Una clave registrada aquí reemplaza a la de Cloudflare al instante. Nunca se vuelve a mostrar; solo sus últimos 4 caracteres."),
    nodo("div", { class: "cuenta-acciones" }, revisar), estado, lista,
    nodo("h3", {}, "Con tu plan"), nodo("div", { class: "cuenta-lista" }, tarjetaHiggsfield(vuelta)));
  cerrar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => dialogo.remove());
  document.body.append(dialogo);
  dialogo.showModal();

  async function hacer(datos, { huella = true } = {}) {
    aviso(estado, datos.accion === "guardar" ? "Probando la clave con el servicio (sin gastar)…" : "Un momento…", "busy");
    try {
      const respuesta = await (huella ? conHuella(() => llave.accionClave(datos)) : llave.accionClave(datos));
      pintar(respuesta);
      const revisadas = respuesta.revisadas ? Object.entries(respuesta.revisadas) : [];
      aviso(estado, respuesta.mensaje || (revisadas.length ? "Revisadas: " + revisadas.map(([s, e]) => s + " " + (ESTADOS[e] || "no respondió").toLowerCase()).join(" · ") + "." : "Listo."), "success");
      return true;
    } catch (error) {
      aviso(estado, error.message, "error");
      return false;
    }
  }
  revisar.addEventListener("click", () => hacer({ accion: "revisar-todas" }, { huella: false }));

  function fila(clave) {
    const entrada = nodo("input", { type: "password", autocomplete: "off", spellcheck: "false", placeholder: "Pega la clave nueva", "aria-label": "Clave nueva de " + clave.nombre, id: "clave-" + clave.servicio });
    const formulario = nodo("form", { class: "cuenta-acciones claves-form", hidden: true }, entrada,
      nodo("button", { type: "submit", class: "button compact primary" }, "Probar y guardar"));
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      if (await hacer({ accion: "guardar", servicio: clave.servicio, clave: entrada.value })) entrada.value = "";
    });
    const detalle = [ORIGEN[clave.origen], clave.final4, clave.cambiada_en ? "cambiada " + fecha(clave.cambiada_en) + (clave.cambiada_por ? " por " + clave.cambiada_por : "") : "",
      clave.revisada_en ? "revisada " + fecha(clave.revisada_en) : ""].filter(Boolean).join(" · ");
    return nodo("div", { class: "cuenta-fila clave-fila", "data-servicio": clave.servicio },
      nodo("div", {}, nodo("b", {}, clave.nombre), " ", nodo("span", { class: "llave-chip", "data-estado": TONO[clave.estado] || "pendiente" }, ESTADOS[clave.estado] || clave.estado)),
      nodo("p", { class: "help" }, detalle),
      nodo("div", { class: "cuenta-acciones" },
        nodo("button", { type: "button", class: "button compact", onclick: () => { formulario.hidden = !formulario.hidden; if (!formulario.hidden) entrada.focus(); } }, clave.origen === "ninguna" || clave.origen === "apagada" ? "Registrar clave" : "Cambiar clave"),
        clave.origen === "app" || clave.origen === "cloudflare" ? nodo("button", { type: "button", class: "button compact ghost", onclick: () => hacer({ accion: "revisar", servicio: clave.servicio }, { huella: false }) }, "Revisar") : null,
        clave.origen === "app" || clave.origen === "cloudflare" ? nodo("button", { type: "button", class: "button compact ghost danger", onclick: () => hacer({ accion: "borrar", servicio: clave.servicio }) }, "Borrar") : null,
        (clave.origen === "app" || clave.origen === "apagada") && clave.hayEnCloudflare ? nodo("button", { type: "button", class: "button compact ghost", onclick: () => hacer({ accion: "usar-cloudflare", servicio: clave.servicio }) }, "Usar la de Cloudflare") : null),
      formulario);
  }

  function pintar(datos) {
    lista.replaceChildren(
      datos.cifrado ? null : nodo("p", { class: "status", "data-tone": "warn" }, "Falta el secreto TOKEN_KEY en Cloudflare: sin él no se pueden registrar claves desde la app."),
      ...datos.claves.map(fila));
  }

  async function cargar() {
    lista.replaceChildren(nodo("p", { class: "help" }, "Cargando…"));
    try {
      pintar(await llave.claves());
    } catch (error) {
      lista.replaceChildren(nodo("p", { class: "status", "data-tone": "error" }, error.message),
        nodo("div", { class: "cuenta-acciones" }, nodo("button", { type: "button", class: "button compact", id: "claves-reintentar", onclick: cargar }, "Reintentar")));
    }
  }
  await cargar();
}
