// Si la nube falla por dentro: mensaje claro, motivo en los registros y nada secreto hacia afuera.
import { afterEach, expect, it, vi } from "vitest";
import { mockUpstream } from "./helpers.js";
import { crearAdmin, cuentasEnv } from "./navegador.js";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("una caída de la base de datos se distingue de otros fallos y queda registrada", async () => {
  mockUpstream();
  const registro = vi.spyOn(console, "error").mockImplementation(() => {});
  const env = cuentasEnv();
  const admin = await crearAdmin(env);
  const preparar = env.DB.prepare;
  env.DB.prepare = () => { throw new Error("D1_ERROR: storage operation exceeded timeout"); };
  const caida = await admin.pedir("/api/auth/mi-gasto?token=no-debe-salir");
  expect(caida.status).toBe(502);
  expect((await caida.json()).error).toMatchObject({ code: "base-de-datos" });
  expect(registro.mock.calls[0][0]).toBe("Fallo en GET /api/auth/mi-gasto: D1_ERROR: storage operation exceeded timeout");
  env.DB.prepare = () => { throw new Error("otra cosa"); };
  expect((await (await admin.pedir("/api/auth/mi-gasto")).json()).error.message).toBe("El intermediario no pudo completar la llamada.");
  env.DB.prepare = preparar;
});

it("al abrir la app, la sesión renovada también renueva la cookie", async () => {
  mockUpstream();
  const env = cuentasEnv();
  const admin = await crearAdmin(env);
  env.DB._db.exec("UPDATE sesiones SET vence = " + (Math.floor(Date.now() / 1000) + 14 * 86400));
  expect((await admin.pedir("/api/auth/estado")).headers.get("Set-Cookie")).toMatch(/^cp_sesion=/);
});
