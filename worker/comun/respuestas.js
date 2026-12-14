// Respuestas comunes del Worker.

export const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

export const html = (body, status = 200) => new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Contraplano</title><body style='font:16px system-ui;background:#111115;color:#eee;padding:24px'>" + body, {
  status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
});

// Error de la IA dentro de un 200 (la app lee contraplanoStatus como código).
export const relayError = (message, status) => ({ error: { message }, contraplanoStatus: status });
