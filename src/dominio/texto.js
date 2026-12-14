// Texto: normalizar nombres, listas, sumas de control y marcas de los prompts.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.

export const plain = (value) => String(value ?? "").trim();

export function required(value) {
  const text = plain(value);
  if (!text) throw new Error("La IA devolvió un resultado incompleto. Intenta generarlo otra vez.");
  return text;
}

export function list(value, requiredItems = false) {
  if (!Array.isArray(value) || (requiredItems && !value.length)) throw new Error("El resultado no contiene todos los datos necesarios.");
  return value;
}

// Códigos estables P1, P2… / E1, E2…: se respetan los que trae la IA si son válidos y únicos; si no, se numeran.
export function codedList(items, prefix) {
  const pattern = new RegExp("^" + prefix + "\\d{1,2}$");
  const used = new Set();
  const coded = items.map(item => {
    const code = plain(item?.id).toUpperCase();
    if (!pattern.test(code) || used.has(code)) return { item, code: "" };
    used.add(code);
    return { item, code };
  });
  let next = 1;
  for (const entry of coded) {
    if (entry.code) continue;
    while (used.has(prefix + next)) next++;
    entry.code = prefix + next;
    used.add(entry.code);
  }
  return coded;
}

export const nameKey = (text) => plain(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();

// Códigos de las fichas cuyo nombre aparece en un texto libre ("Lía con abrigo y Marco" → P1, P2).
export function namesIn(text, entries) {
  const haystack = " " + nameKey(text) + " ";
  if (!haystack.trim()) return [];
  return entries.filter(entry => {
    const name = nameKey(entry.name);
    if (!name) return false;
    if (haystack.includes(" " + name + " ")) return true;
    const first = name.split(" ")[0];
    if (first.length >= 3 && haystack.includes(" " + first + " ")) return true;
    // A veces el corte copia la descripción del personaje o del lugar en vez de su nombre.
    const described = nameKey(entry.look || entry.description);
    return described.length >= 12 && haystack.includes(" " + described + " ");
  }).map(entry => entry.id);
}

export const pickOne = (value, options) => options.includes(value) ? value : "";

export const shortText = (value, max = 300) => typeof value === "string" ? value.slice(0, max) : "";

// Qué describe cada marca del prompt de imagen (para pintarla con el color de su foto).
export const MARK_KINDS = ["persona", "vestuario", "escenario", "objeto"];

// Marcas y resumen que devuelve la IA: solo se guardan las marcas que de verdad están en el prompt de imagen.
export function cleanMarks(raw, image) {
  const lower = String(image || "").toLowerCase();
  const out = [];
  for (const mark of Array.isArray(raw) ? raw : []) {
    const text = plain(mark?.texto ?? mark?.text).slice(0, 160);
    const ref = plain(mark?.ref).slice(0, 60);
    const what = MARK_KINDS.find(kind => kind === nameKey(mark?.que ?? mark?.what)) || "persona";
    if (text.length >= 3 && ref && lower.includes(text.toLowerCase())) out.push({ ref, what, text });
  }
  return out.slice(0, 12);
}

export function promptToText(fields) {
  return fields.map(([label, value]) => label + " · " + value).join("\n");
}

export function hashText(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let code = index;
  for (let bit = 0; bit < 8; bit++) code = (code >>> 1) ^ (code & 1 ? 0xedb88320 : 0);
  return code;
});

export function crc32(data) {
  let code = 0xffffffff;
  for (const byte of data) code = (code >>> 8) ^ crcTable[(code ^ byte) & 255];
  return (code ^ 0xffffffff) >>> 0;
}

export function searchWords(value) {
  return plain(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export const pad2 = (value) => String(value).padStart(2, "0");

export const joinWords = (list) => list.length > 1 ? list.slice(0, -1).join(", ") + " y " + list.at(-1) : list[0] || "";

// «del look «Gala roja» de Samira y del escenario Sala»: une las fotos que faltan con su artículo.
export function joinWhat(entries, article) {
  const parts = entries.map(entry => article + entry.what);
  return parts.length > 1 ? parts.slice(0, -1).join(", ") + " y " + parts[parts.length - 1] : parts[0] || "";
}
