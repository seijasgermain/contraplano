// Texto y tiempos (src/dominio/texto.js y tiempo.js): piezas que usan casi todas las pantallas.
import { describe, expect, it } from "vitest";
import { cleanMarks, codedList, crc32, hashText, joinWords, list, nameKey, namesIn, required, searchWords } from "../../src/dominio/texto.js";
import { fitDurations, parseClock, rangeOf, timecode } from "../../src/dominio/tiempo.js";

describe("texto", () => {
  it("nameKey quita tildes, signos y mayúsculas", () => {
    expect(nameKey("  María-José  Ñandú! ")).toBe("maria jose nandu");
    expect(searchWords("¡Canción  Número 1!")).toBe("cancion numero 1");
  });

  it("required y list rechazan lo que la IA dejó vacío", () => {
    expect(required("  hola ")).toBe("hola");
    expect(() => required("   ")).toThrow(/incompleto/);
    expect(() => list([], true)).toThrow();
    expect(list([1])).toEqual([1]);
  });

  it("codedList respeta códigos válidos y numera los que faltan sin repetir", () => {
    const out = codedList([{ id: "p2" }, { id: "P2" }, {}, { id: "X1" }], "P").map(e => e.code);
    expect(out).toEqual(["P2", "P1", "P3", "P4"]);
  });

  it("namesIn encuentra personajes por nombre completo o por el primer nombre", () => {
    const cast = [{ id: "P1", name: "Lucía Paredes" }, { id: "P2", name: "Al" }, { id: "P3", name: "Tomás" }];
    expect(namesIn("Lucía camina con Tomas", cast)).toEqual(["P1", "P3"]);
    expect(namesIn("", cast)).toEqual([]);
  });

  it("cleanMarks solo guarda marcas que están literalmente en el prompt", () => {
    const marks = cleanMarks([{ texto: "red dress", ref: "P1", que: "vestuario" }, { texto: "blue hat", ref: "P1" }, { texto: "ok", ref: "P1" }], "A woman in a RED DRESS walks");
    expect(marks).toEqual([{ ref: "P1", what: "vestuario", text: "red dress" }]);
  });

  it("hashText y crc32 dan siempre lo mismo para el mismo texto", () => {
    expect(hashText("")).toBe("811c9dc5");
    expect(hashText("prompt")).toBe(hashText("prompt"));
    expect(hashText("prompt")).not.toBe(hashText("prompt."));
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("joinWords une con «y»", () => {
    expect(joinWords(["a", "b", "c"])).toBe("a, b y c");
    expect(joinWords(["a"])).toBe("a");
    expect(joinWords([])).toBe("");
  });
});

describe("tiempos", () => {
  it("timecode muestra décimas solo si las hay", () => {
    expect(timecode(0)).toBe("00:00");
    expect(timecode(65.25)).toBe("01:05.3");
    expect(rangeOf({ start: 1, end: 2.5 })).toBe("00:01–00:02.5");
  });

  it("parseClock lee segundos, m:ss y comas", () => {
    expect(parseClock("1:05,5")).toBe(65.5);
    expect(parseClock("90")).toBe(90);
    expect(parseClock("1:2:3")).toBe(3723);
    expect(parseClock("a:10")).toBeNaN();
    expect(parseClock("")).toBeNaN();
  });

  it("fitDurations reparte en décimas y siempre suma el total", () => {
    expect(fitDurations([{ duration: 2 }, { duration: 3 }], 5)).toEqual([20, 30]);
    const units = fitDurations([{ duration: 1 }, { duration: 1 }, { duration: 1 }], 10);
    expect(units.reduce((a, b) => a + b, 0)).toBe(100);
    expect(Math.max(...units) - Math.min(...units)).toBeLessThanOrEqual(1);
    expect(() => fitDurations([{ duration: 0 }], 5)).toThrow(/duraciones/);
    expect(() => fitDurations(Array(60).fill({ duration: 1 }), 5)).toThrow(/más cortes/);
  });
});
