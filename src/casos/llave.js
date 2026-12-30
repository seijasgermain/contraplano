// Caso de uso: que este dispositivo pueda gastar. Decide qué pedir según el motivo que da la nube
// (crear la llave, poner la huella, esperar aprobación) y recuerda qué llave es la de este equipo.
// No conoce la nube ni el navegador: los recibe desde src/equipo.js.

export const MOTIVOS_DE_LLAVE = ["llave-falta", "llave-vencida", "llave-pendiente", "llave-quitada", "firma", "firma-admin"];

/** Texto del botón y de la explicación para cada motivo. */
export function pedidoDeLlave(motivo, { recordada = false, administra = false } = {}) {
  if (motivo === "firma") return { titulo: "Confirma este gasto", texto: "Esta operación cuesta más de US$ 2. Confírmala con tu huella o tu cara: vale 10 minutos en este dispositivo.", boton: "Confirmar con mi huella" };
  if (motivo === "firma-admin") return { titulo: "Confirma el cambio", texto: "Los cambios de seguridad se confirman con tu huella o tu cara.", boton: "Confirmar con mi huella" };
  if (motivo === "llave-vencida") return { titulo: "Renueva el permiso de gasto", texto: "Pasaron 30 días. Pon tu huella o tu cara y este dispositivo puede gastar 30 días más.", boton: "Renovar con mi huella" };
  if (motivo === "llave-pendiente" && administra) return { titulo: "Este dispositivo todavía no está aprobado", texto: "Un dispositivo no puede aprobarse a sí mismo. Entra a Contraplano desde un dispositivo que figure «Activa» en Administración › Llaves de gasto y toca Aprobar ahí. Después vuelve aquí.", boton: "Ya lo aprobé" };
  if (motivo === "llave-pendiente") return { titulo: "Esperando aprobación", texto: "Quien administra Contraplano tiene que aprobar este dispositivo en Administración › Llaves de gasto. Cuando lo haga, toca de nuevo.", boton: "Ya lo aprobaron" };
  if (motivo === "llave-quitada") return { titulo: "Este dispositivo ya no puede gastar", texto: "Quitaron su llave. Puedes crear una nueva; quien administra tendrá que aprobarla.", boton: "Crear una llave nueva" };
  return recordada
    ? { titulo: "Pon tu huella para gastar", texto: "Este dispositivo ya tiene su llave. Confirma con tu huella o tu cara y puedes gastar 30 días sin que te lo vuelva a pedir.", boton: "Usar mi huella" }
    : { titulo: "Activa este dispositivo para gastar", texto: "Para que nadie más pueda gastar con tu cuenta, cada dispositivo se activa una vez con tu huella o tu cara. Dura 30 días.", boton: "Activar con mi huella" };
}

/**
 * @param {{
 *   nube: ReturnType<typeof import("../proveedores/nube-llave.js").crearNubeLlave>,
 *   recuerdo: { leer(usuarioId: string): string, guardar(usuarioId: string, llaveId: string): void, quitar(usuarioId: string): void },
 *   usuario: () => ({ id: string, rol: string } | null),
 * }} piezas
 */
export function crearLlave({ nube, recuerdo, usuario }) {
  const id = () => usuario()?.id || "";
  const recordada = () => recuerdo.leer(id());

  async function crear() {
    let datos;
    try {
      datos = await nube.crear();
    } catch (error) {
      // El equipo ya tenía una llave (se borraron los datos del navegador): basta la huella con esa.
      if (!error.yaExiste) throw error;
      datos = await nube.firmar("");
    }
    recuerdo.guardar(id(), datos.llave.id);
    if (datos.estado === "pendiente") throw Object.assign(new Error(datos.mensaje || pedidoDeLlave("llave-pendiente").texto), { motivo: "llave-pendiente" });
    return datos;
  }

  async function firmar() {
    try {
      return await nube.firmar(recordada());
    } catch (error) {
      // La llave recordada ya no existe en la nube: se olvida y se crea otra.
      if (error.code === "llave-quitada" || error.code === "llave-falta") {
        recuerdo.quitar(id());
        if (error.code === "llave-falta") return crear();
      }
      if (error.code) error.motivo = error.code;
      throw error;
    }
  }

  return {
    disponible: () => nube.disponible(),
    recordada: () => Boolean(recordada()),
    administra: () => usuario()?.rol === "admin",
    /** ¿Es la llave de este mismo equipo? */
    esDeAqui: (llaveId) => Boolean(llaveId) && recordada() === llaveId,
    estado: () => nube.estado(),
    /** Resuelve el motivo que dio la nube. Si termina bien, el pedido original se puede repetir. */
    async resolver(motivo) {
      if (motivo === "llave-quitada") { recuerdo.quitar(id()); return crear(); }
      if (motivo === "llave-falta" && !recordada()) return crear();
      return firmar();
    },
    // Administración (la nube exige rol y huella fresca de quien administra).
    llaves: () => nube.llaves(),
    seguridad: () => nube.seguridad(),
    accion: (datos) => nube.accion(datos),
    // Claves de los servicios de IA (Administración › Claves de servicios).
    claves: () => nube.claves(),
    accionClave: (datos) => nube.accionClave(datos),
    // Higgsfield con el plan de quien administra (misma pantalla).
    higgsfield: () => nube.higgsfield(),
    accionHiggsfield: (datos) => nube.accionHiggsfield(datos),
  };
}
