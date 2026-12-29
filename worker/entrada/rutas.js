import { accessTeam, verifyAccess } from "../proveedores/acceso.js";
import { cuentasActivas, leerSesion } from "../casos/cuentas.js";
import { registrarGasto, sobreLimite } from "../casos/gastos.js";
import { handleCuentas } from "./rutas-cuentas.js";
import { errorDeLlave, handleLlaves, rutaDeLlaves } from "./rutas-llaves.js";
import { autorizarGasto } from "../casos/llaves.js";
import { anotarEstado, conClavesGuardadas } from "../casos/claves-servicio.js";
import { descifrar } from "../proveedores/cifrado.js";
import { handleClaves } from "./rutas-claves.js";
import { costoEstimado, gasta } from "../dominio/llaves.js";
import { handleGoogle } from "./rutas-google.js";
import { driveReady, handleDrive } from "./rutas-drive.js";
import { forward } from "../proveedores/proxy.js";
import { clienteDeHiggsfield, esVueltaDeHiggsfield, handleHiggsfield, vueltaDeHiggsfield } from "./rutas-higgsfield.js";
import { handleTrabajos, rutaDeTrabajos } from "./rutas-trabajos.js";
import { responderSimulado, simulado } from "../proveedores/simulado.js";
import { json, html } from "../comun/respuestas.js";
import { UPSTREAMS, routeMethod } from "../proveedores/servicios.js";

// ---------- Rutas ----------
// Cloudflare Access sigue exigido salvo que la variable CLOUDFLARE_ACCESS valga "no" (cuando las cuentas
// propias ya funcionan y se retira Access). Las cuentas se encienden solas si el Worker tiene base de datos (DB).
const accesoExigido = (env) => String(env.CLOUDFLARE_ACCESS || "").toLowerCase() !== "no";
const revisarAcceso = (request, env, ctx) => accesoExigido(env) ? verifyAccess(request, env, ctx) : Promise.resolve("");
const SIN_SESION = { error: { message: "Tu sesión terminó. Vuelve a entrar.", code: "sin-sesion" } };
// La llave del dispositivo se exige para gastar salvo que LLAVE_GASTO valga "no".
const llaveExigida = (env) => String(env.LLAVE_GASTO || "").toLowerCase() !== "no";
// Llamadas que cuestan dinero: se frenan cuando el usuario llegó a su límite del mes.
const PAGADAS = new Set(["gemini", "claude", "openai", "elevenlabs", "wavespeed", "sand"]);

function renovarSesion(response, sesion) {
  if (sesion?.renovar) {
    try { response.headers.append("Set-Cookie", sesion.renovar); } catch { /* Encabezados de solo lectura: se renueva en la próxima. */ }
  }
  return response;
}

export async function handleApi(request, env, ctx, url) {
  const cuentas = cuentasActivas(env);
  // Documento público de la app para Higgsfield (sin sesión: lo lee su servidor).
  const cliente = cuentas ? clienteDeHiggsfield(request, url) : null;
  if (cliente) return cliente;
  if (url.pathname.startsWith("/api/drive/")) {
    const navegacion = url.pathname.endsWith("/connect") || url.pathname.endsWith("/callback");
    const denied = await revisarAcceso(request, env, ctx);
    if (denied) return navegacion ? html("<p>" + denied + "</p>", 401) : json({ error: { message: denied } }, 401);
    const sesion = cuentas ? await leerSesion(request, env) : null;
    if (cuentas && !sesion) return navegacion ? html("<p>Entra primero a Contraplano con tu cuenta.</p><p><a style='color:#ff7892' href='/'>Ir a Contraplano</a></p>", 401) : json(SIN_SESION, 401);
    return renovarSesion(await handleDrive(request, env, url, sesion?.usuario || null), sesion);
  }
  // Diagnóstico visible desde el navegador: solo indica qué falta, nunca valores secretos.
  if (url.pathname === "/api/estado" && request.method === "GET") {
    const denied = await verifyAccess(request, env, ctx);
    return json({
      acceso: denied || "ok",
      sesion: {
        ctxAccess: Boolean(ctx?.access),
        cabeceraJwt: Boolean(request.headers.get("Cf-Access-Jwt-Assertion")),
        cookie: /(?:^|;\s*)CF_Authorization=/.test(request.headers.get("Cookie") || ""),
        equipoFijo: Boolean(accessTeam(env)),
        kv: Boolean(env.CONTRAPLANO),
      },
      claves: denied ? null : Object.fromEntries(Object.entries(UPSTREAMS).map(([name, upstream]) => [name, Boolean(upstream.secret(env))])),
      drive: denied ? null : { configurado: driveReady(env) },
      cuentas: { activas: cuentas, accesoExigido: accesoExigido(env), cifradoDrive: Boolean(env.TOKEN_KEY) },
    });
  }
  // Entrar con Google: navegación del navegador (ida a Google y vuelta), sin la cabecera de la app.
  if (url.pathname === "/api/auth/google" || url.pathname === "/api/auth/google/vuelta") {
    if (!cuentas) return html("<p>Las cuentas no están activadas.</p>", 404);
    const denied = await revisarAcceso(request, env, ctx);
    if (denied) return html("<p>" + denied + "</p>", 401);
    const respuesta = await handleGoogle(request, env, url, { accesoOk: accesoExigido(env) });
    if (respuesta) return respuesta;
  }
  // Regreso de Higgsfield: navegación del navegador, sin la cabecera de la app.
  if (cuentas && esVueltaDeHiggsfield(request, url)) {
    const denied = await revisarAcceso(request, env, ctx);
    if (denied) return html("<p>" + denied + "</p>", 401);
    const sesion = await leerSesion(request, env);
    return renovarSesion(await vueltaDeHiggsfield(request, env, url, sesion), sesion);
  }
  // Solo la propia app (mismo origen) puede usar el intermediario.
  const origin = request.headers.get("Origin");
  if ((origin && origin !== url.origin) || request.headers.get("X-Contraplano") !== "1") {
    return json({ error: { message: "Origen no permitido." } }, 403);
  }
  if (url.pathname.startsWith("/api/auth/") || url.pathname.startsWith("/api/admin/")) {
    if (!cuentas) return url.pathname === "/api/auth/estado" ? json({ cuentas: false }) : json({ error: { message: "Las cuentas no están activadas." } }, 404);
    const denied = await revisarAcceso(request, env, ctx);
    if (denied) return json({ error: { message: denied } }, 401);
    const sesion = await leerSesion(request, env);
    if (rutaDeLlaves(url.pathname)) return handleLlaves(request, env, url, sesion);
    if (url.pathname === "/api/admin/higgsfield") {
      if (sesion?.usuario?.rol !== "admin") return json({ error: { message: "Solo quien administra Contraplano puede hacer esto." } }, sesion ? 403 : 401);
      return handleHiggsfield(request, env, url, sesion);
    }
    if (url.pathname === "/api/admin/claves") {
      if (sesion?.usuario?.rol !== "admin") return json({ error: { message: "Solo quien administra Contraplano puede hacer esto." } }, sesion ? 403 : 401);
      return handleClaves(request, env, url, sesion);
    }
    return handleCuentas(request, env, url, { accesoOk: accesoExigido(env), sesion });
  }

  const denied = await revisarAcceso(request, env, ctx);
  if (denied) return json({ error: { message: denied } }, 401);
  const sesion = cuentas ? await leerSesion(request, env) : null;
  if (cuentas && !sesion) return json(SIN_SESION, 401);
  // Las claves registradas desde la app (Administración › Claves de servicios) reemplazan a las de Cloudflare.
  const envConClaves = cuentas ? await conClavesGuardadas(env, descifrar) : env;
  return renovarSesion(await proxyApi(request, envConClaves, ctx, url, sesion), sesion);
}

