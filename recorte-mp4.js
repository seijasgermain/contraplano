/* Contraplano · recorte de un video MP4 al tramo exacto de un corte, sin volver a codificar.
   Quita del archivo las muestras que sobran y pone una lista de edición (elst) que dice en qué segundo empieza y
   cuánto dura lo que se ve. Así el video dura exactamente lo que el corte, sin perder calidad y en milisegundos.
   Con cuadros B, para poder decodificar el último cuadro del tramo se guardan 1 o 2 cuadros más, que la lista de
   edición oculta. Un programa que ignore la lista de edición los mostraría al final (unos 0,08 s).
   Uso: recorteMp4.trim(arrayBuffer, desde, duracion) → { bytes, duration, source }; recorteMp4.info(arrayBuffer). */
(function (root) {
  "use strict";

  class TrimError extends Error {
    constructor(message) { super(message); this.name = "TrimError"; }
  }
  const fail = (message) => { throw new TrimError(message); };

  // Cajas que guardan un dato por muestra y que este recorte no sabe ajustar: si aparecen, no se recorta.
  const PER_SAMPLE = new Set(["subs", "saiz", "saio", "padb", "stdp", "stsh"]);
  const MAX_SAMPLES = 5_000_000;

  const typeAt = (u8, p) => String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);
  const u64 = (dv, p) => dv.getUint32(p) * 4294967296 + dv.getUint32(p + 4);
  const s64 = (dv, p) => dv.getInt32(p) * 4294967296 + dv.getUint32(p + 4);

  function boxes(file, start, end) {
    const { u8, dv } = file;
    const list = [];
    let p = start;
    while (end - p >= 8) {
      let size = dv.getUint32(p), header = 8;
      const type = typeAt(u8, p + 4);
      if (size === 1) {
        if (end - p < 16) fail("la caja " + type + " está cortada");
        size = u64(dv, p + 8);
        header = 16;
      } else if (size === 0) size = end - p;
      if (size < header || p + size > end) fail("la caja " + type + " se sale del archivo");
      list.push({ type, start: p, body: p + header, end: p + size });
      p += size;
    }
    return list;
  }
  const kids = (file, box) => boxes(file, box.body, box.end);
  const find = (list, type) => list.find(box => box.type === type);
  const need = (list, type) => find(list, type) || fail("falta la caja " + type);
  const room = (box, at, bytes) => { if (at + bytes > box.end) fail("la caja " + box.type + " está incompleta"); };

  // Datos de una pista: cada muestra con su posición, tamaño, tiempos y si es cuadro clave.
  function readTrack(file, trak) {
    const { u8, dv } = file;
    const list = kids(file, trak);
    const tkhd = need(list, "tkhd"), mdia = need(list, "mdia");
    const mdiaList = kids(file, mdia);
    const mdhd = need(mdiaList, "mdhd"), hdlr = need(mdiaList, "hdlr"), minf = need(mdiaList, "minf");
    const minfList = kids(file, minf);
    const stbl = need(minfList, "stbl");
    const dinf = find(minfList, "dinf");
    if (dinf) {
      const dref = find(kids(file, dinf), "dref");
      if (dref) for (const entry of boxes(file, dref.body + 8, dref.end)) if (!(u8[entry.body + 3] & 1)) fail("el video usa datos de otro archivo");
    }
    const stblList = kids(file, stbl);
    for (const box of stblList) if (PER_SAMPLE.has(box.type)) fail("el video trae la caja " + box.type + ", que este recorte no sabe ajustar");
    const mdhdV = u8[mdhd.body];
    const scale = dv.getUint32(mdhd.body + (mdhdV === 1 ? 20 : 12));
    if (!scale) fail("la pista no tiene escala de tiempo");
    const handler = typeAt(u8, hdlr.body + 8);

    // Tamaños
    let count, constSize = 0, sizes;
    const stsz = find(stblList, "stsz"), stz2 = find(stblList, "stz2");
    if (stsz) {
      room(stsz, stsz.body, 12);
      constSize = dv.getUint32(stsz.body + 4);
      count = dv.getUint32(stsz.body + 8);
      if (count > MAX_SAMPLES) fail("demasiadas muestras");
      sizes = new Uint32Array(count);
      if (constSize) sizes.fill(constSize);
      else {
        room(stsz, stsz.body + 12, count * 4);
        for (let i = 0; i < count; i++) sizes[i] = dv.getUint32(stsz.body + 12 + i * 4);
      }
    } else if (stz2) {
      room(stz2, stz2.body, 12);
      const field = u8[stz2.body + 7];
      count = dv.getUint32(stz2.body + 8);
      if (count > MAX_SAMPLES) fail("demasiadas muestras");
      if (![4, 8, 16].includes(field)) fail("tamaños de muestra con un formato raro");
      room(stz2, stz2.body + 12, Math.ceil(count * field / 8));
      sizes = new Uint32Array(count);
      for (let i = 0; i < count; i++) {
        const at = stz2.body + 12;
        sizes[i] = field === 16 ? dv.getUint16(at + i * 2) : field === 8 ? u8[at + i] : (i % 2 ? u8[at + (i >> 1)] & 15 : u8[at + (i >> 1)] >> 4);
      }
    } else fail("faltan los tamaños de las muestras");
    if (!count) fail("una pista no tiene muestras");

    // Tiempos de decodificación (stts) y de presentación (ctts)
    const stts = need(stblList, "stts");
    const dts = new Float64Array(count), delta = new Uint32Array(count), cto = new Int32Array(count);
    {
      room(stts, stts.body, 8);
      const entries = dv.getUint32(stts.body + 4);
      room(stts, stts.body + 8, entries * 8);
      let i = 0, t = 0;
      for (let e = 0; e < entries && i < count; e++) {
        const n = dv.getUint32(stts.body + 8 + e * 8), d = dv.getUint32(stts.body + 12 + e * 8);
        for (let k = 0; k < n && i < count; k++, i++) { dts[i] = t; delta[i] = d; t += d; }
      }
      if (i < count) fail("los tiempos no cubren todas las muestras");
    }
    const ctts = find(stblList, "ctts");
    if (ctts) {
      room(ctts, ctts.body, 8);
      const entries = dv.getUint32(ctts.body + 4);
      room(ctts, ctts.body + 8, entries * 8);
      let i = 0;
      for (let e = 0; e < entries && i < count; e++) {
        const n = dv.getUint32(ctts.body + 8 + e * 8), o = dv.getInt32(ctts.body + 12 + e * 8);
        for (let k = 0; k < n && i < count; k++, i++) cto[i] = o;
      }
    }

    // Cuadros clave (sin stss, todas las muestras lo son)
    const sync = new Uint8Array(count);
    const stss = find(stblList, "stss");
    if (stss) {
      room(stss, stss.body, 8);
      const entries = dv.getUint32(stss.body + 4);
      room(stss, stss.body + 8, entries * 4);
      for (let e = 0; e < entries; e++) { const n = dv.getUint32(stss.body + 8 + e * 4); if (n >= 1 && n <= count) sync[n - 1] = 1; }
    } else sync.fill(1);
    let partial = null;
    const stps = find(stblList, "stps");
    if (stps) {
      partial = new Uint8Array(count);
      room(stps, stps.body, 8);
      const entries = dv.getUint32(stps.body + 4);
      room(stps, stps.body + 8, entries * 4);
      for (let e = 0; e < entries; e++) { const n = dv.getUint32(stps.body + 8 + e * 4); if (n >= 1 && n <= count) partial[n - 1] = 1; }
    }

    // Posición de cada muestra (stsc + stco/co64)
    const stsc = need(stblList, "stsc"), stco = find(stblList, "stco"), co64 = find(stblList, "co64");
    const offsets = stco || co64 || fail("faltan las posiciones de los datos");
    room(offsets, offsets.body, 8);
    const chunks = dv.getUint32(offsets.body + 4);
    room(offsets, offsets.body + 8, chunks * (stco ? 4 : 8));
    const chunkAt = (c) => stco ? dv.getUint32(stco.body + 8 + c * 4) : u64(dv, co64.body + 8 + c * 8);
    const offset = new Float64Array(count), desc = new Uint32Array(count);
    {
      room(stsc, stsc.body, 8);
      const entries = dv.getUint32(stsc.body + 4);
      room(stsc, stsc.body + 8, entries * 12);
      let s = 0;
      for (let e = 0; e < entries && s < count; e++) {
        const p = stsc.body + 8 + e * 12;
        const first = dv.getUint32(p), per = dv.getUint32(p + 4), sdi = dv.getUint32(p + 8);
        const next = e + 1 < entries ? dv.getUint32(p + 12) : chunks + 1;
        if (first < 1 || next <= first) fail("la tabla de bloques está desordenada");
        for (let c = first; c < next && c <= chunks && s < count; c++) {
          let at = chunkAt(c - 1);
          for (let k = 0; k < per && s < count; k++, s++) { offset[s] = at; desc[s] = sdi; at += sizes[s]; }
        }
      }
      if (s < count) fail("faltan posiciones de muestras");
    }
    for (let i = 0; i < count; i++) if (offset[i] + sizes[i] > u8.length) fail("una muestra se sale del archivo");

    // Lista de edición: se acepta un hueco inicial (opcional) y un solo tramo a velocidad normal.
    let empty = 0, mediaTime = 0, segment = 0;
    const edts = find(list, "edts");
    const elst = edts && find(kids(file, edts), "elst");
    if (elst) {
      const v = u8[elst.body];
      room(elst, elst.body, 8);
      const entries = dv.getUint32(elst.body + 4), size = v === 1 ? 20 : 12;
      room(elst, elst.body + 8, entries * size);
      let normal = 0;
      for (let e = 0; e < entries; e++) {
        const p = elst.body + 8 + e * size;
        const dur = v === 1 ? u64(dv, p) : dv.getUint32(p);
        const time = v === 1 ? s64(dv, p + 8) : dv.getInt32(p + 4);
        const rate = dv.getInt16(p + (v === 1 ? 16 : 8)), frac = dv.getInt16(p + (v === 1 ? 18 : 10));
        if (time === -1) {
          if (normal) fail("la lista de edición tiene un hueco al final");
          empty += dur;
          continue;
        }
        if (normal) fail("la lista de edición tiene varios tramos");
        if (rate !== 1 || frac !== 0) fail("la lista de edición cambia la velocidad");
        normal = 1; mediaTime = time; segment = dur;
      }
      if (!normal) fail("la lista de edición no tiene tramo");
    }

    // Cuánto se ve cada muestra (en orden de presentación) y dónde termina la pista
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => (dts[a] + cto[a]) - (dts[b] + cto[b]) || a - b);
    const shown = new Float64Array(count);
    for (let k = 0; k < count; k++) {
      const i = order[k], c = dts[i] + cto[i];
      const next = k + 1 < count ? dts[order[k + 1]] + cto[order[k + 1]] : c + delta[i];
      shown[i] = next > c ? next - c : delta[i];
    }
    const last = order[count - 1];
    const mediaEnd = dts[last] + cto[last] + shown[last];
    return {
      trak, tkhd, mdhd, stbl, list, stblList, handler, scale, count, sizes, constSize, dts, delta, cto, shown, sync, partial,
      offset, desc, empty, mediaTime, segment, mediaEnd, hasCtts: Boolean(ctts),
    };
  }

  function parse(input) {
    const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
    const file = { u8, dv: new DataView(u8.buffer, u8.byteOffset, u8.byteLength) };
    const top = boxes(file, 0, u8.length);
    const moov = find(top, "moov") || fail("no es un MP4 (falta moov)");
    if (find(top, "moof")) fail("el video está fragmentado");
    const moovList = kids(file, moov);
    if (find(moovList, "mvex")) fail("el video está fragmentado");
    const mvhd = need(moovList, "mvhd");
    const movieScale = file.dv.getUint32(mvhd.body + (u8[mvhd.body] === 1 ? 20 : 12));
    if (!movieScale) fail("el video no tiene escala de tiempo");
    const tracks = moovList.filter(box => box.type === "trak").map(trak => readTrack(file, trak));
    if (!tracks.length) fail("el video no tiene pistas");
    for (const t of tracks) {
      const start = t.empty / movieScale;
      const byMedia = start + (t.mediaEnd - t.mediaTime) / t.scale;
      t.start = start;
      t.end = t.segment ? Math.min(byMedia, start + t.segment / movieScale) : byMedia;
    }
    return { file, top, moov, moovList, mvhd, movieScale, tracks };
  }

  // Qué muestras de la pista hacen falta para mostrar [from, to) y la nueva lista de edición.
  function plan(t, from, to, movieScale) {
    const presFrom = Math.max(from, t.start), presTo = Math.min(to, t.end);
    if (presTo - presFrom < 1 / movieScale) fail("una pista no tiene nada en el tramo");
    const mFrom = t.mediaTime + (presFrom - t.start) * t.scale, mTo = t.mediaTime + (presTo - t.start) * t.scale;
    const tol = t.scale * 1e-6;
    let first = -1, last = -1;
    for (let i = 0; i < t.count; i++) {
      const c = t.dts[i] + t.cto[i];
      if (c < mTo - tol && c + t.shown[i] > mFrom + tol) { if (first < 0) first = i; last = i; }
    }
    if (first < 0) fail("una pista no tiene nada en el tramo");
    let a = first;
    while (a > 0 && !t.sync[a]) a--;
    // En el audio se guarda una muestra antes: el decodificador la necesita para que el primer sonido salga limpio.
    if (t.handler === "soun" && a > 0) a--;
    const b = last + 1;
    let mediaTime = Math.round(mFrom - t.dts[a]);
    if (mediaTime < 0) { if (mediaTime < -1) fail("el tramo empieza antes de los datos"); mediaTime = 0; }
    const empty = Math.round(Math.max(0, t.start - from) * movieScale);
    const segment = Math.round((presTo - presFrom) * movieScale);
    let mediaDuration = 0;
    for (let i = a; i < b; i++) mediaDuration += t.delta[i];
    return { a, b, mediaTime, empty, segment, mediaDuration };
  }

  // ---------- Escritura ----------
  function concat(parts) {
    let n = 0;
    for (const part of parts) n += part.length;
    const out = new Uint8Array(n);
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.length; }
    return out;
  }
  function box(type, parts) {
    const body = concat(parts);
    if (body.length + 8 > 0xFFFFFFFF) fail("caja demasiado grande");
    const out = new Uint8Array(8 + body.length);
    new DataView(out.buffer).setUint32(0, out.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(body, 8);
    return out;
  }
  const fullBox = (type, version, flags, body) => box(type, [new Uint8Array([version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255]), body]);
  function words(list, signed = false) {
    const out = new Uint8Array(list.length * 4), dv = new DataView(out.buffer);
    for (let i = 0; i < list.length; i++) signed ? dv.setInt32(i * 4, list[i]) : dv.setUint32(i * 4, list[i]);
    return out;
  }
  function runs(values, a, b) {
    const out = [];
    for (let i = a; i < b; i++) {
      const v = values[i];
      if (out.length && out[out.length - 1][1] === v) out[out.length - 1][0]++;
      else out.push([1, v]);
    }
    return out;
  }
  const copyOf = (file, b) => file.u8.slice(b.start, b.end);
  function setDuration(bytes, headerSize, version, at0, at1, value) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (version === 1) { dv.setUint32(headerSize + at1, Math.floor(value / 4294967296)); dv.setUint32(headerSize + at1 + 4, value % 4294967296); }
    else { if (value > 0xFFFFFFFF) fail("duración demasiado larga"); dv.setUint32(headerSize + at0, value); }
    return bytes;
  }
  // mvhd y mdhd: duración en +16 (v0) o +24 (v1); tkhd: +20 (v0) o +28 (v1), contando desde el cuerpo de la caja.
  const patchTime = (file, b, at0, at1, value) => setDuration(copyOf(file, b), b.body - b.start, file.u8[b.body], at0, at1, value);

  function elstBox(empty, segment, mediaTime) {
    const entries = (empty ? [[empty, -1]] : []).concat([[segment, mediaTime]]);
    const wide = entries.some(([d, m]) => d > 0xFFFFFFFF || m > 0x7FFFFFFF);
    const size = wide ? 20 : 12;
    const out = new Uint8Array(4 + entries.length * size), dv = new DataView(out.buffer);
    dv.setUint32(0, entries.length);
    entries.forEach(([d, m], e) => {
      const p = 4 + e * size;
      if (wide) {
        dv.setUint32(p, Math.floor(d / 4294967296)); dv.setUint32(p + 4, d % 4294967296);
        dv.setInt32(p + 8, m < 0 ? -1 : Math.floor(m / 4294967296)); dv.setUint32(p + 12, m < 0 ? 0xFFFFFFFF : m % 4294967296);
        dv.setInt16(p + 16, 1); dv.setInt16(p + 18, 0);
      } else {
        dv.setUint32(p, d); dv.setInt32(p + 4, m); dv.setInt16(p + 8, 1); dv.setInt16(p + 10, 0);
      }
    });
    return box("edts", [fullBox("elst", wide ? 1 : 0, 0, out)]);
  }

  // Tablas nuevas de la pista; chunks = [{ at, count, sdi }] ya con posiciones finales.
  function stblBox(file, t, r, chunks, base, wide) {
    const { u8, dv } = file;
    const { a, b } = r;
    const parts = [];
    let wroteSizes = false, wroteOffsets = false;
    for (const child of t.stblList) {
      switch (child.type) {
        case "stts": {
          const list = runs(t.delta, a, b);
          parts.push(fullBox("stts", 0, 0, words([list.length, ...list.flat()])));
          break;
        }
        case "ctts": {
          // Los desplazamientos pueden ser negativos (versión 1): se escriben con signo.
          const list = runs(t.cto, a, b);
          parts.push(fullBox("ctts", u8[child.body], 0, words([list.length, ...list.flat()], true)));
          break;
        }
        case "stss": case "stps": {
          const marks = child.type === "stss" ? t.sync : t.partial;
          const list = [];
          for (let i = a; i < b; i++) if (marks[i]) list.push(i - a + 1);
          parts.push(fullBox(child.type, 0, 0, words([list.length, ...list])));
          break;
        }
        case "sdtp": {
          const have = child.end - (child.body + 4);
          const out = new Uint8Array(b - a);
          for (let i = a; i < b; i++) out[i - a] = i < have ? u8[child.body + 4 + i] : 0;
          parts.push(fullBox("sdtp", u8[child.body], 0, out));
          break;
        }
        case "sbgp": {
          const v = u8[child.body];
          const head = v === 1 ? 8 : 4;
          room(child, child.body + 4, head + 4);
          const entries = dv.getUint32(child.body + 4 + head);
          room(child, child.body + 8 + head, entries * 8);
          const group = new Uint32Array(t.count);
          let i = 0;
          for (let e = 0; e < entries && i < t.count; e++) {
            const n = dv.getUint32(child.body + 8 + head + e * 8), g = dv.getUint32(child.body + 12 + head + e * 8);
            for (let k = 0; k < n && i < t.count; k++, i++) group[i] = g;
          }
          const list = runs(group, a, b);
          parts.push(fullBox("sbgp", v, (u8[child.body + 1] << 16) | (u8[child.body + 2] << 8) | u8[child.body + 3],
            concat([u8.slice(child.body + 4, child.body + 4 + head), words([list.length, ...list.flat()])])));
          break;
        }
        case "stsz": case "stz2": {
          if (wroteSizes) break;
          wroteSizes = true;
          if (t.constSize) parts.push(fullBox("stsz", 0, 0, words([t.constSize, b - a])));
          else {
            const list = [0, b - a];
            for (let k = a; k < b; k++) list.push(t.sizes[k]);
            parts.push(fullBox("stsz", 0, 0, words(list)));
          }
          break;
        }
        case "stsc": {
          const list = [];
          chunks.forEach((chunk, c) => {
            const prev = list.length ? list[list.length - 1] : null;
            if (!prev || prev[1] !== chunk.count || prev[2] !== chunk.sdi) list.push([c + 1, chunk.count, chunk.sdi]);
          });
          parts.push(fullBox("stsc", 0, 0, words([list.length, ...list.flat()])));
          break;
        }
        case "stco": case "co64": {
          if (wroteOffsets) break;
          wroteOffsets = true;
          if (wide) {
            const out = new Uint8Array(4 + chunks.length * 8), odv = new DataView(out.buffer);
            odv.setUint32(0, chunks.length);
            chunks.forEach((chunk, c) => { const v = base + chunk.at; odv.setUint32(4 + c * 8, Math.floor(v / 4294967296)); odv.setUint32(8 + c * 8, v % 4294967296); });
            parts.push(fullBox("co64", 0, 0, out));
          } else parts.push(fullBox("stco", 0, 0, words([chunks.length, ...chunks.map(chunk => base + chunk.at)])));
          break;
        }
        case "cslg":
          break;   // Opcional; con el recorte sus valores dejarían de ser ciertos.
        default:
          parts.push(copyOf(file, child));
      }
    }
    return box("stbl", parts);
  }

  function rebuildContainer(file, container, replace) {
    const parts = [];
    for (const child of kids(file, container)) {
      const out = replace(child);
      if (out === undefined) parts.push(copyOf(file, child));
      else if (out) parts.push(...(Array.isArray(out) ? out : [out]));
    }
    return box(container.type, parts);
  }

  function moovBox(movie, plans, chunksOf, base, wide, movieDuration) {
    const { file } = movie;
    return rebuildContainer(file, movie.moov, (child) => {
      if (child.type === "mvhd") return patchTime(file, child, 16, 24, movieDuration);
      if (child.type !== "trak") return undefined;
      const k = movie.tracks.findIndex(t => t.trak.start === child.start);
      const t = movie.tracks[k], r = plans[k];
      const hasEdts = kids(file, child).some(b => b.type === "edts");
      return rebuildContainer(file, child, (part) => {
        // La lista de edición nueva reemplaza la que había o va justo después de tkhd.
        if (part.type === "tkhd") {
          const tk = patchTime(file, part, 20, 28, r.empty + r.segment);
          return hasEdts ? tk : [tk, elstBox(r.empty, r.segment, r.mediaTime)];
        }
        if (part.type === "edts") return elstBox(r.empty, r.segment, r.mediaTime);
        if (part.type !== "mdia") return undefined;
        return rebuildContainer(file, part, (m) => {
          if (m.type === "mdhd") return patchTime(file, m, 16, 24, r.mediaDuration);
          if (m.type !== "minf") return undefined;
          return rebuildContainer(file, m, (n) => n.type === "stbl" ? stblBox(file, t, r, chunksOf[k], base, wide) : undefined);
        });
      });
    });
  }

  function info(input) {
    const movie = parse(input);
    const duration = Math.max(...movie.tracks.map(t => t.end));
    return { duration, tracks: movie.tracks.map(t => ({ handler: t.handler, samples: t.count, start: t.start, end: t.end })) };
  }

  function trim(input, from, length) {
    if (!(from >= 0) || !(length > 0)) fail("tramo inválido");
    const movie = parse(input);
    const { file, movieScale, tracks } = movie;
    const to = from + length;
    const plans = tracks.map(t => plan(t, from, to, movieScale));

    // Datos nuevos: las muestras que se quedan, en el mismo orden en que estaban en el archivo.
    const keep = [];
    tracks.forEach((t, k) => { for (let i = plans[k].a; i < plans[k].b; i++) keep.push([t.offset[i], k, i]); });
    keep.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    let total = 0;
    const pos = tracks.map((t, k) => new Float64Array(plans[k].b - plans[k].a));
    for (const [, k, i] of keep) { pos[k][i - plans[k].a] = total; total += tracks[k].sizes[i]; }
    // Bloques: muestras seguidas de la misma pista que quedan juntas forman un bloque.
    const chunksOf = tracks.map((t, k) => {
      const list = [];
      for (let i = plans[k].a; i < plans[k].b; i++) {
        const at = pos[k][i - plans[k].a], prev = list[list.length - 1];
        if (prev && i > plans[k].a && prev.end === at && prev.sdi === t.desc[i]) { prev.count++; prev.end += t.sizes[i]; }
        else list.push({ at, end: at + t.sizes[i], count: 1, sdi: t.desc[i] });
      }
      return list;
    });

    const ftyp = find(movie.top, "ftyp");
    const head = ftyp ? copyOf(file, ftyp) : new Uint8Array(0);
    const bigData = total + 8 > 0xFFFFFFFF;
    const mdatHead = bigData ? 16 : 8;
    const movieDuration = Math.max(...plans.map(r => r.empty + r.segment));
    const guessWide = head.length + total + 1e6 > 0xFFFFFFFF;
    const first = moovBox(movie, plans, chunksOf, 0, guessWide, movieDuration);
    const base = head.length + first.length + mdatHead;
    const wide = base + total > 0xFFFFFFFF;
    const moov = wide === guessWide ? moovBox(movie, plans, chunksOf, base, wide, movieDuration) : fail("archivo demasiado grande");
    if (moov.length !== first.length) fail("error interno al armar el archivo");

    const out = new Uint8Array(head.length + moov.length + mdatHead + total);
    const odv = new DataView(out.buffer);
    out.set(head, 0);
    out.set(moov, head.length);
    let at = head.length + moov.length;
    if (bigData) { odv.setUint32(at, 1); out.set([109, 100, 97, 116], at + 4); odv.setUint32(at + 8, Math.floor((total + 16) / 4294967296)); odv.setUint32(at + 12, (total + 16) % 4294967296); }
    else { odv.setUint32(at, total + 8); out.set([109, 100, 97, 116], at + 4); }
    at += mdatHead;
    for (const [, k, i] of keep) {
      const t = tracks[k], src = t.offset[i];
      out.set(file.u8.subarray(src, src + t.sizes[i]), at + pos[k][i - plans[k].a]);
    }

    // Comprobación: el archivo nuevo se vuelve a leer y cada pista tiene sus muestras dentro del archivo.
    const check = parse(out);
    check.tracks.forEach((t, k) => { if (t.count !== plans[k].b - plans[k].a) fail("error interno: faltan muestras"); });
    const duration = movieDuration / movieScale;
    return {
      bytes: out, duration, source: Math.max(...tracks.map(t => t.end)),
      tracks: tracks.map((t, k) => ({ handler: t.handler, kept: plans[k].b - plans[k].a, of: t.count })),
    };
  }

  const api = { trim, info, TrimError };
  root.recorteMp4 = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
