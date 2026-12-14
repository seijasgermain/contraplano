// Raíz de composición: aquí, y solo aquí, se conectan los casos de uso con sus proveedores.
// Cambiar un proveedor (otra nube, otro almacenamiento) es cambiar una línea de este archivo.
import { crearProyectoActual } from "./casos/proyecto-actual.js";
import { crearSesion } from "./casos/sesion.js";
import { almacen, usarCuenta } from "./proveedores/almacen.js";
import { crearBorradores } from "./proveedores/borradores.js";
import { crearNubeCuentas } from "./proveedores/nube-cuentas.js";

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
