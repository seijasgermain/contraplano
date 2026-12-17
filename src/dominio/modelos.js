// Catálogo de proveedores y modelos de IA (texto).
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.

export const PROVIDERS = {
  gemini: { name: "Gemini", model: "gemini-3.8-flash", keyUrl: "https://aistudio.google.com/app/apikey" },
  claude: { name: "Claude", model: "claude-sonnet-5-5", keyUrl: "https://platform.claude.com/settings/keys" },
  openai: { name: "OpenAI", model: "gpt-5.4-mini", keyUrl: "https://platform.openai.com/api-keys" },
};

export const MODEL_CATALOG = {
  gemini: [
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", efforts: ["low", "medium", "high"] },
    { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash", efforts: ["minimal", "low", "medium", "high"] },
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", efforts: ["minimal", "low", "medium", "high"] },
    { id: "gemini-4-carbon", name: "Gemini 4 Carbon", efforts: ["low", "medium", "high"], defaultLevel: "medium" },
    { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", efforts: ["low", "medium", "high", "xhigh"], defaultLevel: "high" },
    { id: "gemini-4-neon", name: "Gemini 4 Neon", efforts: ["low", "medium", "high", "xhigh"] },
  ],
  claude: [
    { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-fable-5-2", name: "Claude Fable 5.2", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6", efforts: ["low", "medium", "high", "max"] },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", efforts: [] },
  ],
  openai: [
    { id: "gpt-5.4-mini", name: "GPT-5.4 mini", efforts: ["none", "low", "medium", "high", "xhigh"] },
    { id: "gpt-5.4", name: "GPT-5.4", efforts: ["none", "low", "medium", "high", "xhigh"] },
    { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", efforts: ["none", "low", "medium", "high", "xhigh", "max"] },
    { id: "gpt-6-luna", name: "GPT-6 Luna", efforts: ["none", "low", "medium", "high", "xhigh", "max"] },
    { id: "gpt-4.1-mini", name: "GPT-4.1 mini (se retira el 14-ene-2027)", efforts: [] },
  ],
};

export const EFFORT_LABELS = {
  auto: "Predeterminado", none: "Sin razonamiento", minimal: "Mínimo",
  low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo",
};

// Precios de la API de ElevenLabs revisados el 12-dic-2026 (US$). Con plan Starter se descuentan de tus créditos.
export const ELEVEN_MODELS = {
  eleven_v4: { name: "Eleven v4 · la más natural", price: 0.08, credits: 1, langCode: true, context: false },
  eleven_multilingual_v2: { name: "Multilingual v2 · estable", price: 0.08, credits: 1, langCode: false, context: true },
  eleven_flash_v2_5: { name: "Flash v2.5 · mitad de créditos", price: 0.04, credits: 0.5, langCode: true, context: true },
};

// Efectos de sonido y música de ElevenLabs, US$ por minuto (página de precios de la API, revisada el 15-dic-2026).
export const SONIDO_PRECIOS = { efectos: 0.12, musica: 0.15 };

export { WAVE_IMAGE_MODELS, WAVE_VIDEO_MODELS, WAVE_LIPSYNC_MODELS, WAVE_TALK_MODELS } from "../../compartido/modelos-wavespeed.js";
