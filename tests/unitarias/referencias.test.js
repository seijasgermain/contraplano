import { describe, expect, it } from "vitest";
import { addDescriptions, cleanSongFeel, comparable, compareReference, deltaLabel, isoSeconds, listenTokens, parsePastedSongs, rankReferences, referenceMatches, tempoDelta } from "../../src/dominio/referencias.js";
import { ARTIST_GENRES, ARTIST_TYPES, restoreMusic, safeMusicReference } from "../../src/dominio/proyecto.js";

const ref = (extra) => ({ title: "A", bpm: 140, views: 20000000, youtube: "https://www.youtube.com/watch?v=abcdefghijk", source: "https://tunebat.com/x", ...extra });

describe("referencias por ritmo", () => {
  it("cuenta el tempo de la referencia al pulso de tu canción", () => {
    expect(tempoDelta(138.7, 140)).toEqual({ counted: 138.7, delta: -1.3 });
    expect(tempoDelta(71, 140)).toEqual({ counted: 142, delta: 2 });
    expect(tempoDelta(279, 140)).toEqual({ counted: 139.5, delta: -0.5 });
    expect(tempoDelta(0, 140)).toBeNull();
  });
  it("escribe la diferencia con signo, como el resto de la app", () => {
    expect(deltaLabel(1.3)).toBe("+1.3 BPM");
    expect(deltaLabel(-0.4)).toBe("−0.4 BPM");
    expect(deltaLabel(0)).toBe("mismo BPM");
  });
  it("coincidencias: sí, no o sin dato (nunca porcentajes)", () => {
    expect(referenceMatches({ genre: "Pop", videoType: "Narrativo" }, { genre: "Pop", type: "Interpretación" })).toEqual({ rhythm: null, voice: null, genre: true, type: false });
    expect(referenceMatches({ genre: "Pop" }, { genre: "", type: "Mixto" })).toEqual({ rhythm: null, voice: null, genre: null, type: null });
    expect(referenceMatches({ genre: "Otro" }, { genre: "Otro" }).genre).toBeNull();
  });
  it("ordena por coincidencias y luego por cercanía de tempo", () => {
    const refs = [ref({ title: "lejos", bpm: 143 }), ref({ title: "cerca", bpm: 140.2 }), ref({ title: "pop", bpm: 142, genre: "Pop" })];
    expect(rankReferences(refs, 140, { genre: "Pop" }).map(r => r.title)).toEqual(["pop", "cerca", "lejos"]);
  });
  it("guarda género y tipo solo de las listas de la app, y el porqué recortado", () => {
    const clean = safeMusicReference(ref({ genre: "pop", videoType: "Coreografía", reason: "x".repeat(400) }));
    expect(clean.genre).toBe("Pop");
    expect(clean.videoType).toBeUndefined();
    expect(clean.reason).toHaveLength(240);
  });
  it("al reabrir conserva una referencia contada al doble", () => {
    const music = restoreMusic({ bpm: 140, recommendations: [ref({ bpm: 70.5 })] });
    expect(music.recommendations).toHaveLength(1);
  });
  it("lee lo pegado de Gemini aunque traiga texto alrededor", () => {
    expect(parsePastedSongs('Aquí tienes:\n```json\n{"songs":[{"artist":"A","title":"B","bpm":140}]}\n```').songs).toHaveLength(1);
    expect(parsePastedSongs("nada")).toBeNull();
    expect(parsePastedSongs('{"otra":1}')).toBeNull();
  });

  describe("sensación, interpretación y género", () => {
    const GENRES = ["Pop", "Rock", "Merengue", "Indie/Alternativo", "Otro"];
    const mine = cleanSongFeel({ rhythm: ["bailable", "Enérgica", "Lenta"], voice: ["Desafiante", "Inventada"], genre: "merengue" }, GENRES);
    it("tu canción: solo valores de las listas, hasta 2, y de dónde sale", () => {
      expect(mine).toEqual({ rhythm: ["Bailable", "Enérgica"], voice: ["Desafiante"], genre: "Merengue", by: "gemini" });
      expect(cleanSongFeel({ rhythm: [], voice: [], genre: "Tango" }, GENRES)).toBeNull();
      expect(cleanSongFeel({ voice: ["Íntima"], by: "manual" }, GENRES).by).toBe("manual");
    });
    it("el caso de «What's Up?»: se parece solo en el tempo y dice en qué no", () => {
      const whatsUp = ref({ title: "What's Up?", bpm: 134, genre: "Indie/Alternativo", videoType: "Interpretación", rhythm: ["Pausada"], voice: ["Dramática"] });
      const cmp = compareReference(whatsUp, { type: "Interpretación" }, mine);
      expect(cmp.alike.map(f => f.text)).toEqual(["videoclip interpretación"]);
      expect(cmp.unlike.map(f => f.text)).toEqual([
        "sensación pausada (tu canción: bailable, enérgica)",
        "interpretación dramática (tu canción: desafiante)",
        "género indie/alternativo (tu canción: merengue)",
      ]);
      expect(cmp.unlike.every(f => f.mark === "inferido")).toBe(true);
      expect(compareReference({ ...whatsUp, heard: true }, {}, mine).unlike[0].mark).toBe("oido");
    });
    it("lo que no se sabe va en «sin dato»", () => {
      const cmp = compareReference(ref({ genre: "Pop" }), {}, null);
      expect(cmp.alike).toEqual([]);
      expect(cmp.unknown).toEqual(["sensación", "interpretación", "género (falta el dato de tu canción)", "videoclip"]);
    });
    it("la sensación y la interpretación pesan más que el género, que nunca descarta", () => {
      const refs = [
        ref({ title: "mismo género", bpm: 135, genre: "Merengue", rhythm: ["Pausada"], voice: ["Dramática"] }),
        ref({ title: "se siente igual", bpm: 136, genre: "Pop", rhythm: ["Bailable"], voice: ["Desafiante"] }),
        ref({ title: "nada", bpm: 135.1, genre: "Rock" }),
      ];
      expect(rankReferences(refs, 135.1, {}, mine).map(r => r.title)).toEqual(["se siente igual", "mismo género", "nada"]);
    });
    it("estima los tokens para escuchar un videoclip y lee la duración de YouTube", () => {
      expect(isoSeconds("PT3M45S")).toBe(225);
      expect(isoSeconds("PT1H2S")).toBe(3602);
      expect(isoSeconds("raro")).toBe(0);
      expect(listenTokens(200)).toBe(Math.round(200 * (0.2 * 258 + 32) + 400));
      expect(listenTokens(0)).toBe(listenTokens(240));
    });
  });
  it("guarda y restaura la sensación, la interpretación y si Gemini las oyó", () => {
    const clean = safeMusicReference(ref({ rhythm: ["bailable", "Nada"], voice: ["Dramática"], heard: true, seconds: 225.4 }));
    expect(clean).toMatchObject({ rhythm: ["Bailable"], voice: ["Dramática"], heard: true, seconds: 225 });
    expect(safeMusicReference(ref({ heard: true })).heard).toBeUndefined();
    const music = restoreMusic({ bpm: 135.1, feel: { rhythm: ["Bailable"], voice: ["Desafiante"], genre: "Merengue", by: "manual" } });
    expect(music.feel).toEqual({ rhythm: ["Bailable"], voice: ["Desafiante"], genre: "Merengue", by: "manual" });
    expect(restoreMusic({ bpm: 120 }).feel).toBeNull();
  });
});

