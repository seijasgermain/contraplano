// Gasto por usuario y límite mensual (US$). El mes se cuenta en hora de Lima.
import { asegurarEsquema } from "../datos/esquema.js";

const LIMA = -5 * 3600;

// Inicio del mes actual (o del mes "AAAA-MM") en segundos Unix, hora de Lima.
export function inicioDeMes(mes) {
  const ahora = new Date(Date.now() + LIMA * 1000);
  const [anio, numero] = /^\d{4}-\d{2}$/.test(mes || "") ? mes.split("-").map(Number) : [ahora.getUTCFullYear(), ahora.getUTCMonth() + 1];
  return Math.floor(Date.UTC(anio, numero - 1, 1) / 1000) - LIMA;
}

export function finDeMes(mes) {
  const inicio = inicioDeMes(mes);
  const fecha = new Date((inicio + LIMA) * 1000);
  return Math.floor(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 1) / 1000) - LIMA;
}

export async function registrarGasto(env, usuarioId, { proveedor, modelo = "", costo, detalle = "" }) {
  if (!env.DB || !usuarioId || !Number.isFinite(costo) || costo < 0) return;
  await asegurarEsquema(env.DB);
  await env.DB.prepare("INSERT INTO gastos (usuario_id, en, proveedor, modelo, costo_usd, detalle) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(usuarioId, Math.floor(Date.now() / 1000), String(proveedor).slice(0, 20), String(modelo).slice(0, 80), Math.round(costo * 1e6) / 1e6, String(detalle).slice(0, 160)).run();
}

export async function gastoDelMes(env, usuarioId, mes) {
  await asegurarEsquema(env.DB);
  const total = await env.DB.prepare("SELECT COALESCE(SUM(costo_usd), 0) AS total FROM gastos WHERE usuario_id = ? AND en >= ? AND en < ?")
    .bind(usuarioId, inicioDeMes(mes), finDeMes(mes)).first("total");
  return Math.round((total || 0) * 1e6) / 1e6;
}

// "" si puede seguir gastando; si no, el mensaje para la persona.
export async function sobreLimite(env, usuario) {
  if (!usuario || usuario.limite_usd === null || usuario.limite_usd === undefined) return "";
  const gastado = await gastoDelMes(env, usuario.id);
  if (gastado < usuario.limite_usd) return "";
  return "Llegaste a tu límite de US$ " + Number(usuario.limite_usd).toFixed(2) + " de este mes (llevas US$ " + gastado.toFixed(2) + "). Pide a quien administra Contraplano que lo amplíe.";
}
