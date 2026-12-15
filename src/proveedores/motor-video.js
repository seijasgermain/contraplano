// Motor que arma el video final en el navegador (pantalla Final). Se empaqueta aparte en dist/exportar.js
// (vite.exportar.config.js) y lo carga el reproductor solo al exportar: la app no crece por esto.
// Camino rápido: WebCodecs con Mediabunny (codifica más rápido que el tiempo real, cuadro por cuadro).
// Camino de respaldo: si el navegador no tiene WebCodecs, se graba reproduciendo (MediaRecorder), en tiempo real.
// Nada sale del dispositivo: no usa IA ni el Worker.
import {
  Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, AudioBufferSource,
  Input, BlobSource, ALL_FORMATS, VideoSampleSink, QUALITY_HIGH,
  getFirstEncodableVideoCodec, getFirstEncodableAudioCodec,
} from "mediabunny";
import { cuadrosDe, segundoDelArchivo, FPS } from "../dominio/exportar.js";

export * from "../dominio/exportar.js";

/** Dónde dibujar una imagen de w×h dentro del cuadro, entera y centrada (como se ve en el reproductor). */
function encajar(w, h, W, H) {
  const k = Math.min(W / w, H / h), dw = w * k, dh = h * k;
  return [(W - dw) / 2, (H - dh) / 2, dw, dh];
}

const cancelado = () => new DOMException("Exportación cancelada", "AbortError");

/** ¿Este navegador puede armar el video rápido (WebCodecs)? */
export async function puedeRapido(ancho = 1920, alto = 1080) {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") return false;
  try { return Boolean(await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: ancho, height: alto })); } catch { return false; }
}

/**
 * Arma el video final.
 * @param {{
 *   ancho: number, alto: number, fps?: number, duracion: number,
 *   tramos: { desde: number, hasta: number, tipo: "video" | "imagen" | "vacio", blob?: Blob, off?: number, dur?: number, corte?: { start: number } }[],
 *   audio?: AudioBuffer | null,
 *   alAvanzar?: (hecho: number, total: number) => void,
 *   senal?: AbortSignal,
 * }} o
 * @returns {Promise<{ blob: Blob, ext: string, modo: "rapido" | "grabacion", avisos: string[] }>}
 */
export async function armarVideo(o) {
  if (await puedeRapido(o.ancho, o.alto)) return armarRapido(o);
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("Este navegador no puede armar videos. Prueba en Chrome o Edge (PC o Android) o en Safari actualizado.");
  }
  return armarGrabando(o);
}

