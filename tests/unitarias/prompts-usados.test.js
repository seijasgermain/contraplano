import { describe, expect, it } from "vitest";
import { alternarUsado, estadoDelPrompt, limpiarEntrada, marcarCopiado } from "../../src/dominio/prompts-usados.js";

describe("marcas de prompts", () => {
  it("estado según la marca y si el texto cambió", () => {
    expect(estadoDelPrompt(undefined, "h")).toBe("pending");
    expect(estadoDelPrompt({ status: "copied", hash: "h" }, "h")).toBe("copied");
    expect(estadoDelPrompt({ status: "copied", hash: "h" }, "otro")).toBe("pending");
    expect(estadoDelPrompt({ status: "used", hash: "h" }, "h")).toBe("used");
    expect(estadoDelPrompt({ status: "used", hash: "h" }, "otro")).toBe("stale");
  });

  it("copiar no pisa un usado vigente", () => {
    const log = {};
    expect(marcarCopiado(log, "1:image", "h", "t1")).toBe(true);
    expect(log["1:image"]).toEqual({ status: "copied", hash: "h", copiedAt: "t1" });
    alternarUsado(log, "1:image", "h", "t2");
    expect(marcarCopiado(log, "1:image", "h", "t3")).toBe(false);
    expect(log["1:image"].status).toBe("used");
    expect(marcarCopiado(log, "1:image", "nuevo", "t4")).toBe(true);
  });

  it("usar y desmarcar; desmarcar vuelve a copiado si se había copiado", () => {
    const log = {};
    marcarCopiado(log, "k", "h", "t1");
    expect(alternarUsado(log, "k", "h", "t2").usado).toBe(true);
    expect(log.k).toMatchObject({ status: "used", usedAt: "t2" });
    expect(alternarUsado(log, "k", "h", "t3").usado).toBe(false);
    expect(log.k).toEqual({ status: "copied", hash: "h", copiedAt: "t1" });
  });

  it("desmarcar algo nunca copiado borra la marca vacía; la nota o archivos se conservan", () => {
    const log = {};
    alternarUsado(log, "k", "h", "t");
    alternarUsado(log, "k", "h", "t");
    expect(log).toEqual({});
    log.n = { status: "", hash: "", note: "ojo" };
    limpiarEntrada(log, "n");
    expect(log.n.note).toBe("ojo");
  });

  it("deshacer deja la marca exactamente como estaba", () => {
    const log = { k: { status: "copied", hash: "h", copiedAt: "t1", note: "n" } };
    const { deshacer } = alternarUsado(log, "k", "h", "t2");
    deshacer();
    expect(log.k).toEqual({ status: "copied", hash: "h", copiedAt: "t1", note: "n" });
    const vacio = {};
    alternarUsado(vacio, "x", "h", "t").deshacer();
    expect(vacio).toEqual({});
  });
});
