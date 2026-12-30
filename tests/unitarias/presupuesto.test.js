import { describe, expect, it } from "vitest";
import {
  BOCA_MAGI, MARGEN_INICIAL, aprobar, calcularPresupuesto, cambiarPrecio, datosDelPlan, dolares, estadoGasto, firmaPresupuesto,
  gastoReal, leerValor, opcionesDeModelos, preciosDe, preciosPropios, restaurarPrecio, restaurarPresupuesto, tareaDelGasto,
} from "../../src/dominio/presupuesto.js";

// Ejemplo del diseño: 80 cortes de 3 a 9 s (480 s), 24 con lipsync y 70 caracteres de diálogo cada uno.
const PATRON = [3, 5, 6, 8, 4, 7, 6, 9];
const proyecto = (extra = {}) => ({
  kind: "narrative",
  audio: { langs: { es: { mode: "eleven" }, en: { mode: "off" } } },
  plan: {
    duration: 480, chapters: Array.from({ length: 12 }, () => ({})), cast: [],
    cuts: Array.from({ length: 80 }, (_, i) => {
      const lip = [0, 3, 6].includes(i % 10);
      return { index: i + 1, duration: PATRON[i % 8], lipsync: lip, dialogue: lip ? "x".repeat(70) : "", cast: "", location: "" };
    }),
  },
  ...extra,
});
const eleccion = {
  imagen: "nano-banana@2k", video: "magi@1080p", lipsync: "normal:infinitetalk@720p", voces: "eleven_v4",
  texto: { proveedor: "gemini", modelo: "gemini-3.8-flash", nombre: "Gemini" },
};
const HOY = "2026-12-15T22:00:00Z";
const tarea = (c, id) => c.tareas.find((t) => t.id === id);

describe("datos que salen de la propuesta", () => {
  it("toma segundos, lipsync y diálogo de cada corte sin pedir nada", () => {
    const d = datosDelPlan(proyecto(), { narracion: "continuous", musica: "continuous" });
    expect(d.cortes).toHaveLength(80);
    expect(d.cortes.filter((c) => c.lip)).toHaveLength(24);
    expect(d.cortes[0]).toMatchObject({ n: 1, d: 3, lip: true, chars: 70, refs: 2 });
    expect(d.escenas).toBe(12);
    expect(d.idiomasEleven).toBe(1);
  });

  it("cuenta como referencias las personas nombradas en el corte y su escenario", () => {
    const p = proyecto();
    p.plan.cast = [{ name: "Mara" }, { name: "Padre" }];
    p.plan.cuts[0].cast = "Mara y Padre";
    p.plan.cuts[0].location = "Taller";
    p.plan.cuts[1].cast = "Mara";
    expect(datosDelPlan(p).cortes.slice(0, 3).map((c) => c.refs)).toEqual([3, 1, 0]);
  });

  it("en un videoclip no hay voces, efectos ni música que pagar", () => {
    const d = datosDelPlan(proyecto({ kind: "music" }), { narracion: "continuous", musica: "continuous" });
    const c = calcularPresupuesto(d, eleccion, MARGEN_INICIAL, HOY);
    expect(tarea(c, "voces").base).toBe(0);
    expect(tarea(c, "sonido").base).toBe(0);
  });
});

describe("cálculo", () => {
  const d = datosDelPlan(proyecto(), { narracion: "continuous", musica: "continuous" });
  const c = calcularPresupuesto(d, eleccion, MARGEN_INICIAL, HOY);

  it("da la base y el total con margen del ejemplo aprobado", () => {
    expect(tarea(c, "imagen")).toMatchObject({ base: 4.61, conMargen: 13.82 });
    // 10 cortes de 3 s pagan el mínimo de 4 s de MAGI-2: 490 s.
    expect(tarea(c, "video")).toMatchObject({ base: 39.2, conMargen: 78.4 });
    expect(tarea(c, "video").detalle).toContain("10 cortes cortos se cobran 4 s");
    expect(tarea(c, "lipsync").base).toBe(8.04);
    expect(tarea(c, "voces").base).toBe(0.48);
    expect(c.base).toBeCloseTo(54.23, 1);
    expect(c.conMargen).toBeCloseTo(112.44, 1);
    expect(dolares(c.base)).toMatch(/^US\$ \d+,\d\d$/);
  });

  it("los textos no llevan margen", () => {
    expect(tarea(c, "texto").base).toBe(tarea(c, "texto").conMargen);
  });

  it("separa lo que hay que recargar en cada proveedor", () => {
    const [w, e] = c.proveedores;
    expect(w.id).toBe("wavespeed");
    expect(w.conMargen).toBeCloseTo(13.82 + 78.4 + 16.08, 1);
    expect(e.id).toBe("elevenlabs");
  });

  it("con lipsync en un paso, esos cortes no se animan aparte", () => {
    const uno = calcularPresupuesto(d, { ...eleccion, lipsync: "onestep:infinitetalk@720p" }, MARGEN_INICIAL, HOY);
    expect(tarea(uno, "video").base).toBeLessThan(tarea(c, "video").base);
  });

  it("si grabas las voces no cuestan", () => {
    expect(tarea(calcularPresupuesto(d, { ...eleccion, voces: "rec" }, MARGEN_INICIAL, HOY), "voces").base).toBe(0);
  });

  it("el margen multiplica cada pieza por 1 + fallos", () => {
    const sin = calcularPresupuesto(d, eleccion, { imagen: 0, video: 0, lipsync: 0, voces: 0, sonido: 0 }, HOY);
    expect(sin.conMargen).toBe(sin.base);
  });

  it("ofrece cada modelo con su resolución", () => {
    const o = opcionesDeModelos();
    expect(o.video.map((x) => x.valor)).toContain("magi@1080p");
    expect(o.lipsync.some((x) => x.valor.startsWith("onestep:"))).toBe(true);
    expect(leerValor("onestep:infinitetalk@720p")).toEqual({ modo: "onestep", id: "infinitetalk", res: "720p" });
  });
});