async function armarRapido({ ancho, alto, fps = FPS, duracion, tramos, audio, alAvanzar, senal }) {
  const avisos = [];
  let formato = "mp4";
  let vcodec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: ancho, height: alto });
  if (!vcodec) { vcodec = await getFirstEncodableVideoCodec(["vp8"], { width: ancho, height: alto }); formato = "webm"; }
  let acodec = null;
  if (audio) {
    acodec = await getFirstEncodableAudioCodec(formato === "mp4" ? ["aac", "opus"] : ["opus", "vorbis"], { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate });
    if (!acodec) avisos.push("Tu navegador no pudo codificar el sonido: el video salió sin audio (exporta el WAV aparte).");
    else if (formato === "mp4" && acodec !== "aac") avisos.push("El sonido va en " + acodec.toUpperCase() + " porque este navegador no codifica AAC. Si algún reproductor no lo suena, usa el audio mezclado en WAV.");
  }
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(ancho, alto) : Object.assign(document.createElement("canvas"), { width: ancho, height: alto });
  const g = canvas.getContext("2d", { alpha: false });
  const negro = () => { g.fillStyle = "#000"; g.fillRect(0, 0, ancho, alto); };
  const output = new Output({
    format: formato === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  });
  const video = new CanvasSource(canvas, { codec: vcodec, quality: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });
  const sonido = acodec ? new AudioBufferSource({ codec: acodec, quality: QUALITY_HIGH }) : null;
  if (sonido) output.addAudioTrack(sonido);
  await output.start();
  const total = Math.max(1, Math.round(duracion * fps));
  let hechos = 0;
  const cuadro = async (i) => {
    if (senal?.aborted) throw cancelado();
    await video.add(i / fps, 1 / fps);
    hechos++;
    if (hechos % 5 === 0 || hechos === total) alAvanzar?.(hechos, total);
  };
  try {
    if (sonido) await sonido.add(audio);
    for (const tr of tramos) {
      const lista = cuadrosDe(tr.desde, Math.min(tr.hasta, duracion), fps);
      if (!lista.length) continue;
      if (tr.tipo === "imagen" && tr.blob) {
        let bmp = null;
        try { bmp = await createImageBitmap(tr.blob); } catch { avisos.push("No pude leer una imagen: ese tramo salió en negro."); }
        negro();
        if (bmp) { g.drawImage(bmp, ...encajar(bmp.width, bmp.height, ancho, alto)); bmp.close?.(); }
        for (const i of lista) await cuadro(i);
      } else if (tr.tipo === "video" && tr.blob) {
        const input = new Input({ source: new BlobSource(tr.blob), formats: ALL_FORMATS });
        let k = 0;
        try {
          const pista = await input.getPrimaryVideoTrack();
          if (!pista || !(await pista.canDecode())) throw new Error("sin pista");
          const inicio = await pista.getFirstTimestamp();
          const dur = Number.isFinite(tr.dur) && tr.dur > 0 ? tr.dur : await pista.computeDuration();
          const corte = tr.corte || { start: tr.desde };
          const tiempos = lista.map(i => inicio + segundoDelArchivo(corte, tr.off || 0, dur, i / fps));
          const sink = new VideoSampleSink(pista);
          negro();
          for await (const muestra of sink.samplesAtTimestamps(tiempos)) {
            if (muestra) {
              negro();
              muestra.draw(g, ...encajar(muestra.displayWidth, muestra.displayHeight, ancho, alto));
              muestra.close();
            }
            await cuadro(lista[k++]);
          }
          while (k < lista.length) await cuadro(lista[k++]);
        } catch (error) {
          if (error?.name === "AbortError") throw error;
          avisos.push("No pude leer un video: ese tramo salió en negro.");
          negro();
          while (k < lista.length) await cuadro(lista[k++]);
        } finally {
          input.dispose?.();
        }
      } else {
        negro();
        for (const i of lista) await cuadro(i);
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
  const tipo = formato === "mp4" ? "video/mp4" : "video/webm";
  return { blob: new Blob([output.target.buffer], { type: tipo }), ext: formato, modo: "rapido", avisos };
}

// Respaldo sin WebCodecs: se reproduce todo en un lienzo y se graba. Tarda lo mismo que dura el video.
async function armarGrabando({ ancho, alto, fps = FPS, duracion, tramos, audio, alAvanzar, senal }) {
  const avisos = ["Tu navegador no tiene el codificador rápido: el video se grabó reproduciéndolo."];
  const canvas = Object.assign(document.createElement("canvas"), { width: ancho, height: alto });
  const g = canvas.getContext("2d", { alpha: false });
  const tipos = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const tipo = tipos.find(t => MediaRecorder.isTypeSupported(t)) || "";
  // Se prepara cada pieza antes de empezar: imágenes leídas y videos abiertos en su segundo.
  const piezas = await Promise.all(tramos.map(async tr => {
    if (tr.tipo === "imagen" && tr.blob) return { tr, bmp: await createImageBitmap(tr.blob).catch(() => null) };
    if (tr.tipo === "video" && tr.blob) {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = URL.createObjectURL(tr.blob);
      await new Promise(r => { v.onloadeddata = r; v.onerror = r; });
      v.currentTime = tr.off || 0;
      return { tr, v };
    }
    return { tr };
  }));
  const ctx = new AudioContext();
  const destino = ctx.createMediaStreamDestination();
  const flujo = canvas.captureStream(fps);
  if (audio) for (const t of destino.stream.getAudioTracks()) flujo.addTrack(t);
  const rec = new MediaRecorder(flujo, tipo ? { mimeType: tipo, videoBitsPerSecond: 8_000_000 } : undefined);
  const partes = [];
  rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
  const fin = new Promise(r => { rec.onstop = r; });
  g.fillStyle = "#000"; g.fillRect(0, 0, ancho, alto);
  rec.start(1000);
  const t0 = ctx.currentTime + 0.1;
  if (audio) { const s = ctx.createBufferSource(); s.buffer = audio; s.connect(destino); s.start(t0); }
  let actual = null;
  await new Promise((resolve, reject) => {
    const paso = () => {
      if (senal?.aborted) { reject(cancelado()); return; }
      const t = ctx.currentTime - t0;
      if (t >= duracion) { resolve(); return; }
      const p = piezas.find(x => t >= x.tr.desde && t < x.tr.hasta);
      if (p !== actual) { actual?.v?.pause(); actual = p; if (p?.v) { p.v.currentTime = p.tr.off || 0; p.v.play().catch(() => {}); } }
      g.fillStyle = "#000"; g.fillRect(0, 0, ancho, alto);
      if (p?.bmp) g.drawImage(p.bmp, ...encajar(p.bmp.width, p.bmp.height, ancho, alto));
      else if (p?.v && p.v.videoWidth) g.drawImage(p.v, ...encajar(p.v.videoWidth, p.v.videoHeight, ancho, alto));
      alAvanzar?.(Math.max(0, Math.round(t * fps)), Math.round(duracion * fps));
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }).finally(() => {
    rec.state !== "inactive" && rec.stop();
    for (const p of piezas) { p.v?.pause(); if (p.v) URL.revokeObjectURL(p.v.src); p.bmp?.close?.(); }
  });
  await fin;
  ctx.close().catch(() => {});
  const mime = (tipo || partes[0]?.type || "video/webm").split(";")[0];
  return { blob: new Blob(partes, { type: mime }), ext: mime.includes("mp4") ? "mp4" : "webm", modo: "grabacion", avisos };
}
