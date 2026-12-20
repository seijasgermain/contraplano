// Workflow de Cloudflare que escribe los prompts por lotes en la nube (casos/trabajos.js hace el trabajo).
// Cada lote es un paso: si falla se reintenta solo (hasta 2 veces más) y lo que terminó queda guardado aunque el
// teléfono esté apagado. Límites: https://developers.cloudflare.com/workflows/reference/limits
import { WorkflowEntrypoint } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { conClavesGuardadas } from "../casos/claves-servicio.js";
import { correrTrabajo, escribirLote, lotesPendientes, marcarTrabajo } from "../casos/trabajos.js";
import { descifrar } from "../proveedores/cifrado.js";
import { simulado } from "../proveedores/simulado.js";
import { collectStream, streamRequest } from "../proveedores/streaming.js";
import { UPSTREAMS } from "../proveedores/servicios.js";
import { decodeAiResponse } from "../../src/proveedores/ia-formatos.js";

const IA = { upstream: (proveedor) => UPSTREAMS[proveedor], streamRequest, collectStream, decodificar: decodeAiResponse };

const REINTENTOS = { retries: { limit: 2, delay: "30 seconds", backoff: "exponential" }, timeout: "20 minutes" };

export class EscribirPrompts extends WorkflowEntrypoint {
  async run(event, step) {
    const env = this.env;
    const paso = (nombre, fn) => step.do(nombre, nombre.startsWith("lote-") ? REINTENTOS : { retries: { limit: 3, delay: "5 seconds" } }, async () => {
      try {
        return await fn();
      } catch (error) {
        if (error?.definitivo) throw new NonRetryableError(error.message);
        throw error;
      }
    });
    return correrTrabajo(event.payload.trabajo, {
      pendientes: (id) => lotesPendientes(env, id),
      lote: async (id, n) => escribirLote({ env: await conClavesGuardadas(env, descifrar), simulado: simulado(env), ia: IA }, id, n),
      marcar: (id, estado, error) => marcarTrabajo(env, id, estado, error),
      paso,
    });
  }
}
