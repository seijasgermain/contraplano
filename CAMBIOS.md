# Buscar videoclips por BPM: un fallo de YouTube ya no corta la búsqueda (30-dic-2026)

- Si YouTube falla con una canción (por ejemplo, se acabó la cuota gratis del día), la búsqueda sigue con las demás. Antes, un solo fallo cortaba toda la búsqueda.
- Cuando se acaba la cuota, no se intenta buscar más (cada intento gasta), y si no quedó ningún videoclip, el aviso dice la causa real y cuándo se renueva.
- Lo ya buscado en YouTube se recuerda 30 días en el dispositivo: repetir la búsqueda no vuelve a gastar cuota en las mismas canciones (cada búsqueda cuesta 100 de las 10 000 unidades diarias).

# Referencias por sensación: canciones de Deezer con datos para comparar (30-dic-2026)

- Cuando la búsqueda web trae pocas canciones, la lista se completa con Deezer, que solo da el tempo. Esas tarjetas salían con «Sin dato» en sensación, interpretación, género y videoclip. Ahora Gemini dice cómo se siente cada una (hasta 20, mismas listas cerradas, «Inferido por la IA», vacío si no la conoce) antes de revisar YouTube, y todo se ordena junto por parecido.
- Solo se recomiendan las referencias que traen algo para comparar con tu canción. Las que coinciden solo en el tempo van aparte, plegadas («N coinciden solo en el tempo»), y se pueden escuchar para completar sus datos.
- Deezer usa el género elegido en «Cómo se siente tu canción» para buscar (antes, solo el del artista).

# Referencias por sensación: arreglo del orden antes de YouTube y avisos (30-dic-2026)

- YouTube se revisa en orden (hasta 10 canciones) y para en 5 videoclips. Se revisaban en el orden que daba Gemini, así que una canción parecida solo en el tempo podía quitarle el lugar a otra que se siente igual. Ahora primero van las que coinciden en sensación, interpretación y género.
- Aviso en rojo si la lista solo compara el tempo: cuando falta «Cómo se siente tu canción» o cuando la lista viene de una búsqueda anterior, sin esos datos.

# Referencias en un solo collage (29-dic-2026)

- **Collage del personaje y del escenario**, en cada ficha (proyecto y Biblioteca). Una sola imagen con la cara y el cuerpo de frente, de perfil y de espalda, o con cuatro vistas del lugar. Se elige estilo, modelo y calidad (4K para personajes, 2K para escenarios) y se ve el costo junto al de las fotos sueltas.
- **Collage de vestuarios del video**, en Reparto: hasta 5 looks de todos los personajes, en maniquí sin cara. Si un look ya tiene foto, va adjunta. Si son solo uno o dos, avisa que las fotos sueltas cuestan menos.
- **La app recorta y tú apruebas.** Busca la separación entre vistas, marca en amarillo la que no encuentra y deja mover las líneas. Cada vista tiene «Usar», «Omitir» y «Rehacer solo esta». A los cortes les llega solo la vista que necesitan, nunca el collage entero.
- **Por mi cuenta:** copia el prompt del collage con sus fotos y sube el resultado; pasa por el mismo recorte.
- El collage entero queda en la carpeta Referencias (local y Drive) apenas se crea, en los proyectos.
- **Escenarios:** nueva vista «Otro ángulo». Se manda como segunda foto en un contraplano, o si no hay detalle.
- Las fotos de ángulo y de maniquí llevan en el prompt del corte la indicación de no copiar esa ropa o ese maniquí.
- **Presupuesto:** nueva fila «Referencias» (collages, fotos sueltas o por mi cuenta). Un presupuesto ya aprobado no se marca como cambiado.
- Las fotos sueltas de «Crear la ficha con IA» siguen igual.

# Referencias de videoclip: sensación, interpretación y género, no solo BPM (30-dic-2026)

- **Pedido de Belkis:** para «No escucho opiniones» (merengue, 135 BPM) salía «What's Up?» (rock, 134 BPM): mismo tempo, pero se siente muy distinta. La app ordenaba solo por tempo, género y tipo de videoclip, y la lista de géneros no tenía Merengue.
- **Cómo se siente tu canción** (encima de «Buscar videoclips por BPM»): sensación rítmica (Bailable, Enérgica, Constante, Pausada, Lenta) e interpretación (Desafiante, Empoderada, Alegre, Dramática, Íntima, Melancólica, Romántica, Sensual), hasta 2 de cada una, y el género. «Analizar canción» lo propone al escucharla («Oído por Gemini»); se cambia a mano sin volver a pagar («Elegido por ti»).
- **Géneros nuevos:** Merengue, Bachata, Bolero, Vallenato, R&B e Indie/Alternativo.
- **Búsqueda:** pide canciones que se sientan igual aunque sean de otro género, y de cada una su sensación e interpretación («Inferido por la IA»; vacío si no lo sabe).
- **Tarjetas:** «Se parece en» y «No se parece en», dato por dato y con su marca, y «Sin dato» para lo que falta. El porqué de la IA queda plegado. Orden: sensación e interpretación pesan el doble que el género y el tipo; el género suma, pero nunca descarta; luego, cercanía de tempo. Sin porcentajes.
- **Escuchar estas 3** (opcional): Gemini oye los videoclips de las tarjetas (YouTube, 0,2 fotogramas por segundo) y confirma la sensación y la interpretación («Oído por Gemini»). Antes muestra el costo estimado con la duración que da YouTube.
- **Por fuera:** el pedido copiado lleva lo mismo y la respuesta pegada arma las mismas tarjetas.
- **Staging simulado:** canciones de ejemplo con sensaciones distintas y «escucha» simulada.

# Cuando la nube no responde (29-dic-2026)

- En Tu cuenta y Administración, una consulta que se corta se repite sola hasta dos veces. Si sigue sin respuesta, dice qué revisar en vez de «Failed to fetch».
- **Claves de servicios** y la tarjeta de Higgsfield tienen «Reintentar». Un cambio (guardar, borrar, aprobar) nunca se repite solo.

# Dispositivo de la administración en espera (29-dic-2026)

- **Llaves de gasto:** si el dispositivo que espera aprobación es el mismo desde el que miras, ya no muestra «Aprobar», que no podía funcionar. Dice que no puede aprobarse a sí mismo y desde qué dispositivo activo hacerlo.
- **Recuperación:** `LLAVE_ADMIN_LIBRE="si"` también activa, con la huella, un dispositivo de la administración que ya estaba esperando. Antes solo servía para llaves nuevas y el dispositivo quedaba sin salida. Sin la variable, ningún dispositivo pendiente se aprueba solo. Queda anotado en el historial.

# Conectar Higgsfield con tu plan · fase 1 (29-dic-2026)

- **Administración › Claves de servicios › Higgsfield (tu plan).** «Conectar Higgsfield» pide la huella, abre la página de Higgsfield para entrar con la cuenta y vuelve a la app. No se copia ninguna clave. Usa los créditos del plan, no el saldo aparte de su API.
- Muestra los créditos disponibles y el plan. Si Higgsfield no lo dice con claridad, la app lo avisa y no inventa un número.
- **Revisar modelos** lee qué acepta cada modelo de video e imagen (primer cuadro, referencias, audio) y deja descargar el informe, sin datos de la cuenta.
- **Esta fase no genera nada ni gasta créditos:** la nube solo puede llamar a las consultas de saldo y de modelos.
- La conexión es personal: solo la usa quien la conectó. Se guarda cifrada en la nube y nunca llega al navegador.
- En staging la conexión con Higgsfield es real, porque solo lee. Las pruebas automáticas usan una simulada (`HIGGSFIELD_SIMULADO=si`).
- **Tu cuenta:** si la cuenta no administra, lo dice y explica con cuál entrar, en vez de solo no mostrar el botón Administración.
- Cuando la nube falla, el motivo queda en los registros de Cloudflare, y una caída de la base de datos tiene su propio mensaje.

# Ficha de personaje con menos fotos y «Por mi cuenta» en cada vista (20-dic-2026)

- **«Crear la ficha con IA» ya no marca las 11 fotos.** Ahora las muestra en tres grupos, cada foto con su motivo:
  - **Necesarias para este video:** la cara (base) y el cuerpo entero de los looks que salen en algún corte. Son las fotos que se mandan siempre, así que la precisión no cambia.
  - **Las pide el guion (opcionales):** solo los ángulos o expresiones que algún corte usaría («Cortes 4 y 11 · de perfil», hablando si el corte lleva lipsync). En escenarios, el detalle como segunda foto y la vista aérea solo si un corte es aéreo. Vienen marcadas; si desmarcas una, no se crea.
  - **Más vistas a pedido:** el resto queda plegado y sin marcar.
  - En la Biblioteca, sin guion, solo se marcan la cara y los looks (o la vista general).
- **«Por mi cuenta» en cada foto de la ficha** (y en una foto que falló): muestra el mismo prompt que mandaría la app, con el orden en que hay que adjuntar las fotos («Image 1: the face of…», y la ropa del look si va adjunta). Tiene botones para copiar el prompt y guardar las fotos de referencia, e indica la proporción (3:4, 9:16, 16:9 o 1:1), la calidad y el estilo. «Subir el resultado» deja la foto para revisar como las creadas en la app: «Usar» la pone en la ficha. Si la proporción no coincide, avisa sin bloquear. No llama a WaveSpeed ni gasta.
- Sin foto de la cara (o de la vista general), «Por mi cuenta» da el prompt para crearla desde la descripción.

# Ver el proyecto desde cualquier dispositivo (20-dic-2026)

- **Al abrir la app y al volver a la pestaña** se mira Google Drive. Si el proyecto abierto se guardó después en otro dispositivo y aquí no hay cambios sin subir, se carga lo de Drive y lo avisa. Si hubo cambios en los dos lados, sigue el aviso de conflicto de siempre. Nada cambia mientras algo se genera o hay una ventana abierta.
- **Un dispositivo sin proyecto** (o con uno vacío) abre solo el último proyecto activo de tu Drive.
- **Video y lipsync en la ventana del corte:** como ya pasaba con la imagen, se ven el último video y el último lipsync del corte aunque se hayan hecho en otro equipo. Se traen de Drive y quedan guardados en este dispositivo. El lipsync puede usar ese video sin buscarlo en la carpeta.
- **Subir lo que falta** (Abrir proyecto › Google Drive): cada proyecto de este dispositivo dice «En Drive ✓» o cuántos archivos le faltan. El botón sube las imágenes y videos que quedaron solo aquí (copias pendientes, las guardadas en el navegador o la carpeta local) y los proyectos que nunca llegaron a Drive. Lo que ya estaba en Drive solo se anota. No borra nada de este dispositivo. Reemplaza «Subir borradores de este navegador».

# Fotos de escenario sin elementos inventados (20-dic-2026)

- **Lo que pasaba:** la foto de un escenario sin vista general (en Reparto › Antes de generar) le pedía al modelo «puertas de unos 2 m, muebles y ventanas» y «arquitectura visible», aunque el lugar no tuviera construcciones. En «El Cosmos Radiante» salió una caseta con cúpula, cerca e instrumentos.
- **Ahora:** la foto muestra solo lo que dice la descripción del escenario, sin construcciones, cercas, caminos, vehículos, instrumentos, carteles, muebles ni animales que no estén descritos, y sin personas. Si el estilo del video tiene «Época y lugar», se suma para que nada salga de otro tiempo o mundo. Vale para la vista general, el detalle y la vista aérea.
- **La IA del guion** ya no agrega cosas para dar escala a un lugar ni usa términos técnicos como «grados aparentes». Si el lugar no tiene construcciones (un paisaje natural, el cielo o antes de que existan los humanos), lo escribe claro en la descripción. Esto rige para los guiones nuevos; los escenarios ya escritos conservan su texto (PR 114).

# Al terminar los prompts se abre el Reparto (20-dic-2026)

- Recién escritos los prompts (en el teléfono o en la nube), la app abre **Reparto**, el paso obligatorio antes de generar los cortes, en lugar de Cortes. «Ver prompts» sigue abriendo Cortes.

# Prompts escritos en la nube, aunque el teléfono se apague (20-dic-2026)

- **Lo nuevo:** con tu cuenta y la clave de la IA guardada en la nube, «Generar prompts» manda el trabajo a la nube (un Workflow de Cloudflare). La nube pide los lotes de 24 cortes uno tras otro y guarda cada uno apenas llega. Puedes cerrar la app o apagar el teléfono.
- **En la app:** «Escribiendo los prompts en la nube · 48 de 147 cortes», con un botón Detener. Al abrir el proyecto (en este u otro dispositivo), lo que ya llegó entra solo y se guarda en tu carpeta y en Drive. Cuando terminan todos, se abren los prompts.
- **Si un lote falla,** la nube lo reintenta sola hasta 2 veces más. Si sigue fallando, se detiene, dice por qué y quedan guardados los lotes hechos: «Seguir con los prompts» pide solo los que faltan.
- **Llave de gasto:** se pide al empezar, por lo que el presupuesto calcula para los cortes que faltan (con la huella si pasa de US$ 2). Cada lote se anota en Gastos como siempre.
- **Sin cambios para quien usa su propia clave en el navegador:** ahí los prompts se siguen escribiendo en la app, lote por lote.
- La base de datos suma dos tablas (trabajos y sus lotes), que se crean solas. Cloudflare crea el Workflow al publicar. Plan gratuito: 3.000 pasos al día (unos 9 por video).

# Prompts: cada lote se guarda al llegar (20-dic-2026)

- **Lo que pasaba:** los prompts se piden en lotes de 24 cortes. Si fallaba un lote (por ejemplo, al apagarse la pantalla del teléfono o al cambiar de app), se perdían todos los lotes ya escritos y pagados, y reintentar volvía a pedirlos desde el primero.
- **Ahora:** cada lote queda guardado en el proyecto (y en Drive) apenas llega. Si algo falla, el botón cambia a «Seguir con los prompts · faltan N» y solo pide los cortes que faltan, sin volver a pagar los otros. Lo guardado vale para la misma propuesta, idioma y estilo.
- **Aviso claro:** si la respuesta se corta en el camino, la app lo dice («no llegó completa a este dispositivo») en lugar de «no devolvió un resultado utilizable».
- **Pantalla encendida** mientras se escriben los prompts.
- No cambia la base de datos ni hay dependencias nuevas (PR 109).

# Drive ordenado: una carpeta por proyecto con su título (20-dic-2026)

- **Lo nuevo:** cada proyecto se guarda en el Drive de cada persona, en Contraplano › Proyectos › «Título». Arriba quedan el guion, los prompts y el proyecto. Las imágenes van a Imágenes, los videos, lipsync y tomas a Videos, y la canción, la voz y el audio de cada corte a Audio. Referencias y Final siguen igual.
- **El nombre sigue al título:** la carpeta lleva el título real (con tildes y espacios). Si cambias el título, se renombra sola.
- **Lo que ya existe:** en el menú de cada proyecto (⋯ en Abrir proyecto, o ≡ con el proyecto abierto) está «Ordenar en Drive». Te muestra qué se mueve y adónde, y solo mueve cuando tocas Ordenar. Los archivos solo cambian de carpeta: no se borra ni se copia nada, sus enlaces siguen iguales y la app y el reproductor los siguen encontrando.
- **Liberar espacio** y el **reproductor** buscan también dentro de Imágenes y Videos. La carpeta de proyectos de tu compu no cambia.
- No cambia la base de datos ni el permiso de Google (sigue siendo drive.file). No hay dependencias nuevas.

# Narración: dirección narrativa en la propuesta (20-dic-2026)

- **Propuesta del guion:** la IA decide antes qué quiere descubrir o sentir el público y cuál es el momento decisivo. Abre con una pregunta concreta (una primera revelación en el 5 % del video, como máximo 30 s), encadena las escenas, escribe diálogos con subtexto, varía los planos con intención y cierra cumpliendo lo que prometió al inicio.
- **Según el modo de narración:** hay pautas distintas para Sin narración, Por corte y Continua. El narrador va solo en el audio de la escena y el diálogo queda para los personajes, aunque estén fuera de cuadro.
- **Audio y voz en off:** se respetan los silencios y las frases del narrador aprobadas en cada escena. En modo continuo o sin narración, la narración por corte queda vacía. La voz en off continua lee también el audio de cada escena.
- Son solo textos que se le mandan a la IA (cambios hechos con otra IA, PR 106).

# Descargar el guion (20-dic-2026)

