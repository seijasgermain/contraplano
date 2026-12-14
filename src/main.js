// Punto de entrada: primero se revisa la cuenta (si la nube tiene cuentas) y luego arranca la app.
import "./fuentes.css";
import "./estilos.css";
import "./cuentas.css";
import "./zonas/zonas.css";
import { iniciarCuentas, mostrarMenuCuenta } from "./cuentas.js";

if (await iniciarCuentas()) {
  await import("./app.js");
  mostrarMenuCuenta();
}
