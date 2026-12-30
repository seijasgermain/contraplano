// Higgsfield con el plan de quien administra: reglas puras de la conexión (OAuth) y lectura de lo que responde su MCP.
// Datos revisados el 29-dic-2026 en https://mcp.higgsfield.ai/.well-known/oauth-protected-resource/mcp y en el servidor
// de acceso que anuncia (https://higgsfield.ai/_clerk). La app se identifica con un documento público (CIMD), sin secreto.
export const MCP_URL = "https://mcp.higgsfield.ai/mcp";
export const EMISOR = "https://higgsfield.ai/_clerk";
export const ENTRAR_URL = EMISOR + "/oauth/authorize";
export const TOKEN_URL = EMISOR + "/oauth/token";
export const REVOCAR_URL = EMISOR + "/oauth/token/revoke";
export const PERMISOS = "openid email offline_access";
export const RUTA_CLIENTE = "/api/higgsfield/cliente.json";
export const RUTA_VUELTA = "/api/higgsfield/vuelta";

// Solo lectura: en esta fase la nube no puede llamar a ninguna herramienta que genere (ni gaste créditos).
export const SOLO_LECTURA = ["balance", "models_explore"];

export const idDeCliente = (origen) => origen + RUTA_CLIENTE;
export const vueltaDe = (origen) => origen + RUTA_VUELTA;

/** Documento público con el que Higgsfield reconoce a Contraplano. client_id debe ser igual a su propia dirección. */
export const documentoDeCliente = (origen) => ({
  client_id: idDeCliente(origen),
  client_name: "Contraplano",
  client_uri: origen,
  logo_uri: origen + "/icons/icon-192.png",
  redirect_uris: [vueltaDe(origen)],
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
  token_endpoint_auth_method: "none",
});

export function urlDeEntrada({ origen, state, challenge }) {
  const url = new URL(ENTRAR_URL);
  url.search = new URLSearchParams({
    client_id: idDeCliente(origen), redirect_uri: vueltaDe(origen), response_type: "code", scope: PERMISOS,
    state, code_challenge: challenge, code_challenge_method: "S256", resource: MCP_URL,
  }).toString();
  return url.href;
}

// ---------- Respuestas del MCP ----------
/** Datos de una respuesta de herramienta: structuredContent o el JSON de su texto. { datos, texto } */
export function contenidoDe(resultado) {
  const texto = (Array.isArray(resultado?.content) ? resultado.content : []).filter((c) => c?.type === "text").map((c) => String(c.text || "")).join("\n");
  if (resultado?.structuredContent && typeof resultado.structuredContent === "object") return { datos: resultado.structuredContent, texto };
  try {
    const datos = JSON.parse(texto);
    if (datos && typeof datos === "object") return { datos, texto };
  } catch { /* No era JSON: queda el texto. */ }
  return { datos: null, texto };
}

function* campos(valor, hondo = 0) {
  if (!valor || typeof valor !== "object" || hondo > 6) return;
  for (const [clave, v] of Object.entries(valor)) {
    if (v && typeof v === "object") yield* campos(v, hondo + 1);
    else yield [clave.toLowerCase(), v];
  }
}

const numero = (v) => (typeof v === "number" ? v : typeof v === "string" && /^\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);

/** { creditos: number|null, plan: string }. Si Higgsfield no lo dice con claridad, creditos es null: nunca se inventa. */
export function leerSaldo(resultado) {
  const { datos, texto } = contenidoDe(resultado);
  const todos = [...campos(datos)];
  const nombres = ["credits", "balance", "available_credits", "credits_available", "credit_balance", "total_credits", "credits_balance", "remaining_credits", "available"];
  let creditos = null;
  for (const nombre of nombres) {
    const hallado = todos.find(([clave, v]) => clave === nombre && Number.isFinite(numero(v)));
    if (hallado) { creditos = numero(hallado[1]); break; }
  }
  if (creditos === null && !datos) {
    const dicho = texto.match(/(\d[\d,]*(?:\.\d+)?)\s*credits?\b/i) || texto.match(/\b(?:credits?|balance)\s*:\s*(\d[\d,]*(?:\.\d+)?)/i);
    if (dicho) creditos = Number(dicho[1].replace(/,/g, ""));
  }
  const plan = todos.find(([clave, v]) => /^(plan|plan_name|plan_type|subscription_plan|subscription_plan_type|tier)$/.test(clave) && typeof v === "string" && v.trim());
  return { creditos, plan: plan ? String(plan[1]).trim().slice(0, 40) : "" };
}