- **Paso Guion › «Descargar guion»:** plegado en una línea, también con la propuesta aprobada. Baja el guion en .md o lo copia como texto para pegarlo en otra herramienta. Sin IA y sin gasto.
- **Qué lleva:** proyecto, duración, formato, tempo y estado; estilo y tono; sinopsis y dirección visual; personajes y escenarios con su código (P1, E1); cada escena con su tramo y cada corte con desde–hasta, duración, plano, cámara, velocidad, acción, vestuario, escenario, diálogo y lipsync.
- **Looks por corte:** el look de cada personaje tal como lo usa la app (lo elegido a mano o lo de la propuesta); si falta elegirlo, dice «sin elegir».
- **Opcional:** música, narración, líneas de diálogo y efectos por corte (si hay audio preparado), y los prompts de imagen y video con su estado (Usado, Copiado, Pendiente).
- El guion.md que se guarda solo en la carpeta y en Drive también suma los looks, los códigos y el estilo.

# Ahorro en video: tomas largas, boca de MAGI-2 y Sand AI por lote (17-dic-2026)

- **Presupuesto:** con MAGI-2, «Tomas largas · recomendado» junta cortes del mismo lugar y personas en videos de hasta 10 s, solo cuando ahorran segundos. El video se cobra en segundos enteros. El plegable muestra cada toma.
- **Boca de MAGI-2 · US$ 0:** MAGI-2 hace la boca con su propia voz y el lipsync aparte queda solo de reserva (el «con margen» lo cuenta). El prompt de las tomas con lipsync sigue la estructura de la guía oficial de Sand AI, con la letra exacta entre comillas y sin música. Avisa si falta la letra o hay demasiadas palabras por segundo.
- **Tomas armadas solas** al escribir los prompts, si el presupuesto tiene tomas largas.
- **Sand AI por lote (US$ 0,05/s):** en cada toma se elige «WaveSpeed al momento» (empieza exacto en la imagen) o «Sand AI por lote» (las imágenes son una guía, con un plazo de 24 h, 72 h o 7 días, y si falla o vence no se cobra). La app revisa el lote al abrir la toma y la baja y corta con un clic. La clave va en Administración › Claves de servicios › Sand AI (MAGI-2).
- **Arreglo:** las tomas largas ya no se borran al abrir o recargar la app (PR 89).
- No cambia la base de datos. Hay una clave opcional nueva, `SAND_API_KEY`, que se registra desde la app. No hay dependencias nuevas.

# Por mi cuenta: hacer imágenes y videos fuera y subirlos (17-dic-2026)

- **En cada pestaña del corte** (Imagen, Video, Lipsync) se elige «Con la app» o «Por mi cuenta». Por mi cuenta no gasta IA ni pide la huella, y funciona sin clave de WaveSpeed.
- **1 · Llevar:** el prompt (en Imagen, con «La imagen 1 es…» de cada referencia) y «Guardar las N fotos» numeradas en el mismo orden; en Video, los segundos que pedir y la imagen de inicio; en Lipsync, el audio exacto del corte y el video del corte.
- **2 · Subir el resultado:** queda como corte-NN.png / corte-NN.mp4 / corte-NN-lipsync.mp4 en tu carpeta y en Drive, marcado «subido por ti» (y la herramienta, si la escribes). Cuenta como hecho: la imagen se anima, el video sirve para el lipsync y el reproductor lo usa.
- **Duración y proporción:** un video más largo se guarda exacto al corte (eliges desde qué segundo entra) y el entero como «-completo»; uno más corto avisa y no se estira. Si la proporción no es la del proyecto, avisa y pide confirmar.
- **Presupuesto:** en «Modelos por tarea», Imágenes, Video y Lipsync tienen «Por mi cuenta · US$ 0». Elegido ahí, esa tarea suma 0 y cada corte abre ya en Por mi cuenta (se puede cambiar en un corte suelto).
- **Toma larga:** «Por mi cuenta» en el paso 3: subes la toma en MP4 y la app la corta en sus cortes exactos, igual que la de MAGI-2.
- **Reproductor:** lo que subes ahí (y queda en Drive) también cuenta como hecho en el corte.

# Arreglo: «Claude cortó la respuesta» al proponer el videoclip (17-dic-2026)

- Con «Seguir esta composición» la propuesta trae muchos cortes y no entraba en el tope de respuesta de Claude (32 768 tokens, contando lo que piensa). El tope de Claude sube a 64 000. Solo se paga lo que escribe; Gemini y OpenAI no cambian.

# Publicación en producción del 17-dic-2026

- Lleva a producción lo fusionado en staging desde el PR 92: presupuesto de IA (PR 90), los 4 modelos de texto en Ajustes de IA (PR 93) y las referencias de videoclip por ritmo, partes 1 a 3 (PR 94, 95 y 96). Los tonos (PR 91) ya estaban en producción por el PR 92.
- No cambia la base de datos ni las variables de Cloudflare. No hay dependencias nuevas.
- Queda fuera el arreglo de las tomas largas (PR 89), que sigue abierto.

# Referencias de videoclip por ritmo, parte 3: adaptar a tu canción (17-dic-2026)

- **Tipo de sección:** cada sección de tu canción tiene un tipo fijo (intro, verso, precoro, coro, puente, instrumental o final). Lo sugiere Gemini o se deduce del nombre, y se cambia en «Ver estructura musical».
- **Primer beat:** «Medir» lo busca en tu navegador; «Escuchar con clic» suena 8 s con un clic en cada beat para comprobarlo; también se escribe a mano. Es opcional: con él los cortes caen en el beat.
- **Adaptar a tu canción** (sin IA): cada sección tuya toma la del mismo tipo en la referencia (o la más parecida, y lo dice), copia sus cortes en beats y los pasa a segundos con tu BPM; si tu sección es más larga se repite, si es más corta se corta, y el último corte se ajusta para que dure exacto (un resto de menos de 0,4 s se une al anterior).
- Una línea por corte con plano, tiempo, beats y «CANTA»; abierta deja editar plano, cámara, ángulo, posición, a quién enfoca, si canta y una nota para la IA. Se descarga en CSV y .md.
- **Seguir esta composición** (marcado por defecto): al proponer el guion, la estructura la pone la composición (mismos cortes, duraciones, plano y cámara; lipsync donde canta) y la IA escribe qué se ve con tu artista, personajes y escenarios. Si cambian las secciones, el fragmento o el BPM, avisa que está desactualizada y no se usa.

# Referencias de videoclip por ritmo, parte 2: desglose por corte (17-dic-2026)

- **Cada corte** trae ahora ángulo, posición y altura de la cámara, a quién enfoca y la transición. En videoclips también la sección de la canción (verso, coro…), si quien canta canta en ese corte y si se le ve la boca. Solo valores de las listas de la app; lo que no se distingue queda vacío.
- **Beats:** con el BPM de la canción del video (lo trae «Usar como referencia» o se escribe en «Tramo y BPM del video») la app calcula cuántos beats dura cada corte, al medio beat. No lo dice la IA.
- **Tramo:** se puede analizar solo un tramo (por ejemplo, su coro). Gemini lo mira a 10 fotogramas por segundo en vez de 4. Si Gemini cuenta los tiempos desde el inicio del tramo, la app los pasa al tiempo del video.
- **Estilo de dirección** (plegado, «Contado por la app sobre lo que vio Gemini»): cortes por minuto, duración media y mediana en segundos y en beats, en cuántos canta, y cuántos de cada plano, movimiento, ángulo y posición.
- Los cortes en que canta llevan la etiqueta «CANTA». El .md de la Biblioteca suma las columnas nuevas cuando las hay. El prompt «por fuera» pide los mismos campos.

# Referencias de videoclip por ritmo, parte 1: 3 tarjetas para decidir (17-dic-2026)

- **Pedido de Belkis:** partir de su canción, recibir 3 videoclips de ritmo parecido, elegir uno y desglosarlo corte por corte para un videoclip nuevo. Propuesta aprobada en 3 PR; este es el primero.
- **Búsqueda por BPM:** la misma búsqueda web de Gemini trae ahora, por canción, el género y el tipo de videoclip (de las listas de la app) y una frase de por qué se parece, marcada «Inferido por la IA».
- **Tarjetas:** se ven 3 y el resto («Ver 2 más») queda plegado. Cada una muestra el tempo, la diferencia con tu canción («−0.3 BPM», contando al doble o la mitad), las vistas, el género y el tipo con «coincide» o «tu proyecto: …». Ordenadas por coincidencias con tu proyecto y luego por cercanía de tempo. Sin porcentajes de parecido.
- **Por fuera:** «Buscar por fuera de la app» copia el pedido para Gemini y comprueba en YouTube la respuesta pegada.
- **Arreglo:** al reabrir un proyecto ya no se pierden las referencias contadas al doble o a la mitad del tempo.
- **Staging simulado:** la búsqueda y YouTube responden con 5 canciones de ejemplo marcadas «(simulado)».

# Modelos nuevos en Ajustes de IA (17-dic-2026)

- **Pedido de Belkis:** en Ajustes de IA no aparecían completos los modelos. Propuesta aprobada: agregar los 4 modelos de texto que los proveedores ya ofrecen y la app no mostraba.
- **Claude Fable 5.2** (`claude-fable-5-2`): US$ 8 / 40 por millón de tokens, esfuerzo de Bajo a Máximo. Fuente: platform.claude.com/docs/en/models/overview.
- **Gemini 4 Neon** (`gemini-4-neon`): US$ 3 / 15, esfuerzo de Bajo a Muy alto, recibe video y audio (sirve también para el análisis). Fuentes: aistudio.google.com/docs/models/gemini-4-neon y /docs/pricing.
- **GPT-6.2 Sol** (`gpt-6.2-sol`): US$ 2 / 10, esfuerzo de Bajo a Máximo (no acepta «Sin razonamiento»). **GPT-6.1 Terra** (`gpt-6.1-terra`): US$ 1 / 5, de Sin razonamiento a Máximo. Fuente: developers.openai.com/api/docs/pricing y /models.
- Los precios están en `compartido/precios.js`, así que Gastos IA, el presupuesto y el límite de la nube los usan. Una prueba comprueba que cada modelo de Ajustes tenga precio.

# Más tonos en «Tono (hasta 2)» (17-dic-2026)

- **Pedido de Belkis:** más opciones de tono, como algo «potente, con energía». Propuesta aprobada: 8 tonos nuevos, cada tono con su guía corta, máximo de 2 y el tono también orienta la música.
- **Tonos nuevos:** Enérgico, Intenso, Tenso, Nostálgico, Esperanzador, Sereno, Misterioso y Crudo (16 en total). Se siguen eligiendo hasta 2.
- **Guía por tono:** el guion, el videoclip y los prompts reciben, además del nombre, una línea que dice cómo se lee cada tono elegido (`TONE_GUIDES` en `src/dominio/proyecto.js`). La huella del estilo no incluye la guía, así que los prompts ya generados no se marcan como «estilo cambiado» por esta actualización.
- **Música:** el plan de sonido (narración, efectos y música por corte) recibe el tono, su guía y los sentimientos sugeridos (Enérgico → Enérgica, Tenso → Tensión y Suspenso…), y los prefiere salvo que una escena pida otro. Crudo no sugiere sentimiento.

# Presupuesto de IA antes de los prompts (15-dic-2026)

- **Pedido de Belkis:** estimar el gasto en APIs antes de empezar un video, con el modelo de cada tarea, el margen de error (2 fallos por imagen, 1 por video, 1 por lipsync), la base y aparte el total con margen, y verlo contra lo gastado de verdad. Diseño aprobado en tres pasos: sale de la propuesta sin llenar nada dos veces, va antes de los prompts y se aprueba con un botón.
- **Guion:** tarjeta «Presupuesto antes de los prompts» bajo la propuesta. Lee los cortes (segundos exactos y el mínimo que cobra cada modelo), los que llevan lipsync, el diálogo en caracteres exactos, la narración y la música. Lo que aún no se sabe se estima a la vista: narración a 15 caracteres por segundo, un efecto de 3 s por escena y unos 3000 + 1500 tokens de texto por corte.
- **Aprobación explícita:** «Aprobar presupuesto · US$ …» después de aprobar la propuesta. «Generar prompts» aparece solo cuando está aprobado. Si después cambia la propuesta, un modelo o el margen, pasa a «Cambió» y se aprueba otra vez. Lo ya generado no se toca, y los proyectos que ya tienen prompts siguen con «Ver prompts».
- **Modelos:** los mismos que usa la app al generar (imagen, video, lipsync normal o en un paso, voz de ElevenLabs o grabada, y la IA de los prompts).
- **Precios y fuentes:** cada precio con su enlace y la fecha en que se revisó (el 15-dic se revisaron los de WaveSpeed y ElevenLabs). Se pueden cambiar a mano, solo en este navegador, y se usan en el presupuesto y en Gastos IA.
- **Gastos IA:** arriba, el presupuesto aprobado contra lo gastado desde la aprobación, por tarea, con los reintentos usados frente a los previstos y el saldo de WaveSpeed y los créditos de ElevenLabs cuando la nube los puede leer. Si se pasa la base o el margen, solo avisa.
- **Lógica pura:** `src/dominio/presupuesto.js` (pruebas en `tests/unitarias/presupuesto.test.js`). La pantalla está en `src/pantallas/presupuesto.js` y la prueba e2e en `tests/e2e/presupuesto.spec.js`. En proyecto.json, `budget: { margen, aprobado, voces }`.

# Publicación en producción del 15-dic-2026 (PR 88)

- Lleva a producción lo fusionado en staging desde el PR 76: los PR 78 a 87 (Serie, lipsync en narrativos, generar dentro del corte, Narración, Final y exportar, música por corte, archivar o desechar).
- No cambia la base de datos ni las variables de Cloudflare. Hay una dependencia nueva, `mediabunny`, que sirve para exportar el video.
- Pendiente aparte: el error que pierde las tomas largas al abrir o recargar un proyecto (todavía sin arreglo aprobado) y el PR 77 (Biblioteca › Análisis).

# Archivar o desechar un proyecto (15-dic-2026)

- **Pedido de Belkis:** «no veo la forma de archivar o desechar algún video que esté en progreso». Diseño aprobado (lienzo «Archivar o desechar un proyecto»).
- **⋯ en cada proyecto** de Abrir proyecto (Drive, carpeta local y borradores del navegador): Abrir · Archivar o Recuperar · Liberar espacio en Drive (antes botón suelto) · Desechar. **Menú ≡ › Archivar o desechar** hace lo mismo con el proyecto abierto. **Elegir** marca varios para archivarlos o desecharlos juntos.
- **Archivar:** no borra nada. `estado: "archivado"` en proyecto.json (navegador, carpeta y Drive, donde esté; en Drive también en `appProperties.estado`). Pasa a «Archivados · n», plegado al final de la lista. Aviso con Deshacer.
- **Desechar:** confirmación que dice qué se quita y qué queda. Se quita de este navegador el borrador, el de los cortes y lo generado que esperaba subir (se puede descargar antes). Drive y la carpeta local se quedan con `estado: "desechado"` y la app ya no los lista. La carpeta de Drive va a la papelera (30 días) solo si se marca la casilla. Aviso con Deshacer.
- Si es el proyecto abierto, la app pasa a un proyecto nuevo y muestra Abrir proyecto.
- **Lógica pura:** `src/dominio/estado-proyecto.js` (pruebas en `tests/unitarias/estado-proyecto.test.js`); e2e en `tests/e2e/archivar.spec.js`.

# Música de fondo continua o por corte, con sentimientos; efectos por corte (15-dic-2026)

- **Pedido de Belkis:** la música de fondo puede ser continua o por corte, algunos cortes con o sin música, y cambia de sentimiento (triste, alegre, nostálgica, enérgica, suspenso…). Los efectos siempre son por corte, con o sin. Diseño aprobado (lienzo de la serie, pantallas 12a a 12c).
- **Audio › Música de fondo:** Sin música · Continua · Por corte (`audio.plan.musicMode`; los proyectos de antes quedan en Continua).
  - **Continua:** una pieza de todo el video. Los cortes tocados se callan (`audio.plan.silent`): ahí se apaga con fundido y vuelve donde iba. El sentimiento cambia por tramos desde el corte elegido (`audio.plan.moods`) y va en el prompt con su minuto.
  - **Por corte:** cada corte elige Música nueva, Sigue la anterior o Sin música (`cuts[].music`). Los cortes seguidos que comparten música son una pieza del largo exacto (`music:<corte>`, archivo `musica-cortes-01-02`), con su sentimiento y su prompt.
  - 10 sentimientos (`src/dominio/musica.js`). La IA del audio propone el reparto, los sentimientos y los prompts; todo se cambia a mano.
- **Efectos:** botón «Sin efecto» por corte (con deshacer). Un corte sin texto de efecto no suena en la línea de tiempo aunque el archivo exista.
- **Línea de tiempo y Final:** la capa Música se arma desde el proyecto (tramos de la continua o piezas por corte). Si cambian el modo, los cortes callados o las piezas, se vuelve a armar.
- Pruebas: `tests/unitarias/musica-fondo.test.js` y `tests/e2e/musica.spec.js`. Staging simulado devuelve música de ejemplo por corte.

