// Precios de las IA de texto, compartidos por la app (Gastos de IA) y la nube (límite por usuario).
// Un solo lugar: si cambia un precio o un modelo, se cambia aquí y ambas partes lo usan.

// Precios estándar en US$ por millón de tokens (entrada, salida), revisados el 12-dic-2026 (Gemini 4 Neon, Claude Fable 5.2, GPT-6.2 Sol y GPT-6.1 Terra, el 17-dic-2026).
// Son estimaciones: la factura real está en el panel de cada proveedor.
export const AI_PRICES = {
  "gemini-3.8-flash": [0.75, 3.75], "gemini-3.6-flash": [0.75, 3.75], "gemini-3.5-flash-lite": [0.30, 2.50],
  "gemini-4-carbon": [4, 20], "gemini-4-hydrogen": [1.50, 7.50], "gemini-4-neon": [3, 15],
  "claude-sonnet-5-5": [2, 10], "claude-opus-5-5": [4, 20], "claude-haiku-5-5": [0.10, 0.50], "claude-fable-5-2": [8, 40],
  "claude-sonnet-4-6": [3, 15], "claude-haiku-4-5": [1, 5],
  "gpt-5.4-mini": [0.75, 4.50], "gpt-5.4": [2.50, 15], "gpt-6.3-astra": [8, 40], "gpt-6.2-sol": [2, 10], "gpt-6.1-terra": [1, 5], "gpt-6-luna": [0.10, 0.50], "gpt-4.1-mini": [0.40, 1.60],
};
// Gemini 3.6/3.8 Flash duplican su precio desde el 1-ene-2027.
export const AI_PRICES_2027 = { "gemini-3.8-flash": [1.50, 7.50], "gemini-3.6-flash": [1.50, 7.50] };

export function aiPrice(model, at) {
  return (Date.parse(at) >= Date.parse("2027-01-01T00:00:00-05:00") && AI_PRICES_2027[model]) || AI_PRICES[model] || null;
}

export function aiTokens(provider, payload) {
  if (provider === "gemini") {
    const usage = payload?.usageMetadata || {};
    return { input: Number(usage.promptTokenCount) || 0, output: (Number(usage.candidatesTokenCount) || 0) + (Number(usage.thoughtsTokenCount) || 0) };
  }
  const usage = payload?.usage || {};
  if (provider === "claude") {
    return { input: (Number(usage.input_tokens) || 0) + (Number(usage.cache_creation_input_tokens) || 0) + (Number(usage.cache_read_input_tokens) || 0), output: Number(usage.output_tokens) || 0 };
  }
  return { input: Number(usage.input_tokens) || 0, output: Number(usage.output_tokens) || 0 };
}

// Costo en US$ de una respuesta (null si el modelo no tiene precio conocido).
export function aiCost(provider, model, payload, at) {
  const { input, output } = aiTokens(provider, payload);
  const price = aiPrice(model, at);
  return { input, output, cost: price ? Math.round(((input * price[0] + output * price[1]) / 1e6) * 1e6) / 1e6 : null };
}
