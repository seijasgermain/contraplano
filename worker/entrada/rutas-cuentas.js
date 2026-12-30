// Rutas de cuentas (/api/auth/*) y de administración (/api/admin/*).
import {
  abrirSesion, cambiarClave, cerrarSesion, cerrarTodas, comprobarClave, contarUsuarios, cookieSesion, crearEnlace, crearUsuario,
  emailValido, gastarEnlace, heredarDrive, leerEnlace, normalizarEmail, problemaClave, publico, usuarioPorEmail, usuarioPorId,
} from "../casos/cuentas.js";
import { gastoDelMes, inicioDeMes, finDeMes, registrarGasto } from "../casos/gastos.js";
import { json } from "../comun/respuestas.js";
import { googleListo } from "../proveedores/google.js";

export const LIMITE_POR_DEFECTO = 10;

async function cuerpo(request) {
  try {
    const datos = await request.json();
    return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
  } catch {
    return {};
  }
}

const conCookie = (response, cookie) => {
  if (cookie) response.headers.append("Set-Cookie", cookie);
  return response;
};

// Con Google configurado, la contraseña queda solo como respaldo de las administradoras (decisión 5A).
const clavePermitida = (env, rol) => rol === "admin" || !googleListo(env);
const SOLO_GOOGLE = { error: { message: "Entra con el botón «Entrar con Google», con el correo de tu cuenta.", code: "solo-google" } };

const limiteValido = (valor) => valor === null || (Number.isFinite(valor) && valor >= 0 && valor <= 100000);

/**
 * @param {{ accesoOk: boolean, sesion: null | { usuario: object, renovar: string } }} contexto
 */
