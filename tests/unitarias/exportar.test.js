import { describe, expect, it } from "vitest";
import { cambiosDesde, cuadrosDe, lineaDeTiempoXml, medidas, nombreBase, restaurarFinal, segundoDelArchivo, srt, textoCambios, textoFaltan, tiempoSrt, wav } from "../../src/dominio/exportar.js";
import { resumenOpciones } from "../../src/pantallas/final.js";

describe("exportar el video final", () => {
  it("mide el video en el formato del proyecto, con lados pares", () => {
    expect(medidas([16, 9], 1080)).toEqual({ ancho: 1920, alto: 1080 });
    expect(medidas([9, 16], 1080)).toEqual({ ancho: 1080, alto: 1920 });
    expect(medidas([16, 9], 720)).toEqual({ ancho: 1280, alto: 720 });
    expect(medidas([9, 16], 999)).toEqual({ ancho: 1080, alto: 1920 });
  });

  it("toma del archivo la parte elegida y deja el último cuadro si el video es más corto", () => {
    const corte = { start: 10 };
    expect(segundoDelArchivo(corte, 2, 8, 10)).toBe(2);
    expect(segundoDelArchivo(corte, 2, 8, 13.5)).toBe(5.5);
    expect(segundoDelArchivo(corte, 2, 8, 20)).toBeCloseTo(7.96);
    expect(segundoDelArchivo(corte, 0, NaN, 12)).toBe(2);
  });

  it("reparte los cuadros sin repetir ni saltar en el borde entre cortes", () => {
    const a = cuadrosDe(0, 4.5, 30), b = cuadrosDe(4.5, 8, 30);
    expect(a.length + b.length).toBe(240);
    expect(a[a.length - 1] + 1).toBe(b[0]);
  });

  it("escribe WAV de 16 bits", () => {
    const datos = new Float32Array([0, 1, -1, 0.5]);
    const out = wav({ numberOfChannels: 1, sampleRate: 8000, length: 4, getChannelData: () => datos });
    expect(out.length).toBe(44 + 8);
    expect(String.fromCharCode(...out.slice(0, 4))).toBe("RIFF");
    const v = new DataView(out.buffer);
    expect(v.getUint32(24, true)).toBe(8000);
    expect(v.getInt16(46, true)).toBe(32767);
    expect(v.getInt16(48, true)).toBe(-32768);
  });

  it("arma subtítulos en orden, sin solaparse y sin etiquetas de ElevenLabs", () => {
    expect(tiempoSrt(83.25)).toBe("00:01:23,250");
    const t = srt([{ desde: 5, hasta: 9, texto: "[whispers] Hola", quien: "Mara" }, { desde: 1, hasta: 3, texto: "Antes" }, { desde: 8, hasta: 10, texto: "Después" }]);
    expect(t).toBe("1\n00:00:01,000 --> 00:00:03,000\nAntes\n\n2\n00:00:05,000 --> 00:00:08,000\nMara: Hola\n\n3\n00:00:08,000 --> 00:00:10,000\nDespués\n");
  });

  it("arma la línea de tiempo XML con un archivo por nombre y el volumen del audio", () => {
    const x = lineaDeTiempoXml({ titulo: "A & B", ancho: 1920, alto: 1080, duracion: 8,
      video: [{ nombre: "corte-01.png", desde: 0, hasta: 4 }, { nombre: "corte-02.mp4", desde: 4, hasta: 8, entrada: 1 }],
      audio: [{ pista: "music", nombre: "musica-de-fondo.mp3", desde: 0, hasta: 8, volumen: 0.4 }, { pista: "music", nombre: "musica-de-fondo.mp3", desde: 8, hasta: 8.5 }] });
    expect(x).toContain("<name>A &amp; B</name>");
    expect(x).toContain("<start>120</start><end>240</end><in>30</in><out>150</out>");
    expect(x.match(/<file id="archivo-3"\/>/g)).toHaveLength(1);
    expect(x).toContain("<value>0.400</value>");
  });

  it("dice qué cambió desde la última exportación", () => {
    const antes = { cortes: { 1: "a", 2: "b", 3: "c" }, audio: "x" };
    expect(cambiosDesde(null, antes)).toEqual({ cortes: [], audio: false });
    expect(textoCambios(cambiosDesde(antes, { cortes: { 1: "a", 2: "B", 3: "c" }, audio: "x" }))).toBe("Cambió el corte 2 desde la exportación");
    expect(textoCambios(cambiosDesde(antes, { cortes: { 1: "A", 2: "B", 3: "c" }, audio: "y" }))).toBe("Cambiaron los cortes 1 y 2 y el audio desde la exportación");
    expect(textoCambios(cambiosDesde(antes, antes))).toBe("");
  });

  it("nombra lo que falta y el archivo", () => {
    expect(textoFaltan([3])).toBe("Falta el corte 3");
    expect(textoFaltan([3, 7])).toBe("Faltan los cortes 3 y 7");
    expect(nombreBase("Antes de que amanezca!")).toBe("antes-de-que-amanezca");
    expect(resumenOpciones({ calidad: 1080, video: true, wav: true, pistas: false, srt: true, xml: false })).toBe("video 1080p · audio mezclado · subtítulos");
  });

  it("lee lo guardado de Final sin confiar en ello", () => {
    expect(restaurarFinal(null)).toEqual({ opciones: { calidad: 1080, video: true, wav: false, pistas: false, srt: false, xml: false }, ultima: null });
    const r = restaurarFinal({ opciones: { calidad: 720, srt: true, xml: "si" }, ultima: { at: "2026-12-15", archivos: [{ nombre: "a.mp4", tamano: 5 }], firma: { cortes: { 1: "a", malo: "b" }, audio: "z" } } });
    expect(r.opciones).toMatchObject({ calidad: 720, srt: true, xml: false });
    expect(r.ultima.firma.cortes).toEqual({ 1: "a" });
    expect(r.ultima.archivos[0]).toEqual({ nombre: "a.mp4", tamano: 5, drive: "" });
  });
});
