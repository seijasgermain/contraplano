// Llaves de acceso (WebAuthn / passkeys) con @simplewebauthn/server: crea los retos y comprueba las firmas
// del navegador. La parte privada de la llave nunca sale del dispositivo; aquí solo llega la pública.
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64url = (texto) => Uint8Array.from(atob(String(texto).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const transportes = (texto) => String(texto || "").split(",").filter(Boolean);

// El sitio (rpID) es el dominio de la app; así la llave de producción no sirve en staging ni al revés.
export function crearWebAuthn(url) {
  const rpID = url.hostname;
  const origen = url.origin;
  return {
    async opcionesRegistro({ usuario, llaves }) {
      return generateRegistrationOptions({
        rpName: "Contraplano",
        rpID,
        userName: usuario.email,
        userDisplayName: usuario.nombre || usuario.email,
        userID: new TextEncoder().encode(usuario.id),
        attestationType: "none",
        excludeCredentials: llaves.map((llave) => ({ id: llave.id, transports: transportes(llave.transportes) })),
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
      });
    },
    async comprobarRegistro({ respuesta, reto }) {
      const resultado = await verifyRegistrationResponse({ response: respuesta, expectedChallenge: reto, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true });
      if (!resultado.verified) return null;
      const { credential } = resultado.registrationInfo;
      return { id: credential.id, clavePublica: b64url(credential.publicKey), contador: credential.counter, transportes: (credential.transports || []).join(",") };
    },
    async opcionesFirma({ llaves }) {
      return generateAuthenticationOptions({
        rpID,
        userVerification: "required",
        allowCredentials: llaves.map((llave) => ({ id: llave.id, transports: transportes(llave.transportes) })),
      });
    },
    async comprobarFirma({ respuesta, reto, llave }) {
      const resultado = await verifyAuthenticationResponse({
        response: respuesta, expectedChallenge: reto, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: llave.id, publicKey: deB64url(llave.clave_publica), counter: llave.contador, transports: transportes(llave.transportes) },
      });
      return resultado.verified ? { contador: resultado.authenticationInfo.newCounter } : null;
    },
  };
}
