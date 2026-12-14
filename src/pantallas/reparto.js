// Paso 3 · Reparto: personajes, looks, escenarios y lo que falta crear «Antes de generar».
// Antes vivía encima de la lista de prompts; ahora es un paso propio, así Cortes queda solo con los cortes.
// La ficha de referencias (refsCard) sigue siendo la de la app: aquí solo se arma la pantalla.

/**
 * @param {HTMLElement} view contenedor #cast-view
 * @param {{ refsCard: () => HTMLElement, pending: () => number, toCuts: () => void, toScript: () => void,
 *   action: (label: string, cls: string, icon: string, fn: () => void) => HTMLElement }} api
 */
export function pintarReparto(view, api) {
  const title = document.createElement("h2");
  title.className = "result-title zone-title";
  title.id = "cast-title";
  title.tabIndex = -1;
  title.textContent = "Reparto";
  const pending = api.pending();
  const badge = document.createElement("span");
  badge.className = "badge " + (pending ? "amber" : "green");
  badge.textContent = pending ? (pending === 1 ? "1 por resolver" : pending + " por resolver") : "✓ Listo para generar";
  const head = document.createElement("div");
  head.className = "zone-head";
  head.append(title, badge);
  const nav = document.createElement("div");
  nav.className = "review-actions";
  nav.append(api.action("Guion", "ghost", "back", api.toScript), api.action("Siguiente: cortes", "accent-outline", "arrow", api.toCuts));
  view.replaceChildren(head, api.refsCard(), nav);
}
