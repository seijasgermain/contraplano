// Base de datos de cuentas (Cloudflare D1, enlace "DB").
// El esquema se crea solo la primera vez: no hace falta correr comandos en Cloudflare.
// Si el Worker no tiene base de datos, las cuentas quedan apagadas y la app funciona como antes.

export const ESQUEMA_VERSION = 5;

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS esquema (version INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS usuarios (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL DEFAULT '',
    rol TEXT NOT NULL DEFAULT 'usuario' CHECK (rol IN ('admin', 'usuario')),
    clave_hash TEXT NOT NULL,
    clave_sal TEXT NOT NULL,
    limite_usd REAL,
    activo INTEGER NOT NULL DEFAULT 1,
    fallos INTEGER NOT NULL DEFAULT 0,
    bloqueado_hasta INTEGER NOT NULL DEFAULT 0,
    creado INTEGER NOT NULL,
    ultimo_acceso INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS sesiones (
    token_hash TEXT PRIMARY KEY,
    usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    creada INTEGER NOT NULL,
    vence INTEGER NOT NULL,
    agente TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones (usuario_id)`,
  `CREATE TABLE IF NOT EXISTS enlaces (
    token_hash TEXT PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('invitacion', 'clave')),
    email TEXT NOT NULL,
    usuario_id TEXT,
    rol TEXT NOT NULL DEFAULT 'usuario',
    limite_usd REAL,
    creado INTEGER NOT NULL,
    vence INTEGER NOT NULL,
    usado INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS gastos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id TEXT NOT NULL,
    en INTEGER NOT NULL,
    proveedor TEXT NOT NULL,
    modelo TEXT NOT NULL DEFAULT '',
    costo_usd REAL NOT NULL,
    detalle TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS gastos_usuario_en ON gastos (usuario_id, en)`,
];

// Cambios posteriores, por versión. Se aplican en orden y una sola vez (nunca borran datos).
const MIGRACIONES = {
  // 2: entrar con Google (id de la cuenta de Google unida a la persona).
  2: [
    `ALTER TABLE usuarios ADD COLUMN google_sub TEXT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS usuarios_google ON usuarios (google_sub) WHERE google_sub IS NOT NULL`,
  ],
  // 3: llave del dispositivo para gastar (WebAuthn), permisos de gasto, retos de un solo uso y registro de seguridad.
  3: [
    `CREATE TABLE IF NOT EXISTS llaves (
      id TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      clave_publica TEXT NOT NULL,
      contador INTEGER NOT NULL DEFAULT 0,
      transportes TEXT NOT NULL DEFAULT '',
      nombre TEXT NOT NULL DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'activa', 'quitada')),
      creada INTEGER NOT NULL,
      aprobada_por TEXT,
      aprobada_en INTEGER,
      vence INTEGER NOT NULL DEFAULT 0,
      ultimo_uso INTEGER
    )`,
    `CREATE INDEX IF NOT EXISTS llaves_usuario ON llaves (usuario_id)`,
    `CREATE TABLE IF NOT EXISTS permisos_gasto (
      token_hash TEXT PRIMARY KEY,
      llave_id TEXT NOT NULL REFERENCES llaves(id) ON DELETE CASCADE,
      usuario_id TEXT NOT NULL,
      sesion_hash TEXT NOT NULL,
      creado INTEGER NOT NULL,
      firmado_en INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS permisos_llave ON permisos_gasto (llave_id)`,
    `CREATE TABLE IF NOT EXISTS retos (
      reto TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL,
      tipo TEXT NOT NULL,
      vence INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS auditoria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      en INTEGER NOT NULL,
      usuario_id TEXT NOT NULL,
      accion TEXT NOT NULL,
      detalle TEXT NOT NULL DEFAULT ''
    )`,
    `CREATE INDEX IF NOT EXISTS auditoria_en ON auditoria (en)`,
  ],
  // 4: claves de los servicios de IA manejadas desde la app (cifradas con TOKEN_KEY; nunca vuelven al navegador).
  4: [
    `CREATE TABLE IF NOT EXISTS claves_servicio (
      servicio TEXT PRIMARY KEY,
      cifrada TEXT NOT NULL DEFAULT '',
      final4 TEXT NOT NULL DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'sin-probar',
      apagada INTEGER NOT NULL DEFAULT 0,
      cambiada_en INTEGER,
      cambiada_por TEXT,
      revisada_en INTEGER
    )`,
  ],
  // 5: trabajos en la nube (prompts por lotes con un Workflow): cada lote guarda su pedido y su respuesta al llegar.
  5: [
    `CREATE TABLE IF NOT EXISTS trabajos (
      id TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL,
      proyecto TEXT NOT NULL,
      proveedor TEXT NOT NULL,
      modelo TEXT NOT NULL DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'en-curso' CHECK (estado IN ('en-curso', 'listo', 'fallo', 'detenido')),
      total INTEGER NOT NULL,
      hechos INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT '',
      creado INTEGER NOT NULL,
      actualizado INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS trabajos_usuario ON trabajos (usuario_id, proyecto, estado)`,
    `CREATE TABLE IF NOT EXISTS trabajo_lotes (
      trabajo_id TEXT NOT NULL,
      n INTEGER NOT NULL,
      ruta TEXT NOT NULL,
      cuerpo TEXT NOT NULL,
      indices TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      respuesta TEXT NOT NULL DEFAULT '',
      intentos INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (trabajo_id, n)
    )`,
  ],
};

const listos = new WeakMap();

// Crea las tablas una vez por instancia del Worker (CREATE ... IF NOT EXISTS no borra nada).
export function asegurarEsquema(db) {
  let listo = listos.get(db);
  if (!listo) {
    listo = (async () => {
      const fila = await db.prepare("SELECT version FROM esquema LIMIT 1").first().catch(() => null);
      const actual = fila?.version || 0;
      if (actual >= ESQUEMA_VERSION) return;
      const pasos = actual < 1 ? [...ESQUEMA] : [];
      for (let version = Math.max(2, actual + 1); version <= ESQUEMA_VERSION; version++) pasos.push(...MIGRACIONES[version]);
      await db.batch(pasos.map((sql) => db.prepare(sql)));
      await db.batch([db.prepare("DELETE FROM esquema"), db.prepare("INSERT INTO esquema (version) VALUES (?)").bind(ESQUEMA_VERSION)]);
    })().catch((error) => { listos.delete(db); throw error; });
    listos.set(db, listo);
  }
  return listo;
}
