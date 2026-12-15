import { describe, expect, it } from "vitest";
import {
  archivoLinea, claveLinea, guionEleven, guionLectura, huecos, indicacionLectura, iniciales, leerLineas, lineaNueva,
  lineasDesdeTexto, segundosEstimados, siguienteId, sinEtiquetas, textoEleven, textoElevenAuto, velocidad,
} from "../../src/dominio/dialogo.js";

const linea = (text, how = {}, extra = {}) => ({ ...lineaNueva("l1", "P1"), text, how: { ...lineaNueva("l1").how, ...how }, ...extra });
const personajes = [{ id: "P1", name: "Mara" }, { id: "P2", name: "Tomi Ruiz" }];

describe("cómo se dice una línea", () => {
  it("arma la indicación para leerla", () => {
    const l = linea("Entonces no estamos solos.", { emocion: "nervios", volumen: "bajo", pausa: "solos", fuerza: "solos" });
    expect(indicacionLectura(l)).toBe("Con nervios, voz baja. Pausa antes de «solos». Fuerza en «solos».");
  });

  it("no dice nada si todo es normal", () => {
    expect(indicacionLectura(linea("Hola."))).toBe("");
  });

  it("suma el ritmo y la nota", () => {
    expect(indicacionLectura(linea("Corre.", { ritmo: "rapido" }, { nota: "mirando atrás" }))).toBe("Rápido. Mirando atrás.");
  });

  it("arma el texto con etiquetas, pausa y fuerza para ElevenLabs", () => {
    const l = linea("Entonces no estamos solos.", { emocion: "nervios", pausa: "solos", fuerza: "solos" });
    expect(textoElevenAuto(l)).toBe("[nervous] Entonces no estamos… SOLOS.");
  });

  it("encuentra la palabra aunque tenga tilde o mayúsculas", () => {
    expect(textoElevenAuto(linea("¿Escuchaste eso?", { volumen: "susurro", fuerza: "escuchaste" }))).toBe("[whispers] ¿ESCUCHASTE eso?");
    expect(textoElevenAuto(linea("Ya está aquí", { fuerza: "esta" }))).toBe("Ya ESTÁ aquí");
  });

  it("no marca una palabra que solo está dentro de otra", () => {
    expect(textoElevenAuto(linea("Solamente uno", { fuerza: "solo" }))).toBe("Solamente uno");
  });

  it("usa lo editado a mano si existe", () => {
    expect(textoEleven(linea("Hola", {}, { eleven: "[laughs] Hola" }))).toBe("[laughs] Hola");
    expect(textoEleven(linea("Hola", { emocion: "alegria" }))).toBe("[happy] Hola");
  });

  it("quita etiquetas para modelos sin etiquetas", () => {
    expect(sinEtiquetas("[nervous] [whispers] Entonces… no")).toBe("Entonces… no");
  });

  it("da la velocidad según el ritmo", () => {
    expect(velocidad(linea("a", { ritmo: "lento" }))).toBe(0.85);
    expect(velocidad(linea("a"))).toBe(1);
  });
});

describe("tiempo de las líneas", () => {
  it("estima los segundos por palabras, ritmo y pausa", () => {
    expect(segundosEstimados(linea("uno dos tres cuatro cinco"))).toBe(2);
    expect(segundosEstimados(linea("uno dos tres cuatro cinco", { pausa: "cinco" }))).toBe(2.4);
    expect(segundosEstimados(linea("uno dos tres cuatro cinco", { ritmo: "rapido" }))).toBe(1.7);
    expect(segundosEstimados(linea(""))).toBe(0);
  });

  it("coloca las líneas seguidas dentro del corte y avisa si se pasa", () => {
    const corte = { start: 11, end: 16 };
    const lineas = [linea("uno dos tres cuatro"), { ...linea("cinco seis"), id: "l2" }];
    const h = huecos(corte, lineas, (l) => (l.id === "l2" ? 1 : 0));
    expect(h.lineas[0]).toMatchObject({ desde: 11.1, hasta: 12.7, medido: false });
    expect(h.lineas[1]).toMatchObject({ desde: 12.9, hasta: 13.9, medido: true });
    expect(h.pasa).toBe(0);
    const largo = huecos({ start: 0, end: 2 }, [linea("uno dos tres cuatro cinco seis siete")]);
    expect(largo.pasa).toBe(0.9);
  });
});