# Final: ver el resultado y exportar (15-dic-2026)

- **Pedido de Belkis:** «al terminar de generar el video debería llevarme a una pantalla para ver el resultado y exportar». Diseño aprobado (lienzo de la serie, pantallas 11a a 11d).
- **Zona Final** (última abajo, ▷): vista previa (el reproductor de capas dentro de la página, `reproductor.html?vista=final`), chips de estado, lo que falta o cambió en una línea, «Ajustar en la línea de tiempo», «Última exportación» y un solo botón Exportar. Cuando queda listo lo último (todos los cortes con imagen y video usados, y la narración si el video la lleva), la app lleva sola a Final. Si faltan cortes, igual se abre y se puede «Exportar igual» (lo que falta sale en negro).
- **Exportar** (hoja desde abajo): video MP4 720p o 1080p en el formato del proyecto, con la imagen o el video de cada corte (la parte elegida), voces, narración, efectos y música como quedaron en la línea de tiempo (volúmenes, fundidos, bajar con voz, capas silenciadas). Opcional: audio mezclado WAV, pistas separadas WAV, subtítulos SRT y línea de tiempo XML (Final Cut 7, la abren DaVinci Resolve y Premiere).
- **Cómo:** se arma en el navegador, sin IA ni Worker, con WebCodecs y Mediabunny (`src/proveedores/motor-video.js`, armado aparte en `dist/exportar.js` y cargado solo al exportar). Sin WebCodecs se graba reproduciendo (MediaRecorder). Si el navegador no codifica AAC, el sonido va en Opus y se avisa. Se guarda en la carpeta del proyecto (`Final/`) y en Drive (carpeta Final); si no hay ninguna, se descarga. `project.final` guarda las opciones y la firma de la última exportación para avisar «Cambió el corte N desde la exportación».
- **Lógica pura:** `src/dominio/exportar.js` (pruebas en `tests/unitarias/exportar.test.js`); pruebas e2e en `tests/e2e/final.spec.js` y `reproductor.spec.js`.

# Narración por corte o continua, y Audio solo si aplica (15-dic-2026)

- **Pedido de Belkis:** «el último paso es el audio, pero esto es si aplica… podría haber narración aparte u omnipresente». Diseño aprobado (lienzo de la serie, pantallas 10a a 10e).
- **Elegir la narración:** en Idea › Proyecto y arriba del paso Audio: Sin narración · Por corte · Continua. Se guarda en `audio.narration`; los proyectos de antes son «Por corte».
- **Sin narración:** el paso Audio queda apagado con «opcional» (efectos y música si los quieres) y no cuenta en «Paso N de M».
- **Continua (voz en off):** párrafos sobre todo el video (`audio.voiceover.es/en`, `{id, text, at}`). La IA los escribe sin pisar a quien habla en cuadro, o se juntan desde la narración por corte. Cada párrafo «entra en el corte N» (o en un segundo exacto). Una barra dice si cabe y una tira muestra los cortes (ámbar donde alguien habla) y los párrafos. Si un párrafo se pisa con un diálogo o un lipsync, «Partir antes del corte N» deja lo que alcanza y pasa el resto después. Audio por párrafo `vo:<idioma>:<id>`: ElevenLabs, grabarse con el teleprompter de líneas o subir un archivo.
- **Al cambiar de tipo no se borra nada:** de por corte a continua se juntan los textos; de continua a por corte se reparten solo en los cortes sin texto.
- **Reproductor:** cada párrafo es un bloque libre de la capa Narración («A su lugar» lo devuelve a su segundo).
- **Lógica pura:** `src/dominio/voz-en-off.js` (14 pruebas en `tests/unitarias/voz-en-off.test.js`). Staging simulado responde la voz en off (`worker/dominio/simulado.js`).

# Se genera dentro del corte, sin ventana aparte (15-dic-2026)

- **Pedido de Belkis:** quitar la ventana de generar imagen o video. Diseño aprobado (lienzo «Generar sin ventana», pantallas 6 a 9).
- **Pantalla del corte:** en las pestañas Imagen, Video y Lipsync va la vista previa, lo que falta, las secciones plegadas (Referencias, Prompt, Qué debe coincidir, Modelo, Guardar en) y la barra Copiar · Usado · Generar con su precio. «Siguiente: animar» cambia la pestaña del corte. El botón ▷ del corte abre ese corte en el reproductor.
- **Cómo:** `#media-dialog` se abre sin modal dentro de `#cut-screen` (`embedMedia` en `src/app.js`; la pantalla lo pide con `api.generar`). `openMedia` ahora lleva a la pantalla del corte, así los atajos (Abrir el corte, Tomas largas, la línea de cortes, crear el look) siguen funcionando.
- **Mientras genera:** puedes ir a otro corte o a otra zona; lo que se genera sigue y se guarda. La fila del corte muestra un aro girando, y al volver el botón espera y luego aparece el resultado (`mediaBusy`).

# La huella para gastos grandes vale 10 minutos (15-dic-2026)

- **Pedido de Belkis:** que la huella no se pida en cada video y que, cuando haga falta, se pida directo.
- **Nube:** un gasto de más de US$ 2 sigue pidiendo una huella de este dispositivo, pero esa huella ahora vale 10 minutos para todos los gastos grandes de ese rato (antes servía para un solo gasto y duraba 5 minutos). Cada gasto grande sigue quedando en el Historial. Las acciones de seguridad (Llaves de gasto, Claves de servicios) no cambian: huella de hace menos de 5 minutos y una por acción. Si se hace una de ellas, la ventana de 10 minutos termina (`worker/dominio/llaves.js` `FIRMA_GASTO`).
- **App:** si este dispositivo ya tiene su llave, se pide la huella directo, sin la ventana «Confirma este gasto». La ventana solo sale si el navegador no dejó pedirla así, o si falta crear la llave, está pendiente o la quitaron.

# Reproductor con línea de tiempo por capas (15-dic-2026)

- **Para qué:** en un narrativo se ven y se oyen juntas todas las capas: la imagen o el video de cada corte, las voces del lipsync, la narración, los efectos y la música de fondo. Diseño aprobado por Belkis (lienzo de la serie, pantallas 8a a 8d), tras revisar cómo lo hacen CapCut, Premiere móvil y YouTube Create.
- **Distribución:** la vista arriba; una fila con el tiempo, ▶, deshacer y zoom; la línea con el cabezal fijo al centro; abajo una barra de herramientas que cambia según lo que eliges. Sin leyenda ni texto fijo: el detalle del corte es una hoja que se abre con «Corte» (en la PC queda a la derecha). Pellizcar acerca o aleja.
- **Capas:** las voces (líneas en su hueco, igual que el audio del lipsync) y la narración de un corte con lipsync van con candado, pegadas a su corte. La narración y los efectos se mueven libres (se pegan a los bordes de corte y al cabezal) y vuelven «A su corte». Cada capa se silencia desde su ícono.
- **Música:** se estira con sus asas sobre un corte, varios o todo el video; «Dividir» en el cabezal, «Fundido» (0 / 0,5 / 1 / 2 s), volumen, «Baja con voz», «Cambiar» por un audio tuyo (va a la carpeta del proyecto en Drive) y «Otra». Deshacer y rehacer.
- **Fluidez:** todo el sonido se decodifica antes de reproducir y suena agendado con el reloj de Web Audio (exacto a la muestra); ▶ espera a que esté listo. Se precarga todo el video, no solo los 2 cortes siguientes.
- **Caché:** lo que se trae de Drive (imágenes, videos y audios) queda guardado en el dispositivo (IndexedDB `contraplano-player-cache`, hasta 1,5 GB, se sueltan primero los menos usados) y la próxima vez abre al momento. En ⋯ se ve cuánto ocupa.
- Lo elegido se guarda aparte en `reproductor.json` (`audio`: music, moves, vol, mute); no cambia el proyecto. Ejemplo: `reproductor.html?demo=narrativo`. Pruebas: `tests/e2e/reproductor.spec.js`.

# Análisis de video en la Biblioteca (15-dic-2026)

- **Para qué:** un análisis de un video de referencia (por ejemplo, uno de terror) se guarda y se reutiliza en otro proyecto del mismo tipo sin pagar otra vez. Diseño aprobado por Belkis; eligió guardar siempre.
- **Se guarda solo:** cada análisis hecho en la app, pegado por fuera o tabla pegada va a Drive, en Contraplano › Análisis de video, como JSON y como .md legible. El video nunca: solo su enlace. Sin Drive queda en el dispositivo y sube al conectarlo. Una referencia de un proyecto anterior se guarda al abrirlo.
- **Pestaña «Análisis»** en la Biblioteca: Narrativos / Musicales (y «Sin clasificar» si hay), filtros por género y formato, buscador. Ficha con tipo, género y formato (la IA sugiere y se dice), etiquetas, notas, «usado en», ritmo medido, y las partes plegadas con su marca: visto, oído, medido por la app, inferido por la IA, aproximado. Copiar, Descargar .md y Quitar (a la papelera de Drive).
- **Análisis más rico:** además de cortes y guía, Gemini devuelve escenas, arco, paleta y luz, sonido y transcripción por líneas, recursos que funcionan y una sugerencia de título, tipo, género y formato. «No se distingue» cuando no se ve; lo vacío no se completa solo (`src/dominio/analisis.js`).
- **Paso Referencia:** sugiere primero los del mismo tipo y género (el del artista o una palabra del relato, como «terror»); solo sugiere. «Qué tomar» (partes), tramo, y sumar otro análisis para tomar una parte (por ejemplo, su paleta). Si pegas un enlace ya analizado: «Usar el guardado» o «Analizar otra vez». Al guion va solo lo elegido, con lo inferido nombrado como inferido.
- **Por fuera:** «Hacerlo por fuera» copia el mismo prompt con la forma exacta de la respuesta; se pega lo que responde Gemini (aunque traiga texto alrededor) y se guarda marcado «Hecho por fuera». «Usar un análisis que ya tengo» también lee ese JSON.
- **Staging:** la IA simulada devuelve un análisis completo. Pruebas: `tests/unitarias/analisis.test.js`, `tests/e2e/analisis.spec.js` (Drive en memoria) y una más en `tests/simulado/flujo.spec.js`.

# Llave del dispositivo para gastar (14-dic-2026)

- **Para qué:** quien robe la contraseña o la sesión no puede gastar en IA. Cada dispositivo se activa una vez con la huella o la cara (llave de acceso, WebAuthn) y puede gastar 30 días sin pedir nada. Aprobado por Belkis con las 5 opciones recomendadas.
- **Cómo:** el primer gasto en un dispositivo abre «Activa este dispositivo para gastar»; después el pedido sigue solo. Al vencer, un toque de huella lo renueva. Una operación de más de US$ 2 (por ejemplo, un video de 15 s o un lipsync largo) pide la huella en ese momento. El punto junto a la inicial es verde si el dispositivo puede gastar. En Tu cuenta › Este dispositivo se ve hasta cuándo.
- **Aprobación:** el primer dispositivo de la administración queda activo al instante; cualquier otro (también los de personas invitadas) espera que la administración lo apruebe.
- **Administración › Llaves de gasto:** aprobar, renovar 30 días (queda activa sin otra huella de esa persona), quitar (el siguiente gasto desde ese equipo ya falla), quitar todas las de una persona y «Bloquear todo el gasto» (queda solo el dispositivo desde el que se toca). Cada cambio pide la huella de quien administra y queda en el Historial de seguridad.
- **En la nube:** la protección está en el Worker (`worker/casos/llaves.js`), no en la pantalla. Permiso en la cookie `cp_gasto` (HttpOnly), atado a la llave y a la sesión. La nube estima el costo antes de llamar (modelo, resolución y segundos; la app declara el de lipsync). Lo que no gasta (ver, editar, copiar prompts, subir fotos de referencia, Drive) no pide nada.
- **Administración › Claves de servicios:** las claves de Gemini, Claude, OpenAI, WaveSpeed, ElevenLabs, YouTube y GetSongBPM se registran, reemplazan o borran desde la app, sin entrar a Cloudflare (pedido de Belkis: registrar claves vencidas y borrar claves por seguridad). La nube prueba cada clave con una llamada que no cuesta y solo la guarda si el servicio la acepta. Se guarda cifrada con `TOKEN_KEY`, nunca vuelve al navegador (solo sus últimos 4 caracteres) y reemplaza a la de Cloudflare al instante. «Borrar» apaga el servicio aunque Cloudflare tenga otra; «Usar la de Cloudflare» la recupera. «Revisar todas» marca cuáles funcionan, cuáles están rechazadas o vencidas y cuáles no tienen saldo; también se marca sola si un servicio rechaza la clave. Registrar, borrar o cambiar pide la huella de quien administra y queda en el Historial de seguridad.
- **Variables:** `LLAVE_GASTO="no"` la apaga. `LLAVE_ADMIN_LIBRE="si"` (solo para recuperarse si la administración pierde todos sus dispositivos) deja que la administración active un dispositivo sin aprobación; se quita después.

# Rama del rediseño: al día con producción (14-dic-2026)

- Trae a la rama del refactor todo lo de producción hasta el PR 74 (ropa del look, cara en planos abiertos, línea de cortes, lipsync exacto, liberar espacio, reproductor, videos exactos y tomas largas).
- `recorte-mp4.js` pasa a `src/` y se importa; `reproductor.html` pasa a `public/` y lee los datos de la cuenta que lo abre (la app le pasa la cuenta en la dirección); las tomas largas quedan dentro de `src/app.js` porque usan sus funciones por nombre. `scripts/dividir-index.py` hace todo esto solo la próxima vez.
- Pruebas nuevas (`tests/e2e/piezas.spec.js`): la ventana del corte, las tomas largas, el recorte de MP4 y «Ver video» siguen abriendo. La prueba del recorrido acepta la segunda llamada que corrige la ropa del look (PR 60).

# Tomas largas: varios cortes en un solo video de MAGI-2 (14-dic-2026)

- **Para qué:** MAGI-2 cobra por segundo y pide 4 s como mínimo. Una toma junta cortes del mismo lugar, personaje y look en un solo video de 4 a 30 s, con un plano por corte y cortes secos entre planos. Se paga una vez por los segundos de la toma y se crea una sola imagen de inicio. Los cortes no tienen que ser seguidos (como cuando se filman juntas todas las escenas de un lugar).
- **Dónde:** en Prompts, el botón «Tomas largas» (aparece cuando hay cortes para juntar). La app propone tomas por lugar, personas y look, hasta 30 s y 6 planos, y dice cuánto cuesta cada una frente a animar los cortes por separado. Arriba van las que ahorran segundos; en «Otras tomas posibles» las que no ahorran (cortes de 4 s o más), pero usan una sola imagen. Tú eliges «Usar esta toma», quitas o agregas cortes, o la separas. Cada corte de una toma lo dice en su prompt de video.
- **Prompt de la toma:** uno solo, con los segundos de cada corte seco y un plano por corte («Shot 2, 4.5–11 s: …»), armado con los prompts de imagen y video de cada corte, y que pide mantener caras, cabello, aretes y ropa. Se puede editar o copiar. Si después cambian los cortes o sus tiempos, la app no deja animar hasta rehacerlo o revisarlo.
- **Imagen de inicio:** la del primer corte, creada como siempre con sus referencias (la toma no anima sin ella). Opción de prueba: «una imagen por plano», con MAGI-2 con referencias, para comparar (no empieza exacto en ninguna imagen).
- **Márgenes:** entre planos queda al menos 0,3 s a cada lado, porque MAGI-2 no corta justo en el segundo pedido. Lo que sobra al redondear la toma a segundos enteros agranda los márgenes.
- **Cortes exactos:** al terminar, la app busca dónde cambia cada plano (cerca del segundo pedido) y guarda de cada plano el tramo exacto de su corte como `corte-NN.mp4`, además de la toma entera como `toma-03-05-07.mp4`. Si no encuentra un cambio claro, corta en el segundo pedido y avisa qué cortes revisar. También avisa si MAGI-2 hizo un cambio de plano de más.
- **Sin cuadros de otro plano:** los cortes que empiezan a mitad de la toma se vuelven a codificar solo en ese tramo (en el navegador, con buena calidad), para que empiecen con su propio cuadro y ningún editor muestre el plano anterior. Si el navegador no puede, se recortan como siempre y el aviso lo dice.
- **Lipsync de la toma:** se envía la toma entera con la voz de cada corte en el segundo exacto donde quedó su plano (y en los márgenes, la voz de alrededor). Se puede escuchar antes. Se guardan `corte-NN-lipsync.mp4` de los cortes con lipsync, la toma con lipsync y la voz de la toma (`toma-…-voz.wav`), para poder hacerlo también por fuera. Kling Lipsync no aparece en tomas de más de 10 s.
- **Guardado:** en la carpeta y en Drive. En el teléfono todo va a Drive, sin descargas (cada corte tiene su botón «Descargar»). El gasto se anota una sola vez. Si recargas mientras anima, la app recupera la toma y la corte al volver.
- **Reproductor:** muestra el corte exacto. La toma entera aparece en «Se ve» para elegir otra parte, y empieza en el segundo de ese corte dentro de la toma.
- Si no armas tomas, todo funciona como antes.

