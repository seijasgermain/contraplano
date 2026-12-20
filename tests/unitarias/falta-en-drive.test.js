import { describe, expect, it } from "vitest";
import { faltanEnDrive, porSubir, textoFalta } from "../../src/dominio/falta-en-drive.js";

const proyecto = {
  promptLog: {
    "1:image": { files: [{ file: "corte-01.png", at: "a1", drive: "d1" }, { file: "corte-01-2.png", at: "a2" }] },
    "1:animation": { files: [{ file: "corte-01.mp4", at: "b1", full: "corte-01-completo.mp4" }] },
    "2:animation": { files: [{ file: "corte-02-lipsync.mp4", at: "c1" }] },
    "3:image": { files: [{ file: "mi-video-corte-03.png", at: "e1" }] },
    "1:audio": { files: [{ file: "x.wav" }] },
  },
};
const drive = (id, name, media) => ({ id, name, appProperties: media ? { contraplanoId: "p", contraplanoMedia: media } : { contraplanoId: "p" } });

describe("qué falta subir a Drive", () => {
  it("lista los archivos sin id de Drive, incluida la copia completa", () => {
    const falta = faltanEnDrive(proyecto, [drive("j", "proyecto.json")]);
    expect(falta.proyecto).toBe(false);
    expect(falta.archivos.map(item => item.nombre)).toEqual(["corte-01-2.png", "corte-01.mp4", "corte-01-completo.mp4", "corte-02-lipsync.mp4", "mi-video-corte-03.png"]);
    expect(falta.archivos.find(item => item.nombre === "corte-02-lipsync.mp4")).toMatchObject({ indice: 2, tipo: "animation", lipsync: true, at: "c1", id: "" });
    expect(falta.archivos.find(item => item.completo).at).toBe("");
    expect(porSubir(falta)).toBe(5);
    expect(textoFalta(falta)).toBe("5 archivos");
  });

  it("lo que ya está en Drive (mismo corte y nombre) solo se anota", () => {
    const falta = faltanEnDrive(proyecto, [drive("v", "corte-01.mp4", "animation:1"), drive("i", "corte-03.png", "image:3"), drive("z", "corte-01-2.png", "image:9")]);
    expect(falta.archivos.find(item => item.nombre === "corte-01.mp4").id).toBe("v");
    expect(falta.archivos.find(item => item.nombre === "mi-video-corte-03.png").id).toBe("i");
    expect(falta.archivos.find(item => item.nombre === "corte-01-2.png").id).toBe("");
    expect(falta.proyecto).toBe(true);
    expect(textoFalta(falta)).toBe("3 archivos y el proyecto");
  });

  it("sin nada pendiente no falta nada", () => {
    const falta = faltanEnDrive({ promptLog: {} }, [drive("j", "proyecto.json")]);
    expect(porSubir(falta)).toBe(0);
    expect(textoFalta(falta)).toBe("");
  });
});
