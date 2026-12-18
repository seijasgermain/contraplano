// Servicios externos permitidos: origen, rutas y métodos aceptados, y cómo va la clave de cada uno.
// Ninguna otra ruta pasa por el intermediario.

export const UPSTREAMS = {
  gemini: {
    origin: "https://generativelanguage.googleapis.com",
    method: "POST",
    path: /^\/v1beta\/models\/[A-Za-z0-9._-]+:generateContent$/,
    secret: env => env.GEMINI_API_KEY,
    auth: (headers, key) => headers.set("x-goog-api-key", key),
  },
  claude: {
    origin: "https://api.anthropic.com",
    method: "POST",
    path: /^\/v1\/messages$/,
    secret: env => env.ANTHROPIC_API_KEY,
    auth: (headers, key) => headers.set("x-api-key", key),
    pass: ["anthropic-version", "anthropic-beta"],
  },
  openai: {
    origin: "https://api.openai.com",
    method: "POST",
    path: /^\/v1\/responses$/,
    secret: env => env.OPENAI_API_KEY,
    auth: (headers, key) => headers.set("Authorization", "Bearer " + key),
  },
  youtube: {
    origin: "https://www.googleapis.com",
    method: "GET",
    path: /^\/youtube\/v3\/(?:videos|search)$/,
    secret: env => env.YOUTUBE_API_KEY || env.GEMINI_API_KEY,
    auth: (headers, key) => headers.set("x-goog-api-key", key),
  },
  // GetSongBPM: canciones reales por tempo (gratis; la app enlaza a GetSongBPM.com como exige su API).
  getsongbpm: {
    origin: "https://api.getsongbpm.com",
    method: "GET",
    path: /^\/tempo\/$/,
    secret: env => env.GETSONGBPM_API_KEY,
    auth: (headers, key) => headers.set("X-API-KEY", key),
  },
  // Deezer: catálogo público con BPM por canción (sin clave). El navegador no puede llamarlo directo (sin CORS).
  deezer: {
    origin: "https://api.deezer.com",
    routes: [
      ["GET", /^\/search\/track$/],
      ["GET", /^\/track\/\d{1,15}$/],
      ["GET", /^\/chart\/\d{1,6}\/tracks$/],
      ["GET", /^\/preview\/\d{1,15}$/],
    ],
    secret: () => "public",
    auth: () => {},
  },
  // ElevenLabs: voces, narración, efectos, música y saldo de créditos.
  elevenlabs: {
    origin: "https://api.elevenlabs.io",
    routes: [
      ["GET", /^\/v2\/voices$/],
      ["GET", /^\/v1\/user\/subscription$/],
      ["POST", /^\/v1\/text-to-speech\/[A-Za-z0-9]{8,40}$/],
      ["POST", /^\/v1\/sound-generation$/],
      ["POST", /^\/v1\/music$/],
    ],
    secret: env => env.ELEVENLABS_API_KEY,
    auth: (headers, key) => headers.set("xi-api-key", key),
    expose: ["character-cost", "request-id"],
  },
  // WaveSpeed: imágenes, videos y lipsync por corte (modelos permitidos), resultado, subida de referencias y saldo.
  wavespeed: {
    origin: "https://api.wavespeed.ai",
    routes: [
      ["GET", /^\/api\/v3\/balance$/],
      ["POST", /^\/api\/v3\/(?:google\/nano-banana-2\.1\/(?:text-to-image|edit)|google\/nano-banana-pro\/(?:text-to-image|edit)|bytedance\/seedream-v5\.0-pro(?:\/edit)?|black-forest-labs\/flux-3\/text-to-image|kwaivgi\/kling-v4\.0\/image-to-video|bytedance\/seedance-2\.5-flash\/image-to-video|sand-ai\/magi-2\/image-to-video|sync\/lipsync-3(?:\/avatar)?|sync\/lipsync-2-pro|kwaivgi\/kling-lipsync\/audio-to-video|wavespeed-ai\/infinitetalk(?:\/video-to-video)?|bytedance\/seedance-2\.5\/talking-avatar)$/],
      ["GET", /^\/api\/v3\/predictions\/[A-Za-z0-9_-]{6,100}\/result$/],
      ["POST", /^\/api\/v3\/media\/upload\/binary$/],
      ["GET", /^\/media\/[A-Za-z0-9_-]{6,100}\/\d$/],
    ],
    secret: env => env.WAVESPEED_API_KEY,
    auth: (headers, key) => headers.set("Authorization", "Bearer " + key),
  },
  // Sand AI (MAGI-2 directo): tomas por lote, estado y resultado del lote, la generación, su video y el saldo.
  sand: {
    origin: "https://api.sand.ai",
    routes: [
      ["GET", /^\/v1\/balance$/],
      ["POST", /^\/v2\/batches$/],
      ["GET", /^\/v2\/batches\/[A-Za-z0-9_-]{1,100}$/],
      ["GET", /^\/v2\/batches\/[A-Za-z0-9_-]{1,100}\/result$/],
      ["GET", /^\/v2\/generations\/[A-Za-z0-9_-]{1,100}$/],
      ["GET", /^\/media\/[A-Za-z0-9_-]{1,100}$/],
    ],
    secret: env => env.SAND_API_KEY,
    auth: (headers, key) => headers.set("Authorization", "Bearer " + key),
  },
};

// Método permitido para una ruta del servicio, o "" si la ruta no está permitida.
export const routeMethod = (upstream, path) => upstream.routes ? upstream.routes.find(([, pattern]) => pattern.test(path))?.[0] :
  upstream.path.test(path) ? upstream.method : "";
