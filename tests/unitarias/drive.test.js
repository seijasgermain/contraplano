import { describe, expect, it, vi } from "vitest";
import { DRIVE_API, DriveAuthError, crearDrive, crearDriveNube, driveQuote } from "../../src/proveedores/drive.js";

const json = (body, status = 200, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

function armar(respuestas, { token = "t1", renovar = async () => false } = {}) {
  const llamadas = [];
  let actual = token;
  const acceso = { token: async () => actual, olvidar: vi.fn(() => { actual = ""; }), renovar: vi.fn(async () => { const ok = await renovar(); if (ok) actual = "t2"; return ok; }) };
  const pedir = vi.fn(async (url, init = {}) => {
    llamadas.push({ url: String(url), init });
    const siguiente = respuestas.shift();
    if (siguiente instanceof Error) throw siguiente;
    return typeof siguiente === "function" ? siguiente(url, init) : siguiente;
  });
  return { drive: crearDrive({ acceso, pedir, frontera: () => "B" }), llamadas, acceso };
}

describe("puerta única a Google Drive", () => {
  it("comillas escapadas para las búsquedas", () => {
    expect(driveQuote("l'été\\x")).toBe("'l\\'été\\\\x'");
  });

  it("sin acceso no llama a Drive y pide reconectar", async () => {
    const { drive, llamadas } = armar([], { token: "" });
    await expect(drive.llamar(DRIVE_API + "/files")).rejects.toBeInstanceOf(DriveAuthError);
    expect(llamadas).toHaveLength(0);
  });

  it("manda el token y devuelve JSON, texto o blob", async () => {
    const { drive, llamadas } = armar([json({ ok: 1 }), new Response("hola"), json(null, 204)]);
    expect(await drive.llamar("u1")).toEqual({ ok: 1 });
    expect(llamadas[0].init.headers.get("Authorization")).toBe("Bearer t1");
    expect(await drive.leer("a b", "text")).toBe("hola");
    expect(llamadas[1].url).toBe(DRIVE_API + "/files/a%20b?alt=media");
    expect(await drive.llamar("u3")).toBeNull();
  });

  it("401: olvida el token, renueva una vez y repite", async () => {
    const { drive, llamadas, acceso } = armar([json({}, 401), json({ id: "x" })], { renovar: async () => true });
    expect(await drive.llamar("u")).toEqual({ id: "x" });
    expect(acceso.olvidar).toHaveBeenCalledOnce();
    expect(llamadas[1].init.headers.get("Authorization")).toBe("Bearer t2");
  });

  it("401 sin renovación posible es DriveAuthError", async () => {
    const { drive } = armar([json({}, 401)]);
    await expect(drive.llamar("u")).rejects.toBeInstanceOf(DriveAuthError);
  });

  it("sin red dice offline y un error de Drive trae su mensaje", async () => {
    const { drive } = armar([new TypeError("net"), json({ error: { message: "Cuota" } }, 403), json({}, 500)]);
    await expect(drive.llamar("u")).rejects.toThrow("offline");
    await expect(drive.llamar("u")).rejects.toThrow("Google Drive · Cuota");
    await expect(drive.llamar("u")).rejects.toThrow("Google Drive · error 500");
  });

  it("lista todas las páginas sin mirar la papelera", async () => {
    const { drive, llamadas } = armar([json({ files: [{ id: 1 }], nextPageToken: "p2" }), json({ files: [{ id: 2 }] })]);
    expect(await drive.listar("'r' in parents", "files(id)", "name")).toEqual([{ id: 1 }, { id: 2 }]);
    const q = new URL(llamadas[0].url).searchParams;
    expect(q.get("q")).toBe("'r' in parents and trashed=false");
    expect(q.get("orderBy")).toBe("name");
    expect(new URL(llamadas[1].url).searchParams.get("pageToken")).toBe("p2");
  });

  it("crea carpetas con padre y propiedades", async () => {
    const { drive, llamadas } = armar([json({ id: "c" })]);
    await drive.crearCarpeta("Contraplano", "", { contraplanoRoot: "1" });
    expect(JSON.parse(llamadas[0].init.body)).toEqual({ name: "Contraplano", mimeType: "application/vnd.google-apps.folder", appProperties: { contraplanoRoot: "1" } });
  });

  it("sube texto nuevo (POST con carpeta) o reemplaza (PATCH sin carpeta)", async () => {
    const { drive, llamadas } = armar([json({ id: "n" }), json({ id: "v" })]);
    await drive.subirTexto({ folderId: "f", name: "proyecto.json", content: "{}", mime: "application/json" });
    expect(llamadas[0].init.method).toBe("POST");
    expect(llamadas[0].init.body).toContain('"parents":["f"]');
    expect(llamadas[0].init.headers.get("Content-Type")).toBe("multipart/related; boundary=B");
    await drive.subirTexto({ folderId: "f", fileId: "v", name: "proyecto.json", content: "{}", mime: "application/json" });
    expect(llamadas[1].init.method).toBe("PATCH");
    expect(llamadas[1].url).toContain("/files/v?uploadType=multipart");
    expect(llamadas[1].init.body).not.toContain("parents");
  });

  it("sube archivos grandes por sesión reanudable", async () => {
    const { drive, llamadas } = armar([json({}, 200, { Location: "https://subida/1" }), json({ id: "a1" })]);
    const archivo = new Blob(["123"], { type: "audio/mpeg" });
    expect(await drive.subirArchivo({ name: "cancion.mp3", mimeType: "audio/mpeg" }, archivo)).toBe("a1");
    expect(llamadas[0].init.headers.get("X-Upload-Content-Length")).toBe("3");
    expect(llamadas[1].url).toBe("https://subida/1");
    expect(new Headers(llamadas[1].init.headers).has("Authorization")).toBe(false);
  });

  it("sin sesión de subida avisa", async () => {
    const { drive } = armar([json({})]);
    await expect(drive.subirArchivo({ mimeType: "x" }, new Blob(["1"]))).rejects.toThrow("no aceptó");
  });

  it("verifica el tamaño: si la copia quedó corta la manda a la papelera y repite", async () => {
    const blob = new Blob(["1234"]);
    const { drive, llamadas } = armar([
      json({}, 200, { Location: "s1" }), json({ id: "a" }), json({ size: "2" }), json({}),
      json({}, 200, { Location: "s2" }), json({ id: "b" }), json({ size: "4" }),
    ]);
    expect(await drive.subirVerificado({ mimeType: "x" }, blob)).toBe("b");
    expect(JSON.parse(llamadas[3].init.body)).toEqual({ trashed: true });
  });

  it("dos copias cortas: error claro", async () => {
    const blob = new Blob(["1234"]);
    const corta = (id) => [json({}, 200, { Location: "s" }), json({ id }), json({ size: "1" }), json({})];
    const { drive } = armar([...corta("a"), ...corta("b")]);
    await expect(drive.subirVerificado({ mimeType: "x" }, blob)).rejects.toThrow("incompleta");
  });

  it("la papelera nunca lanza", async () => {
    const { drive } = armar([new TypeError("x")]);
    await expect(drive.papelera("z")).resolves.toBeUndefined();
  });
});

describe("Drive guardado en la nube", () => {
  it("entrega el acceso con su vencimiento (un minuto antes)", async () => {
    const nube = crearDriveNube({ pedir: async () => json({ access_token: "A", expires_in: 100 }), reloj: () => 1000 });
    expect(await nube.token()).toEqual({ token: "A", vence: 1000 + 100000 - 60000 });
  });

  it("409 = la nube ya no tiene permiso; sin red = null", async () => {
    expect(await crearDriveNube({ pedir: async () => json({}, 409) }).token()).toEqual({ desconectado: true });
    expect(await crearDriveNube({ pedir: async () => { throw new TypeError(); } }).token()).toBeNull();
  });

  it("estado solo si responde JSON", async () => {
    expect(await crearDriveNube({ pedir: async () => json({ configured: true, connected: false }) }).estado()).toEqual({ configured: true, connected: false });
    expect(await crearDriveNube({ pedir: async () => new Response("<html>") }).estado()).toBeNull();
  });
});

describe("mover y renombrar en Drive", () => {
  it("mover cambia de carpeta sin copiar ni borrar", async () => {
    const { drive, llamadas } = armar([json({ id: "x" }), json({ id: "x" })]);
    await drive.mover("x", { a: "nueva", desde: "vieja" });
    expect(llamadas[0].url).toBe(DRIVE_API + "/files/x?addParents=nueva&fields=id%2Cparents&removeParents=vieja");
    expect(llamadas[0].init.method).toBe("PATCH");
    await drive.mover("x", { a: "nueva", desde: "nueva" });
    expect(llamadas[1].url).not.toContain("removeParents");
  });

  it("renombrar manda el nombre y las propiedades", async () => {
    const { drive, llamadas } = armar([json({ id: "x" })]);
    await drive.renombrar("x", "A las 8", { contraplanoOrden: "1" });
    expect(JSON.parse(llamadas[0].init.body)).toEqual({ name: "A las 8", appProperties: { contraplanoOrden: "1" } });
  });
});
