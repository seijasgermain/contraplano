import { relayError } from "../comun/respuestas.js";

// Analizar un video o escribir con mucho esfuerzo puede tardar más de 100 segundos. Cloudflare corta
// con un error 524 tanto la respuesta a la app como la llamada del Worker a la IA si no empiezan antes.
// Por eso: (1) a la IA se le pide la respuesta en streaming, que empieza enseguida, y aquí se arma de
// nuevo como una respuesta normal; (2) a la app se le responde al instante y se le mandan espacios cada
// 15 s mientras tanto (un JSON admite espacios delante). Si la IA falla, su error llega en el cuerpo
// con "contraplanoStatus" para que la app sepa qué código devolvió.
export const LONG_CALLS = new Set(["gemini", "claude", "openai"]);

export function streamRequest(provider, target, body) {
  if (provider === "gemini") {
    target.pathname = target.pathname.replace(/:generateContent$/, ":streamGenerateContent");
    target.searchParams.set("alt", "sse");
    // Los resúmenes del razonamiento llegan mientras piensa y mantienen viva la conexión; la app los descarta.
    const thinking = body.generationConfig?.thinkingConfig;
    if (thinking && typeof thinking === "object") thinking.includeThoughts = true;
  } else {
    body.stream = true;
  }
}

const CLAUDE_ERRORS = { invalid_request_error: 400, authentication_error: 401, permission_error: 403, not_found_error: 404, request_too_large: 413, rate_limit_error: 429, api_error: 500, overloaded_error: 529 };

// Lee los eventos SSE de la IA y devuelve la misma forma que su respuesta sin streaming.
// Con búsqueda de Google, Gemini puede repartir las fuentes entre varios fragmentos del stream.
export function mergeGrounding(previous, next) {
  if (!previous) return { ...next };
  const merged = { ...previous };
  for (const [key, value] of Object.entries(next)) {
    if (Array.isArray(value) && Array.isArray(merged[key])) {
      const seen = new Set(merged[key].map(item => JSON.stringify(item)));
      merged[key] = [...merged[key], ...value.filter(item => !seen.has(JSON.stringify(item)))];
    } else merged[key] = value;
  }
  return merged;
}

export async function collectStream(provider, response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  const gemini = { text: "", parts: [], candidate: {}, result: {} };
  const claude = { content: [], usage: {}, result: { type: "message" } };
  let final = null;
  const handle = (data) => {
    let event;
    try { event = JSON.parse(data); } catch { return null; }
    if (!event || typeof event !== "object") return null;
    if (provider === "gemini") {
      if (event.error) return relayError(event.error.message || "", Number(event.error.code) || 500);
      for (const key of ["promptFeedback", "usageMetadata", "modelVersion", "responseId"]) if (event[key]) gemini.result[key] = event[key];
      const candidate = event.candidates?.[0];
      if (candidate) {
        for (const part of candidate.content?.parts || []) {
          if (part.thought) continue;
          if (typeof part.text === "string" && Object.keys(part).every(key => key === "text" || key === "thoughtSignature")) gemini.text += part.text;
          else gemini.parts.push(part);
        }
        for (const key of ["finishReason", "safetyRatings", "citationMetadata"]) if (candidate[key]) gemini.candidate[key] = candidate[key];
        if (candidate.groundingMetadata) gemini.candidate.groundingMetadata = mergeGrounding(gemini.candidate.groundingMetadata, candidate.groundingMetadata);
      }
      return null;
    }
    if (provider === "claude") {
      if (event.type === "error") return relayError(event.error?.message || "", CLAUDE_ERRORS[event.error?.type] || 500);
      if (event.type === "message_start") {
        const { content, ...message } = event.message || {};
        Object.assign(claude.result, message);
        claude.usage = { ...(message.usage || {}) };
      } else if (event.type === "content_block_start") {
        claude.content[event.index] = { ...event.content_block };
      } else if (event.type === "content_block_delta") {
        const block = claude.content[event.index];
        const delta = event.delta || {};
        if (block && delta.type === "text_delta") block.text = (block.text || "") + delta.text;
        else if (block && delta.type === "thinking_delta") block.thinking = (block.thinking || "") + delta.thinking;
      } else if (event.type === "message_delta") {
        Object.assign(claude.result, event.delta || {});
        Object.assign(claude.usage, event.usage || {});
      } else if (event.type === "message_stop") {
        final = { ...claude.result, content: claude.content.filter(Boolean), usage: claude.usage };
      }
      return null;
    }
    if (event.type === "error") return relayError(event.message || event.error?.message || "", 500);
    if (event.type === "response.failed") return relayError(event.response?.error?.message || "", 500);
    if (event.type === "response.completed" || event.type === "response.incomplete") final = event.response;
    return null;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buffer += value;
    const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
    buffer = done ? "" : blocks.pop();
    for (const block of blocks) {
      const data = block.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).replace(/^ /, "")).join("\n");
      if (!data || data === "[DONE]") continue;
      const failure = handle(data);
      if (failure) { reader.cancel().catch(() => {}); return failure; }
    }
    if (done) break;
  }
  if (provider === "gemini") {
    if (!gemini.candidate.finishReason && !gemini.text && !gemini.result.promptFeedback) return relayError("La respuesta de Gemini se cortó antes de terminar.", 502);
    const parts = [...(gemini.text ? [{ text: gemini.text }] : []), ...gemini.parts];
    return { ...gemini.result, candidates: [{ content: { role: "model", parts }, ...gemini.candidate }] };
  }
  return final || relayError("La respuesta de la IA se cortó antes de terminar.", 502);
}

// alTerminar(payload) se llama con la respuesta completa cuando la IA terminó bien (para medir el gasto).
export function keepAlive(pending, ctx, provider, alTerminar = null) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const space = new TextEncoder().encode(" ");
  const finish = async (payload) => {
    await writer.write(new TextEncoder().encode(JSON.stringify(payload)));
    await writer.close();
  };
  const run = async () => {
    writer.write(space).catch(() => {});
    const timer = setInterval(() => writer.write(space).catch(() => {}), 15000);
    try {
      const response = await pending;
      if (response.ok && response.body && /event-stream/.test(response.headers.get("Content-Type") || "")) {
        const payload = await collectStream(provider, response);
        await finish(payload);
        if (alTerminar && !payload.contraplanoStatus) await alTerminar(payload);
      } else if (response.ok && response.body) {
        clearInterval(timer);
        writer.releaseLock();
        await response.body.pipeTo(writable);
      } else {
        const text = await response.text();
        let payload = null;
        try { payload = JSON.parse(text); } catch { /* Error sin JSON. */ }
        // Sin JSON (una página de error, por ejemplo) solo se pasa el código: la app explica qué hacer.
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) payload = { error: { message: "" } };
        payload.contraplanoStatus = response.ok ? 502 : response.status;
        await finish(payload);
      }
    } catch {
      await finish(relayError("El intermediario no pudo completar la llamada.", 502)).catch(() => writable.abort().catch(() => {}));
    } finally {
      clearInterval(timer);
    }
  };
  ctx.waitUntil(run());
  return new Response(readable, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, no-transform" } });
}