# Cada video se guarda exacto al corte, y lo generado se recupera si recargas (14-dic-2026)

- **Videos exactos:** al guardar un video, un lipsync o un video con lipsync, la app lo recorta al tramo exacto de su corte, sin volver a codificarlo (no pierde calidad y tarda menos de un segundo). Ese es el `corte-NN.mp4` o `corte-NN-lipsync.mp4` de siempre.
- **El original no se pierde:** si el modelo entregó más (por ejemplo 4 s para un corte de 2,5 s), el video entero se guarda también como `corte-NN-completo.mp4` o `corte-NN-lipsync-completo.mp4`, en tu carpeta y en Drive. En el teléfono, el completo va solo a Drive (y se descarga únicamente si no se pudo copiar), porque dos descargas seguidas hacen que el navegador pregunte si permite descargar varios archivos.
- **Lipsync alargado a mano:** el audio que se envía puede empezar antes o terminar después del corte para que la boca tenga contexto, pero el video se guarda igual exacto al corte. «Tramo de la voz» y la ventana del corte lo dicen.
- **Segundos del video:** por defecto se piden los segundos del corte redondeados hacia arriba (antes se redondeaba al más cercano y podía quedar corto). Si eliges menos, avisa que el video quedará corto.
- **Si no se puede recortar** (un formato raro, por ejemplo un video fragmentado), se guarda el original como antes y el aviso lo dice.
- **Reproductor:** muestra el exacto. El «-completo» aparece en «Se ve» para elegir otra parte del video.
- **Recargar mientras genera:** si hay una imagen, un video o un lipsync en curso, el navegador pregunta antes de recargar o cerrar la página. Si recargas igual, al volver a abrir el proyecto la app espera a que WaveSpeed termine, lo descarga y lo guarda como si nada (en tu carpeta si tiene permiso, si no en Descargas y Drive), y anota el gasto una sola vez. Lo que lleva más de 7 días sin recuperarse se descarta; si WaveSpeed dice que ya no existe, avisa.
- Si la espera de WaveSpeed vence o se corta la conexión, la app sigue intentando recuperarlo sola, en vez de darlo por perdido.

# Reproductor: volver al inicio y cambio de corte sin trabarse (14-dic-2026)

- **Volver al inicio:** botón nuevo a la izquierda de «Corte anterior», también en la vista grande. Si está sonando, sigue sonando desde el principio. En la línea de tiempo, las teclas Inicio y Fin hacen lo mismo con el teclado.
- **El cambio de corte ya no se traba:** mientras se ve un corte, el video del corte siguiente queda cargado y listo en su primer cuadro, sin verse. Al llegar el cambio aparece al instante y empieza a correr justo antes, para ir a tiempo con la canción.
- **El video sigue a la canción sin saltos:** si se atrasa o se adelanta un poco, acelera o frena levemente hasta alcanzarla. Antes saltaba de golpe, y en el teléfono cada salto lo trababa. Solo salta si se fue más de medio segundo.
- Si un video termina de cargar con el reproductor en pausa, ya queda en el cuadro correcto. Antes empezaba desde su segundo 0 al darle ▶ y tenía que saltar.
- Los videos de los cortes siguientes se traen de Drive apenas termina el anterior, sin esperar a darle ▶.

# El lipsync dura lo mismo que el corte (14-dic-2026)

- **Antes**, si el corte terminaba en medio de una frase, la app alargaba sola el audio del lipsync hasta la pausa (hasta 1,2 s antes y 3 s después), y el video con lipsync salía más largo que el corte.
- **Ahora el audio es exacto al corte**: el video con lipsync dura lo mismo que el corte y empieza en su primer segundo. «Tramo de la voz» lo dice («Exacto al corte…») y avisa si la frase sigue antes o después («Ojo: la frase termina 1.6 s después del corte…»).
- **Alargar es opcional:** «Alargar hasta la pausa (+N s)» pone ese ajuste a mano y dice cuánto más durará el video. «Volver al tramo exacto del corte» lo quita. Los ajustes a mano que ya tenías se respetan.
- La línea de cortes ya no dice que el audio se alarga; dice que el lipsync sale exacto y que, para terminar la frase, se mueve el borde con «A la pausa».
- Los lipsync ya generados no cambian: para que queden exactos, hay que volver a hacerlos.

# Liberar espacio en Google Drive, a mano, por proyecto (14-dic-2026)

- **En «Abrir proyecto»**, cada proyecto de Drive tiene el botón **Liberar espacio**. Nada se borra solo: tú decides cuándo.
- **Qué quita:** solo los archivos de los cortes de ese proyecto en su carpeta de Drive. Son las imágenes, los videos, los lipsync, el audio del corte (`corte-NN-voz.wav`) y lo subido en el reproductor. Antes de tocar nada, dice cuántos son, cuántos MB pesan y de qué tipo, y deja ver la lista.
- **Qué se queda:** el proyecto (cortes, prompts e historial), los personajes y escenarios con sus fotos, la canción, la voz, la narración y las bibliotecas de canciones y de personajes y escenarios. Las copias en tu carpeta o en Descargas no se tocan.
- **Antes de confirmar:** **Descargar los N archivos** los baja uno por uno a Descargas, con el nombre del proyecto delante. **Abrir la carpeta en Drive** sirve para hacerlo por fuera.
- **Van a la papelera de Drive:** se pueden recuperar durante 30 días. Google avisa que en la papelera siguen ocupando espacio, así que la ventana explica cómo vaciarla y trae **Abrir la papelera de Drive**. Si alguno no se puede mover, lo nombra y ofrece **Intentar otra vez**.
- Las copias que esperaban subirse a Drive desde este navegador se cancelan, para que no lo vuelvan a llenar. Van incluidas en «Descargar».
- **Reproductor:** si un archivo ya no está en Drive, lo dice y sugiere subirlo desde tu carpeta o desde Descargas.

# Los cambios sin aplicar de la línea de cortes ya no se pierden (14-dic-2026)

- **Se guardan en este equipo.** Lo que cambias en «Cortes de audio» y todavía no aplicaste sigue ahí aunque la página se recargue. En el teléfono la página se recarga sola al cambiar de app o abrir otra pestaña. Se borra al aplicar o descartar.
- **Al cerrar la línea con cambios sin aplicar** (con la ✕, Esc o Atrás del teléfono) primero aparece el resumen «Antes de aplicar», con «Aplicar los cambios» y un aviso. Si cierras otra vez, se cierra y los cambios quedan guardados sin aplicar. Con «Abrir el corte» pasa igual.
- **La ventana del corte avisa** si en la línea cambiaste ese corte sin aplicarlo («lo que generes aquí usa los tiempos de antes»), arriba, junto a animar y en el lipsync. El aviso trae **Revisar y aplicar**.
- **Arreglo:** al cerrar la ventana del corte, el video o el audio que estaba sonando se detiene.

# Arreglo: la nota de la ventana del corte decía que lo generado solo se ve con la ventana abierta (14-dic-2026)

- Ya no era cierto. Ahora dice que cada archivo se guarda en tu carpeta (o se descarga) y se copia en Google Drive, que los videos se ven con ▷ «Ver video» y que la última imagen de cada corte queda en este navegador. Si Drive no está configurado, no lo menciona.

# Reproductor del video: la canción con cada corte en su lugar (14-dic-2026)

- **Botón ▷ «Ver video» arriba, en todos los pasos, y en la ventana de cada corte** (junto a cerrar). Abre `reproductor.html` en otra pestaña (archivo aparte, no suma líneas a la app). Desde la ventana de un corte, empieza en ese corte.
- **Cada corte se ve según su estado:** sin generar, pantalla negra con la descripción (plano, cámara y acción); imagen, fija durante su tiempo; video, hasta el final del corte (si el video es más corto, se queda en su último cuadro y lo dice). Para cada corte se puede elegir qué versión se ve (lipsync, video, imagen o nada) o subir un archivo propio.
- **Elegir la parte del video:** si el video dura más que el corte, «Elegir la parte del video» muestra sus cuadros bajo un marco del largo del corte. Se arrastra con el dedo (o −0,1 / +0,1 s, Inicio, Final); el largo del corte no cambia.
- **Lipsync:** cuando el video tiene sincronía de boca, por defecto empieza donde la voz coincide con la canción. Si se mueve, avisa «La boca no coincide» con **Volver a la sincronía**. Esto se sabe en los lipsync hechos desde ahora (la app guarda la duración del video y en qué segundo empieza el corte); en los de antes lo dice.
- **Carga liviana:** trae solo el corte que se ve y los dos siguientes, de la carpeta del proyecto, de lo último generado en este equipo o de Google Drive (donde ya se copian todas las imágenes y videos). La canción se trae de Drive una vez y queda en este equipo; si no está, pide elegirla.
- **Lo que se elige se guarda aparte del proyecto:** en este equipo y en `reproductor.json` dentro de la carpeta del proyecto en Drive. Los archivos subidos van a esa carpeta como `corte-NN-subido-….ext`.
- **Línea de tiempo** con la línea blanca fija al centro, forma de onda, secciones y cortes por color; acercar y alejar. **Copiar tramos** copia la lista para el editor.
- En proyectos narrativos todavía no suena la narración: los cortes se ven con su tiempo, sin sonido.

# Lista «Antes de generar»: todo lo que piden los cortes y todavía no existe (14-dic-2026)

- **Arriba de las fichas, en Referencias (paso 04)**, una lista compacta junta lo que falta resolver en todos los cortes, con cuántas cosas quedan («3 por resolver»). Cada cosa es una fila de una línea con su etiqueta, lo que es y los cortes que la piden. Al tocar la fila aparecen sus botones. Nada se crea ni se cobra hasta tocar uno.
- **Ropa:** el prompt pide otra ropa que el look («vestido gris» cuando el look es top y leggings). Puedes poner otro look de la ficha que ya tenga esa ropa, usar la ropa del look en esos prompts (con la IA de prompts) o crear el look que pide el prompt (abre la ventana del corte con el formulario). Los prompts que no dicen la ropa del look están en otra fila, con **Poner la ropa del look en esos N prompts**.
- **Fotos que faltan:** cara de un personaje, cuerpo entero de un look que usan los cortes, vista general de un escenario. Se crean con su precio, desde la ficha o, si un corte con ese look ya tiene imagen, **desde la imagen del corte**. La foto nueva aparece en la misma fila con **Usar** y **Repetir**. Con dos o más, **Crear las N fotos que faltan**. También puedes subir una foto tuya.
- **Cortes sin look elegido:** un botón por cada look del personaje.
- **Fichas que no dicen qué prenda es** («Top o vestido gris…»): **Leer la ropa de la foto** o escribirla en la ficha.
- **Lugares sin ficha:** el corte pide un lugar que no es ningún escenario. Puedes crear el escenario con ese texto como descripción, o usar uno que ya existe.
- **Personajes sin ficha:** lleva a Revisar referencias.
- Lo que resuelves queda abajo en una línea verde (las últimas 3). Reemplaza los avisos sueltos de antes (foto de cara, cortes sin look, personajes sin ficha y «Crear las fotos que faltan»).

# Arreglo: la ficha decía «✓ Lista» aunque a un look le faltara su foto (14-dic-2026)

- La etiqueta del personaje solo revisaba la foto de la cara. Ahora, si un look que llevan los cortes no tiene foto de cuerpo entero, dice **«Falta foto de «Vestido gris»»** (o «Faltan N fotos de looks»).
- En el hueco de esa foto se dice qué cortes llevan el look y cómo crearla: en «Crear la ficha con IA», desde la imagen de un corte que ya tenga esa ropa, o subiendo una foto propia.
- Un look que ningún corte usa puede seguir sin foto: no cambia la etiqueta.

# Arreglo: «Poner la ropa del look en ese prompt» no hacía nada en algunos cortes (13-dic-2026)

- **Causa:** en planos cerrados o de detalle (el celular, las manos) la IA de los prompts devolvía el prompt sin la ropa. El aviso quedaba igual y solo salía un mensaje que se iba en segundos, así que parecía que el botón no hacía nada.
- **Ahora, si la IA no pone la ropa, la app la agrega** al final del prompt (antes de la relación de aspecto) con el texto de la ficha del look, y la marca como vestuario del personaje. Vale para el botón de la lista, para el arreglo automático al escribir los prompts y para «Agregar la ropa del look al prompt» en la ventana del corte. Si la IA sí la pone, no se agrega nada más.
- **Queda un mensaje fijo bajo la lista** que dice en qué cortes la puso la IA y en cuáles la agregó la app con la ficha.
- **A la IA se le pide con más claridad:** el nombre de cada prenda del look (las palabras que busca la revisión) y que la nombre también en planos de detalle, aunque solo asome en el encuadre.
- **La revisión reconoce prendas con adjetivos compuestos:** «spaghetti-strap top», «V-neck top», «cowl-neck top» (antes el «top» no contaba).

# Los prompts de video se ponen al día solos cuando cambian los tiempos (13-dic-2026)

- **Al aplicar cambios en la línea de cortes** (duración, puntos, lipsync sí/no o volver a tiempos anteriores), los prompts de video escritos por la IA que quedaron de otros tiempos o de otro lipsync se reescriben solos con la IA de prompts, todos en un pedido. Cambia solo lo que depende de la duración, del tramo y del lipsync; personajes, vestuario, escenario, cámara, luz y estilo quedan igual. Los prompts armados por la app ya se rehacían solos.
- **Bloquea mientras no estén al día:** un prompt de video marcado «Cambió» no se copia, no se marca como usado y el corte no se anima (tampoco en un paso con lipsync) hasta actualizarlo.
- **Si la IA falla o no hay clave:** el aviso lo dice y ofrece **Actualizar con IA** (solo ese corte), **Actualizar los N prompts con IA** arriba de la lista del paso 04, o **Está bien así**, que deja el prompt tal cual para los tiempos de ahora.
- Cada prompt guarda con qué lipsync se escribió, así que también se detecta cuando solo cambia el lipsync.

# La ropa del look siempre en el prompt, y nada de ropa inventada (13-dic-2026)

- **El prompt de imagen siempre dice la ropa del look**, aunque vaya su foto adjunta. El escritor de prompts ahora la escribe completa (prenda, color, tela y accesorios). Los prompts que no la dicen se arreglan solos al escribirlos; si eso falla, el paso 04 muestra **Poner la ropa del look en esos N prompts**.
- **En la ventana del corte**, si el prompt no dice la ropa, avisa y ofrece **Agregar la ropa del look al prompt** (o escribirla tú con «Ajustar el prompt»). Si el guion del corte pide otra prenda que el look (por ejemplo, un vestido gris cuando el look es top y leggings), pregunta: **Usar la ropa del look** o **Crear el look que pide el guion**. Solo ofrece otro look de la ficha si coincide la prenda y el color.
- **Ficha que duda** («Top o vestido gris…»): avisa que no se puede comprobar la ropa y ofrece leerla de la foto. La lectura con IA ya no escribe «X o Y».
- **Más prendas reconocidas:** chaquetas, casacas, abrigos, gabardinas, chalecos, cárdigan, delantal, vaqueros, chándal, bermudas y otras ya cuentan como ropa del look (antes una chaqueta en el prompt no se comparaba).
- **Ya no existe «Generar igual»:** la imagen se genera cuando la ropa del prompt es la del look.
- **La foto que falta siempre se crea antes** (cuerpo entero de un look o vista del lugar) y te la muestro para que la apruebes; ya no hay casilla para saltarlo. «Cancelar» no genera la imagen. Si prefieres una foto tuya, la subes en «Revisar referencias del corte».
- **Look sacado de una imagen ya generada** («Guardar esta ropa como look», o **Crear la foto del look con esta ropa** cuando el look no tiene foto): la imagen del corte ya no se guarda tal cual (traía el sofá, la pose y el fondo a los demás cortes). Se crea con la cara de la ficha y esa ropa una foto de cuerpo entero, de pie y con fondo neutro, y te la muestro para aprobarla. El corte no se vuelve a generar.
- **Arreglo:** si la ventana de un corte se cerraba y se abría otra enseguida, el aviso de cierre llegaba tarde y borraba la ventana nueva (la imagen ya generada o las fotos cargadas desaparecían). Ya no pasa.
- **Rehacer el cuerpo entero de un look que ya tiene foto** (ficha › «Crear la ficha con IA»): por defecto copia la ropa de la foto actual, sin su lugar ni su pose (casilla **Copiar la ropa de la foto actual del look**). Sirve para limpiar un look que se guardó con una imagen de escena.

