# Contraplano

Contraplano es una aplicación web de planeación audiovisual. El archivo editable es [index.html](index.html) y contiene el HTML, los estilos y el código JavaScript. Puedes trabajar en la carpeta con Codex en modo Code o con cualquier editor que tenga acceso a tus archivos locales.

## Abrir la carpeta en modo Code

1. Extrae el ZIP. Se creará la carpeta **Contraplano**.
2. En Codex o tu editor, elige **Abrir carpeta** y selecciona **Contraplano**. Para editar desde tu equipo, usa esa carpeta como espacio de trabajo local.
3. Abre **index.html** para editar la app. Guarda los cambios y recarga el navegador para verlos.

## Probar en tu navegador

Desde una terminal abierta dentro de **Contraplano**, inicia el servidor local con Python 3.

Windows

    py -m http.server 3000 --bind 127.0.0.1

macOS o Linux

    python3 -m http.server 3000 --bind 127.0.0.1

Abre http://127.0.0.1:3000 en el navegador. Para elegir una carpeta y guardar allí desde la página, usa Chrome o Edge de escritorio y concede permiso de escritura. Puedes detener el servidor con Ctrl+C.

## Ajustes y proyectos

- En **Ajustes de IA**, elige Gemini, Claude u OpenAI, el modelo y el esfuerzo compatible. Cuando el guion usa Claude u OpenAI, la sección **Gemini para análisis** permite elegir su modelo y esfuerzo por separado.
- Claves API: en la versión publicada en Cloudflare se guardan como secretos (ver más abajo). También puedes pegarlas en la aplicación: se guardan en la memoria de la pestaña, o en este navegador si marcas **Recordar mis claves en este dispositivo**. Las llamadas a los proveedores necesitan conexión a internet.
- Los proyectos ya guardados en disco se abren desde **Carpeta local** o con su archivo **proyecto.json**. Si un proyecto existe solo como borrador en la vista web anterior, expórtalo allí antes de cambiar a la app local. Cada dirección del navegador tiene su propio almacenamiento de borradores y ajustes.

## Publicar en la nube (Cloudflare) y usarla desde el teléfono

La app se publica como un **Worker de Cloudflare** (plan gratuito). El Worker sirve la página y además hace de intermediario para tus claves API, que se guardan como **secretos cifrados** en Cloudflare: las registras una sola vez y sirven en todos tus dispositivos. Las claves nunca llegan al navegador.

