import { describe, expect, it } from "vitest";
import {
  elegirEnCorte, elegirEnProyecto, esModeloPropio, esPropio, inicioValido, leerSubidasDelReproductor, mismaProporcion, modeloPropio,
  proporcionDe, restaurarPropio, revisarSubida, segundosAPedir, textoProporcion,
} from "../../src/dominio/por-mi-cuenta.js";

describe("por mi cuenta: qué se elige", () => {
  it("restaura limpio y descarta lo raro", () => {
    expect(restaurarPropio(null)).toEqual({ tareas: { imagen: false, video: false, lipsync: false }, cortes: {} });
    const r = restaurarPropio({ tareas: { imagen: true, video: "si", voces: true }, cortes: { "7:imagen": "mine", "8:video": "app", "x:imagen": "mine", "9:voces": "mine", "3:video": "otro" } });
    expect(r).toEqual({ tareas: { imagen: true, video: false, lipsync: false }, cortes: { "7:imagen": "mine", "8:video": "app" } });
  });

  it("lo del corte manda sobre lo del proyecto", () => {
    let p = elegirEnProyecto(null, "imagen", true);
    expect(esPropio(p, 3, "imagen")).toBe(true);
    expect(esPropio(p, 3, "video")).toBe(false);
    p = elegirEnCorte(p, 3, "imagen", false);
    expect(esPropio(p, 3, "imagen")).toBe(false);
    expect(esPropio(p, 4, "imagen")).toBe(true);
    // Volver a lo mismo que el proyecto quita el cambio del corte.
    p = elegirEnCorte(p, 3, "imagen", true);
    expect(p.cortes).toEqual({});
    p = elegirEnCorte(p, 5, "video", true);
    expect(p.cortes).toEqual({ "5:video": "mine" });
    expect(esPropio(undefined, 1, "imagen")).toBe(false);
  });

  it("al elegir en el proyecto, los cortes que ya coinciden se limpian y los distintos quedan", () => {
    let p = elegirEnCorte(null, 2, "video", true);
    p = elegirEnCorte(p, 4, "video", true);
    p = elegirEnProyecto(p, "video", true);
    expect(p.cortes).toEqual({});
    p = elegirEnCorte(p, 6, "video", false);
    p = elegirEnProyecto(p, "video", false);
    expect(p.cortes).toEqual({});
    expect(esPropio(p, 6, "video")).toBe(false);
  });
});

describe("por mi cuenta: revisar lo subido", () => {
  it("proporciones", () => {
    expect(proporcionDe("9:16")).toBeCloseTo(0.5625);
    expect(proporcionDe("x")).toBe(0);
    expect(mismaProporcion(1080, 1920, "9:16")).toBe(true);
    expect(mismaProporcion(1080, 1916, "9:16")).toBe(true);
    expect(mismaProporcion(1024, 1024, "9:16")).toBe(false);
    expect(mismaProporcion(0, 0, "9:16")).toBe(true);
    expect(textoProporcion(1080, 1920)).toBe("1080×1920 (9:16)");
    expect(textoProporcion(1024, 1024)).toBe("1024×1024 (1:1)");
    expect(textoProporcion(1000, 700)).toBe("1000×700 (10:7)");
    expect(textoProporcion(0, 10)).toBe("");
  });

  it("imagen con otra proporción: avisa", () => {
    const r = revisarSubida({ tipo: "imagen", ancho: 1024, alto: 1024 }, { formato: "9:16" });
    expect(r.avisos.map((a) => a.id)).toEqual(["proporcion"]);
    expect(r.avisos[0].texto).toContain("1024×1024 (1:1)");
    expect(r.sobra).toBe(0);
  });

  it("video más corto: avisa y no se estira; más largo: dice cuánto sobra", () => {
    const corto = revisarSubida({ tipo: "video", ancho: 1080, alto: 1920, duracion: 2.6 }, { formato: "9:16", duracion: 3.2 });
    expect(corto.avisos.map((a) => a.id)).toEqual(["corto"]);
    expect(corto.avisos[0].texto).toContain("0,6 s más corto");
    const largo = revisarSubida({ tipo: "video", ancho: 1080, alto: 1920, duracion: 5 }, { formato: "9:16", duracion: 3.2 });
    expect(largo.avisos).toEqual([]);
    expect(largo.sobra).toBe(1.8);
    const exacto = revisarSubida({ tipo: "video", ancho: 1080, alto: 1920, duracion: 3.22 }, { formato: "9:16", duracion: 3.2 });
    expect(exacto.avisos).toEqual([]);
    const raro = revisarSubida({ tipo: "video", duracion: 0 }, { formato: "9:16", duracion: 3.2 });
    expect(raro.avisos.map((a) => a.id)).toEqual(["duracion"]);
  });

  it("segundos que pedir y desde dónde entra", () => {
    expect(segundosAPedir(3.2)).toBe(4);
    expect(segundosAPedir(4)).toBe(4);
    expect(segundosAPedir(0)).toBe(1);
    expect(inicioValido(2.34, 1.8)).toBe(1.8);
    expect(inicioValido(0.44, 1.8)).toBe(0.4);
    expect(inicioValido(-1, 1.8)).toBe(0);
  });

  it("el modelo dice que lo subiste tú", () => {
    expect(modeloPropio("")).toBe("subido por ti");
    expect(modeloPropio("  Kling   4 ")).toBe("subido por ti · Kling 4");
    expect(modeloPropio("x".repeat(80)).length).toBe("subido por ti · ".length + 40);
    expect(esModeloPropio("subido por ti · Kling")).toBe(true);
    expect(esModeloPropio("Kling 4.0")).toBe(false);
  });
});

describe("lo subido en el reproductor", () => {
  it("lee solo entradas válidas", () => {
    const texto = JSON.stringify([
      { cut: 7, name: "corte-07-subido-ab12c.mp4", kind: "video", at: "2026-12-17T20:00:00Z", drive: "abc", dur: 3.456 },
      { cut: 2, name: "corte-02-subido-zz9.png", kind: "image" },
      { cut: 0, name: "corte-00-subido-a.png" },
      { cut: 3, name: "../otro.png" },
      null,
    ]);
    expect(leerSubidasDelReproductor(texto)).toEqual([
      { cut: 7, name: "corte-07-subido-ab12c.mp4", kind: "video", at: "2026-12-17T20:00:00Z", drive: "abc", dur: 3.46 },
      { cut: 2, name: "corte-02-subido-zz9.png", kind: "image", at: "", drive: "", dur: undefined },
    ]);
    expect(leerSubidasDelReproductor("no")).toEqual([]);
    expect(leerSubidasDelReproductor(null)).toEqual([]);
    expect(leerSubidasDelReproductor("{}")).toEqual([]);
  });
});
