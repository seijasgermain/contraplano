// En staging (ENTORNO="staging") la app instalada se llama «Contraplano Staging» y usa el ícono ámbar,
// para no confundirla con la de producción en el teléfono. Producción sirve los archivos tal cual.

export async function appDeEnsayo(request, env, url) {
  if (url.pathname === "/manifest.webmanifest") {
    const original = await env.ASSETS.fetch(request);
    const manifiesto = await original.clone().json().catch(() => null);
    if (!manifiesto) return original;
    const cambiado = {
      ...manifiesto,
      name: "Contraplano Staging (pruebas)",
      short_name: "CP Staging",
      // Otro id: el teléfono la trata como otra app aunque ya estuviera instalada la de producción.
      id: "./?app=staging",
      theme_color: "#f2b43c",
      icons: (manifiesto.icons || []).map((icono) => ({ ...icono, src: String(icono.src).replace(/^icons\//, "icons/staging/") })),
    };
    return new Response(JSON.stringify(cambiado), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" } });
  }
  // El ícono de iPhone (apple-touch-icon) se pide desde el index.html: se cambia por el de staging.
  if (/^\/icons\/[a-z0-9-]+\.png$/.test(url.pathname)) {
    return env.ASSETS.fetch(new Request(new URL(url.pathname.replace(/^\/icons\//, "/icons/staging/"), url), request));
  }
  return null;
}