describe("aprobación", () => {
  const d = datosDelPlan(proyecto(), { narracion: "continuous", musica: "continuous" });
  const c = calcularPresupuesto(d, eleccion, MARGEN_INICIAL, HOY);

  it("cambia la huella si cambia un modelo, el margen o un corte", () => {
    const f = firmaPresupuesto(d, eleccion, MARGEN_INICIAL);
    expect(firmaPresupuesto(d, { ...eleccion, video: "kling@720p" }, MARGEN_INICIAL)).not.toBe(f);
    expect(firmaPresupuesto(d, eleccion, { ...MARGEN_INICIAL, imagen: 3 })).not.toBe(f);
    const otro = datosDelPlan(proyecto(), { narracion: "continuous", musica: "continuous" });
    otro.cortes[5].d = 2;
    expect(firmaPresupuesto(otro, eleccion, MARGEN_INICIAL)).not.toBe(f);
    expect(firmaPresupuesto(d, eleccion, MARGEN_INICIAL)).toBe(f);
  });

  it("guarda y lee la aprobación sin confiar en el archivo", () => {
    const guardado = { margen: { imagen: 3, video: 99 }, aprobado: aprobar(c, "abc", HOY) };
    const leido = restaurarPresupuesto(JSON.parse(JSON.stringify(guardado)));
    expect(leido.margen).toMatchObject({ imagen: 3, video: 1 });
    expect(leido.aprobado).toMatchObject({ at: HOY, conMargen: c.conMargen, firma: "abc" });
    expect(leido.aprobado.proveedores).toHaveLength(3);
    expect(restaurarPresupuesto({ aprobado: { at: "no", base: 1, conMargen: 2 } }).aprobado).toBeNull();
    expect(restaurarPresupuesto(null)).toEqual({ margen: { ...MARGEN_INICIAL }, aprobado: null, voces: "", propio: { tareas: { imagen: false, video: false, lipsync: false }, cortes: {} }, tomas: true, boca: true, lote: false, referencias: "collage" });
    // Un proyecto con presupuesto anterior sigue con un video por corte hasta que se elija otra cosa.
    expect(restaurarPresupuesto({ margen: {} })).toMatchObject({ tomas: false, boca: false });
  });
});

