// Punto de entrada: primero se revisa la cuenta (si la nube tiene cuentas) y luego arranca la app.
// Las piezas se arman en equipo.js (raíz de composición).
import "./fuentes.css";
import "./estilos.css";
import "./pantallas/cuentas.css";
import "./pantallas/zonas.css";
import "./pantallas/dialogo.css";
import "./pantallas/archivar.css";
import "./pantallas/presupuesto.css";
import "./pantallas/collage.css";
import { llave, sesion } from "./equipo.js";
import { iniciarCuentas, mostrarMenuCuenta } from "./pantallas/cuentas.js";
import { iniciarLlave } from "./pantallas/llave.js";
import { abrirClaves } from "./pantallas/claves.js";

if (await iniciarCuentas(sesion)) {
  await import("./app.js");
  mostrarMenuCuenta();
  // Con cuenta abierta, cada gasto de IA pide la llave del dispositivo (la nube la exige).
  if (sesion.usuario()) iniciarLlave(llave);
  // De vuelta de Higgsfield: se abre su tarjeta con el resultado.
  const url = new URL(location.href);
  const vuelta = url.searchParams.get("higgsfield");
  if (vuelta) {
    url.searchParams.delete("higgsfield");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (sesion.usuario()?.rol === "admin") abrirClaves({ vuelta });
  }
}
