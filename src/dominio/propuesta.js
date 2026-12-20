import { AUDIO_LANGS } from "./audio.js";
import { modoNarracion } from "./voz-en-off.js";

// La voz del narrador se prepara en Audio. Cada línea de dialogue reserva tiempo
// de personaje, incluso fuera de cuadro, y bloquearía la narración continua.
export function direccionNarrativa(segundos, modo, revision = false) {
  const apertura = Math.min(30, Math.max(1, Math.round(segundos * 0.05)));
  const voz = {
    none: "Sin narración. Cuenta con decisiones, miradas, acciones, diálogo de personajes y sonido. No añadas narrador.",
    cut: "Narración por corte. En audio de cada escena escribe las frases del narrador asociadas a acciones identificables. Cada frase debe caber completa en su corte, con respiro. Evita que varias tomas mudas separen sujeto y predicado.",
    continuous: "Narración continua. En audio de cada escena escribe la voz del narrador en frases enlazadas que puedan cruzar cambios de plano. Ancla entrada y pausa a acciones concretas y reserva espacio para las intervenciones de personajes.",
  }[modoNarracion(modo)];
  return [
    "Antes de repartir los segundos decide qué quiere descubrir o sentir el público, cuál es el momento decisivo y qué cambia al final. Plasma esas decisiones en las escenas y cortes, sin explicar el método. Respeta el género, el tono, la fuente, el desenlace y las decisiones explícitas de la autora.",
    "Abre con un hecho, una frase o un sonido que despierte una pregunta concreta. Como guía, muestra una primera consecuencia o revelación en los primeros " + apertura + " s. Si la apertura es contemplativa, haz que algo cambie desde el inicio. Evita preámbulos repetidos y promesas engañosas.",
    "Cada escena recoge una consecuencia de la anterior y cambia lo que sabemos, esperamos o sentimos. Da respuestas parciales antes de abrir otra incógnita. Enlaza con una decisión pendiente, un gesto, una mirada o un sonido que anticipe lo siguiente. Alterna tensión, descubrimiento y respiro según el relato. Quita planos intercambiables y dedica el tiempo ganado al clímax, su reacción y el cierre. Resuelve la promesa inicial con una imagen o sonido que ahora tenga otro sentido.",
    "Diálogos con intención y voces distintas. Haz que una réplica revele algo, cambie una decisión o deje algo por entender. Usa subtexto, interrupciones naturales y reacciones silenciosas. Cuando la fuente lo permita, deja hablar directamente a la figura decisiva. Evita explicar lo evidente. En adaptaciones respeta los límites del pasaje, distingue paráfrasis de cita literal y no inventes citas ni episodios.",
    voz,
    "Reserva dialogue para personajes, incluso fuera de cuadro. La voz del narrador va solo en audio, claramente identificada. Si hay narración, que aporte significado o contraste sin describir cada imagen. Calcula como máximo " + AUDIO_LANGS.es.wps.toLocaleString("es-ES") + " palabras por segundo hablado en español y menos en momentos solemnes. No superpongas voces. Si el texto dado necesita más tiempo, amplía su espacio sin alterar el total.",
    "Varía escala, ángulo, punto de vista, movimiento y duración con intención. Un detalle puede sembrar una pista, un travelling descubrir su origen y un plano fijo sostener la reacción. Evita ciclos mecánicos y movimientos gratuitos. En shot precisa el encuadre inicial y la óptica si importa. En action muestra el cambio hasta la imagen final. En camera indica trayectoria y dónde se detiene. Conserva eje, miradas, dirección de luz, posición y objetos al enlazar planos. En visual fija la evolución de luz y color y qué elementos ajenos al mundo evitar.",
    "En audio concreta qué se oye y cuándo cambia, ligado a la acción de cada escena. Diseña un motivo sonoro que evolucione, contrastes de pulso, instrumentación, ambiente, efectos puntuales y silencios. Deja oír las voces. Prueba retirar la música antes de una revelación o anticipar la escena siguiente con su sonido. Respeta las restricciones musicales del relato.",
    revision ? "Aplica los cambios solicitados y conserva las decisiones aprobadas que no afecten. Revisa los enlaces y tiempos a ambos lados de cada cambio." : "",
    "Antes de entregar revisa en orden qué aporta cada corte, si los parlamentos caben al decirlos en voz alta, si la emoción progresa y si el final cumple lo que prometió el inicio. Corrige repeticiones y comprueba la suma de segundos.",
  ].filter(Boolean).join("\n\n");
}

export function pautaAudio(modo) {
  const base = "Respeta los silencios, entradas, efectos, transiciones y evolución musical de escenas.audio. Mantén las intervenciones de personajes, incluso fuera de cuadro, libres de narración.";
  return base + (modoNarracion(modo) === "cut"
    ? " Usa las frases del narrador aprobadas en escenas.audio en los cortes correspondientes. No separes fragmentos de una frase con largas pausas."
    : " Deja es y en vacíos en todos los cortes. Prepara únicamente música y efectos en este paso.");
}
