// ElevenLabs (src/proveedores/elevenlabs.js): voces por páginas, errores claros.
import { describe, expect, it, vi } from "vitest";
import { crearElevenLabs, elevenError, vozDeLista } from "../../src/proveedores/elevenlabs.js";

const json = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

describe("ElevenLabs", () => {
  it("trae todas las páginas de voces y descarta las inválidas", async () => {
    const pedir = vi.fn()
      .mockResolvedValueOnce(json({ voices: [{ voice_id: "abcdEFGH1234", name: " Ana ", labels: { gender: "female", accent: "latin" }, preview_url: "https://storage.googleapis.com/a.mp3", verified_languages: [{ language: "ES" }] }], has_more: true, next_page_token: "p2" }))
      .mockResolvedValueOnce(json({ voices: [{ voice_id: "mal" }, { voice_id: "zzzzZZZZ9999", preview_url: "https://otro.com/x.mp3" }], has_more: false }));
    const eleven = crearElevenLabs({ enNube: () => true, pedir });
    const voces = await eleven.voces();
    expect(voces).toEqual([
      { id: "abcdEFGH1234", name: "Ana", detail: "female, latin", preview: "https://storage.googleapis.com/a.mp3", langs: ["es"] },
      { id: "zzzzZZZZ9999", name: "zzzzZZZZ9999", detail: "", preview: "", langs: [] },
    ]);
    expect(pedir.mock.calls[1][0]).toContain("next_page_token=p2");
    expect(vozDeLista(null)).toBeNull();
  });

  it("sin clave en la nube no llama; los errores se explican", async () => {
    const pedir = vi.fn();
    await expect(crearElevenLabs({ enNube: () => false, pedir }).llamar("/v1/x")).rejects.toThrow(/ELEVENLABS_API_KEY/);
    expect(pedir).not.toHaveBeenCalled();
    const conError = crearElevenLabs({ enNube: () => true, pedir: vi.fn().mockResolvedValue(json({ detail: { status: "quota_exceeded", message: "sin créditos" } }, 401)) });
    await expect(conError.llamar("/v1/x")).rejects.toThrow(/No te quedan créditos/);
    expect(elevenError(412, null)).toMatch(/Falta la clave/);
    expect(elevenError(403, { error: { message: "Origen no permitido." } })).toBe("Claves en la nube · Origen no permitido.");
    expect(elevenError(401, { detail: { status: "invalid_api_key" } })).toMatch(/rechazó la clave/);
    expect(elevenError(429, { detail: "busy" })).toMatch(/ocupado/);
    expect(elevenError(422, { detail: [{ msg: "a" }, { msg: "b" }] })).toBe("ElevenLabs · a · b");
  });
});