describe("gasto real contra el presupuesto", () => {
  const g = (at, provider, purpose, cost, model = "") => ({ at, provider, purpose, cost, model });
  const gastos = [
    g("2026-12-15T10:00:00Z", "gemini", "Propuesta de guion", 0.05),
    g("2026-12-15T23:00:00Z", "wavespeed", "Imagen del corte 01", 0.06),
    g("2026-12-15T23:01:00Z", "wavespeed", "Imagen del corte 01", 0.06),
    g("2026-12-15T23:02:00Z", "wavespeed", "Imagen del corte 02", 0.06),
    g("2026-12-15T23:03:00Z", "wavespeed", "Video del corte 01", 0.4),
    g("2026-12-15T23:04:00Z", "wavespeed", "Lipsync del corte 01", 0.3),
    g("2026-12-15T23:05:00Z", "elevenlabs", "Efecto de sonido · corte 01", 0.01, "eleven_text_to_sound_v3"),
    g("2026-12-15T23:06:00Z", "elevenlabs", "Música de fondo", 0.2, "music_v2_5"),
    g("2026-12-15T23:07:00Z", "elevenlabs", "Narración ES · corte 01", 0.02, "eleven_v4"),
  ];

  it("reparte por tarea y cuenta reintentos desde la aprobación", () => {
    const r = gastoReal(gastos, HOY);
    const t = (id) => r.tareas.find((x) => x.id === id);
    expect(t("imagen")).toMatchObject({ gastado: 0.18, veces: 3, cortes: 2, reintentos: 1 });
    expect(t("video").gastado).toBe(0.4);
    expect(t("lipsync").gastado).toBe(0.3);
    expect(t("sonido").gastado).toBe(0.21);
    expect(t("voces").gastado).toBe(0.02);
    expect(t("texto").gastado).toBe(0);
    expect(r.proveedores.wavespeed).toBe(0.88);
  });

  it("clasifica el lipsync en un paso como lipsync", () => {
    expect(tareaDelGasto(g(HOY, "wavespeed", "Video con lipsync del corte 04", 1))).toBe("lipsync");
    expect(tareaDelGasto(g(HOY, "wavespeed", "Toma de los cortes 01–03", 1))).toBe("video");
  });

  it("solo avisa: bajo la base, pasó la base o pasó el margen", () => {
    expect(estadoGasto(10, 54, 112)).toBe("ok");
    expect(estadoGasto(60, 54, 112)).toBe("base");
    expect(estadoGasto(120, 54, 112)).toBe("margen");
  });
});

describe("precios editables", () => {
  it("cambia un precio a mano, lo marca como propio y vuelve al de la fuente", () => {
    const antes = preciosDe("wave:video:magi");
    expect(antes.valores).toEqual([{ res: "1080p", valor: 0.08 }]);
    expect(cambiarPrecio("wave:video:magi", "1080p", 0.1)).toBe(true);
    expect(preciosDe("wave:video:magi").propio).toBe(true);
    expect(preciosPropios()["wave:video:magi"]).toEqual({ "1080p": 0.1 });
    restaurarPrecio("wave:video:magi");
    expect(preciosDe("wave:video:magi").propio).toBe(false);
    expect(cambiarPrecio("wave:video:nada", "1080p", 1)).toBe(false);
    expect(cambiarPrecio("wave:video:magi", "1080p", -1)).toBe(false);
  });
});

describe("por mi cuenta en el presupuesto", () => {
  const d = datosDelPlan(proyecto(), { narracion: "continuous", musica: "continuous" });
  it("cada tarea de WaveSpeed ofrece «Por mi cuenta · US$ 0» primero", () => {
    const o = opcionesDeModelos();
    for (const t of ["imagen", "video", "lipsync"]) expect(o[t][0]).toEqual({ valor: "mine", texto: "Por mi cuenta · US$ 0" });
    expect(o.voces[0].valor).not.toBe("mine");
  });
  it("imágenes, video y lipsync por tu cuenta suman US$ 0", () => {
    const c = calcularPresupuesto(d, { ...eleccion, imagen: "mine", video: "mine", lipsync: "mine" }, MARGEN_INICIAL, HOY);
    for (const t of ["imagen", "video", "lipsync"]) {
      expect(tarea(c, t).base).toBe(0);
      expect(tarea(c, t).conMargen).toBe(0);
      expect(tarea(c, t).detalle).toContain("por tu cuenta");
    }
    expect(c.proveedores.find((p) => p.id === "wavespeed").base).toBe(0);
  });
  it("solo las imágenes por tu cuenta: el video sigue costando", () => {
    const c = calcularPresupuesto(d, { ...eleccion, imagen: "mine" }, MARGEN_INICIAL, HOY);
    expect(tarea(c, "imagen").base).toBe(0);
    expect(tarea(c, "video").base).toBeGreaterThan(0);
  });
  it("cambiar a por mi cuenta cambia la firma (hay que aprobar de nuevo)", () => {
    expect(firmaPresupuesto(d, { ...eleccion, imagen: "mine" }, MARGEN_INICIAL)).not.toBe(firmaPresupuesto(d, eleccion, MARGEN_INICIAL));
  });
});

