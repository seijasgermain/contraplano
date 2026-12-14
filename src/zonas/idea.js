// Paso 1 · Idea (rediseño v3): cada tarjeta es una fila con su título y un resumen de una línea.
// Tocar la fila la abre; solo una abierta a la vez. Al entrar se abre la primera que falta.
// Las tarjetas son las mismas de la app (mismos campos y botones): aquí solo se pliegan.

const estado = { abierta: "", proyecto: "" };

/**
 * @param {{ id: string, resumen: string, listo: boolean, opcional?: boolean }[]} filas tarjetas visibles, en orden
 * @param {string} proyecto id del proyecto (al cambiar de proyecto se vuelve a elegir cuál abrir)
 */
export function plegarIdea(filas, proyecto) {
  const visibles = filas.filter((f) => {
    const n = document.getElementById(f.id);
    return n && !n.hidden;
  });
  if (estado.proyecto !== proyecto || !visibles.some((f) => f.id === estado.abierta)) {
    estado.proyecto = proyecto;
    estado.abierta = (visibles.find((f) => !f.listo && !f.opcional) || visibles[0])?.id || "";
  }
  for (const f of visibles) {
    const tarjeta = document.getElementById(f.id);
    const cabeza = tarjeta.querySelector(":scope > .card-heading");
    if (!cabeza) continue;
    tarjeta.classList.add("idea-row");
    const abierta = estado.abierta === f.id;
    tarjeta.dataset.folded = String(!abierta);
    cabeza.setAttribute("role", "button");
    cabeza.tabIndex = 0;
    cabeza.setAttribute("aria-expanded", String(abierta));
    let linea = cabeza.querySelector(".idea-summary");
    if (!linea) {
      linea = document.createElement("span");
      linea.className = "idea-summary";
      cabeza.append(linea);
    }
    linea.textContent = f.resumen;
    linea.dataset.tone = f.listo ? "done" : f.opcional ? "" : "warn";
    if (!cabeza.dataset.plegable) {
      cabeza.dataset.plegable = "1";
      const alternar = () => {
        estado.abierta = estado.abierta === f.id ? "" : f.id;
        plegarIdea(filas, proyecto);
        if (estado.abierta === f.id) tarjeta.scrollIntoView({ block: "nearest" });
      };
      cabeza.addEventListener("click", alternar);
      cabeza.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          alternar();
        }
      });
    }
  }
}

/** Abre una tarjeta concreta (por ejemplo, la del estilo cuando falta para proponer). */
export function abrirEnIdea(id) {
  estado.abierta = id;
}
