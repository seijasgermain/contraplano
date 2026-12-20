// Google Drive: una sola puerta para leer, listar, crear carpetas, subir, mover, renombrar y mandar a la papelera.
// Quién da el acceso (el intermediario de la nube o la ventana de Google) queda fuera: llega como `acceso`.

export const DRIVE_API = "https://www.googleapis.com/drive/v3";
export const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3";
export const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

/** El acceso a Drive se perdió o expiró: hay que volver a conectar. */
export class DriveAuthError extends Error {}

/** Un valor entre comillas simples para las búsquedas de Drive. */
export const driveQuote = (value) => "'" + String(value).replaceAll("\\", "\\\\").replaceAll("'", "\\'") + "'";

const fileUrl = (id, query = "") => DRIVE_API + "/files/" + encodeURIComponent(id) + query;

/**
 * @param {{
 *   acceso: { token: () => Promise<string>, olvidar: () => void, renovar: () => Promise<boolean> | boolean },
 *   pedir?: typeof fetch,
 *   frontera?: () => string,
 * }} opciones
 */
export function crearDrive({ acceso, pedir = (...a) => fetch(...a), frontera = () => "contraplano" + Math.random().toString(16).slice(2) }) {
  async function llamar(url, options = {}, kind = "json") {
    const token = await acceso.token();
    if (!token) throw new DriveAuthError("Reconecta Google Drive.");
    const { retried, ...init } = options;
    const headers = new Headers(init.headers || {});
    headers.set("Authorization", "Bearer " + token);
    let response;
    try {
      response = await pedir(url, { ...init, headers });
    } catch {
      throw new Error("offline");
    }
    if (response.status === 401) {
      acceso.olvidar();
      if (!retried && await acceso.renovar()) return llamar(url, { ...options, retried: true }, kind);
      throw new DriveAuthError("La sesión de Google Drive expiró.");
    }
    if (!response.ok) {
      let detail = "";
      try { detail = (await response.json()).error?.message || ""; } catch { /* Keep the status code. */ }
      throw new Error("Google Drive · " + (detail || "error " + response.status));
    }
    if (kind === "text") return response.text();
    if (kind === "blob") return response.blob();
    if (kind === "response") return response;
    return response.status === 204 ? null : response.json();
  }

  async function listar(query, fields = "files(id,name,modifiedTime,version,parents,appProperties)", orderBy = "") {
    const params = new URLSearchParams({ q: query + " and trashed=false", fields: "nextPageToken," + fields, pageSize: "200", spaces: "drive" });
    if (orderBy) params.set("orderBy", orderBy);
    const files = [];
    let pageToken = "";
    do {
      if (pageToken) params.set("pageToken", pageToken);
      const page = await llamar(DRIVE_API + "/files?" + params);
      files.push(...(page.files || []));
      pageToken = page.nextPageToken || "";
    } while (pageToken && files.length < 1000);
    return files;
  }

  function crearCarpeta(name, parent, appProperties) {
    const body = { name, mimeType: DRIVE_FOLDER_MIME, appProperties };
    if (parent) body.parents = [parent];
    return llamar(DRIVE_API + "/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }

  /** Sube o reemplaza un archivo de texto (proyecto.json, guion.md…). */
  function subirTexto({ folderId, fileId, name, content, mime, appProperties }) {
    const boundary = frontera();
    const metadata = fileId ? { name } : { name, parents: [folderId] };
    if (appProperties) metadata.appProperties = appProperties;
    const body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify(metadata) +
      "\r\n--" + boundary + "\r\nContent-Type: " + mime + "; charset=UTF-8\r\n\r\n" + content + "\r\n--" + boundary + "--";
    const url = DRIVE_UPLOAD + "/files" + (fileId ? "/" + fileId : "") + "?uploadType=multipart&fields=id,modifiedTime,version";
    return llamar(url, { method: fileId ? "PATCH" : "POST", headers: { "Content-Type": "multipart/related; boundary=" + boundary }, body });
  }

  /** Sube un archivo grande (audio, imagen, video) por partes reanudables. Devuelve su id. */
  async function subirArchivo(metadata, file) {
    const start = await llamar(DRIVE_UPLOAD + "/files?uploadType=resumable&fields=id", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": metadata.mimeType, "X-Upload-Content-Length": String(file.size) },
      body: JSON.stringify(metadata),
    }, "response");
    const session = start.headers.get("Location");
    if (!session) throw new Error("Google Drive no aceptó la subida del archivo.");
    let response;
    try {
      response = await pedir(session, { method: "PUT", headers: { "Content-Type": metadata.mimeType }, body: file });
    } catch {
      throw new Error("offline");
    }
    if (!response.ok) throw new Error("Google Drive no guardó el archivo (" + response.status + ").");
    return (await response.json()).id;
  }

  /** Manda un archivo a la papelera de Drive (se puede recuperar desde allí). Nunca falla. */
  function papelera(fileId) {
    return llamar(fileUrl(fileId), {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }),
    }).catch(() => {});
  }

  /** Sube y comprueba que el tamaño coincide; si no, borra la copia y lo intenta una vez más. */
  async function subirVerificado(metadata, blob) {
    for (let attempt = 0; ; attempt++) {
      try {
        const id = await subirArchivo(metadata, blob);
        const info = await llamar(fileUrl(id, "?fields=size"));
        if (Number(info?.size) === blob.size) return id;
        await papelera(id);
        if (attempt) throw new Error("La copia en Google Drive quedó incompleta.");
      } catch (error) {
        if (attempt || error instanceof DriveAuthError || error.message === "offline") throw error;
      }
    }
  }

  /** Cambia un archivo o carpeta de carpeta: no lo copia ni lo borra, y su id (y sus enlaces) siguen iguales. */
  function mover(fileId, { a, desde }) {
    const params = new URLSearchParams({ addParents: a, fields: "id,parents" });
    if (desde && desde !== a) params.set("removeParents", desde);
    return llamar(fileUrl(fileId, "?" + params), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
  }

  /** Cambia el nombre y, si se dan, agrega propiedades de la app (appProperties). */
  function renombrar(fileId, name, appProperties) {
    const body = { name };
    if (appProperties) body.appProperties = appProperties;
    return llamar(fileUrl(fileId, "?fields=id,name"), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }

  /** El contenido de un archivo: "blob", "text" o "json". */
  const leer = (fileId, kind = "blob") => llamar(fileUrl(fileId, "?alt=media"), {}, kind);

  return { llamar, listar, crearCarpeta, subirTexto, subirArchivo, subirVerificado, papelera, leer, mover, renombrar };
}

/**
 * Conexión única de Drive guardada en la nube (/api/drive/*): la nube entrega accesos de 1 hora sin pedir nada.
 * token(): { token, vence } si hay acceso, { desconectado: true } si la nube ya no tiene permiso, o null si falló.
 * estado(): { configured, connected } o null si no hay intermediario.
 */
export function crearDriveNube({ pedir = (...a) => fetch(...a), reloj = () => Date.now() } = {}) {
  const base = { headers: { "X-Contraplano": "1" }, credentials: "same-origin", redirect: "manual" };
  return {
    async token() {
      try {
        const response = await pedir("/api/drive/token", { ...base, method: "POST" });
        const data = await response.json().catch(() => ({}));
        if (response.ok && data.access_token) return { token: data.access_token, vence: reloj() + (Number(data.expires_in) || 3600) * 1000 - 60000 };
        return response.status === 409 ? { desconectado: true } : null;
      } catch {
        return null;
      }
    },
    async estado() {
      const response = await pedir("/api/drive/status", { ...base, signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("json")) return null;
      return response.json();
    },
  };
}
