// Piezas que comparten las tarjetas de Administración › Claves de servicios.
export function nodo(tag, atributos = {}, ...hijos) {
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

export function aviso(elemento, texto = "", tono = "") {
  elemento.textContent = texto;
  if (tono) elemento.dataset.tone = tono;
  else delete elemento.dataset.tone;
}

export const fecha = (segundos) => segundos ? new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(segundos * 1000)) : "";
