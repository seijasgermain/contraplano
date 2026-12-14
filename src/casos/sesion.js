// Casos de uso de la sesión: arrancar, entrar, salir, administrar cuentas y anotar gastos.
// No conoce la nube ni el navegador: los recibe desde src/equipo.js (raíz de composición).
import { gastoValido, pantallaInicial } from "../dominio/cuentas.js";

/**
 * @param {{
 *   nube: ReturnType<typeof import("../proveedores/nube-cuentas.js").crearNubeCuentas>,
 *   datosLocales: { usarCuenta(usuario: object|null): void },
 *   direccion: { leer(nombre: string): string, quitar(nombre: string): void, recargar(): void, ir(url: string): void },
 * }} piezas
 */
export function crearSesion({ nube, datosLocales, direccion }) {
  let estado = { cuentas: false, usuario: null, primerAdmin: false, google: false };

  const entrarYRecargar = async (promesa) => { await promesa; direccion.recargar(); };

  return {
    activas: () => estado.cuentas,
    usuario: () => estado.usuario,
    google: () => Boolean(estado.google),

    /** Decide qué mostrar al abrir la app. Si hay sesión, separa los datos del navegador por cuenta. */
    async iniciar() {
      const leido = await nube.estado();
      if (!leido?.cuentas) return { pantalla: "app" };
      estado = { ...estado, ...leido };
      const motivoGoogle = direccion.leer("google");
      if (motivoGoogle) direccion.quitar("google");
      let enlace = null, errorEnlace = "";
      const token = direccion.leer("enlace");
      if (token) {
        try {
          enlace = { ...(await nube.leerEnlace(token)), token };
        } catch (error) {
          direccion.quitar("enlace");
          errorEnlace = error.message;
        }
      }
      const destino = pantallaInicial({ estado, enlace, errorEnlace, motivoGoogle });
      if (destino.pantalla === "app") datosLocales.usarCuenta(estado.usuario);
      return { ...destino, enlace };
    },

    entrarConGoogle: () => direccion.ir(nube.urlGoogle),
    entrar: (email, clave) => entrarYRecargar(nube.entrar(email, clave)),
    crearPrimeraAdmin: (datos) => entrarYRecargar(nube.primeraAdmin(datos)),
    async usarEnlace(token, datos) {
      await nube.usarEnlace({ token, ...datos });
      direccion.quitar("enlace");
      direccion.recargar();
    },
    async salir(todos = false) {
      await nube.salir(todos).catch(() => {});
      direccion.recargar();
    },
    cambiarClave: (datos) => nube.cambiarClave(datos),
    miGasto: () => nube.miGasto(),

    /** Gastos que calcula la app (imágenes, videos, audio). Nunca bloquea ni falla hacia afuera. */
    reportarGasto(gasto) {
      if (!estado.cuentas || !estado.usuario || !gastoValido(gasto)) return;
      nube.reportarGasto({ proveedor: gasto.proveedor, modelo: gasto.modelo, costo: gasto.costo, detalle: gasto.detalle }).catch(() => {});
    },

    // Administración (la nube vuelve a comprobar que sea administradora).
    usuarios: () => nube.usuarios(),
    invitar: (datos) => nube.invitar(datos),
    enlaceClave: (usuarioId) => nube.enlaceClave(usuarioId),
    cambiarUsuario: (datos) => nube.cambiarUsuario(datos),
  };
}