# Arreglo: «Reescribir solo este prompt con IA» fallaba con Claude (13-dic-2026)

- Con Claude como IA de los prompts, «Reescribir solo este prompt con IA» (aviso «Cambió» del prompt de video) daba el error «output_config.format.schema: For 'object' type, 'additionalProperties' must be explicitly set to false». El esquema de esa respuesta no lo decía; ya lo dice.
- Además, antes de enviar cualquier pedido a Claude u OpenAI, la app cierra todos los objetos del esquema (additionalProperties: false), para que este error no vuelva a salir en otra función.

# Cortes de audio como en un editor de video, y lipsync sí/no en cada corte (13-dic-2026)

La barra de cortes se reemplaza por una línea de tiempo pensada primero para el teléfono (como el prototipo aprobado). Se abre con **Editar cortes y lipsync** en los pasos 03 y 04, o con **Ajustar en la barra de cortes** desde la ventana de un corte.

- **Moverte:** desliza la línea con el dedo (en el computador, arrástrala o usa la rueda). La línea blanca del centro marca dónde estás; con ▶ suena desde ahí la voz aislada o la canción (botón **Voz / Canción**). Para acercar, la lupa o pellizcar con dos dedos (Ctrl + rueda en el computador).
- **Filas:** regla de tiempo, secciones (el nombre queda pegado a la izquierda), la voz aislada (en ámbar bajo los cortes con lipsync) y los cortes, con su duración y los íconos de lipsync, fijo y video ya generado.
- **Toca un corte** y aparecen dos manijas: el **borde derecho** lo alarga o acorta y los siguientes se corren hasta el próximo corte fijo (el último, o el que está antes del fijo, absorbe la diferencia); el **borde izquierdo** mueve solo el punto con el corte anterior. Mientras arrastras, una etiqueta dice la duración nueva.
- **Imán:** al arrastrar, el borde se pega a las pausas de la voz y a la línea blanca, con una vibración. Se puede apagar.
- **Botones del corte:** Duración (− / + de 0,1 s, mantén apretado para seguir, o escribe los segundos), **Lipsync: sí / no**, **Fijar / Soltar**, **Escuchar**, **Empieza aquí**, **Termina aquí** (escuchas, paras donde quieres y tocas), **A la pausa**, **Con los vecinos** y **Abrir el corte**.
- **Lipsync sí/no lo decides tú** en cualquier corte y en cualquier momento, también después de aprobar y aunque el análisis no haya detectado voz ahí (lo avisa). En el paso 03, antes de aprobar, la casilla de lipsync sale en todos los cortes del videoclip. La elección queda guardada como hecha a mano: al abrir el proyecto otra vez ya no se quita.
- **Rojo y ámbar:** en rojo, los puntos que parten una frase en un corte con lipsync; en ámbar, los que la parten en un corte sin lipsync. **Arreglar N rojos** lleva cada rojo a la pausa más cercana (solo cambia el corte vecino) y dice cuáles no pudo mover.
- **Deshacer y rehacer** (↶ ↷, o Ctrl+Z y Ctrl+Y) para todo, también fijar y descartar. Nada cambia en el proyecto hasta **Aplicar (n cambios)**, que muestra antes un resumen; con el resumen abierto, el pie dice **Volver** y **Confirmar**. **Descartar** vuelve al momento a lo último aplicado (y se recupera con deshacer).
- Al aplicar, el prompt de video armado por la app se rehace con el lipsync nuevo; si lo escribió la IA, avisa para que lo reescribas si hace falta. Se mantienen «Cambió», «! TIEMPOS», las 10 versiones anteriores (ahora en **Cómo se usa** o en el panel vacío) y los cortes fijos.
- **?** explica cómo se usa. La primera vez, un aviso sobre la línea dice cómo moverse.

# Barra de cortes de audio: alargar o acortar un corte y fijar los que no deben moverse (13-dic-2026)

- **Duración del corte:** al elegir un corte, debajo de sus tiempos está **Duración** con **−1 s**, **−0,1**, **+0,1** y **+1 s** (mantén apretado para seguir), o escribe los segundos (acepta coma). Los cortes siguientes conservan su largo y se corren; como la canción no cambia de largo, se ajusta el último corte del video o el que está justo antes del próximo corte fijo. Ningún corte baja de 1 s: si no cabe, dice hasta cuánto pudo.
- **Fijar este corte / Soltar este corte:** un corte fijo no se mueve ni cambia de largo con nada (duración de otros cortes, mover un punto, «Arreglar los que parten una frase»). Lo que cambies en otros cortes se detiene antes de él. Fijar se guarda al momento en el proyecto, sin esperar a «Aplicar». En la barra se ve rayado.
- **Sin otros bloqueos:** los bordes entre secciones ya no quedan fijos (se corren con sus cortes) y los cortes que ya tienen video o lipsync, o su prompt de video marcado como usado, ya no llevan candado: avisan que lo hecho dejará de calzar y sugieren fijarlos.
- **Mover solo un punto** sigue igual (−0,1 s / +0,1 s, arrastrar, «Llevar a la pausa»): ahí solo cambia el corte vecino.
- Volver a tiempos anteriores carga la versión entera aunque cambie un corte fijo, y lo avisa.

# La ropa del prompt tiene que ser la del look (13-dic-2026)

- **Antes de generar la imagen:** la ventana del corte compara el tipo de prenda que pide el prompt con el del look de la ficha (no solo el color). Si el prompt pide, por ejemplo, un vestido largo gris y el look es top y leggings grises, lo avisa junto al botón, que pasa a decir **Generar igual**.
- **Tú eliges cuál vale para ese corte:**
  - **Usar la ropa de la foto:** la IA de los prompts cambia solo la ropa del prompt (imagen y video) por la del look; el resto queda igual. El prompt corregido se guarda.
  - **Usar el look «…»:** si otro look de la ficha ya lleva esa ropa, el corte pasa a ese look.
  - **Crear el look que pide el prompt:** crea un look nuevo (nombre y ropa propuestos, puedes cambiarlos) y lo pone en este corte y, si quieres, en los demás cortes que piden la misma ropa. Al generar, primero se crea su foto con la cara del personaje y te la muestro para que la apruebes.
- **Guardar esta ropa como look:** debajo de una imagen ya generada, para seguir con esa ropa en otros cortes. La imagen queda como foto del vestuario del look nuevo.
- **Leer la ropa de la foto:** si la ficha del look no dice qué prenda es (por ejemplo, solo «conjunto gris»), Gemini mira la foto del vestuario y escribe la ropa en la ficha.
- En la lista de prompts, «Qué debe coincidir con cada foto» también avisa cuando el prompt pide otra prenda.
- Los prompts que se escriban con IA desde ahora toman siempre la ropa del look de la referencia cuando el guion dice otra cosa.
- Al crear un look, los demás cortes de ese personaje se quedan con el look que tenían.

# Barra de cortes de audio: qué quedó desfasado después de mover los cortes (13-dic-2026)

Tercera etapa. Solo avisa: no cambia ningún prompt ni archivo sin que lo pidas.

- **Prompt de video «Cambió»:** si el prompt de video lo escribió la IA para otros tiempos y el corte se movió en la barra, en el paso 04 (Video / animación) y en la ventana del corte aparece «Cambió», con los tiempos para los que se escribió y los de ahora. **Reescribir solo este prompt con IA** rehace solo ese prompt con la duración nueva; los demás no se tocan.
- **Video o lipsync ya generado:** si se generó para otro tramo, debajo de «Generado: …» y en la ventana del corte dice «El tramo cambió después de generarlo», con el tramo con que se hizo y el de ahora. El archivo sigue igual: lo rehaces o lo ajustas en la edición.
- **En la lista de prompts:** los cortes con algo desfasado llevan **! TIEMPOS** junto a IMG y VID, también en la pestaña de imagen.
- **Ajustar en la barra de cortes:** enlace en la ventana de cada corte de un videoclip; abre la barra con ese corte elegido.
- **De ahora en adelante** cada prompt de video escrito por la IA y cada video generado guardan los tiempos con que se hicieron. Lo hecho antes se compara con los tiempos originales de la propuesta.
- Si vuelves a tiempos anteriores en la barra, las marcas se recalculan: lo que coincide con los tiempos de ahora deja de marcarse.

# Barra de cortes de audio: mover los puntos de corte en un borrador y aplicarlos (13-dic-2026)

Segunda etapa. Nada cambia en el proyecto hasta que pulsas **Aplicar**.

- **Mover un punto:** toca un corte y arrastra sus bordes (en el PC), o usa **−0,1 s** / **+0,1 s** debajo (mantén apretado para correrlo más). En el PC, con el borde elegido, las flechas lo mueven 0,1 s (Re Pág / Av Pág, 1 s). Al mover el final de un corte se mueve el inicio del siguiente: el inicio y el final del video (o del fragmento del Short) no se mueven, así que el largo total no cambia. Ningún corte baja de 1 s.
- **Llevar a la pausa:** en los cortes con lipsync, lleva ese punto a la pausa de la voz más cercana (la misma detección que alarga el audio: 160 ms casi en silencio). Si no hay pausa a menos de 1,5 s, lo dice y no mueve nada.
- **Arreglar los que parten una frase:** lista los puntos en rojo con la pausa propuesta para cada uno, con **Escuchar antes** / **Escuchar después**. Aceptas uno por uno o **Aceptar todos**. Los que no se pueden mover dicen por qué.
- **Candados:** los cortes que ya tienen video o lipsync generado, o su prompt de video marcado como usado, llevan candado (**Quitar el candado** si de verdad quieres moverlos). Los bordes entre secciones de la canción quedan fijos salvo que toques **Desbloquear este borde**.
- **Borrador:** en la barra se ve dónde estaba cada punto movido. Arriba dice qué cortes cambian, con **Aplicar…** y **Descartar**. Si cierras la ventana, el borrador sigue en este equipo y el botón del paso 03 o 04 avisa que hay cambios sin aplicar.
- **Antes de aplicar** ves un resumen: los cortes que cambian (antes → después), primero los que ya tenían algo hecho, el borde de sección que se mueve, cuántos puntos parten una frase antes y después, los ajustes a mano del tramo de voz que se quitan y los prompts de video que cambian.
- **Al aplicar** solo cambian el inicio, el final y la duración de los cortes movidos (y el borde de sección si lo desbloqueaste). La aprobación, los prompts de imagen, las fotos y los archivos generados no se tocan. El prompt de video armado por la app se actualiza con la duración nueva; el escrito por la IA se avisa para que lo revises.
- **Volver a tiempos anteriores:** se guardan en el proyecto la original de la propuesta y las últimas versiones (hasta 10). Elegir una la pone en el borrador y se aplica igual, con resumen.

# Barra de cortes de audio: toda la canción en una barra para revisar el lipsync (13-dic-2026)

Primera etapa: solo mirar y escuchar. No cambia nada del proyecto.

- **Dónde:** botón **Revisar cortes de audio** en «Plan de cortes» (paso 03) y arriba de la lista de prompts (paso 04), en videoclips. Al lado dice cuántos cortes llevan lipsync y cuántos puntos de corte parten una frase.
- **Qué se ve:** toda la canción (o el fragmento del Short) en una sola barra: las secciones, la forma de onda de la voz aislada, los cortes seguidos con su número (los de lipsync en ámbar) y una regla de tiempo.
- **En rojo:** los puntos de corte donde un corte con lipsync parte una frase de la voz, con la misma detección que alarga el audio en la ventana del corte. Los puntos entre cortes sin lipsync no se marcan, porque ahí la canción sigue sonando igual.
- **Escuchar:** toca un corte para elegirlo y escucharlo (voz aislada o canción completa), o **Con los vecinos** para oír 1 s antes y 1 s después. Una línea avanza sobre la barra mientras suena.
- **Debajo, el corte elegido:** sus tiempos y sección, si su inicio o su final parten una frase y cuánto se alarga hoy el audio del lipsync, si ya tiene imagen, video o lipsync generados, y **Abrir el corte**.
- **Zoom** hasta ×16 para ver de cerca un punto de corte. En el PC, las flechas, Inicio y Fin pasan de un corte a otro.
- Si la voz aislada no está en el equipo, la trae de Google Drive o te deja adjuntarla ahí mismo.

# La imagen ya generada se ve siempre y se anima sin volver a generarla (13-dic-2026)

- **En la lista de prompts:** si un corte ya tiene imagen generada, al abrir el corte la ves debajo de «Generado: …», con su archivo, modelo y fecha. Tócala para verla en grande. En el prompt de video aparece en pequeño: «Se animará la imagen ya generada».
- **En la ventana del corte:** al abrirla, la imagen ya generada aparece sola («Ya generada el … con … y guardada como …») y **Animar** usa esa imagen, sin volver a generarla. Puedes cambiarla por otra tuya con **Usar otra imagen mía** o generar otra.
- **De dónde sale:** la última imagen generada de cada corte queda guardada en este navegador. Si no está aquí (otro equipo, otro navegador), se trae de tu carpeta del proyecto (si ya diste permiso) o de la copia en Google Drive. Solo se usa el archivo exacto que se registró al generarla.
- Si no aparece en ningún lado, lo dice y puedes elegirla tú (por ejemplo desde Descargas) con **Elegir corte-NN.png**, o **Buscar en mi carpeta** para dar permiso.
- Si el prompt de imagen cambió después de generarla, lo avisa para que la revises antes de animarla.
- Solo se cargan las imágenes de los cortes que abres, para no gastar datos en el teléfono.

# Ver fotos en grande, vestuario y escenario en color, línea de progreso y voz del lipsync sin cortes (13-dic-2026)

- **Ver en grande:** toca cualquier foto (fichas de Referencias y de la biblioteca, «Crear la ficha con IA», fotos nuevas del corte, referencias del corte, imagen generada) y se abre en grande. Con **Anterior/Siguiente** (o deslizando en el teléfono) pasas por las fotos del mismo grupo; tocar la foto o **Tamaño real** la muestra a tamaño completo; tocar el fondo oscuro, la X o Escape la cierra.
- **Vestuario y escenario en color aunque el prompt se haya escrito antes:** se resaltan con el color de su foto el color y el tipo de ropa del look (ej. «gris» → «grey satin slip dress», «tirantes» → «spaghetti straps») y el escenario («small apartment», «Barranco»), comparando con las palabras de la ficha en español o inglés. No hace falta volver a escribir los prompts.
- **Qué debe coincidir con cada foto:** debajo del prompt de imagen (en la ventana del corte y en la lista de prompts) cada foto aparece con su color, lo que dice la ficha y lo que dice el prompt. Si no encuentra en el prompt el color del look, el tipo de ropa, el lugar o el objeto, lo avisa.
- **Línea de progreso:** la línea que corre arriba también se ve con la ventana del corte (o la biblioteca) abierta mientras se genera.
- **Voz del lipsync sin cortar frases:** si al inicio o al final del corte la voz sigue sonando, el tramo se alarga solo hasta la pausa más cercana (hasta 1.2 s antes y 3 s después) y lo dice. Si no hay pausa cerca, avisa. En la ventana del corte puedes ajustarlo a mano (**Empezar antes** / **Terminar después**, en segundos; negativos recortan), con **+0.5 s al final** y **Volver al ajuste automático**. El ajuste se guarda en el proyecto y se usa también en el WAV del corte (paso 05) y en «Guardar en mi carpeta».

# La voz aislada se reconoce aunque recargues la página (13-dic-2026)

- Antes, al abrir de nuevo un proyecto (o recargar la página), la ventana del corte decía «Sube la voz aislada en el paso 01» aunque ya la hubieras subido. La voz estaba guardada en Google Drive, pero la ventana no la iba a buscar.
- Ahora, si la voz está en el proyecto pero no en el equipo, la ventana la trae sola de Google Drive («Trayendo la voz aislada «…» desde Google Drive…») y en unos segundos queda lista para el lipsync.
- Si no se puede traer (Drive sin conectar, o la voz no alcanzó a guardarse ahí), lo dice con el motivo y aparece **Adjuntar la voz aislada** ahí mismo, sin volver al paso 01.
- Si elegías la voz mientras la app todavía leía la canción completa, la voz se ignoraba sin avisar. Ahora espera a que termine y la carga.

# Escenarios en orden y medidas reales en los prompts (13-dic-2026)