describe("líneas desde el texto del guion", () => {
  it("separa hablantes por renglón", () => {
    const l = lineasDesdeTexto("Mara: ¿Escuchaste eso?\nTomi: Viene de la escalera.", personajes, ["P1", "P2"]);
    expect(l.map((x) => [x.id, x.who, x.text])).toEqual([["l1", "P1", "¿Escuchaste eso?"], ["l2", "P2", "Viene de la escalera."]]);
  });

  it("acepta el primer nombre, guiones y barras", () => {
    const l = lineasDesdeTexto("tomi — «Corre» / MARA - ya voy / Mara: «Pensé que ya no llegaría».", personajes);
    expect(l.map((x) => [x.who, x.text])).toEqual([["P2", "Corre"], ["P1", "ya voy"], ["P1", "Pensé que ya no llegaría."]]);
  });

  it("sin nombre conocido, lo dice el primer personaje del corte", () => {
    const l = lineasDesdeTexto("Nadie: hola", personajes, ["P2"]);
    expect(l[0]).toMatchObject({ who: "P2", text: "Nadie: hola" });
  });
});

describe("guardar y nombres", () => {
  it("limpia lo leído del proyecto", () => {
    const leidas = leerLineas({
      3: [{ id: "l1", who: "P1", text: "Hola", how: { emocion: "x", volumen: "grito" } }, { id: "l1", text: "repetida" }, { id: "mal" }],
      abc: [{ id: "l1" }],
    });
    expect(Object.keys(leidas)).toEqual(["3"]);
    expect(leidas[3]).toHaveLength(1);
    expect(leidas[3][0].how).toEqual({ emocion: "", volumen: "grito", ritmo: "normal", pausa: "", fuerza: "" });
  });

  it("da ids libres, claves y nombres de archivo", () => {
    expect(siguienteId([{ id: "l1" }, { id: "l3" }])).toBe("l2");
    expect(claveLinea(3, "l2")).toBe("line:3:l2");
    expect(archivoLinea(3, 2, "Tomás Ruiz", "wav")).toBe("corte-03-linea-2-tomas-ruiz.wav");
    expect(iniciales("Tomi Ruiz")).toBe("TR");
    expect(iniciales("Mara")).toBe("MA");
  });

  it("arma los guiones para copiar", () => {
    const nombre = (id) => personajes.find((p) => p.id === id)?.name;
    const ls = [linea("¿Escuchaste eso?", { volumen: "susurro" }), { ...linea("Ya"), who: "P2", id: "l2" }];
    expect(guionEleven(ls, nombre)).toBe("Mara: [whispers] ¿Escuchaste eso?\nTomi Ruiz: Ya");
    expect(guionLectura(ls, nombre)).toBe("Mara (Susurrando.): ¿Escuchaste eso?\nTomi Ruiz: Ya");
  });
});

import { bordesDeVoz, palabrasEncendidas } from "../../src/dominio/dialogo.js";

describe("toma grabada", () => {
  it("encuentra dónde está la voz dentro del tramo", () => {
    const tasa = 1000;
    const m = new Float32Array(3000);
    for (let i = 1000; i < 2000; i++) m[i] = Math.sin(i) * 0.5;
    const [a, b] = bordesDeVoz(m, tasa, 0, 3);
    expect(a).toBeCloseTo(0.94, 2);
    expect(b).toBeCloseTo(2.1, 2);
    expect(bordesDeVoz(new Float32Array(3000), tasa, 0, 3)).toBeNull();
  });

  it("enciende las palabras parejo en el hueco", () => {
    expect(palabrasEncendidas(4, 0, 2)).toBe(0);
    expect(palabrasEncendidas(4, 1, 2)).toBe(2);
    expect(palabrasEncendidas(4, 5, 2)).toBe(4);
  });
});