// Costo estimado antes de llamar: la nube lo calcula con el pedido y la app puede declarar el suyo (X-Contraplano-Costo).
async function costoDelPedido(request, servicio, ruta) {
  let cuerpo = null;
  if (servicio === "wavespeed") cuerpo = await request.clone().json().catch(() => null);
  // Lote de Sand AI: el archivo JSONL del formulario (la nube suma los segundos de cada toma).
  if (servicio === "sand" && ruta === "/v2/batches") {
    const archivo = await request.clone().formData().then((datos) => datos.get("file")).catch(() => null);
    cuerpo = archivo && typeof archivo.text === "function" ? await archivo.text().catch(() => "") : "";
  }
  return costoEstimado(servicio, ruta, cuerpo, Number(request.headers.get("X-Contraplano-Costo")) || 0);
}

async function proxyApi(request, env, ctx, url, sesion) {
  const usuario = sesion?.usuario || null;
  if (url.pathname === "/api/keys") {
    // En modo simulado todos los servicios «están», y la app lo sabe para avisarlo.
    if (simulado(env)) return json({ ...Object.fromEntries(Object.keys(UPSTREAMS).map((name) => [name, true])), simulado: true });
    return json(Object.fromEntries(Object.entries(UPSTREAMS).map(([name, upstream]) => [name, Boolean(upstream.secret(env))])));
  }

  // Prompts escritos en la nube por lotes (Workflow), aunque el teléfono se apague.
  if (rutaDeTrabajos(url.pathname)) return handleTrabajos(request, env, url, { usuario, sesion, llaveExigida: Boolean(usuario) && llaveExigida(env), simulado: simulado(env) });

  const match = url.pathname.match(/^\/api\/ai\/(gemini|claude|openai|youtube|getsongbpm|deezer|elevenlabs|wavespeed|sand)(\/.*)$/);
  const upstream = match && UPSTREAMS[match[1]];
  const method = upstream && routeMethod(upstream, match[2]);
  if (!method) return json({ error: { message: "Ruta no permitida." } }, 404);
  if (request.method !== method) return json({ error: { message: "Método no permitido." } }, 405);
  // Llave del dispositivo: sin un permiso de gasto vigente (o sin huella reciente en un gasto grande) no se gasta.
  // También en modo simulado, para poder probar el recorrido completo sin gastar.
  if (usuario && llaveExigida(env) && gasta(match[1], match[2], method)) {
    const motivo = await autorizarGasto(request, env, sesion, await costoDelPedido(request, match[1], match[2]));
    if (motivo) return errorDeLlave(motivo);
  }
  // Modo simulado: nunca sale a un servicio de pago ni cuenta gasto.
  if (simulado(env)) return responderSimulado(request, env, url, match[1], match[2]);
  if (usuario && PAGADAS.has(match[1]) && method === "POST") {
    const limite = await sobreLimite(env, usuario);
    if (limite) return json({ error: { message: limite, code: "limite" } }, 402);
  }
  const alGastar = usuario ? (gasto) => registrarGasto(env, usuario.id, gasto) : null;
  const respuesta = await forward(request, env, ctx, url, match, upstream, method, alGastar);
  // Si el servicio rechaza la clave, Administración › Claves de servicios lo muestra sin esperar a «Revisar».
  if (usuario && (respuesta.status === 401 || respuesta.status === 403) && match[1] !== "deezer") {
    const anotar = anotarEstado(env, match[1], "rechazada").catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(anotar);
  }
  return respuesta;
}
