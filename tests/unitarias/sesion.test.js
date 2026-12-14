// Casos de uso de la sesión (src/casos/sesion.js) con una nube y una dirección falsas.
import { describe, expect, it, vi } from "vitest";
import { crearSesion } from "../../src/casos/sesion.js";
import { mensajeGoogle, pantallaInicial, usaClave } from "../../src/dominio/cuentas.js";

function armar({ estado = { cuentas: true, usuario: null, primerAdmin: false, google: true }, parametros = {}, enlace = null } = {}) {
  const nube = {
    estado: vi.fn(async () => estado),
    leerEnlace: vi.fn(async () => { if (!enlace) throw new Error("Este enlace ya se usó o venció."); return enlace; }),
    entrar: vi.fn(async () => ({})), salir: vi.fn(async () => ({})), usarEnlace: vi.fn(async () => ({})),
    reportarGasto: vi.fn(async () => ({})), urlGoogle: "/api/auth/google",
  };
  const quitados = [];
  const direccion = { leer: (n) => parametros[n] || "", quitar: (n) => quitados.push(n), recargar: vi.fn(), ir: vi.fn() };
  const datosLocales = { usarCuenta: vi.fn() };
  return { sesion: crearSesion({ nube, datosLocales, direccion }), nube, direccion, datosLocales, quitados };
}

describe("arranque", () => {
  it("sin nube, la app arranca como antes", async () => {
    const { sesion, datosLocales } = armar({ estado: null });
    expect(await sesion.iniciar()).toEqual({ pantalla: "app" });
    expect(datosLocales.usarCuenta).not.toHaveBeenCalled();
  });

  it("con sesión, separa los datos del navegador por cuenta", async () => {
    const usuario = { id: "u1", rol: "usuario" };
    const { sesion, datosLocales } = armar({ estado: { cuentas: true, usuario, google: true } });
    expect((await sesion.iniciar()).pantalla).toBe("app");
    expect(datosLocales.usarCuenta).toHaveBeenCalledWith(usuario);
    expect(sesion.usuario()).toBe(usuario);
  });

  it("al volver de Google sin acceso, muestra el motivo y lo quita de la dirección", async () => {
    const { sesion, quitados } = armar({ parametros: { google: "sin-invitacion" } });
    const r = await sesion.iniciar();
    expect(r.pantalla).toBe("entrar");
    expect(r.mensaje).toMatch(/invitación/);
    expect(quitados).toEqual(["google"]);
  });

  it("un enlace vencido avisa en la pantalla de entrar", async () => {
    const { sesion, quitados } = armar({ parametros: { enlace: "t" } });
    const r = await sesion.iniciar();
    expect(r).toMatchObject({ pantalla: "entrar", mensaje: "Este enlace ya se usó o venció." });
    expect(quitados).toContain("enlace");
  });

  it("un enlace vigente abre su pantalla con el token", async () => {
    const { sesion } = armar({ parametros: { enlace: "t" }, enlace: { tipo: "invitacion", email: "a@gmail.com", google: true, clave: false } });
    expect(await sesion.iniciar()).toMatchObject({ pantalla: "enlace", enlace: { token: "t", email: "a@gmail.com" } });
  });
});

describe("acciones", () => {
  it("entrar con Google lleva a la nube; entrar y salir recargan", async () => {
    const { sesion, direccion, nube } = armar();
    sesion.entrarConGoogle();
    expect(direccion.ir).toHaveBeenCalledWith("/api/auth/google");
    await sesion.entrar("a@b.com", "x");
    expect(nube.entrar).toHaveBeenCalledWith("a@b.com", "x");
    nube.salir.mockRejectedValueOnce(new Error("sin red"));
    await sesion.salir(true);
    expect(nube.salir).toHaveBeenCalledWith(true);
    expect(direccion.recargar).toHaveBeenCalledTimes(2);
  });

  it("el gasto se anota solo con sesión y si es válido, sin romper si la nube falla", async () => {
    const { sesion, nube } = armar({ estado: { cuentas: true, usuario: { id: "u1" } } });
    sesion.reportarGasto({ proveedor: "wavespeed", modelo: "m", costo: 0.4, detalle: "d" });
    await sesion.iniciar();
    nube.reportarGasto.mockRejectedValueOnce(new Error("x"));
    sesion.reportarGasto({ proveedor: "wavespeed", modelo: "m", costo: 0.4, detalle: "d", extra: 1 });
    sesion.reportarGasto({ proveedor: "wavespeed", modelo: "m", costo: -1 });
    expect(nube.reportarGasto).toHaveBeenCalledTimes(1);
    expect(nube.reportarGasto).toHaveBeenCalledWith({ proveedor: "wavespeed", modelo: "m", costo: 0.4, detalle: "d" });
  });
});

describe("reglas de cuentas", () => {
  it("pantalla inicial y mensajes", () => {
    expect(pantallaInicial({ estado: { cuentas: true, usuario: null, primerAdmin: true } })).toEqual({ pantalla: "primera-admin", mensaje: "" });
    expect(mensajeGoogle("raro")).toMatch(/no pudo confirmar/);
    expect(mensajeGoogle("")).toBe("");
  });

  it("con Google, la contraseña es solo para administradoras", () => {
    expect(usaClave({ rol: "usuario" }, true)).toBe(false);
    expect(usaClave({ rol: "admin" }, true)).toBe(true);
    expect(usaClave({ rol: "usuario" }, false)).toBe(true);
  });
});