- **Orden de las vistas del escenario:** sin vista general, en «Crear la ficha con IA» solo se puede crear esa (puedes pedir varias versiones para elegir una). Con la vista general en la ficha, el detalle y la vista aérea se crean **una detrás de otra**, siempre con la vista general adjunta. El panel lo dice: «1 · Vista general (base)», «2 · Detalle (con la vista general adjunta)», «3 · Vista aérea (con la vista general adjunta)».
- Si marcas la vista general junto con las demás (para rehacerla), primero se crea solo la vista general. Cuando la apruebas con «Usar», las demás se crean solas a partir de la nueva. Lo mismo con la cara de un personaje.
- «Opciones a la vez» ahora se llama «Versiones de la vista general para elegir una» (o de la cara, o de la foto), porque eso es: versiones de la misma vista para quedarte con una.
- **Medidas:** cada ficha tiene un campo nuevo. Personajes: **Estatura aproximada** (ej. 1,62 m). Escenarios: **Medidas aproximadas** (ej. 4 × 3 m, techo de 2,5 m). Objetos: **Tamaño aproximado**. También está en la biblioteca.
- La IA del guion propone la estatura de cada personaje y las medidas de cada escenario. Solo llenan las que están vacías: nunca cambian lo que escribiste. Al describir una ficha desde su foto, Gemini también estima las medidas si faltan.
- Las medidas van en todos los prompts: al crear las fotos de la ficha («Real-world size: 4 × 3 m…», «Height: 1,62 m…»), en la imagen de cada corte (junto a cada foto de referencia, más una línea para respetar las proporciones entre personas y lugar), en los prompts que escribe la IA y en el guion exportado.
- Arreglado: después de «Crear antes lo que falte», la ficha del personaje quedaba con «Subiendo la foto base a WaveSpeed…» girando, y al proponer el guion la cápsula de abajo seguía con «distribuyendo las escenas…» aunque ya había terminado.

# Comprobar antes y después: colores de las referencias y resumen del video (13-dic-2026)

- Cada cosa que va con foto de referencia tiene un color y un código: la persona (P1), su vestuario (P1 look), el escenario (E1) y los objetos (O1). En la ventana del corte, cada foto de **Referencias de este corte** lleva el borde y el código de su color.
- El prompt de imagen se lee con las palabras resaltadas en el color de la foto con la que deben coincidir (por ejemplo «a long red silk dress» en el color del vestuario). Lo punteado no tiene foto todavía y sale solo del texto. **Ajustar el prompt** lo deja editar y **Listo** vuelve a la vista con colores.
- Si el prompt deja de describir algo que va con foto (por ejemplo, borras la descripción de la persona), aparece el aviso «El prompt no describe Samira (P1)…».
- En el paso de los prompts se ven los mismos colores en el prompt de imagen y en la línea de **Referencias**.
- El video tiene un resumen en palabras sencillas: **Empieza** (desde qué plano), **Qué pasa**, **Cámara** (cómo se mueve), **Termina** y **Dura**. Se ve en la ventana del corte antes de animar, en el paso de los prompts y en prompts.md al exportar.
- Con el video listo, debajo aparece **Compara con el video**: cada punto con **Sí** o **No**. Si algo no coincide, lo dice («No coincide: Termina…») para ajustar el prompt y animar otra vez.
- Los colores y el resumen los escribe la IA junto con los prompts. En proyectos con prompts escritos antes, el resumen sale del guion del corte y, para ver los colores, hay que volver a escribir los prompts con IA. La IA también recibe ahora las referencias de cada corte (con el look y su vestuario) para describirlas bien.

# Cada corte sabe qué look lleva, y la foto que falta se crea antes (13-dic-2026)

- Al proponer el guion, la IA ahora dice en cada corte qué look lleva cada personaje («Principal» o el nombre de un look nuevo o guardado, por ejemplo «Gala roja»). Antes la app adivinaba buscando el nombre del look en el texto del corte y, si no lo encontraba, usaba el Look A sin avisar.
- Si un personaje tiene más de un look y el corte no dice cuál, la app ya no supone nada: la ventana del corte muestra **Look de Samira en este corte** con «Elige el look…» y no deja generar hasta que lo elijas. En **Referencias** se avisa cuántos cortes están así, y en **Revisar referencias** también se puede elegir.
- En la ventana del corte, si falta la foto del look que lleva el personaje (cuerpo entero con ese vestuario) o la vista general del escenario, aparece «Falta la foto del look «Gala roja» de Samira…» y la casilla **Crear antes lo que falte** (marcada; se recuerda si la desmarcas). El botón dice **Crear lo que falta y generar** con el precio total.
- Al tocarlo, primero se crean esas fotos (el look a partir de la cara de la ficha, el escenario a partir de su descripción, en el estilo del video) y se muestran con **Usar** y **Repetir**. Al usar todas, se guardan en la ficha y se genera la imagen del corte con ellas como referencia. **Cancelar y generar sin crearlas** sigue sin ellas.
- Las fotos creadas quedan en la ficha, así que los demás cortes con ese look o escenario ya las usan sin volver a crearlas.
- En **Referencias** hay un botón **Crear las fotos que faltan (N)** con el precio, para crearlas todas de una vez antes de empezar. Cada una se revisa en su ficha, en «Crear la ficha con IA», con **Usar**.

# Cargas más visibles y la canción en un solo bloque (13-dic-2026)

- Todo lo que está en curso (analizar, buscar, subir, generar, escribir prompts) se ve igual: un recuadro de color con un círculo que gira, el texto más grande y el **tiempo que lleva** (0:12).
- El botón que lo inició también gira mientras trabaja, y aparece una barra de color bajo la cabecera.
- Si bajas o subes y el aviso queda fuera de la pantalla, abajo aparece una cápsula con lo que está pasando y el tiempo. Al tocarla te lleva al aviso.
- **Buscar videoclips por BPM** se ve más: el botón es más visible y, mientras busca, se muestran los pasos (Google, Deezer si hace falta, elegir las más parecidas, verificar en YouTube) con el que está en curso, los hechos, los que no hicieron falta y, si falla, dónde se detuvo.
- **Canción del videoclip** es un solo bloque: **Subir canción y voz** (eliges los dos archivos a la vez) o **Mi biblioteca**, que trae las dos partes. Debajo se ven «Canción completa» y «Voz aislada», con «Falta (obligatoria)» en ámbar si no está alguna y un botón para subir o cambiar cada una.
- Si eliges los dos archivos y el nombre no dice cuál es la voz (voz, vocal, acapella…), se pregunta cuál es. Si eliges uno solo, va a la parte que falta y avisa que falta la otra.
- **Escuchar** el fragmento del Short se corta justo en el final elegido, muestra «0:12 / 0:30» y se detiene si cambias el tramo.

# Ventanas bien centradas en el teléfono (13-dic-2026)

- En el teléfono, la ventana del corte (imagen, video y lipsync) salía corrida y cortada a la izquierda. La causa era el botón «Escribir con IA las descripciones que faltan (N) · menos de US$ 0.01 c/u» en Referencias: no partía la línea y dejaba la página más ancha que la pantalla, y entonces Chrome agrandaba toda la vista, ventanas incluidas.
- En pantallas angostas los botones con texto largo ahora parten la línea. Además, la página ya no puede quedar más ancha que la pantalla: si algo no cabe se recorta, sin correr las ventanas.
- En «Crear la ficha con IA» dentro de un proyecto, cada casilla ocupaba toda la fila y su texto quedaba fuera de la pantalla. Ahora se ven la casilla y su texto.

# Videoclip corto (Shorts, TikTok, Reels): eliges el fragmento de la canción (13-dic-2026)

- En el videoclip, **Duración del videoclip** ahora tiene dos opciones: **Canción completa** o **Fragmento (Short)**. En formato 9:16 aparece un aviso para elegir el fragmento.
- En **Fragmento** eliges cuánto dura (**15 s**, **30 s**, **60 s** u **Otra**, de 5 a 180 s) y desde qué minuto empieza (por ejemplo 1:12). Conviene poner el mismo inicio que elegiste en tu distribuidora para TikTok (en DistroKid, «Preview clip start time»): ninguna IA puede ver qué tramo usa TikTok.
- Con la canción analizada, cada sección aparece como atajo («Coro · 00:48.5»). Al elegir Fragmento por primera vez empieza en el primer coro.
- **Sugerir con IA** le pide a Gemini el tramo más pegadizo de esa duración, que empiece al inicio de una frase. Pone el inicio y explica por qué; lo puedes cambiar. **Escuchar** reproduce solo el tramo.
- El guion, los cortes, los prompts y el lipsync usan solo el fragmento: los cortes empiezan en 00:00 y la voz de cada corte se recorta en su minuto real de la canción («Voz aislada · 00:47.9–00:52 en la canción»).
- El resumen del proyecto y el guion exportado muestran el **Fragmento** usado. Se guarda con el proyecto.

# Canciones en pareja: canción completa + voz aislada, siempre juntas (13-dic-2026)

- En la biblioteca cada canción es un par: **canción completa** (para el tempo y el análisis) y **voz aislada** (para el lipsync).
- **Subir canción** abre un formulario con el nombre y las dos partes. No deja guardar si falta una, y avisa si la voz dura distinto que la canción. Si la voz no se puede subir, la canción tampoco queda guardada.
- En el videoclip, **Mi biblioteca** (en la fila de la canción o en la de la voz) muestra los pares, y **Usar** trae las dos partes juntas, con el inicio de la voz si estaba guardado.
- En el videoclip la voz aislada es obligatoria. Sin ella no deja **Analizar canción** ni proponer el guion, y la fila de la voz dice «Falta (obligatoria)».
- Las canciones que ya tenías sueltas en la biblioteca aparecen con «Falta la voz aislada» (o la canción completa). Si hay otro archivo suelto con la misma duración, aparece **Unir con «…»**. Si no, **Subir la voz aislada** completa el par.
- Las canciones de tus proyectos se ven como un par por proyecto: «Del proyecto «A las 8 no contesto»», con su canción y su voz. **Usar** o **Guardar en la biblioteca** copian las dos partes juntas. Si a un proyecto le falta la voz, se avisa y no se puede usar hasta completarlo.
- **Quitar** un par manda las dos partes a la papelera de Drive, desde donde se pueden recuperar.

# El tempo de la canción se mide en el audio, no con IA (13-dic-2026)

- Antes el BPM lo estimaba Gemini escuchando una copia reducida de la canción, y se equivocaba: a «A las 8 no contesto» le puso 88 BPM y tiene 140.
- Ahora, al subir la canción (o al elegirla de la biblioteca, o al abrir el proyecto con la canción en Drive), la app **mide el tempo en tu navegador con la canción completa**, sin IA y sin costo. Busca los golpes de graves, medios y agudos y cuánto se repiten. En el teléfono tarda unos segundos, y mientras tanto dice «Midiendo el tempo…».
- Debajo del campo **Tempo (BPM)** aparece «Medido en tu navegador con la canción completa» y un botón para el pulso contado a la mitad o al doble (por ejemplo **Usar 70**). Si hay otro tempo casi igual de fuerte (canciones con tresillos), también aparece.
- Si escribes el BPM a mano, se respeta. La app solo te muestra el medido con **Usar 140** por si quieres cambiarlo.
- Proyectos anteriores: si el BPM lo había puesto Gemini, se mide de nuevo y se corrige en cuanto la canción esté cargada. Queda en el historial: «Tempo medido en el audio: 140 BPM (antes 88)».
- **Analizar canción** sigue usando Gemini para las secciones y la energía, pero ya no cambia el BPM medido o escrito.
- En pruebas con 39 pistas (sintéticas de 70 a 176 BPM, canciones completas de 3 minutos y medio y música real), el tempo correcto estuvo entre las opciones en 38. En 31 fue la opción principal. En las demás, la principal fue el doble o la mitad.

# Crear la ficha de un personaje con IA (13-dic-2026)

- En cada ficha de personaje (en la biblioteca y en el paso 04 del proyecto) hay una sección nueva: **Crear la ficha con IA**.
- **Con una foto de la cara**: la usa como base.
  - **Gemini** mira la foto y escribe la descripción fija (edad aparente, piel, cabello, ojos, rasgos). Si el primer look no tiene vestuario escrito, también lo escribe. Cuesta menos de US$ 0.01.
  - El modelo de imagen crea, con esa misma cara, las fotos que marques: cuerpo entero de cada look, los 4 ángulos y las 6 expresiones. Por defecto marca solo las que faltan.
- **Sin foto**: describes a la persona y la app crea la cara (de 1 a 4 opciones a la vez). Si te gusta una, «Usar» la pone como cara de la ficha y las otras opciones se descartan. Después creas el resto de la ficha a partir de esa cara.
- **Estilo**: ultra realista, cinematográfico, 3D animación (tipo Pixar), cartoon, anime, plastilina, cómic u otro que escribas. Con un estilo que no es foto real, primero se crea la cara en ese estilo y, cuando la apruebas, el resto sale a partir de ella para que todas las fotos queden iguales.
- **Modelo**: Nano Banana 2.1, **Nano Banana Pro** (nuevo: el modelo de imagen más capaz de Google, el que mejor mantiene caras; US$ 0.126 por foto en 1K o 2K y US$ 0.216 en 4K) o Seedream 5.0 Pro.
- **Calidad** 1K, 2K o 4K con el precio por foto a la vista, el total antes de crear y el saldo de WaveSpeed.
- **Cada foto se revisa**: «Usar» la pone en la ficha, «Repetir» la vuelve a crear (con su precio) y «Descartar» la quita. Nada entra a la ficha sin aprobarlo. En la biblioteca no deja guardar mientras haya fotos creadas sin revisar o creándose.
- Cada foto creada queda anotada en **Gastos de IA** del proyecto abierto.
- Nano Banana Pro también aparece en la ventana de cada corte para crear imágenes con referencias.
- **Escenarios y objetos** también tienen «Crear la ficha con IA». En un escenario, a partir de la vista general se crean el **detalle** y la **vista aérea** del mismo lugar. Sin foto, describes el lugar (o el objeto) y creas su foto principal. Gemini también escribe su descripción mirando la foto.
- **Escribir con IA las descripciones que faltan**: un botón en la biblioteca y en Referencias (paso 04) completa de una vez la descripción fija de todas las fichas que tienen foto principal (cara o vista general) pero no descripción. En los personajes también escribe el vestuario del primer look si estaba vacío. Cuesta menos de US$ 0.01 por ficha. En la biblioteca cada ficha sube de versión, así que los proyectos que la usan ofrecen «Actualizar».
- Arreglo en el intermediario de Cloudflare: Seedream 5.0 Pro **con fotos de referencia** daba "Ruta no permitida". Ya funciona.
- En el teléfono, la ventana de la biblioteca ya no se puede arrastrar de lado (unos botones de subir fotos invisibles la ensanchaban).

# Las canciones subidas en un proyecto también salen en la biblioteca (13-dic-2026)

- Antes, «Subir canción» y «Subir voz aislada» dentro de un videoclip guardaban el audio solo en la carpeta de ese proyecto, y la biblioteca de canciones se veía vacía. Ahora **Mi biblioteca** (y la pestaña Canciones del botón Biblioteca) muestra también las canciones y voces de tus proyectos, con el nombre del proyecto: «Canción del proyecto «A las 8 no contesto»».
- No se duplican en Drive. Si eliges una de ellas en otro videoclip con **Usar**, primero se guarda una copia en Contraplano › Canciones (la copia la hace Drive, sin volver a subirla desde el teléfono), así el otro proyecto puede cambiar su canción sin afectar a este.
- **Guardar en la biblioteca** hace esa copia a mano. Las canciones de un proyecto no tienen «Quitar», porque son del proyecto.
- La misma canción en varios proyectos, o ya guardada en la biblioteca, sale una sola vez.
- Las canciones nuevas guardan en Drive su nombre original y su duración.

# Canciones también en el botón «Biblioteca» (13-dic-2026)

- El botón **Biblioteca** de arriba ahora tiene dos pestañas: **Canciones** y **Personajes y escenarios**. Desde cualquier proyecto (también uno narrativo) puedes ver tus canciones y **Subir canciones** a Drive (Contraplano › Canciones), varias a la vez.
- Abre la última pestaña que usaste.
- Desde ahí solo se ven, se suben y se quitan. Para ponerle una canción al videoclip sigue siendo con «Mi biblioteca» en la tarjeta «Canción del videoclip», que tiene el botón «Usar».
- **Buscar videoclips por BPM**: si YouTube rechaza la verificación de vistas, el mensaje ahora dice el motivo que da Google. Las claves de Gemini creadas en AI Studio solo sirven para Gemini, así que para YouTube hace falta una clave propia (Secret `YOUTUBE_API_KEY` en Cloudflare). También avisa si la API no está habilitada o si se acabó la cuota del día.

# Botón «Biblioteca» y crear fichas sin abrir un proyecto (13-dic-2026)

- Arriba, junto a la nube de Drive, hay un botón **Biblioteca** (en el teléfono es el ícono de la persona). Abre tu biblioteca desde cualquier paso, aunque no tengas un proyecto avanzado.
- **Nuevo personaje**, **Nuevo escenario**, **Nuevo objeto** y **Nuevo estilo**: creas la ficha ahí mismo con nombre, descripción fija y fotos. En los personajes también van los looks con su vestuario y la hoja completa. Se guarda en Drive (Contraplano › Biblioteca), lista para elegirla en cualquier proyecto.
  - **Importar varias fotos** (y en la computadora **Importar carpeta**) reparte las fotos por su nombre, igual que en las fichas del proyecto. Si la ficha no tiene nombre, toma el de la carpeta (por ejemplo, "Valeria").
