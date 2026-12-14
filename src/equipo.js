// Raíz de composición: aquí, y solo aquí, se conectan los casos de uso con sus proveedores.
// Cambiar un proveedor (otra nube, otro almacenamiento) es cambiar una línea de este archivo.
import { crearProyectoActual } from "./casos/proyecto-actual.js";
import { crearSesion } from "./casos/sesion.js";
import { crearLlave } from "./casos/llave.js";
import { almacen, usarCuenta } from "./proveedores/almacen.js";
import { crearBorradores } from "./proveedores/borradores.js";
import { crearNubeCuentas } from "./proveedores/nube-cuentas.js";
import { crearNubeLlave } from "./proveedores/nube-llave.js";

const direccion = {
  leer: (nombre) => new URL(location.href).searchParams.get(nombre) || "",
  quitar(nombre) {
    const url = new URL(location.href);
    url.searchParams.delete(nombre);
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  },
  recargar: () => location.reload(),
  ir: (url) => location.assign(url),
};

const enLaWeb = ["https:", "http:"].includes(location.protocol);
const sinNube = { estado: async () => null };

export const sesion = crearSesion({ nube: enLaWeb ? crearNubeCuentas() : sinNube, datosLocales: { usarCuenta }, direccion });

// Borradores de este navegador (ya separados por cuenta) y el proyecto abierto que avisa de sus cambios.
export const borradores = crearBorradores({ almacen });
export const proyectoActual = crearProyectoActual({ borradores });

// Llave del dispositivo para gastar: este navegador recuerda qué llave es la suya (solo su id, nunca la llave).
const recuerdoDeLlave = {
  leer: (usuarioId) => { try { return localStorage.getItem("contraplano:llave:" + usuarioId) || ""; } catch { return ""; } },
  guardar: (usuarioId, llaveId) => { try { localStorage.setItem("contraplano:llave:" + usuarioId, llaveId); } catch { /* sin almacenamiento: se pide crear o firmar igual */ } },
  quitar: (usuarioId) => { try { localStorage.removeItem("contraplano:llave:" + usuarioId); } catch { /* nada que quitar */ } },
};
export const llave = crearLlave({ nube: crearNubeLlave(), recuerdo: recuerdoDeLlave, usuario: () => sesion.usuario() });
