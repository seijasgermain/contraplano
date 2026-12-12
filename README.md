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
- Pega las claves API en la aplicación. Se guardan en la memoria de la pestaña durante la sesión. Las llamadas a los proveedores necesitan conexión a internet.
- Los proyectos ya guardados en disco se abren desde **Carpeta local** o con su archivo **proyecto.json**. Si un proyecto existe solo como borrador en la vista web anterior, expórtalo allí antes de cambiar a la app local. Cada dirección del navegador tiene su propio almacenamiento de borradores y ajustes.
