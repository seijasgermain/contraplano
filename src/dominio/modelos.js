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
  ],
  claude: [
    { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", efforts: ["low", "medium", "high", "xhigh", "max"] },
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6", efforts: ["low", "medium", "high", "max"] },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", efforts: [] },
  ],
  openai: [
    { id: "gpt-5.4-mini", name: "GPT-5.4 mini", efforts: ["none", "low", "medium", "high", "xhigh"] },
    { id: "gpt-5.4", name: "GPT-5.4", efforts: ["none", "low", "medium", "high", "xhigh"] },
    { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", efforts: ["low", "medium", "high", "xhigh", "max"] },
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

// ---------- WaveSpeed: imagen y video de cada corte ----------
// Ventana temporal: lo generado solo vive mientras está abierta; cada archivo se guarda al instante en la carpeta del proyecto.
export const WAVE_IMAGE_MODELS = {
  "nano-banana": {
    name: "Nano Banana 2.1 · Google", path: "/api/v3/google/nano-banana-2.1/text-to-image", refPath: "/api/v3/google/nano-banana-2.1/edit",
    prices: { "1k": 0.036, "2k": 0.054, "4k": 0.1215 }, resolution: "2k", maxRefs: 14, refEach: 0.0018, refFree: 0,
    note: "Sigue muy bien los prompts largos. Recibe hasta 14 fotos de referencia para mantener caras, vestuario y escenarios.",
  },
  "nano-banana-pro": {
    name: "Nano Banana Pro · Google", path: "/api/v3/google/nano-banana-pro/text-to-image", refPath: "/api/v3/google/nano-banana-pro/edit",
    prices: { "1k": 0.126, "2k": 0.126, "4k": 0.216 }, resolution: "2k", maxRefs: 14, refEach: 0, refFree: 0,
    note: "El modelo de imagen más capaz de Google: el que mejor mantiene caras y estilos. Más caro. Recibe hasta 14 fotos de referencia.",
  },
  seedream: {
    name: "Seedream 5.0 Pro · ByteDance", path: "/api/v3/bytedance/seedream-v5.0-pro", refPath: "/api/v3/bytedance/seedream-v5.0-pro/edit",
    prices: { "1k": 0.0405, "1.5k": 0.0405, "2k": 0.081 }, resolution: "2k", maxRefs: 10, refEach: 0.0027, refFree: 1,
    note: "Muy cinematográfico. Recibe hasta 10 fotos de referencia.",
  },
  flux: {
    name: "Flux 3 · Black Forest Labs", path: "/api/v3/black-forest-labs/flux-3/text-to-image",
    prices: { "1k": 0.048, "2k": 0.1 }, resolution: "1k",
    maxRefs: 0,
    note: "Fotorrealista y detallado. En la app todavía no recibe fotos de referencia: úsalo solo en cortes sin personajes con ficha.",
  },
};

export const WAVE_VIDEO_MODELS = {
  kling: {
    name: "Kling 4.0", path: "/api/v3/kwaivgi/kling-v4.0/image-to-video",
    prices: { "720p": 0.1413, "1080p": 0.2115 }, resolution: "720p", min: 3, max: 30, audio: "always", aspect: true,
    note: "Movimiento muy natural. El video trae sonido ambiente que puedes silenciar al editar.",
  },
  seedance: {
    name: "Seedance 2.5 Flash · ByteDance", path: "/api/v3/bytedance/seedance-2.5-flash/image-to-video",
    prices: { "480p": 0.108, "720p": 0.216, "1080p": 0.54 }, resolution: "720p", min: 4, max: 30, audio: "option",
    note: "Rápido. El sonido es opcional.",
  },
  magi: {
    name: "MAGI-2 · Sand AI", path: "/api/v3/sand-ai/magi-2/image-to-video",
    prices: { "1080p": 0.08 }, resolution: "1080p", min: 4, max: 30, audio: "option", aspect: true,
    note: "1080p a 25 fps y el más económico por segundo. El sonido es opcional.",
  },
};

// Lipsync sobre un video ya hecho: video + audio del corte. Precios de WaveSpeed revisados el 12-dic-2026.
export const WAVE_LIPSYNC_MODELS = {
  sync3: {
    name: "Sync Lipsync 3", path: "/api/v3/sync/lipsync-3", prices: { orig: 0.135 }, resolution: "orig", minBill: 1,
    note: "El más fiel en la boca, también con voces cantadas. Mantiene la resolución de tu video.",
  },
  sync2: {
    name: "Sync Lipsync 2 Pro", path: "/api/v3/sync/lipsync-2-pro", prices: { orig: 0.105 }, resolution: "orig", minBill: 1, max: 300, extra: { sync_mode: "cut_off" },
    note: "Muy bueno en planos de cara o medio cuerpo. Mantiene la resolución de tu video.",
  },
  kling: {
    name: "Kling Lipsync", path: "/api/v3/kwaivgi/kling-lipsync/audio-to-video", prices: { orig: 0.03 }, resolution: "orig", minBill: 3, max: 600,
    videoMin: 2, videoMax: 10, minSide: 720, audioBytes: 5_000_000,
    note: "El más económico. Necesita un video de 720p o 1080p que dure entre 2 y 10 segundos.",
  },
  infinitetalk: {
    name: "InfiniteTalk V2V", path: "/api/v3/wavespeed-ai/infinitetalk/video-to-video", prices: { "480p": 0.03, "720p": 0.06 }, resolution: "720p", minBill: 3, max: 600,
    note: "Económico. Sirve para diálogo y para voces cantadas.",
  },
};

// Un solo paso: anima la imagen y sincroniza la boca con el audio del corte (imagen + audio).
export const WAVE_TALK_MODELS = {
  infinitetalk: {
    name: "InfiniteTalk", path: "/api/v3/wavespeed-ai/infinitetalk", prices: { "480p": 0.03, "720p": 0.06 }, resolution: "720p", minBill: 3, max: 600, prompt: true,
    note: "Habla o canta a partir de la imagen. Muy económico. Usa el prompt de video como guía de gestos.",
  },
  seedance: {
    name: "Seedance 2.5 Talking Avatar · ByteDance", path: "/api/v3/bytedance/seedance-2.5/talking-avatar", prices: { "480p": 0.198, "720p": 0.396 }, resolution: "720p", minBill: 4, max: 120, prompt: true,
    note: "Gestos y expresión muy naturales. Procesa hasta 120 segundos de audio. Usa el prompt de video como guía.",
  },
  sync: {
    name: "Sync Lipsync 3 Avatar", path: "/api/v3/sync/lipsync-3/avatar", prices: { orig: 0.135 }, resolution: "orig", minBill: 1, max: 300,
    note: "Boca muy precisa sobre una cara clara y de frente. Mantiene la resolución de la imagen. No usa prompt.",
  },
};
