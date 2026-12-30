// Administración › Claves de servicios › Higgsfield: conectar la cuenta (gasta los créditos del plan, sin clave),
// ver los créditos y revisar qué acepta cada modelo. En esta fase nada genera ni gasta.
import { casoLlave, conHuella } from "./llave.js";
import { aviso, fecha, nodo } from "./claves-piezas.js";

/** Aviso al volver de Higgsfield (?higgsfield=…). */
export const VUELTA_HIGGSFIELD = {
  conectado: ["Higgsfield quedó conectado.", "success"],
  cancelado: ["No se conectó Higgsfield: cancelaste el permiso.", "warn"],
  ajena: ["Higgsfield ya lo conectó otra persona. Solo esa persona puede cambiarlo.", "error"],
  "sin-permiso": ["Solo quien administra Contraplano puede conectar Higgsfield.", "error"],
  fallo: ["Higgsfield no completó la conexión. Intenta otra vez.", "error"],
};

const creditos = (n) => new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2, useGrouping: "always" }).format(n);
const dicho = (valor, si = "Sí") => valor === true ? si : valor === false ? "No" : "No lo dice";

function tablaDeModelos(informe) {
  const grupos = informe.consultas.filter((c) => c.modelos.length);
  if (!grupos.length) return nodo("p", { class: "help" }, "Higgsfield no entregó la lista en un formato que la app entienda. Descarga el informe para revisarlo.");
  return nodo("div", {}, grupos.map((grupo) => nodo("details", { class: "higgs-modelos" },
    nodo("summary", {}, (grupo.tipo === "video" ? "Video" : "Imagen") + " · " + grupo.modelos.length + (grupo.modelos.length === 1 ? " modelo" : " modelos")),
    nodo("div", { class: "higgs-tabla" }, nodo("table", {},
      nodo("thead", {}, nodo("tr", {}, ["Modelo", "Primer cuadro", "Referencias", "Audio"].map((t) => nodo("th", { scope: "col" }, t)))),
      nodo("tbody", {}, grupo.modelos.map((m) => nodo("tr", {}, nodo("th", { scope: "row" }, m.nombre), nodo("td", {}, dicho(m.primerCuadro)),
        nodo("td", {}, dicho(m.referencias, m.maxReferencias ? "Hasta " + m.maxReferencias : "Sí")), nodo("td", {}, dicho(m.audio))))))))));
}

export function tarjetaHiggsfield(vuelta = "") {
  const llave = casoLlave();
  const estado = nodo("p", { class: "status", role: "status" });
  const chip = nodo("span", { class: "llave-chip", "data-estado": "pendiente" }, "…");
  const detalle = nodo("p", { class: "help" });
  const botones = nodo("div", { class: "cuenta-acciones" });
  const resultado = nodo("div", { class: "higgs-resultado" });
  const tarjeta = nodo("div", { class: "cuenta-fila higgs-fila", id: "higgsfield" }, nodo("div", {}, nodo("b", {}, "Higgsfield (tu plan)"), " ", chip), detalle, botones, estado, resultado);
  let saldo = null;

  async function hacer(accion, { huella = false, espera = "Un momento…" } = {}) {
    aviso(estado, espera, "busy");
    for (const boton of botones.children) boton.disabled = true;
    try {
      const datos = await (huella ? conHuella(() => llave.accionHiggsfield({ accion })) : llave.accionHiggsfield({ accion }));
      if (datos.ir) { location.assign(datos.ir); return; }
      if (datos.saldo) saldo = datos.saldo;
      if (accion === "desconectar") { saldo = null; resultado.replaceChildren(); }
      if (datos.informe) mostrarInforme(datos.informe);
      pintar(datos);
      aviso(estado, datos.mensaje || (accion === "creditos" && saldo?.creditos === null ? "Higgsfield respondió, pero no dijo cuántos créditos quedan. Míralo en su página." : ""), datos.mensaje ? "success" : "warn");
    } catch (error) {
      await cargar().catch(() => {});
      aviso(estado, error.message, "error");
    }
  }

  function mostrarInforme(informe) {
    const texto = JSON.stringify(informe, null, 2);
    const descargar = nodo("button", { type: "button", class: "button compact", id: "higgs-descargar", onclick: () => {
      const enlace = nodo("a", { href: URL.createObjectURL(new Blob([texto], { type: "application/json" })), download: "higgsfield-modelos.json" });
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
    } }, "Descargar informe");
    resultado.replaceChildren(tablaDeModelos(informe),
      nodo("p", { class: "help" }, "El informe dice qué acepta cada modelo. No lleva datos de tu cuenta y la revisión no gastó créditos."), nodo("div", { class: "cuenta-acciones" }, descargar));
  }

  const boton = (texto, id, alTocar, clase = "") => nodo("button", { type: "button", id, class: "button compact" + clase, onclick: alTocar }, texto);

  function pintar({ higgsfield: h, cifrado }) {
    const conectar = (texto) => boton(texto, "higgs-conectar", () => hacer("conectar", { huella: true, espera: "Abriendo Higgsfield…" }), " primary");
    const desconectar = () => boton("Desconectar", "higgs-desconectar", () => hacer("desconectar", { huella: true }), " ghost danger");
    chip.textContent = !h.conectado ? "Sin conectar" : h.vencida ? "Volver a conectar" : "Conectado";
    chip.dataset.estado = !h.conectado ? "pendiente" : h.vencida ? "vencida" : "activa";
    if (!h.conectado) {
      detalle.textContent = cifrado ? "Entra con tu cuenta de Higgsfield para usar los créditos del plan que ya pagas. No se copia ninguna clave." : "Falta el secreto TOKEN_KEY en Cloudflare: sin él no se puede guardar la conexión.";
      botones.replaceChildren(...(cifrado ? [conectar("Conectar Higgsfield")] : []));
      return;
    }
    if (!h.mia) {
      detalle.textContent = "Lo conectó " + (h.por || "otra persona") + ". Solo esa persona puede usar su plan.";
      botones.replaceChildren(desconectar());
      return;
    }
    detalle.textContent = [typeof saldo?.creditos === "number" ? creditos(saldo.creditos) + " créditos disponibles" : "", saldo?.plan ? "plan " + saldo.plan : "", "conectado " + fecha(h.desde)].filter(Boolean).join(" · ");
    botones.replaceChildren(...(h.vencida ? [conectar("Volver a conectar")] : [
      boton("Actualizar créditos", "higgs-creditos", () => hacer("creditos", { espera: "Consultando tus créditos…" })),
      boton("Revisar modelos", "higgs-revisar", () => hacer("revisar", { espera: "Leyendo los modelos de Higgsfield (sin gastar)…" }))]), desconectar());
  }

  async function cargar() {
    const datos = await llave.higgsfield();
    pintar(datos);
    return datos.higgsfield;
  }

  async function abrir() {
    aviso(estado, "Revisando la conexión…", "busy");
    botones.replaceChildren();
    try {
      const h = await cargar();
      aviso(estado);
      const usable = h.conectado && h.mia && !h.vencida;
      if (usable) await hacer("creditos", { espera: "Consultando tus créditos…" });
      const [texto, tono] = VUELTA_HIGGSFIELD[vuelta] || [];
      if (texto && !(vuelta === "conectado" && (!usable || estado.dataset.tone === "error"))) aviso(estado, texto, tono);
      if (vuelta) tarjeta.scrollIntoView({ block: "nearest" });
    } catch (error) {
      aviso(estado, error.message, "error");
      botones.replaceChildren(boton("Reintentar", "higgs-reintentar", abrir));
    }
  }
  abrir();
  return tarjeta;
}
