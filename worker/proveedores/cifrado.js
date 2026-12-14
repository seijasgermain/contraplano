// Cifra los permisos de Drive guardados en KV con el secreto TOKEN_KEY (AES-GCM).
// Sin TOKEN_KEY se guardan como antes (sin cifrar); los valores antiguos sin cifrar se siguen leyendo.

const PREFIJO = "v1:";
let cache = { secreto: "", llave: null };

async function llave(secreto) {
  if (cache.secreto !== secreto) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secreto));
    cache = { secreto, llave: await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]) };
  }
  return cache.llave;
}

const aB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const deB64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

export async function cifrar(env, valor) {
  if (!env.TOKEN_KEY) return valor;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(env.TOKEN_KEY), new TextEncoder().encode(valor)));
  const todo = new Uint8Array(iv.length + datos.length);
  todo.set(iv);
  todo.set(datos, iv.length);
  return PREFIJO + aB64(todo);
}

export async function descifrar(env, valor) {
  if (!valor || !valor.startsWith(PREFIJO)) return valor;
  if (!env.TOKEN_KEY) return null;
  try {
    const todo = deB64(valor.slice(PREFIJO.length));
    const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: todo.slice(0, 12) }, await llave(env.TOKEN_KEY), todo.slice(12));
    return new TextDecoder().decode(claro);
  } catch {
    return null;
  }
}