- **Ver y editar** en cada ficha guardada: muestra todas sus fotos y deja cambiar fotos, descripción y looks. Al guardar sube la versión. Si el proyecto abierto usa esa ficha, en el proyecto aparece **Actualizar**.
- Quitar una foto de una ficha de la biblioteca no la borra de Drive, porque otros proyectos pueden estar usándola.
- Si sales con cambios sin guardar, pide un segundo toque para descartarlos. Si cierras la ventana, el borrador sigue ahí al volver a abrirla.
- No deja guardar dos personajes (o dos escenarios) con el mismo nombre.

# Búsqueda por BPM sin medir el audio (13-dic-2026)

- La comprobación del tempo en la muestra de audio rechazaba canciones que sí estaban bien. Con la batería de una canción real, el pulso a la mitad del tempo casi siempre sale más fuerte, y la app lo tomaba como un error de Deezer. En pruebas con música real y sintética aceptaba solo 29 de 66 tempos correctos. Por decisión de Belkis, **ya no se mide el audio**.
- Ahora la búsqueda funciona como la de ChatGPT. Gemini busca en Google canciones famosas de ese tempo (o del doble, contables al mismo pulso) en páginas de BPM como tunebat o songbpm. Cada canción se comprueba en YouTube: videoclip oficial con más de 10 millones de vistas.
- Cada tarjeta trae el enlace a su página de BPM (**Fuente del BPM · tunebat.com**) para revisarlo. Si la web no dio la página, el enlace es **Buscar el BPM** (búsqueda en Google de esa canción).
- Si la web encuentra menos de 10 canciones, se completan con Deezer, con el BPM de su ficha. GetSongBPM sigue de respaldo si algún día se registra su clave.
- Si no sale nada, el mensaje explica qué pasó con la búsqueda web y con Deezer.

# Videoclip: quién canta y dónde ocurre, desde tu biblioteca (13-dic-2026)

- En **Datos de la canción y el artista** (paso 01) hay dos preguntas nuevas, cuando Google Drive está conectado:
  - **¿Quién canta?** Puede ser **De mi biblioteca**: eliges el personaje y entra al proyecto con sus fotos y sus looks, como P1 si está libre. La IA lo usa como protagonista sin cambiar su apariencia. También puede ser **Uno nuevo**: escribes nombre, rasgos y vestuario como antes, y después de aprobar el guion puedes guardarlo en la biblioteca desde su ficha.
  - **¿Dónde ocurre?** Puede ser **Que lo proponga la IA** (lo de siempre), **De mi biblioteca** (eliges uno o varios escenarios guardados y la IA los usa como lugares principales) o **Uno nuevo** (lo describes y la IA lo crea como escenario).
  - Al elegir desde aquí, la biblioteca no muestra el botón de borrar, para evitar toques por error.
- **Vestuarios nuevos**: la IA puede proponer looks nuevos para cualquier personaje, también para los de la biblioteca, pero nunca cambia los looks guardados. Se ven en la propuesta como "Looks nuevos". Al aprobarla se agregan a la ficha, listos para subirles la foto de vestuario. En cada corte la IA escribe qué look se usa, y la app manda la foto de ese look.
- Cada look, menos el primero, tiene **Quitar look** en la ficha.

# Escenarios con vista aérea e importar sus fotos (13-dic-2026)

- La ficha de cada escenario tiene tres fotos: **vista general** (obligatoria), **detalle u otra vista** y **vista aérea**. Es como Belkis los tenía organizados: aerea, interior-Detalle e interior-Vista general.
- **Importar varias fotos** e **Importar carpeta** también en los escenarios. Reparten las fotos por su nombre: "vista general" o "interior" va a la vista general, "detalle" al detalle, y "aerea" o "drone" a la vista aérea.
- Cada corte manda la vista general y, como mucho, una foto más del escenario. Manda la aérea solo si el plano es aéreo, cenital o con dron. Si no, manda el detalle cuando cabe. El prompt dice cuál es cuál.

# Búsqueda por BPM: más caminos para encontrar canciones (13-dic-2026)

- Con 88 BPM la búsqueda decía que Deezer no tenía canciones. La búsqueda de Deezer filtrada solo por BPM puede venir vacía, así que ahora la app prueba también con palabras de búsqueda (el género del artista y otras comunes como pop, latin o rock) junto al mismo filtro de BPM.
- Si aun así salen menos de 12 canciones, revisa una por una las **listas de éxitos** de Deezer (general y por género) y lee el BPM de la ficha de cada canción. Se sigue exigiendo el tempo a menos de 3 BPM y la confirmación en la muestra de audio.
- Si no sale nada, el mensaje dice cuántas canciones revisó, cuántas traían BPM en su ficha y cuántas estaban en el rango. Así se sabe qué falló.
- **Búsqueda web, como la de ChatGPT, pero comprobada**: Gemini busca en Google canciones famosas de ese tempo (o del doble, contables al mismo pulso) y la página de BPM donde aparecen. Nada se acepta tal cual: cada canción se busca en Deezer, se mide en su muestra de audio al tempo de tu canción y se comprueba su videoclip oficial con más de 10 millones de vistas en YouTube. Las inventadas o mal medidas se descartan. Estas van primero, y después las del catálogo de Deezer.
- Las de doble tempo se muestran como "176 BPM · contable a 88".

# Biblioteca de personajes y hoja completa (13-dic-2026)

- **Biblioteca de referencias** en Google Drive (Contraplano › Biblioteca). Creas un personaje, escenario, objeto o estilo una vez y lo reutilizas en cualquier proyecto, con sus fotos.
  - En cada ficha del paso 04: **Guardar en la biblioteca**. Si ya está, el botón dice **Guardar cambios en la biblioteca** y sube la versión.
  - **Añadir de la biblioteca** en la tarjeta de referencias del paso 04, y **Personajes y escenarios fijos** en el paso 02. Ahí eliges los que ya tienes antes de proponer el guion.
  - Si la biblioteca tiene una versión más nueva de una ficha que usa el proyecto, aparece **Actualizar**. No cambia nada hasta que lo pulses.
  - Quitar una ficha de un proyecto, o de la biblioteca, nunca borra sus fotos de Drive: los otros proyectos que la usan siguen funcionando. Quitar de la biblioteca pide confirmar.
- **El guion respeta las fichas fijas**: la IA recibe sus códigos, nombres, descripción y looks, y debe usarlos sin cambiar la apariencia. Si un personaje tiene varios looks, escribe en cada corte cuál usa y la app manda la foto de ese vestuario.
- **Hoja completa del personaje** (opcional), plegada dentro de la ficha: de frente, tres cuartos, perfil, espalda y expresiones (neutral, alegre, triste, enojo, sorpresa, hablando o cantando).
  - **Importar varias fotos** o **Importar carpeta** (en computadora): reparte las fotos según su nombre (retrato, cuerpo-completo, perfil, expresion-Alegre…). Avisa cuáles no reconoció.
  - Se guarda entera, pero a cada corte se le envía como máximo **una** foto de la hoja por personaje, además de la cara y el vestuario. Es la que pide el plano: de espaldas, de perfil, triste, cantando (cortes con lipsync)… En primeros planos manda la expresión y en planos abiertos el ángulo. Si el corte no pide nada, no se agrega. Se ve en la ventana del corte y se puede quitar.

# Búsqueda por BPM con Deezer, confirmada midiendo el audio (13-dic-2026)

- GetSongBPM no entregaba la clave, así que ahora la búsqueda usa **Deezer**, que no pide clave ni registro. Pasa por el Worker de Cloudflare porque Deezer no acepta llamadas directas desde el navegador.
- Deezer da las canciones a menos de 3 BPM del tuyo, ordenadas por popularidad. El BPM de cada una se confirma en su ficha de Deezer.
- El BPM de Deezer sale de un análisis automático y a veces viene al doble o equivocado. Por eso la app descarga la **muestra de 30 segundos** de cada canción y mide su pulso. Solo quedan las canciones cuyo audio confirma ese tempo, y se descartan las que no tienen muestra.
- Lo demás no cambia: la IA ordena por parecido con tu canción y YouTube comprueba el videoclip oficial con al menos 10 millones de vistas. Cada resultado dice "confirmado en su audio" y enlaza a la canción en Deezer.
- Si algún día se registra `GETSONGBPM_API_KEY`, GetSongBPM queda de respaldo cuando Deezer no encuentra nada.

# Título del proyecto siempre visible (13-dic-2026)

- El nombre del proyecto aparece en la barra fija de arriba, junto a **contraplano.**, con el tipo (Narrativo o Videoclip). Se queda a la vista al bajar por la página. En el teléfono va en una línea propia bajo los botones. Si el nombre es largo se corta con "…" y al pasar el cursor se ve completo.
- Si el proyecto aún no tiene nombre, se lee "Proyecto sin título" en gris, como recordatorio.
- En los pasos 01 y 02, el encabezado grande muestra el nombre del proyecto en cuanto lo escribes (antes decía siempre "Guion y plan de cortes").
- La pestaña del navegador también lleva el nombre del proyecto.

# Canción analizada: sin gastos por error (13-dic-2026)

- Cuando la canción ya está analizada, el botón queda desactivado como **Canción analizada** y no vuelve a llamar a Gemini.
- Para analizarla otra vez está **Volver a analizar**, que pide confirmación ("Confirmar: analizar otra vez") y avisa que Gemini vuelve a cobrar. Si no confirmas en 8 segundos, se desarma solo.
- Si cambias la canción, el análisis anterior se borra y el botón vuelve a estar activo.

# Referencias de personajes y escenarios en cada corte (13-dic-2026)

- Al aprobar la propuesta, cada personaje y escenario recibe una **ficha con código fijo**: P1, P2… para personajes y E1, E2… para escenarios. También puedes crear fichas de objetos (O1…) y de estilo (S1…). En un videoclip, el artista es P1. La propuesta muestra los códigos y la IA del guion indica en cada corte qué personajes salen y en qué escenario.
- Las fichas están arriba de los prompts. Cada personaje tiene una **foto de cara de frente** (obligatoria), una foto de cuerpo entero por cada look y una descripción fija (edad, piel, cabello, rasgos) que se copia igual en cada prompt, sin pasar por la IA. Cada escenario tiene una vista general y otra opcional.
- Las fotos de las fichas se guardan en este navegador y en Google Drive, en la carpeta **Referencias** del proyecto, con la verificación de tamaño. Si abres el proyecto en otro equipo, se descargan solas de Drive. Si ya elegiste carpeta local, también se copian en `Referencias/`.
- Al generar la imagen de un corte, la ventana arma sola las referencias en orden fijo: cara y vestuario de cada personaje, el escenario, la imagen de un corte previo si la eliges, objetos, estilo y fotos extra. Muestra cada foto como "Imagen 1 · P1 · Mara · cara" y antepone al prompt un texto que dice qué es cada imagen ("Image 1 is Mara (character P1)…"), con la descripción fija y la orden de no mezclar caras.
- **No se genera** si un personaje del corte no tiene foto de cara: la ventana deja subirla ahí mismo. Tampoco se genera si las fotos obligatorias no caben en el modelo. Si sobran fotos opcionales, se quitan primero las de menor prioridad y se dice cuáles.
- Límites por modelo: Nano Banana 2.1 hasta 14 fotos y Seedream 5.0 Pro hasta 10 (ahora también recibe referencias). Flux 3 aún no recibe fotos, así que no se puede usar en cortes con personajes con ficha. El costo de cada foto se suma al precio mostrado.
- **Imagen de un corte previo**: en la ventana puedes elegir un corte ya generado (sugiere el anterior de la misma escena). La imagen se lee de tu carpeta o de Google Drive y se usa como referencia de continuidad.
- **Revisar referencias por corte** permite marcar quién sale en cuadro, con qué look y en qué escenario. Cada prompt de imagen muestra su línea de referencias, y los cortes con faltantes llevan la marca "! REF".
- **Copiar con referencias**, para generar por fuera: copia el prompt con las etiquetas y guarda las fotos numeradas en el mismo orden (`corte-07-ref-1-P1.jpg`).

# Lo generado se copia siempre en Google Drive (13-dic-2026)

- Antes, si generabas en la PC con tu carpeta de proyectos elegida, la imagen, el video o el lipsync se guardaba solo en esa carpeta. Desde el teléfono no se veían. Ahora cada archivo generado también se copia en la carpeta del proyecto en Google Drive, para seguir el proyecto a medio terminar desde cualquier equipo.
- La copia se comprueba por tamaño, igual que en la carpeta local. Si falla, se reintenta una vez.
- Si Drive no está conectado o falla, el archivo espera en este navegador y se sube solo al reconectar Drive, al volver la conexión o al abrir el proyecto. Al subirse, se borra de aquí y aparece un aviso. La app sigue sin guardar dentro de sí las imágenes ni los videos.
- El proyecto anota en qué archivo de Drive quedó cada imagen y video de cada corte. Lo usarán las referencias de cortes previos.

# Buscar videoclips por BPM con datos reales (13-dic-2026)

- Antes, una IA buscaba en Google y proponía canciones, BPM y enlaces. Podía equivocarse o inventar, tardaba minutos y fallaba con "Gemini no devolvió fuentes web".
- Ahora los tempos vienen de **GetSongBPM** (base de datos gratuita). Se consultan las canciones registradas con el BPM de tu canción y hasta 3 BPM arriba o abajo.
- Gemini solo ordena esas canciones reales por parecido de género y energía con la tuya, sin buscar en la web. No puede agregar canciones que no estén en la lista.
- Para cada canción, la app busca su videoclip oficial en YouTube. Comprueba que el título y el artista coincidan, que no sea un video con letra, cover ni versión acelerada, y que tenga al menos 10 millones de vistas. Se muestran hasta 5.
- Mientras busca, se ve qué está haciendo y cuánto lleva. "Fuente del BPM" abre la ficha de la canción en GetSongBPM.
- Hace falta registrar la clave gratuita `GETSONGBPM_API_KEY` como Secret en Cloudflare. La app enlaza a GetSongBPM.com, como exige su API.

# Error 524: la IA responde en streaming (13-dic-2026)

- El arreglo anterior mantenía viva la conexión con la app, pero el 524 seguía apareciendo porque Cloudflare también corta la llamada del intermediario a Gemini si Gemini no empieza a responder en 100 segundos. Ahora el intermediario le pide a Gemini (y a Claude y OpenAI) la respuesta en streaming, que empieza enseguida mientras la IA piensa, y la arma de nuevo antes de entregarla a la app. La app no cambia de comportamiento.
- También cubre **Buscar videoclips por BPM**: esa búsqueda usa Google desde Gemini y ahora las fuentes que llegan repartidas en el streaming se juntan, para que la app pueda seguir comprobando el tempo.

# Error 524 al analizar videos largos (13-dic-2026)

- Cloudflare corta con **error 524** cualquier respuesta que no empieza en 100 segundos, y analizar un video con Gemini (o escribir con mucho esfuerzo) puede tardar más. Ahora el intermediario responde enseguida y mantiene viva la conexión mientras la IA trabaja, así que la espera ya no tiene ese límite.
- Si la IA falla, la app sigue mostrando el motivo real (límite de uso, clave, modelo no disponible). Si el servicio está saturado lo dice con claridad en vez de "devolvió un error (524)".

# Modelo propio para escribir los prompts (12-dic-2026)

- En **Ajustes de IA** hay una sección nueva, **IA para los prompts**. Por defecto es "Igual que el guion". Si eliges Gemini, Claude u OpenAI, puedes fijar un modelo y un esfuerzo propios solo para escribir los prompts de imagen y video, por ejemplo Claude Opus 5.5 en Alto, mientras el guion sigue con otro.
- Arriba de los prompts se indica con qué modelo se escribieron y, si cambiaste el modelo, con cuál se reescribirán. Gastos de IA registra el modelo usado.

# Lipsync con WaveSpeed (12-dic-2026)