### 1. Publicar el repositorio
1. Entra en [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Import a repository**.
2. Conecta GitHub y elige `seijasgermain/contraplano`, rama `main`.
3. Deja el comando de despliegue por defecto (`npx wrangler deploy`). No hace falta comando de build.
4. Al terminar tendrás una dirección del tipo `https://contraplano.<tu-subdominio>.workers.dev`. Cada cambio que se fusione en `main` se publica solo.

### 2. Protegerla con Cloudflare Access (solo tú entras)
1. En el Worker **contraplano**, abre la pestaña **Access** → **Protect this Worker behind Access**. Si es la primera vez, Cloudflare te pedirá activar Zero Trust (gratis hasta 50 usuarios) y elegir un nombre de equipo.
2. Elige **All traffic** y una política que permita solo tu correo (**Emails** → tu correo). Guarda con **Apply Access**.
3. Al abrir la app te pedirá tu correo y te enviará un código. La sesión dura lo que indiques en la política (por ejemplo, 1 mes).

Sin Access el intermediario se niega a usar las claves, así nadie más puede gastarlas.

### 3. Registrar tus claves API (una sola vez)
En el Worker → **Settings** → **Variables and Secrets** → **Add**, tipo **Secret**:

| Nombre | Qué es |
|---|---|
| `GEMINI_API_KEY` | Clave de Gemini (necesaria para analizar video y canciones) |
| `ANTHROPIC_API_KEY` | Clave de Claude (si usas Claude para el guion) |
| `OPENAI_API_KEY` | Clave de OpenAI (si usas OpenAI para el guion) |
| `YOUTUBE_API_KEY` | Opcional. Si no está, se usa la de Gemini |
| `GETSONGBPM_API_KEY` | Opcional. Clave gratuita de [GetSongBPM](https://getsongbpm.com/api) para "Buscar videoclips por BPM" (canciones reales con ese tempo) |
| `ELEVENLABS_API_KEY` | Opcional. Clave de ElevenLabs para generar narración, música de fondo y efectos (paso 05 · Audio) |
| `WAVESPEED_API_KEY` | Opcional. Clave de WaveSpeed para generar la imagen, el video y el lipsync de cada corte desde los prompts |

Para cambiar una clave, edita ese secreto; no hay que volver a publicar. En **Ajustes de IA** verás “Claves guardadas en la nube: … ✓”. Si pegas una clave en Ajustes, esa pestaña usa la tuya en lugar de la guardada.

(Opcional: el Worker valida la sesión de Access y recuerda tu equipo tras el primer ingreso. Si prefieres fijarlo desde el inicio, agrega el secreto `ACCESS_TEAM` con el nombre de tu equipo, por ejemplo `miequipo`.)

### 4. Guardar proyectos en Google Drive (conectas una sola vez)
La app guarda cada proyecto en tu Drive, en la carpeta **Contraplano**, con una subcarpeta por proyecto (`proyecto.json`, `guion.md`, `prompts.md`, `historial.md`). Usa el permiso `drive.file`: solo ve los archivos que ella misma creó.

El Worker guarda el permiso de Drive (en un almacenamiento KV que Cloudflare crea solo al publicar) y le da a la app accesos de 1 hora cuando los necesita. Conectas una vez y no vuelve a pedírtelo en ningún dispositivo.

1. En [console.cloud.google.com](https://console.cloud.google.com) crea un proyecto y habilita **Google Drive API**.
2. **Google Auth Platform**: público **Externo**, agrega el permiso `.../auth/drive.file` en **Acceso a datos** y, en **Público**, pulsa **Publicar app** (pasa a "En producción"). Con solo `drive.file` Google no pide verificación. Si la dejas en "Prueba", Google corta el permiso cada 7 días.
3. **Clientes** → cliente de tipo **Aplicación web**:
   - Orígenes de JavaScript autorizados: `https://contraplano.<tu-subdominio>.workers.dev`
   - URIs de redireccionamiento autorizados: `https://contraplano.<tu-subdominio>.workers.dev/api/drive/callback`
4. El **ID de cliente** va en `wrangler.jsonc` (`vars.GOOGLE_CLIENT_ID`) y en `index.html` (`GOOGLE_CLIENT_ID`, respaldo cuando la app se abre sin el Worker). No es secreto.
5. En el cliente, **Agregar secreto** y copia el **secreto del cliente**. Guárdalo en Cloudflare como Secret `GOOGLE_CLIENT_SECRET`.

En la app, pulsa **Conectar Drive** una vez y acepta en Google. Cada cambio se guarda solo en Drive unos segundos después. Si no hay internet, queda pendiente y se sube al volver la conexión. Si el mismo proyecto cambió en otro dispositivo, la app pregunta qué versión conservar.

### 5. Instalarla en el teléfono
Abre la dirección del Worker en el teléfono, entra con tu correo y:
- **iPhone (Safari)**: Compartir → **Agregar a pantalla de inicio**.
- **Android (Chrome)**: menú ⋮ → **Instalar app** o **Agregar a la pantalla principal**.

## Pruebas automáticas

Ninguna prueba usa claves reales ni gasta dinero: las APIs se simulan.

```bash
npm install          # una vez
npm test             # Worker y lógica (Vitest)
npm run test:cobertura  # igual, con cobertura (las reglas de src/dominio deben quedar ≥ 80 %)
npm run test:e2e     # recorridos en teléfono y escritorio (Playwright)
                     # capturas: se comparan en GitHub; si un cambio de pantalla es intencional, borra la captura en tests/e2e/capturas y GitHub crea la nueva
```

- `tests/unitarias/`: reglas (`src/dominio`), casos de uso (`src/casos`) y datos de pantallas.
- `tests/worker/`: la nube (Access, claves que nunca salen, rutas permitidas, streaming contra el 524, Drive, cuentas, entrar con Google).
- `tests/e2e/`: la app tal como está (inicio, ejemplo → propuesta → prompts → marcar usado, errores de IA) y capturas de referencia.
- GitHub Actions (`.github/workflows/pruebas.yml`) corre todo en cada push y PR. Nada de esto se publica en la web (`.assetsignore`).

## Estructura (arquitectura limpia)

La app y la nube están ordenadas en capas. Cada capa solo mira hacia adentro, y ESLint lo comprueba solo (`npm run lint` falla si una pantalla llama directo a un proveedor, por ejemplo).

| Capa | App (`src/`) | Nube (`worker/`) |
| --- | --- | --- |
| Reglas (dominio): sin red ni pantalla | `dominio/` (proyecto, cortes, vestuario, fichas, audio, tiempos, modelos, cuentas) | `dominio/` (entrar con Google) |
| Acciones (casos de uso) | `casos/` (sesión) | `casos/` (cuentas, gastos) y `datos/` (esquema D1) |
| Proveedores (adaptadores) | `proveedores/` (nube de cuentas, almacenamiento del navegador, formato de las IA, recorte de MP4) | `proveedores/` (Access, proxy a las IA, streaming, Google, cifrado) |
| Pantallas / entrada | `pantallas/` (pasos, cortes, reparto, idea, cuentas) | `entrada/` (rutas `/api/...`) |
| Raíz de composición | `equipo.js` (conecta casos con proveedores) y `main.js` | `index.js` |

- `src/app.js` es el código anterior, que se va vaciando tema por tema hacia estas capas.
- `index.html`: el HTML de la app. `public/`: archivos que se copian tal cual (privacidad, condiciones, reproductor, manifiesto, íconos).
- `npm run build` arma todo en `dist/index.html`, **un solo archivo como antes** (misma política de seguridad). `wrangler deploy` lo hace solo antes de publicar (`build` en `wrangler.jsonc`) y publica `dist/`.
- `npm run dev`: la app en http://localhost:5173 para trabajar (sin el Worker). `npm run preview`: app + Worker con `wrangler dev`.

## Cuentas de usuario (Etapa 3)

Se encienden solas cuando el Worker tiene la base de datos D1 (`DB` en `wrangler.jsonc`; Cloudflare la crea al publicar). Sin ella, todo funciona como antes.

1. Secreto nuevo en Cloudflare (Settings → Variables and Secrets, tipo Secret): `TOKEN_KEY` = un texto largo al azar. Cifra los permisos de Drive de cada usuario.
2. Al abrir la app por primera vez con cuentas, pide crear la **cuenta de administradora** (solo con la sesión de Cloudflare Access, o con el correo de la variable `ADMIN_EMAIL`). Esa cuenta hereda la conexión de Drive que ya existía y los borradores de ese navegador.
3. Administración (botón con tu inicial arriba): invitar por enlace (7 días, un solo uso, límite por defecto US$ 10 al mes), límite por persona, enlace de nueva contraseña (24 horas), activar/desactivar.
4. Mientras Cloudflare Access siga activo, cada persona invitada también debe estar permitida en Access. Para retirarlo (Etapa 7): variable `CLOUDFLARE_ACCESS` = `no` y quitar la aplicación de Access del Worker.

### Entrar con Google (Gmail)

Con `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (los mismos de Drive), la pantalla de entrar muestra **«Entrar con Google»**:

1. En Google Cloud Console → APIs y servicios → Credenciales → el cliente OAuth de Contraplano → **URI de redireccionamiento autorizados**, agrega `https://<tu-worker>/api/auth/google/vuelta` (junto a la de Drive, `/api/drive/callback`).
2. Solo por invitación: la administradora invita un Gmail y esa persona entra con «Entrar con Google» usando ese correo (o abriendo el enlace). Un Gmail sin invitación no crea nada.
3. Si el correo ya tenía cuenta con contraseña, Google se une a la misma cuenta. La contraseña queda solo como respaldo de las administradoras; las demás personas entran con Google.
4. Se piden solo nombre, correo y foto (`openid email profile`), con PKCE, `state` y `nonce` de un solo uso. Drive se sigue pidiendo aparte.

Sesión: cookie `cp_sesion` (HttpOnly, Secure, SameSite=Lax) de 30 días que se renueva sola a la mitad; «Salir» la borra en la nube; cambiar la contraseña o desactivar una cuenta cierra sus otras sesiones; 5 intentos fallidos = 15 minutos de espera.

El gasto de texto (Gemini, Claude, OpenAI) lo mide la nube con los tokens de cada respuesta (`compartido/precios.js`). Imágenes, videos y audio los informa la app al terminar. Al pasar el límite del mes (hora de Lima), las llamadas que cuestan responden 402 con un mensaje claro; lo gratis sigue funcionando.

Pruebas: `tests/worker/cuentas.test.js` (nube con SQLite en memoria) y `tests/nube/` (app + Worker real con D1 local vía `wrangler dev`).

## Worker de ensayo (staging)

`contraplano-staging` publica esta rama sin tocar producción. En Cloudflare: Deploy command `npx wrangler deploy --env staging --name contraplano-staging`, Branch control en la rama del refactor, y en Variables and Secrets `ADMIN_EMAIL` (Text), `TOKEN_KEY` y `GOOGLE_CLIENT_SECRET` (Secret). En Google Cloud, redirecciones `/api/auth/google/vuelta` y `/api/drive/callback` con el dominio de staging. `/api/estado` debe mostrar `"cuentas":{"activas":true…}`.

Staging va en **modo simulado** (`SIMULADO=si` en `wrangler.jsonc`): la IA, WaveSpeed, ElevenLabs, YouTube y Deezer responden con ejemplos (`worker/dominio/simulado.js`, archivos en `public/simulado/`) y no se gasta nada; la app muestra una franja «Modo simulado». Drive sigue siendo real. Pruebas: `tests/simulado/`.

## Higgsfield (plan de quien administra)

Se conecta desde Administración › Claves de servicios, sin claves ni variables nuevas (necesita `TOKEN_KEY`). Contraplano entra al servidor MCP de Higgsfield con OAuth y se identifica con el documento público `/api/higgsfield/cliente.json` (CIMD): esa ruta debe abrir sin iniciar sesión, así que Cloudflare Access no puede taparla. Si cambia el dominio de la app, hay que conectar de nuevo. Código: `worker/entrada/rutas-higgsfield.js`.

## Llave del dispositivo para gastar

Con cuentas, cada gasto de IA exige que el dispositivo tenga su llave (huella o cara) y un permiso de 30 días. Lo explica `CAMBIOS.md`. Si la administración pierde todos sus dispositivos: en Cloudflare, Variables and Secrets, agrega `LLAVE_ADMIN_LIBRE` = `si`, activa el dispositivo nuevo con la huella (sirve también si ya figuraba «Esperando aprobación») y vuelve a borrar la variable.
