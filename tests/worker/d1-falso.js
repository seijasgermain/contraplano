// Imitación de Cloudflare D1 sobre SQLite de Node, para probar las cuentas sin Cloudflare.
import { DatabaseSync } from "node:sqlite";

class Sentencia {
  constructor(db, sql, valores = []) { this.db = db; this.sql = sql; this.valores = valores; }
  bind(...valores) { return new Sentencia(this.db, this.sql, valores); }
  async first(columna) {
    const fila = this.db.prepare(this.sql).get(...this.valores);
    if (!fila) return null;
    return columna ? fila[columna] : { ...fila };
  }
  async all() { return { results: this.db.prepare(this.sql).all(...this.valores).map((fila) => ({ ...fila })), success: true }; }
  async run() {
    const info = this.db.prepare(this.sql).run(...this.valores);
    return { success: true, meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
  }
}

export function d1Falso() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  return {
    _db: db,
    prepare: (sql) => new Sentencia(db, sql),
    async batch(sentencias) {
      db.exec("BEGIN");
      try {
        const salida = [];
        for (const sentencia of sentencias) salida.push(await sentencia.run());
        db.exec("COMMIT");
        return salida;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
