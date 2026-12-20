import { describe, expect, it } from "vitest";
import { marcaSubcarpeta, nombreCarpetaProyecto, planOrden, subcarpetaDe, subcarpetaDeMedio, textoCantidad } from "../../src/dominio/drive-orden.js";

const f = (id, name, appProperties = {}, mimeType = "") => ({ id, name, appProperties, mimeType, size: "10" });

describe("orden de cada proyecto en Drive", () => {
  it("el nombre de la carpeta es el título tal cual", () => {
    expect(nombreCarpetaProyecto("  A las 8   no contesto ")).toBe("A las 8 no contesto");
    expect(nombreCarpetaProyecto("")).toBe("Proyecto sin título");
    expect(nombreCarpetaProyecto("x".repeat(300))).toHaveLength(120);
  });

  it("cada archivo va a su subcarpeta y los textos se quedan arriba", () => {
    expect(subcarpetaDe(f("1", "corte-01-imagen.png", { contraplanoMedia: "image:1" }))).toBe("imagenes");
    expect(subcarpetaDe(f("2", "corte-01-video.mp4", { contraplanoMedia: "animation:1" }))).toBe("videos");
    expect(subcarpetaDe(f("3", "corte-01-lipsync.mp4", { contraplanoMedia: "lipsync:1" }))).toBe("videos");
    expect(subcarpetaDe(f("4", "corte-02-voz.wav", { contraplanoMedia: "audio:2" }))).toBe("audio");
    expect(subcarpetaDe(f("5", "cancion.mp3", { contraplanoAudio: "song" }))).toBe("audio");
    expect(subcarpetaDe(f("6", "musica-a.mp3", { contraplanoPlayerAudio: "a" }))).toBe("audio");
    expect(subcarpetaDe(f("7", "subida.png", { contraplanoMedia: "upload:3" }, "image/png"))).toBe("imagenes");
    expect(subcarpetaDe(f("8", "subida.mp4", { contraplanoMedia: "upload:3" }, "video/mp4"))).toBe("videos");
    expect(subcarpetaDe(f("9", "proyecto.json", { contraplanoApp: "1" }))).toBeNull();
    expect(subcarpetaDe(f("10", "guion.md"))).toBeNull();
    expect(subcarpetaDe(f("11", "Final", { contraplanoMedia: "image:1" }, "application/vnd.google-apps.folder"))).toBeNull();
    expect(subcarpetaDeMedio("image:4", "image/png")).toBe("imagenes");
    expect(subcarpetaDeMedio("video:4")).toBe("videos");
    expect(subcarpetaDeMedio("audio:4")).toBe("audio");
  });

  it("Audio reusa la carpeta de antes; Imágenes y Videos llevan su marca", () => {
    expect(marcaSubcarpeta("audio", "p1")).toEqual({ contraplanoAudioFolder: "p1" });
    expect(marcaSubcarpeta("videos", "p1")).toEqual({ contraplanoSub: "p1:videos" });
  });

  it("plan: mueve lo suelto, renombra y lleva la carpeta a Proyectos sin tocar lo de otro proyecto", () => {
    const plan = planOrden({
      proyectoId: "p1", titulo: "A las 8 no contesto", proyectosId: "PRO",
      carpeta: { id: "c", name: "a-las-8-no-contesto-p1", parents: ["ROOT"] },
      archivos: [
        f("1", "img.png", { contraplanoId: "p1", contraplanoMedia: "image:1" }),
        f("2", "vid.mp4", { contraplanoId: "p1", contraplanoMedia: "video:1" }),
        f("3", "voz.wav", { contraplanoId: "p1", contraplanoMedia: "audio:1" }),
        f("4", "otro.png", { contraplanoId: "p2", contraplanoMedia: "image:1" }),
        f("5", "proyecto.json", { contraplanoId: "p1", contraplanoApp: "1" }),
      ],
    });
    expect(plan.mover.map(m => [m.id, m.a])).toEqual([["1", "imagenes"], ["2", "videos"], ["3", "audio"]]);
    expect(plan.porCarpeta).toEqual({ imagenes: 1, videos: 1, audio: 1 });
    expect(plan.renombrar).toBe("A las 8 no contesto");
    expect(plan.aProyectos).toBe(true);
    expect(plan.nada).toBe(false);
  });

  it("plan: ya ordenado no hace nada", () => {
    const plan = planOrden({ proyectoId: "p1", titulo: "Hola", proyectosId: "PRO", carpeta: { id: "c", name: "Hola", parents: ["PRO"] }, archivos: [f("5", "guion.md")] });
    expect(plan.nada).toBe(true);
  });

  it("cantidades en singular y plural", () => {
    expect(textoCantidad("imagenes", 1)).toBe("1 imagen");
    expect(textoCantidad("imagenes", 24)).toBe("24 imágenes");
  });
});
