// Tiempos y duraciones: formato de reloj, rangos de cortes y reparto de duraciones.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.

export function timecode(seconds) {
  const tenths = Math.round(seconds * 10);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, "0");
  const wholeSeconds = String(Math.floor(tenths / 10) % 60).padStart(2, "0");
  return minutes + ":" + wholeSeconds + (tenths % 10 ? "." + (tenths % 10) : "");
}

export function rangeOf(cut) {
  return timecode(cut.start) + "–" + timecode(cut.end);
}

export function sec(seconds) {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 }).format(seconds) + " s";
}

export function fitDurations(cuts, seconds) {
  const total = Math.round(seconds * 10);
  if (cuts.length > total) throw new Error("Hay más cortes de los que caben en el tiempo elegido.");
  const requested = cuts.map(cut => {
    const duration = Number(cut.duration);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 3600) throw new Error("La propuesta contiene duraciones no válidas.");
    return duration;
  });
  const requestedTotal = requested.reduce((sum, duration) => sum + duration, 0);
  const rounded = requested.map(duration => Math.round(duration * 10));
  if (Math.abs(requestedTotal - seconds) < 1e-6 && rounded.every(unit => unit > 0) && rounded.reduce((sum, unit) => sum + unit, 0) === total) return rounded;
  const minimum = Math.floor(total / cuts.length) >= 10 ? 10 : 1;
  const free = total - cuts.length * minimum;
  const apportioned = requested.map(duration => {
    const exact = duration / requestedTotal * total;
    return Math.max(0, exact - minimum);
  });
  const scale = apportioned.reduce((sum, duration) => sum + duration, 0) || 1;
  const slices = apportioned.map((duration, index) => {
    const units = duration * free / scale;
    return { index, units: Math.floor(units) + minimum, remainder: units % 1 };
  });
  const missing = total - slices.reduce((sum, slice) => sum + slice.units, 0);
  const byRemainder = [...slices].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < missing; index++) byRemainder[index % slices.length].units += 1;
  return slices.map(slice => slice.units);
}

export function parseClock(text) {
  const value = String(text || "").trim().replace(",", ".");
  if (!value) return NaN;
  const parts = value.split(":").map(Number);
  if (parts.some(part => !Number.isFinite(part) || part < 0) || parts.length > 3) return NaN;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

export function sizeText(bytes) {
  if (bytes >= 1e9) return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 }).format(bytes / 1e9) + " GB";
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: bytes < 1e7 ? 1 : 0 }).format(bytes / 1e6) + " MB";
}

export const tenths = (seconds) => Math.round(seconds * 10);