- En los cortes marcados con **LIPSYNC**, la ventana de imagen y video suma el lipsync. Al prompt de video del corte se le agrega un botón **Lipsync**.
- **Paso 3 · Lipsync sobre el video**: sincroniza la boca de un video que ya existe con el audio del corte. Puede ser el video que acabas de animar, el último `corte-NN.mp4` de la carpeta del proyecto (lo busca sola) o un video tuyo. Modelos: Sync Lipsync 3, Sync Lipsync 2 Pro, Kling Lipsync e InfiniteTalk V2V.
- **Animar con lipsync en un paso**: en el paso 2 eliges "Animar con lipsync en un paso" y la imagen se anima y se sincroniza de una vez. Modelos: InfiniteTalk, Seedance 2.5 Talking Avatar y Sync Lipsync 3 Avatar.
- **Audio del corte**: en videoclips es la voz aislada recortada al tiempo del corte. En narrativos es la narración del corte, grabada o hecha con ElevenLabs, en español o inglés. Puedes escucharlo antes de generar o usar un audio tuyo.
- Se muestra el costo estimado según los segundos del audio, que es lo que cobra WaveSpeed. Kling se bloquea antes de gastar si el video no cumple sus requisitos (2 a 10 s, 720p o más).
- **Para hacerlo por fuera**: el audio del corte se guarda solo en la carpeta del proyecto como `corte-NN-voz.wav` (también con el botón "Guardar en mi carpeta"). El resultado queda como `corte-NN-lipsync.mp4`, sin sobrescribir nada, y cuenta como prompt de video usado.

# Estado de WaveSpeed mientras se genera (12-dic-2026)

- El contador de la ventana muestra lo que informa WaveSpeed: "en cola, esperando turno", "generándose" o "terminado, descargando", y el tiempo que va pasando. Si un video pasa más de un minuto en cola, la ventana avisa que la espera depende de WaveSpeed y no de la app.

# Pestañas de prompts siempre visibles (12-dic-2026)

- En el paso 04, las pestañas **Imagen fija** y **Video / animación** quedan fijas debajo de los pasos mientras bajas por los cortes, en la computadora y en el teléfono.

# Carpeta automática para imágenes y videos (12-dic-2026)

- En Chrome o Edge de escritorio, si todavía no elegiste tu carpeta de proyectos, la app te la pide al pulsar **Generar imagen** o **Animar** la primera vez. Desde ahí, todo lo generado se guarda solo en la carpeta del proyecto, sin descargas.
- **Guardado asegurado**: la app no conserva las imágenes ni los videos, solo los muestra mientras la ventana esté abierta y usa la imagen para animarla. Por eso, después de escribir cada archivo comprueba que quedó completo en la carpeta y, si no, lo reintenta. Si aun así falla, lo descarga, deja un aviso en ámbar y no deja archivos vacíos. Debajo de cada resultado hay un botón **Descargar otra copia** mientras la ventana siga abierta.

# Generar imagen y video de cada corte con WaveSpeed (12-dic-2026)

- En cada prompt hay dos botones nuevos: **Generar imagen** y **Animar**. Abren una ventana temporal del corte con los dos prompts ya cargados. Puedes ajustarlos solo para esa vez.
- **Imagen**: eliges el modelo (Nano Banana 2.1, Seedream 5.0 Pro o Flux 3) y la resolución, con el precio aproximado. Con Nano Banana puedes añadir hasta 6 fotos de referencia para mantener la cara del artista o de un personaje. El formato (16:9 o 9:16) sale del proyecto.
- **Animar**: en la misma ventana se anima la imagen recién generada, o una imagen tuya. Eliges el modelo de video (Kling 4.0, Seedance 2.5 Flash o MAGI-2), la resolución y los segundos (por defecto, la duración del corte).
- **Guardado inmediato**: si elegiste tu carpeta de proyectos (Chrome o Edge de escritorio), cada archivo se escribe solo en la carpeta del proyecto como `corte-07.png` y `corte-07.mp4`, sin sobrescribir (`corte-07-2.png`…). En el teléfono se descarga en Descargas y, con Drive conectado, se copia en la carpeta del proyecto en Drive.
- Lo generado no se queda en la app: al cerrar la ventana solo queda el archivo guardado. El prompt se marca como usado y debajo se ve el nombre del archivo.
- **Gastos de IA**: cada imagen y cada video se registran con su costo aproximado. La ventana muestra tu saldo de WaveSpeed.
- La clave va como secreto `WAVESPEED_API_KEY` en Cloudflare. El Worker solo permite esos modelos, consultar el resultado, subir fotos de referencia y ver el saldo. La clave nunca llega al navegador.

# Prompts reales escritos por la IA y elección de estilo (12-dic-2026)

- **Generar prompts** ahora le pide a la IA del guion (Gemini, Claude u OpenAI) un párrafo listo para pegar por cada corte: uno para la imagen fija y otro para animarla en video. Antes la app solo armaba una ficha con etiquetas ("Objetivo · …, Personajes · …"), sin IA.
- Cada prompt describe por sí solo a los personajes (rasgos y vestuario) y los lugares, la luz, la paleta, la cámara y el formato, porque la herramienta de imagen no conoce los nombres del guion. Se escriben por tandas de 24 cortes.
- Idioma de los prompts: inglés (recomendado para Midjourney, Flux, Kling, Veo…) o español. Se cambia arriba de los prompts con **Reescribir prompts con IA**.
- La ficha del corte sigue disponible, plegada, debajo de cada prompt.
- Proyectos anteriores: muestran un aviso y el botón **Escribir prompts con IA**.
- **Estilo del video** (paso 02, ambos tipos de proyecto): estilo visual (obligatorio para proponer), tono (hasta 2), paleta y luz, y en "Más detalles" época y lugar, referencias y qué evitar. Entra en la propuesta de guion y en cada prompt. Si cambias el estilo después, la app avisa que hay que reescribir los prompts.
- **Datos de la canción y el artista** (paso 01 de videoclips): título, cantante principal, cómo se ve, vestuario, género, quién aparece y tipo de videoclip. La propuesta incluye al artista con esos rasgos y los prompts recuerdan usar su foto de referencia.

# Paso 05 · Audio con ElevenLabs y teleprompter (12-dic-2026)

- Nuevo paso **05 Audio** en los proyectos narrativos (se habilita al generar los prompts). Botón **Siguiente: audio** al final de los prompts.
- **Preparar audio**: la IA del guion escribe, para cada corte, la narración en español e inglés con un máximo de palabras según su duración, el prompt de efectos de sonido y el prompt de la música de fondo. Todo se puede editar; si un texto supera el máximo, el contador se pone en ámbar.
- **Narración por idioma**: en español y en inglés eliges **Grabarme**, **ElevenLabs** o **No usar**. Con ElevenLabs eliges la voz (con muestra) y el modelo (Eleven v4, Multilingual v2 o Flash v2.5) y generas todas las frases o una por una. Si el audio queda más largo que el corte, lo avisa.
- **Teleprompter**: elige idioma y tramo (todo el video, una escena o un corte). Cuenta regresiva de 3 s, la frase actual en grande, la siguiente debajo y una barra con las marcas de cada corte. Puedes escuchar la música de fondo con auriculares. Al guardar, la toma se corta por corte; para corregir, regrabas solo esa escena o corte. La pantalla del teléfono no se apaga mientras grabas.
- **Música de fondo** (Eleven Music, instrumental, dura lo mismo que el video) y **efectos por corte** (ElevenLabs Sound Effects, hasta 30 s, con opción de bucle).
- **Guardado**: cada audio queda en este navegador y en Drive, en la carpeta del proyecto › Audio (`corte-03-narracion-es.wav`, `corte-03-efecto.mp3`, `musica-de-fondo.mp3`…). En otro dispositivo se descargan de Drive al abrir el paso.
- **Descargas**: narración completa por idioma en un WAV que dura lo mismo que el video (cada frase en su tiempo), ZIP por cortes, ZIP de efectos y cada audio por separado. El ZIP del proyecto incluye `audio.md` con todos los textos y prompts.
- **Gastos de IA**: cada generación de ElevenLabs se registra con caracteres o segundos, créditos y costo estimado. En el paso 05 se ve cuántos créditos te quedan.
- Si un texto, la voz o el modelo cambian, ese audio se marca «por actualizar».
- La clave va como secreto `ELEVENLABS_API_KEY` en Cloudflare; el Worker solo permite voces, saldo, voz, efectos y música, y nunca la envía al navegador.

# Arreglo: error de Gemini al analizar el video (12-dic-2026)

- Gemini rechazaba el análisis con "The specified schema produces a constraint that has too many states". El formato de respuesta pedía una lista de hasta 220 cortes y Gemini lo considera demasiado complejo. Ahora el límite va en las instrucciones y en la app (se conservan los primeros 220), no en el formato que se envía a Gemini.
- Los mensajes de error salían con "••••" entre cada letra cuando las claves están en la nube. Ya se leen normal.

# Botón "Proponer guion" debajo de la historia (12-dic-2026)

- Se quitó el botón de la columna de la Ficha (y el "Siguiente: Historia"). Ahora hay un único botón **Proponer guion** (o **Proponer videoclip**) justo debajo de la tarjeta de la historia o idea visual.
- Sigue desactivado hasta tener la referencia y la historia (en videoclips, la canción analizada), y debajo dice qué falta.
- En el teléfono ocupa todo el ancho al final de la página; se quitó la barra fija inferior para no duplicar el botón.

# Arreglo: aviso "Hay otra versión en Drive" sin motivo (12-dic-2026)

- Google Drive sube el número de versión de un archivo también por cambios internos suyos. La app lo tomaba como si otro dispositivo hubiera cambiado el proyecto y mostraba el aviso cada rato.
- Ahora cada dispositivo recuerda la fecha de la última versión que guardó o abrió (`updated`). El aviso solo aparece si lo que hay en Drive es de verdad distinto y vino de otro lado; si es lo mismo que se guardó aquí, se sigue guardando sin preguntar.

# Proponer guion solo cuando ya hay idea (12-dic-2026)

- En el paso 01 (Referencia) el botón principal ahora es "Siguiente: Historia" (o "Siguiente: Idea visual" en videoclips) y lleva al paso 02. "Proponer guion" ya no aparece ahí.
- En el paso 02, "Proponer guion" queda desactivado hasta que esté todo lo necesario, y debajo dice qué falta: el análisis de referencia y la historia en proyectos narrativos; la canción analizada en videoclips (la idea visual sigue siendo opcional).
- En el teléfono, la barra inferior hace lo mismo y muestra el motivo encima del botón.

# Arreglo: "Conectar Drive" en la biblioteca (12-dic-2026)

- El botón "Conectar Drive" de la biblioteca ahora muestra dentro de la ventana qué pasa ("Conectando con Google Drive…") y, si falla, el motivo: ventana de Google bloqueada por el navegador, ventana cerrada, permiso no dado o sin conexión.
- Al conectar, la biblioteca se carga sola. Si la conexión pasa por la nube (vuelve desde Google), la biblioteca se reabre al regresar.
- La ventana de Google se abre en el mismo toque (se precarga al abrir la biblioteca), para que el teléfono no la bloquee.
- Los avisos (toasts) ahora se ven aunque haya una ventana abierta; antes quedaban tapados detrás del fondo oscuro.

# Biblioteca de canciones y gastos de IA (12-dic-2026)

- **Mi biblioteca de canciones:** en la sección de la canción, el botón "Mi biblioteca" abre una lista de audios guardados en Drive (Contraplano › Canciones). "Subir canciones" admite varios archivos a la vez (hasta 150 MB cada uno). En cada proyecto musical puedes elegir de ahí la canción o la voz aislada, sin volver a subirla. Al reabrir el proyecto se descarga sola. Cambiar o reemplazar una canción de la biblioteca nunca la borra; "Quitar" la manda a la papelera de Drive.
- **Gastos de IA:** el botón "Gastos de IA" (barra inferior) muestra por proyecto cada consulta con su motivo (análisis de video, de canción, propuesta, búsqueda de referencias), proveedor, modelo, tokens y costo estimado, más el total y el subtotal por motivo. Se guarda en `proyecto.json` (`aiUsage`, máx. 500). Tarifas estándar revisadas el 12-dic-2026; Gemini 3.6/3.8 Flash duplican precio desde el 1-ene-2027.

# Canción y voz guardadas en Drive (12-dic-2026)

- Con Drive conectado, la canción y la voz aislada se suben a la carpeta del proyecto (`cancion.<ext>`, `voz.<ext>`, subida reanudable) y `proyecto.json` guarda su id (`music.song.driveId`, `music.vocal.driveId`).
- Al abrir el proyecto (en este u otro dispositivo) se descargan solas y los WAV por corte quedan listos sin volver a adjuntar. La etiqueta muestra "Subiendo a Drive…", "En Drive" o "Descargando de Drive…".
- Si cargas audio sin Drive conectado, se sube al conectar. Al reemplazar la canción, la versión anterior va a la papelera de Drive.

# Color de acento según el tipo de video (12-dic-2026)

- Narrativo mantiene el coral; Videoclip musical usa violeta. El color cambia al elegir el tipo en la Ficha y se conserva al reabrir el proyecto. Los avisos de error y de prompts desactualizados siguen en su color propio.

# Arreglo: la app volvía a pedir claves y Drive (12-dic-2026)

- Con recursos estáticos, Cloudflare no entrega `ctx.access` al Worker, así que el intermediario respondía 401 y la app creía que no había claves en la nube (pedía la clave API) y que Drive no estaba conectado. Ahora el Worker valida el token de Access (`Cf-Access-Jwt-Assertion` o la cookie `CF_Authorization`) con las llaves públicas del equipo. Sin `ACCESS_TEAM`, fija en KV el equipo y la aplicación de la primera sesión válida y después solo acepta esos.

# Drive con conexión única y Ajustes sin claves (12-dic-2026)

- El Worker guarda el permiso de Google Drive (refresh token en KV, nunca en el navegador) y entrega accesos de 1 hora a la app. Conectas Drive una vez y ya no aparece "Reconectar Drive", ni al recargar ni en otro dispositivo. Rutas nuevas: `/api/drive/connect`, `/callback`, `/status`, `/token`, `/disconnect`, todas detrás de Cloudflare Access.
- Ajustes de IA ya no pide claves que estén guardadas en Cloudflare: se ocultan los campos, "Recordar mis claves" y los enlaces para obtener claves, y queda el aviso "Claves guardadas en la nube".
- Se quita el botón "Cargar ejemplo" (era solo para revisar el diseño).
- La barra superior y los pasos 01–04 quedan fijos arriba al desplazarse, en computadora y teléfono.
- La Ficha del proyecto pasa a la izquierda en computadora y va primero en el teléfono al preparar el proyecto (es lo primero que se llena).
- Sin el Worker (abriendo `index.html` en local) todo funciona como antes: inicio de sesión de Google en el navegador y claves pegadas en Ajustes.

# Versión en la nube (12-dic-2026)

- **Publicación en Cloudflare Workers** (`wrangler.jsonc`, `worker/index.js`, `.assetsignore`). El Worker sirve la app y no publica el código del Worker, el README ni las capturas.
- **Claves API como secretos en Cloudflare**: el intermediario `/api/ai/...` añade la clave guardada y llama a Gemini, Claude, OpenAI o YouTube. Solo acepta las rutas y métodos que usa la app, solo llamadas de la propia página y solo con una sesión válida de Cloudflare Access; si Access no está activo, se niega. Ajustes de IA muestra qué claves hay en la nube.
- **Google Drive**: botón Conectar / Reconectar Drive, guardado automático en la carpeta Contraplano (una subcarpeta por proyecto), lista de proyectos de Drive en "Abrir proyecto", subir los borradores del navegador, aviso de conflicto si el proyecto cambió en otro dispositivo (cargar la versión de Drive o guardar la tuya como copia) y estado en el pie de página. Los proyectos vacíos no se suben.
- **Sin conexión**: los cambios quedan pendientes y se suben a Drive al volver internet.
- **Recordar mis claves en este dispositivo** (desmarcado por defecto) y botón para olvidarlas, para quien no use el intermediario.
- **Instalable en el teléfono**: manifiesto, iconos (incluido el de iPhone) y márgenes para la muesca.
- En pantallas táctiles se oculta "Carpeta local" (el guardado en carpeta solo funciona en Chrome o Edge de escritorio).
- CSP ampliada solo para el inicio de sesión de Google y el propio sitio.

Pruebas: flujo completo en escritorio y en iPhone 13 emulado con Drive e intermediario simulados (conectar, autoguardar, listar y abrir desde otro "dispositivo", conflicto, sin conexión, sesión vencida y reconexión, recordar y olvidar claves, llamada a Claude por el intermediario sin clave en el navegador). Sin errores de consola. axe sin infracciones en Abrir proyecto y Ajustes. El Worker se probó con `wrangler dev`: sirve la app y oculta los archivos internos. Las pruebas del intermediario cubren origen, Access (ctx.access y token JWT válido, de otro equipo, vencido o alterado), rutas, métodos e inyección de la clave. Falta probar con Google, Cloudflare y las claves reales.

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

### Guion más compacto (15-dic-2026)
- Espacio bajo la barra superior para que el contenido no quede pegado.
- «Dirección visual, personajes y escenarios»: una fila por personaje o escenario con código, nombre y lo esencial; dos columnas en pantallas anchas y el conteo en el título.
- Al aprobar la propuesta queda plegada en una línea (título, escenas, cortes, duración) y se abre al tocarla.
