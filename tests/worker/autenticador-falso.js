// Autenticador falso (como la huella del teléfono) para probar la llave del dispositivo sin navegador:
// crea respuestas WebAuthn reales (formato "none", ES256), firmadas con WebCrypto.
import { encodeCBOR } from "@levischuck/tiny-cbor";

const b64url = (bytes) => Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const unir = (...partes) => {
  const total = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { total.set(p, i); i += p.length; }
  return total;
};
const entero32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);

// WebAuthn pide la firma ECDSA en DER; WebCrypto la da como r||s.
function aDer(firma) {
  const parte = (bytes) => {
    let i = 0;
    while (i < bytes.length - 1 && bytes[i] === 0) i++;
    let v = bytes.slice(i);
    if (v[0] & 0x80) v = unir(new Uint8Array([0]), v);
    return unir(new Uint8Array([0x02, v.length]), v);
  };
  const cuerpo = unir(parte(firma.slice(0, 32)), parte(firma.slice(32)));
  return unir(new Uint8Array([0x30, cuerpo.length]), cuerpo);
}

export async function crearAutenticador(origen) {
  const rpId = new URL(origen).hostname;
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", par.publicKey);
  const id = crypto.getRandomValues(new Uint8Array(16));
  let contador = 0;
  const cliente = (tipo, reto) => new TextEncoder().encode(JSON.stringify({ type: tipo, challenge: reto, origin: origen, crossOrigin: false }));

  return {
    id: b64url(id),
    /** Respuesta a navigator.credentials.create() para las opciones del Worker. */
    async registrar(opciones) {
      const clientData = cliente("webauthn.create", opciones.challenge);
      const cose = new Map([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(Buffer.from(jwk.x, "base64url"))], [-3, new Uint8Array(Buffer.from(jwk.y, "base64url"))]]);
      const authData = unir(await sha256(new TextEncoder().encode(rpId)), new Uint8Array([0x45]), entero32(contador), new Uint8Array(16),
        new Uint8Array([0, id.length]), id, new Uint8Array(encodeCBOR(cose)));
      const attestationObject = new Uint8Array(encodeCBOR(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]])));
      return { id: b64url(id), rawId: b64url(id), type: "public-key", clientExtensionResults: {},
        response: { clientDataJSON: b64url(clientData), attestationObject: b64url(attestationObject), transports: ["internal"] } };
    },
    /** Respuesta a navigator.credentials.get() (la huella). */
    async firmar(opciones, { otroOrigen = "" } = {}) {
      contador++;
      const clientData = new TextEncoder().encode(JSON.stringify({ type: "webauthn.get", challenge: opciones.challenge, origin: otroOrigen || origen, crossOrigin: false }));
      const authData = unir(await sha256(new TextEncoder().encode(rpId)), new Uint8Array([0x05]), entero32(contador));
      const firma = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, par.privateKey, unir(authData, await sha256(clientData))));
      return { id: b64url(id), rawId: b64url(id), type: "public-key", clientExtensionResults: {},
        response: { clientDataJSON: b64url(clientData), authenticatorData: b64url(authData), signature: b64url(aDer(firma)) } };
    },
  };
}
