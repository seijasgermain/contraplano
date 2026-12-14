// Reglas de las cuentas del lado de la app (sin red ni pantalla).

/** Mensajes para los códigos que manda la nube al volver de Google (?google=…). */
export const MOTIVOS_GOOGLE = {
  "sin-invitacion": "Esa cuenta de Google no tiene acceso a Contraplano. Pide una invitación a quien administra Contraplano para ese mismo correo.",
  "sin-permiso": "Solo la dueña de la app puede crear la primera cuenta.",
  desactivada: "Esta cuenta está desactivada. Habla con quien administra Contraplano.",
  "otra-google": "Ese correo ya está unido a otra cuenta de Google. Entra con esa cuenta.",
  cancelado: "No se completó la entrada con Google. Puedes intentarlo otra vez.",
  fallo: "Google no pudo confirmar quién eres. Vuelve a intentarlo.",
  "sin-configurar": "Entrar con Google todavía no está configurado en la nube.",
};

export const mensajeGoogle = (codigo) => (codigo ? MOTIVOS_GOOGLE[codigo] || MOTIVOS_GOOGLE.fallo : "");

/**
 * Qué pantalla mostrar al arrancar.
 * @param {{ estado: null | { cuentas: boolean, usuario: object|null, primerAdmin: boolean }, enlace: null | object, errorEnlace: string, motivoGoogle: string }} c
 * @returns {{ pantalla: "app" | "entrar" | "primera-admin" | "enlace", mensaje?: string }}
 */
export function pantallaInicial({ estado, enlace, errorEnlace, motivoGoogle }) {
  if (!estado?.cuentas) return { pantalla: "app" };
  if (enlace) return { pantalla: "enlace" };
  const mensaje = errorEnlace || mensajeGoogle(motivoGoogle);
  if (estado.usuario) return { pantalla: "app" };
  if (estado.primerAdmin) return { pantalla: "primera-admin", mensaje };
  return { pantalla: "entrar", mensaje };
}

/** Un gasto que la app calculó (imagen, video, audio) se anota solo si es válido y hay sesión. */
export const gastoValido = ({ costo }) => Number.isFinite(costo) && costo >= 0;

/** Con Google, la contraseña es solo de respaldo para las administradoras. */
export const usaClave = (usuario, google) => usuario?.rol === "admin" || !google;
