// Punto de entrada: primero se revisa la cuenta (si la nube tiene cuentas) y luego arranca la app.
// Las piezas se arman en equipo.js (raíz de composición).
import "./fuentes.css";
import "./estilos.css";
import "./pantallas/cuentas.css";
import "./pantallas/zonas.css";
import { sesion } from "./equipo.js";
import { iniciarCuentas, mostrarMenuCuenta } from "./pantallas/cuentas.js";

if (await iniciarCuentas(sesion)) {
  await import("./app.js");
  mostrarMenuCuenta();
}
