// Lo que la app guarda en este navegador (borradores, ajustes, carpeta elegida, audios en espera),
// separado por cuenta: dos personas en el mismo equipo no ven ni pisan lo de la otra.
// Sin cuentas, las claves son las de siempre (los datos que ya había siguen ahí).

let prefijo = "";
let sufijoBD = "";
let cuenta = "";

export function usarCuenta(usuario) {
  prefijo = usuario ? "u:" + usuario.id + ":" : "";
  cuenta = usuario ? String(usuario.id) : "";
  sufijoBD = usuario ? ":" + usuario.id : "";
  if (usuario?.rol === "admin") adoptarDatosAnteriores();
}

// Para páginas aparte (reproductor.html): les dice de qué cuenta leer los datos de este navegador.
export const cuentaEnDireccion = () => (cuenta ? "&u=" + encodeURIComponent(cuenta) : "");

// Nombre de la base IndexedDB de la cuenta actual.
export const nombreBD = (nombre) => nombre + sufijoBD;

export const almacen = {
  getItem: (clave) => localStorage.getItem(prefijo + clave),
  setItem: (clave, valor) => localStorage.setItem(prefijo + clave, valor),
  removeItem: (clave) => localStorage.removeItem(prefijo + clave),
  // Claves de la cuenta actual, sin el prefijo.
  claves() {
    const todas = Object.keys(localStorage);
    if (!prefijo) return todas.filter((clave) => !clave.startsWith("u:"));
    return todas.filter((clave) => clave.startsWith(prefijo)).map((clave) => clave.slice(prefijo.length));
  },
};

// Antes de las cuentas, la dueña del equipo era la administradora: la primera vez que entra con su
// cuenta en este navegador, sus borradores y ajustes anteriores pasan a su cuenta (se copian, no se borran).
const ADOPTADO = "contraplano:datos-anteriores-adoptados";
function adoptarDatosAnteriores() {
  try {
    if (localStorage.getItem(prefijo + ADOPTADO)) return;
    for (const clave of Object.keys(localStorage)) {
      if (clave.startsWith("contraplano:") && localStorage.getItem(prefijo + clave) === null) localStorage.setItem(prefijo + clave, localStorage.getItem(clave));
    }
    localStorage.setItem(prefijo + ADOPTADO, new Date().toISOString());
  } catch { /* Si el navegador no deja copiar, los proyectos siguen en Drive. */ }
}
