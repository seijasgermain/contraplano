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

Para cambiar una clave, edita ese secreto; no hay que volver a publicar. En **Ajustes de IA** verás “Claves guardadas en la nube: … ✓”. Si pegas una clave en Ajustes, esa pestaña usa la tuya en lugar de la guardada.

(Opcional, solo si configuras Access como aplicación aparte en Zero Trust en lugar de la pestaña Access del Worker: agrega también el secreto `ACCESS_TEAM` con el nombre de tu equipo, por ejemplo `miequipo`.)

### 4. Guardar proyectos en Google Drive
La app guarda cada proyecto en tu Drive, en la carpeta **Contraplano**, con una subcarpeta por proyecto (`proyecto.json`, `guion.md`, `prompts.md`, `historial.md`). Usa el permiso `drive.file`: solo ve los archivos que ella misma creó.

1. Entra en [console.cloud.google.com](https://console.cloud.google.com) y crea un proyecto (por ejemplo “Contraplano”).
2. **APIs y servicios** → **Biblioteca** → busca **Google Drive API** → **Habilitar**.
3. **Google Auth Platform** (pantalla de consentimiento): tipo **Externo**, nombre de la app “Contraplano”, tu correo como soporte. En **Público**, déjala en **Prueba** y agrega tu correo como usuario de prueba. En **Acceso a datos**, agrega el permiso `.../auth/drive.file`.
4. **Clientes** → **Crear cliente** → tipo **Aplicación web**. En **Orígenes de JavaScript autorizados** pon la dirección de tu Worker, por ejemplo `https://contraplano.<tu-subdominio>.workers.dev` (sin barra final).
5. Copia el **ID de cliente** (termina en `.apps.googleusercontent.com`) y pégalo en `index.html`, en la línea `const GOOGLE_CLIENT_ID = "";`. Este ID no es secreto.

Con eso aparece el botón **Conectar Drive** arriba. Cada cambio se guarda solo en Drive unos segundos después. Si no hay internet, queda pendiente y se sube al volver la conexión. Si el mismo proyecto cambió en otro dispositivo, la app pregunta qué versión conservar. La sesión de Google dura una hora; después aparece **Reconectar Drive** (un toque).

### 5. Instalarla en el teléfono
Abre la dirección del Worker en el teléfono, entra con tu correo y:
- **iPhone (Safari)**: Compartir → **Agregar a pantalla de inicio**.
- **Android (Chrome)**: menú ⋮ → **Instalar app** o **Agregar a la pantalla principal**.