// ---------- Revisión de modelos ----------
const DE_INTERES = /^(balance|models_explore|generate_(image|video|audio)(_batch)?|jobs?_\w+|media_\w+|show_generations|transactions)$/;

/** Herramientas útiles para la próxima fase, con sus parámetros, y el nombre de todas las demás. */
export const resumirHerramientas = (herramientas) => ({
  total: herramientas.length,
  nombres: herramientas.map((h) => String(h?.name || "")),
  detalle: herramientas.filter((h) => DE_INTERES.test(h?.name)).map((h) => ({ nombre: h.name, descripcion: String(h.description || "").slice(0, 4000), parametros: h.inputSchema || null })),
});

/**
 * Consultas de solo lectura para models_explore, armadas con los parámetros que la propia herramienta declara.
 * Si no declara cómo listar por tipo, devuelve [] y el informe lleva solo los parámetros.
 */
export function consultasDeModelos(herramienta) {
  const props = herramienta?.inputSchema?.properties;
  if (!props || typeof props !== "object") return [];
  const opciones = (campo) => (Array.isArray(props[campo]?.enum) ? props[campo].enum : (props[campo]?.anyOf || []).flatMap((o) => o?.enum || []));
  const base = {};
  if (props.action) {
    const accion = ["list", "search"].find((a) => opciones("action").includes(a));
    if (!accion) return [];
    base.action = accion;
  }
  if (props.limit) base.limit = Math.min(100, Number(props.limit.maximum) || 100);
  const campo = ["type", "output_type", "media_type"].find((c) => props[c]);
  return ["video", "image"].map((tipo) => ({ tipo, args: campo ? { ...base, [campo]: tipo } : { ...base } }));
}

const esModelo = (m) => m && typeof m === "object" && !Array.isArray(m) && typeof (m.id || m.model || m.job_set_type) === "string" &&
  (Array.isArray(m.medias) || m.parameters || m.params || m.durations || m.duration || m.aspect_ratios);

function* modelosEn(valor, hondo = 0) {
  if (!valor || typeof valor !== "object" || hondo > 6) return;
  if (esModelo(valor)) { yield valor; return; }
  for (const v of Object.values(valor)) yield* modelosEn(v, hondo + 1);
}

/** Papeles de los archivos que acepta un modelo: start_image, image, audio… con su máximo si lo dice. */
function papeles(modelo) {
  const lista = Array.isArray(modelo.medias) ? modelo.medias : [];
  return lista.flatMap((m) => {
    if (typeof m === "string") return [{ papel: m, max: null }];
    const nombres = Array.isArray(m?.roles) ? m.roles : m?.role ? [m.role] : [];
    const max = numero(m?.max ?? m?.max_count ?? m?.maxItems);
    return nombres.map((r) => ({ papel: String(r?.name || r?.role || r), max: Number.isFinite(max) ? max : null }));
  });
}

/**
 * Lo que importa a Contraplano de cada modelo. true/false solo si Higgsfield declara los archivos que acepta; si no, null.
 * @returns {{ id: string, nombre: string, primerCuadro: boolean|null, referencias: boolean|null, maxReferencias: number|null, audio: boolean|null }[]}
 */
export function resumirModelos(datos) {
  const vistos = new Map();
  for (const m of modelosEn(datos)) {
    const id = String(m.id || m.model || m.job_set_type);
    if (vistos.has(id)) continue;
    const roles = papeles(m);
    const declara = Array.isArray(m.medias) && (m.medias.length === 0 || roles.length > 0);
    const refs = roles.filter((r) => /^(image|images|reference|image_references?|reference_images?)$/.test(r.papel));
    vistos.set(id, {
      id, nombre: String(m.name || m.display_name || m.title || id).slice(0, 80),
      primerCuadro: declara ? roles.some((r) => /^(start_image|start_frame|first_frame)$/.test(r.papel)) : null,
      referencias: declara ? refs.length > 0 : null,
      maxReferencias: refs.find((r) => r.max)?.max ?? null,
      audio: declara ? roles.some((r) => /audio/.test(r.papel)) : null,
    });
  }
  return [...vistos.values()];
}