describe("canciones del catálogo (Deezer) sin sensación", () => {
  const songs = [{ id: "101", title: "La Bilirrubina" }, { id: "102", title: "Limbo" }, { id: "103", title: "Desconocida" }, { id: "104", title: "Web", rhythm: ["Lenta"] }];
  const result = { songs: [
    { id: "101", genre: "merengue", videoType: "Interpretación", rhythm: ["bailable", "Enérgica", "Constante"], voice: ["Alegre"] },
    { id: "102", genre: "Rock alternativo", videoType: "", rhythm: ["Energetic"], voice: [] },
    { id: 104, genre: "Pop", rhythm: ["Bailable"] },
    { id: "999", genre: "Pop", rhythm: ["Bailable"] },
  ] };
  const out = addDescriptions(songs, result, { genres: ARTIST_GENRES, types: ARTIST_TYPES });

  it("suma lo que dijo la IA solo con palabras de las listas, sin cambiar lo que ya traía", () => {
    expect(out[0]).toMatchObject({ genre: "Merengue", videoType: "Interpretación", rhythm: ["Bailable", "Enérgica"], voice: ["Alegre"] });
    expect(out[1]).toEqual({ id: "102", title: "Limbo" });
    expect(out[2]).toEqual({ id: "103", title: "Desconocida" });
    expect(out[3]).toEqual(songs[3]);
    expect(out).toHaveLength(4);
  });

  it("una referencia con solo tempo no es comparable", () => {
    expect(comparable(out[0])).toBe(true);
    expect(comparable(out[1])).toBe(false);
    expect(comparable({ genre: "Otro" })).toBe(false);
    expect(comparable({ videoType: "Narrativo" })).toBe(true);
    expect(comparable(null)).toBe(false);
  });

  it("aguanta respuestas vacías o rotas", () => {
    expect(addDescriptions(songs, null)).toEqual(songs);
    expect(addDescriptions(songs, { songs: "x" })).toEqual(songs);
  });
});
