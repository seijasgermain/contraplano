# Cambios de la versión mejorada (12-dic-2026)

En este repositorio la versión mejorada ya es `index.html`; la original está en el primer commit de `main`.

## Correcciones
- Formato 16:9 / 9:16 (antes decía 19:6 / 6:19). Los proyectos guardados con el valor viejo se convierten solos al abrirlos.
- Modelos: Claude Sonnet 5.5 es el predeterminado (si ya habías elegido otro, se respeta). Se añade GPT-6 Luna. GPT-4.1 mini indica que se retira el 14-ene-2027.
- Si Gemini, Claude u OpenAI rechazan la solicitud por sus políticas, aparece un mensaje claro.
- El límite de espera de la IA pasa de 4 a 7 minutos para guiones largos.
- En Ajustes de IA el botón Guardar queda siempre visible.
- Ajustes de IA: la clave de Gemini para análisis queda visible y explica por qué es necesaria (Gemini ve el video completo, escucha el audio y entiende YouTube; Claude no recibe video ni audio). La clave de YouTube queda plegada como opcional y solo aparece en videoclips.
- El aviso flotante se oculta al cambiar de etapa.
- Favicon de la marca.
- Seguridad: política CSP que solo permite conectar con Google (Gemini y YouTube), Anthropic y OpenAI, y no se envía el referrer.

## Funciones nuevas
- Estado por prompt (imagen y video de cada corte): Pendiente, Copiado (automático al copiar), Usado (lo marcas tú) y "cambió desde que lo usaste" si regeneras la propuesta.
- Progreso por tipo, filtros Todos / Pendientes / Usados e indicadores IMG y VID en cada corte.
- Nota opcional por prompt (herramienta, seed, enlace al resultado).
- "Prompts usados" en la Ficha del proyecto. La etapa 04 se marca completa cuando todos están usados.
- Historial de acciones con fecha: últimas 5 en la ficha, completo en "Historial" (pie de página). Se guarda en el proyecto, hasta 500 entradas.
- Deshacer al marcar un prompt como usado.
- Exportaciones: `prompts.md` incluye el estado y la nota de cada prompt, y se añade `historial.md`.

## Diseño
- En las etapas Propuesta y Prompts el encabezado se reduce y muestra el nombre del proyecto.
- Iconos en SVG: nítidos y con el color del botón.
- Móvil: el campo de enlace y el botón Analizar se apilan, y aparece una barra fija "Proponer guion" mientras el botón original no está a la vista.

## Pruebas realizadas
- Flujo completo con el ejemplo en Chrome a 1440×900 y 390×844: sin errores de consola ni bloqueos de la CSP.
- Estados, notas e historial persisten al recargar. Un proyecto viejo con 6:19 abre como 9:16.
- Respuesta de rechazo simulada de Claude: muestra el mensaje nuevo.
- Accesibilidad (axe, WCAG 2 AA): sin fallos. Validador HTML: solo avisa de `webkitdirectory`, que es necesario para elegir carpeta.
- No se probaron llamadas reales a las APIs porque no hay claves.

Capturas antes y después en `capturas/`.
