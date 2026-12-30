// Recorte de un collage de referencias: la imagen con sus líneas de corte (se mueven con el dedo, el ratón o las flechas)
// y debajo cada vista ya recortada, con sus botones. La app da los datos (api); aquí solo se dibuja.
import { moverLinea, recuadros } from "../dominio/collage.js";

/** Margen que se quita por dentro de cada línea, para no llevarse la separación entre cuadros. */
export const MARGEN_RECORTE = 0.003;

function nodo(tag, cls, ...hijos) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...hijos.filter((h) => h !== null && h !== undefined && h !== ""));
  return n;
}

/** Recorta una vista de la imagen original, a su tamaño completo. */
export async function recortarVista(img, lineas, indice) {
  const r = recuadros(lineas, MARGEN_RECORTE)[indice];
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(r.w * img.naturalWidth));
  canvas.height = Math.max(1, Math.round(r.h * img.naturalHeight));
  canvas.getContext("2d").drawImage(img, Math.round(r.x * img.naturalWidth), Math.round(r.y * img.naturalHeight), canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo recortar la vista."))), "image/png"));
}

/** La imagen reducida, para buscar las separaciones. */
export function pixelesDe(img, ancho = 480) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(ancho, img.naturalWidth);
  canvas.height = Math.max(1, Math.round(canvas.width * img.naturalHeight / img.naturalWidth));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * @param {{
 *   img: HTMLImageElement, alt: string, lineas: { x: number[], y: number[] }, dudosas: { x: number[], y: number[] },
 *   alMover: (lineas: { x: number[], y: number[] }, eje: "x" | "y", i: number) => void,
 *   vistas: Array<{ etiqueta: string, nota?: string, aviso?: string, estado: string, botones: HTMLElement[] }>,
 * }} api
 */
export function pintarRecorte(api) {
  let lineas = api.lineas;
  const imagen = nodo("img", "");
  imagen.src = api.img.src;
  imagen.alt = api.alt;
  imagen.draggable = false;
  const marco = nodo("div", "collage-frame", imagen);
  const lienzos = [];
  const dibujar = () => recuadros(lineas, MARGEN_RECORTE).forEach((r, i) => {
    const lienzo = lienzos[i];
    if (!lienzo) return;
    const w = r.w * api.img.naturalWidth, h = r.h * api.img.naturalHeight;
    const escala = Math.min(1, 480 / Math.max(w, h));
    lienzo.width = Math.max(1, Math.round(w * escala));
    lienzo.height = Math.max(1, Math.round(h * escala));
    lienzo.getContext("2d").drawImage(api.img, r.x * api.img.naturalWidth, r.y * api.img.naturalHeight, w, h, 0, 0, lienzo.width, lienzo.height);
  });
  for (const eje of ["x", "y"]) {
    lineas[eje].forEach((_, i) => {
      const linea = nodo("div", "collage-line");
      linea.dataset.eje = eje;
      linea.tabIndex = 0;
      linea.setAttribute("role", "slider");
      linea.setAttribute("aria-label", "Línea de corte " + (eje === "x" ? "vertical " : "horizontal ") + (i + 1));
      linea.setAttribute("aria-orientation", eje === "x" ? "horizontal" : "vertical");
      linea.setAttribute("aria-valuemin", "0");
      linea.setAttribute("aria-valuemax", "100");
      const poner = () => {
        linea.style[eje === "x" ? "left" : "top"] = lineas[eje][i] * 100 + "%";
        linea.setAttribute("aria-valuenow", (lineas[eje][i] * 100).toFixed(1));
      };
      const mover = (valor) => {
        lineas = { ...lineas, [eje]: moverLinea(lineas[eje], i, valor) };
        delete linea.dataset.dudosa;
        poner();
        dibujar();
        api.alMover(lineas, eje, i);
      };
      if (api.dudosas[eje].includes(i)) linea.dataset.dudosa = "true";
      linea.addEventListener("pointerdown", (e) => { e.preventDefault(); linea.focus({ preventScroll: true }); linea.setPointerCapture(e.pointerId); });
      linea.addEventListener("pointermove", (e) => {
        if (!linea.hasPointerCapture(e.pointerId)) return;
        const r = marco.getBoundingClientRect();
        mover(eje === "x" ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height);
      });
      linea.addEventListener("keydown", (e) => {
        const paso = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        mover(lineas[eje][i] + paso * (e.shiftKey ? 0.02 : 0.004));
      });
      poner();
      marco.append(linea);
    });
  }
  const lista = nodo("div", "collage-views");
  for (const v of api.vistas) {
    const lienzo = nodo("canvas", "");
    lienzo.setAttribute("role", "img");
    lienzo.setAttribute("aria-label", "Recorte: " + v.etiqueta);
    lienzos.push(lienzo);
    const pie = nodo("figcaption", "", nodo("strong", "", v.etiqueta));
    if (v.estado === "used") pie.append(nodo("span", "badge green", "✓ En la ficha"));
    else if (v.estado === "skip") pie.append(nodo("span", "badge", "Omitida"));
    else if (v.nota) pie.append(nodo("span", "help", v.nota));
    if (v.aviso) pie.append(nodo("span", "audio-warn", v.aviso));
    pie.append(nodo("div", "inline-actions", ...v.botones));
    const figura = nodo("figure", "collage-view", nodo("div", "collage-view-image", lienzo), pie);
    figura.dataset.estado = v.estado;
    lista.append(figura);
  }
  dibujar();
  return [marco, lista];
}