export async function handleCuentas(request, env, url, contexto) {
  const ruta = url.pathname;
  const metodo = request.method;
  const usuario = contexto.sesion?.usuario || null;

  // Estado: si hay cuentas, quién soy y si falta crear la primera administradora.
  if (ruta === "/api/auth/estado" && metodo === "GET") {
    const total = await contarUsuarios(env);
    return conCookie(json({ cuentas: true, usuario: publico(usuario), primerAdmin: total === 0, google: googleListo(env) }), contexto.sesion?.renovar);
  }

  // Primera administradora: solo si no hay ninguna cuenta y la persona pasó por Cloudflare Access
  // (o su correo coincide con ADMIN_EMAIL). Hereda la conexión de Drive que ya existía.
  if (ruta === "/api/auth/primer-admin" && metodo === "POST") {
    const datos = await cuerpo(request);
    const email = normalizarEmail(datos.email);
    if ((await contarUsuarios(env)) > 0) return json({ error: { message: "Ya existe una cuenta de administración." } }, 409);
    const permitido = contexto.accesoOk || (env.ADMIN_EMAIL && normalizarEmail(env.ADMIN_EMAIL) === email);
    if (!permitido) return json({ error: { message: "Solo la dueña de la app puede crear la primera cuenta." } }, 403);
    if (!emailValido(email)) return json({ error: { message: "Escribe un correo válido." } }, 400);
    const problema = problemaClave(datos.clave);
    if (problema) return json({ error: { message: problema } }, 400);
    const nuevo = await crearUsuario(env, { email, nombre: datos.nombre, rol: "admin", clave: datos.clave, limite_usd: null });
    await heredarDrive(env, nuevo.id);
    const token = await abrirSesion(env, nuevo.id, request.headers.get("User-Agent") || "");
    return conCookie(json({ usuario: publico(nuevo) }), cookieSesion(token));
  }

  if (ruta === "/api/auth/entrar" && metodo === "POST") {
    const datos = await cuerpo(request);
    const resultado = await comprobarClave(env, datos.email, datos.clave);
    if (resultado.error) return json({ error: { message: resultado.error } }, 401);
    if (!clavePermitida(env, resultado.usuario.rol)) return json(SOLO_GOOGLE, 403);
    const token = await abrirSesion(env, resultado.usuario.id, request.headers.get("User-Agent") || "");
    return conCookie(json({ usuario: publico(resultado.usuario) }), cookieSesion(token));
  }

  if (ruta === "/api/auth/salir" && metodo === "POST") {
    await cerrarSesion(request, env);
    return conCookie(json({ ok: true }), cookieSesion("", 0));
  }

  // Enlace de invitación o de cambio de contraseña: ver de qué se trata y usarlo.
  if (ruta === "/api/auth/enlace" && metodo === "GET") {
    const enlace = await leerEnlace(env, url.searchParams.get("token"));
    if (!enlace) return json({ error: { message: "Este enlace ya se usó o venció. Pide uno nuevo a quien administra Contraplano." } }, 404);
    const rol = enlace.tipo === "invitacion" ? enlace.rol : (await usuarioPorId(env, enlace.usuario_id))?.rol;
    return json({ tipo: enlace.tipo, email: enlace.email, google: googleListo(env), clave: clavePermitida(env, rol) });
  }
  if (ruta === "/api/auth/enlace" && metodo === "POST") {
    const datos = await cuerpo(request);
    const enlace = await leerEnlace(env, datos.token);
    if (!enlace) return json({ error: { message: "Este enlace ya se usó o venció. Pide uno nuevo a quien administra Contraplano." } }, 404);
    const problema = problemaClave(datos.clave);
    if (problema) return json({ error: { message: problema } }, 400);
    const rolDelEnlace = enlace.tipo === "invitacion" ? enlace.rol : (await usuarioPorId(env, enlace.usuario_id))?.rol;
    if (!clavePermitida(env, rolDelEnlace)) return json(SOLO_GOOGLE, 403);
    let destino;
    if (enlace.tipo === "invitacion") {
      if (await usuarioPorEmail(env, enlace.email)) return json({ error: { message: "Ya existe una cuenta con este correo. Entra con tu contraseña." } }, 409);
      if (!(await gastarEnlace(env, datos.token))) return json({ error: { message: "Este enlace ya se usó." } }, 409);
      destino = await crearUsuario(env, { email: enlace.email, nombre: datos.nombre, rol: enlace.rol, clave: datos.clave, limite_usd: enlace.limite_usd });
    } else {
      destino = await usuarioPorId(env, enlace.usuario_id);
      if (!destino) return json({ error: { message: "La cuenta ya no existe." } }, 404);
      if (!(await gastarEnlace(env, datos.token))) return json({ error: { message: "Este enlace ya se usó." } }, 409);
      await cambiarClave(env, destino.id, datos.clave);
      await cerrarTodas(env, destino.id);
    }
    const token = await abrirSesion(env, destino.id, request.headers.get("User-Agent") || "");
    return conCookie(json({ usuario: publico(destino) }), cookieSesion(token));
  }

  // Desde aquí, todo exige sesión.
  if (!usuario) return json({ error: { message: "Tu sesión terminó. Vuelve a entrar.", code: "sin-sesion" } }, 401);
  const renovar = (response) => conCookie(response, contexto.sesion.renovar);

  if (ruta === "/api/auth/salir-todo" && metodo === "POST") {
    await cerrarTodas(env, usuario.id);
    return conCookie(json({ ok: true }), cookieSesion("", 0));
  }

  if (ruta === "/api/auth/clave" && metodo === "POST") {
    const datos = await cuerpo(request);
    if (!clavePermitida(env, usuario.rol)) return json(SOLO_GOOGLE, 403);
    // Quien entró con Google y aún no tiene contraseña puede crear una de respaldo sin «actual».
    if (usuario.clave_hash) {
      const comprobado = await comprobarClave(env, usuario.email, datos.actual);
      if (comprobado.error) return json({ error: { message: "La contraseña actual no es correcta." } }, 401);
    }
    const problema = problemaClave(datos.nueva);
    if (problema) return json({ error: { message: problema } }, 400);
    await cambiarClave(env, usuario.id, datos.nueva);
    await cerrarTodas(env, usuario.id);
    const token = await abrirSesion(env, usuario.id, request.headers.get("User-Agent") || "");
    return conCookie(json({ ok: true }), cookieSesion(token));
  }

  // Gastos que la app calcula al terminar (imágenes, videos, audio). Los de texto los mide la nube.
  if (ruta === "/api/auth/gasto" && metodo === "POST") {
    const datos = await cuerpo(request);
    if (!["wavespeed", "elevenlabs", "sand"].includes(datos.proveedor) || !Number.isFinite(datos.costo) || datos.costo < 0 || datos.costo > 100) {
      return json({ error: { message: "Gasto no válido." } }, 400);
    }
    await registrarGasto(env, usuario.id, { proveedor: datos.proveedor, modelo: datos.modelo, costo: datos.costo, detalle: datos.detalle });
    return renovar(json({ ok: true, mes: await gastoDelMes(env, usuario.id) }));
  }

  if (ruta === "/api/auth/mi-gasto" && metodo === "GET") {
    return renovar(json({ mes: await gastoDelMes(env, usuario.id), limite_usd: usuario.limite_usd ?? null }));
  }

  // ---------- Administración ----------
  if (!ruta.startsWith("/api/admin/")) return json({ error: { message: "Ruta no permitida." } }, 404);
  if (usuario.rol !== "admin") return json({ error: { message: "Solo quien administra Contraplano puede hacer esto." } }, 403);

  if (ruta === "/api/admin/usuarios" && metodo === "GET") {
    const mes = url.searchParams.get("mes") || "";
    const { results } = await env.DB.prepare(
      `SELECT u.*, COALESCE((SELECT SUM(costo_usd) FROM gastos g WHERE g.usuario_id = u.id AND g.en >= ? AND g.en < ?), 0) AS gasto_mes
       FROM usuarios u ORDER BY u.creado`,
    ).bind(inicioDeMes(mes), finDeMes(mes)).all();
    return renovar(json({ usuarios: results.map((fila) => ({ ...publico(fila), gasto_mes: Math.round(fila.gasto_mes * 1e6) / 1e6, ultimo_acceso: fila.ultimo_acceso || null, creado: fila.creado })) }));
  }

  if (ruta === "/api/admin/invitar" && metodo === "POST") {
    const datos = await cuerpo(request);
    const email = normalizarEmail(datos.email);
    if (!emailValido(email)) return json({ error: { message: "Escribe un correo válido." } }, 400);
    if (await usuarioPorEmail(env, email)) return json({ error: { message: "Ya existe una cuenta con ese correo." } }, 409);
    const rol = datos.rol === "admin" ? "admin" : "usuario";
    const limite = datos.limite_usd === undefined ? (rol === "admin" ? null : LIMITE_POR_DEFECTO) : datos.limite_usd;
    if (!limiteValido(limite)) return json({ error: { message: "El límite debe ser un monto en dólares, o vacío para sin límite." } }, 400);
    const token = await crearEnlace(env, { tipo: "invitacion", email, rol, limite_usd: limite });
    return renovar(json({ enlace: url.origin + "/?enlace=" + token, vence_dias: 7 }));
  }

  if (ruta === "/api/admin/enlace-clave" && metodo === "POST") {
    const datos = await cuerpo(request);
    const destino = await usuarioPorId(env, String(datos.usuario_id || ""));
    if (!destino) return json({ error: { message: "No existe esa cuenta." } }, 404);
    const token = await crearEnlace(env, { tipo: "clave", email: destino.email, usuarioId: destino.id });
    return renovar(json({ enlace: url.origin + "/?enlace=" + token, vence_horas: 24 }));
  }

  if (ruta === "/api/admin/usuario" && metodo === "POST") {
    const datos = await cuerpo(request);
    const destino = await usuarioPorId(env, String(datos.usuario_id || ""));
    if (!destino) return json({ error: { message: "No existe esa cuenta." } }, 404);
    const propio = destino.id === usuario.id;
    if (propio && (datos.activo === false || datos.rol === "usuario")) return json({ error: { message: "No puedes quitarte el acceso ni el rol de administración a tu propia cuenta." } }, 400);
    if ("limite_usd" in datos && !limiteValido(datos.limite_usd)) return json({ error: { message: "El límite debe ser un monto en dólares, o vacío para sin límite." } }, 400);
    const cambios = {
      limite_usd: "limite_usd" in datos ? datos.limite_usd : destino.limite_usd,
      activo: typeof datos.activo === "boolean" ? (datos.activo ? 1 : 0) : destino.activo,
      rol: ["admin", "usuario"].includes(datos.rol) ? datos.rol : destino.rol,
    };
    await env.DB.prepare("UPDATE usuarios SET limite_usd = ?, activo = ?, rol = ? WHERE id = ?").bind(cambios.limite_usd, cambios.activo, cambios.rol, destino.id).run();
    if (!cambios.activo) await cerrarTodas(env, destino.id);
    return renovar(json({ usuario: publico(await usuarioPorId(env, destino.id)) }));
  }

  if (ruta === "/api/admin/gastos" && metodo === "GET") {
    const mes = url.searchParams.get("mes") || "";
    const { results } = await env.DB.prepare(
      `SELECT g.en, g.proveedor, g.modelo, g.costo_usd, g.detalle, u.email FROM gastos g JOIN usuarios u ON u.id = g.usuario_id
       WHERE g.en >= ? AND g.en < ? ORDER BY g.en DESC LIMIT 1000`,
    ).bind(inicioDeMes(mes), finDeMes(mes)).all();
    return renovar(json({ gastos: results }));
  }

  return json({ error: { message: "Ruta no permitida." } }, 404);
}