// El videoclip de Belkis (17-dic): 27 cortes de 30/27 s, 14 con lipsync, un solo lugar y una persona.
describe("tomas largas en el presupuesto", () => {
  const clip = () => ({
    kind: "music", audio: {},
    plan: {
      duration: 30, chapters: [{}], cast: [{ name: "Ana" }],
      cuts: Array.from({ length: 27 }, (_, i) => ({ index: i + 1, duration: 30 / 27, lipsync: i < 14, dialogue: "", cast: "Ana", location: "Sala" })),
    },
  });
  const el = { ...eleccion, imagen: "mine", lipsync: "normal:sync3@orig" };
  const d = datosDelPlan(clip());

  it("un video por corte paga el mínimo de 4 s en cada uno", () => {
    const c = calcularPresupuesto(d, el, MARGEN_INICIAL, HOY);
    expect(tarea(c, "video").base).toBe(8.64);
    // Sync 3 redondea cada corte al segundo: 14 × 2 s.
    expect(tarea(c, "lipsync").base).toBe(3.78);
  });

  it("con tomas de hasta 10 s junta los cortes y separa los que llevan lipsync", () => {
    const c = calcularPresupuesto(d, { ...el, tomas: true }, MARGEN_INICIAL, HOY);
    const v = tarea(c, "video");
    expect(v.tomas.every((t) => t.seg <= 10 && t.cortes.length <= 6)).toBe(true);
    expect(v.tomas.every((t) => t.cortes.every((n) => (n <= 14) === t.lip))).toBe(true);
    expect(v.tomas.flatMap((t) => t.cortes).sort((a, b) => a - b)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(v.base).toBeLessThan(4);
    expect(v.detalle).toContain("ahorras");
    expect(v.detalle).toContain("27 cortes → ");
    expect(v.separado).toBe(108);
  });

  it("si la boca la hace MAGI-2, el lipsync no se paga y el margen es rehacer las tomas con boca", () => {
    const c = calcularPresupuesto(d, { ...el, tomas: true, lipsync: BOCA_MAGI }, MARGEN_INICIAL, HOY);
    const l = tarea(c, "lipsync");
    expect(l.base).toBe(0);
    expect(l.conMargen).toBeGreaterThan(0);
    expect(l.detalle).toContain("MAGI-2");
    const sinMargen = calcularPresupuesto(d, { ...el, tomas: true, lipsync: BOCA_MAGI }, { ...MARGEN_INICIAL, lipsync: 0 }, HOY);
    expect(tarea(sinMargen, "lipsync").conMargen).toBe(0);
  });

  it("por lote con Sand AI las tomas de varios cortes cuestan US$ 0,05/s y se recargan en Sand AI", () => {
    const w = calcularPresupuesto(d, { ...el, tomas: true }, MARGEN_INICIAL, HOY);
    const s = calcularPresupuesto(d, { ...el, tomas: true, lote: true }, MARGEN_INICIAL, HOY);
    const v = tarea(s, "video");
    const juntas = v.tomas.filter((t) => t.cortes.length > 1).reduce((a, t) => a + t.seg, 0);
    const solos = v.tomas.filter((t) => t.cortes.length === 1).reduce((a, t) => a + t.seg, 0);
    expect(v.base).toBeCloseTo(juntas * 0.05 + solos * 0.08, 2);
    expect(v.base).toBeLessThan(tarea(w, "video").base);
    expect(v.detalle).toContain("por lote");
    const sand = s.proveedores.find((p) => p.id === "sand");
    expect(sand.base).toBeCloseTo(juntas * 0.05, 2);
    expect(sand.conMargen).toBeCloseTo(juntas * 0.05 * 2, 2);
    const wave = s.proveedores.find((p) => p.id === "wavespeed");
    expect(wave.base + sand.base).toBeCloseTo(tarea(s, "referencias").base + tarea(s, "imagen").base + v.base + tarea(s, "lipsync").base, 2);
    expect(w.proveedores.some((p) => p.id === "sand")).toBe(false);
    // Sin tomas, el lote no hace nada.
    expect(calcularPresupuesto(d, { ...el, lote: true }, MARGEN_INICIAL, HOY).proveedores.some((p) => p.id === "sand")).toBe(false);
    expect(firmaPresupuesto(d, { ...el, tomas: true, lote: true }, MARGEN_INICIAL)).not.toBe(firmaPresupuesto(d, { ...el, tomas: true }, MARGEN_INICIAL));
  });

  it("las tomas solo se usan con MAGI-2 y cambian la huella", () => {
    const k = calcularPresupuesto(d, { ...el, video: "kling@720p", tomas: true }, MARGEN_INICIAL, HOY);
    expect(tarea(k, "video").tomas).toBeUndefined();
    expect(firmaPresupuesto(d, { ...el, tomas: true }, MARGEN_INICIAL)).not.toBe(firmaPresupuesto(d, el, MARGEN_INICIAL));
  });

  it("cortes sin lugar ni personas no se juntan", () => {
    const p = clip();
    for (const c of p.plan.cuts) { c.cast = ""; c.location = ""; }
    const c = calcularPresupuesto(datosDelPlan(p), { ...el, tomas: true }, MARGEN_INICIAL, HOY);
    expect(tarea(c, "video").base).toBe(8.64);
  });
});
