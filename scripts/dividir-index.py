#!/usr/bin/env python3
"""Trae a la rama del refactor los cambios de main en el index.html de un solo archivo.

Mientras main siga recibiendo arreglos en index.html (versión antigua), este script vuelve a
partir ese archivo en index.html + src/fuentes.css + src/estilos.css + src/app.js y reaplica los
cambios del refactor (imports, almacenamiento por usuario, gastos a la nube, acceso de pruebas).
Uso: python3 scripts/dividir-index.py <index.html de main> [<tomas.js de main>]
recorte-mp4.js va en src/ (se importa) y reproductor.html en public/ (con la cuenta en la dirección).
tomas.js usa funciones del archivo principal por su nombre: se agrega al final de src/app.js.
Después: revisar el diff y correr las pruebas (npm run check).
"""
import re
import sys

origen = open(sys.argv[1], encoding="utf-8").read().split("\n")


def linea(pred, desde=0):
    for i in range(desde, len(origen)):
        if pred(origen[i]):
            return i
    raise SystemExit("No se encontró el marcador esperado en index.html")


ini_fuentes = linea(lambda l: l.startswith('<style id="fonts">'))
fin_fuentes = linea(lambda l: l == "</style>", ini_fuentes)
ini_estilos = linea(lambda l: l == "<style>", fin_fuentes)
fin_estilos = linea(lambda l: l == "</style>", ini_estilos)
ini_script = linea(lambda l: l == "<script>", fin_estilos)
fin_script = max(i for i, l in enumerate(origen) if l == "</script>")
assert fin_fuentes + 1 == ini_estilos, "Entre los dos <style> apareció algo nuevo: revisar a mano"

fuentes = "\n".join(origen[ini_fuentes + 1:fin_fuentes]) + "\n"
estilos = "\n".join(origen[ini_estilos + 1:fin_estilos]) + "\n"
script = "\n".join(origen[ini_script + 1:fin_script])
sueltos = ('<script src="recorte-mp4.js"></script>', '<script src="tomas.js"></script>')
html = [l for l in origen[:ini_fuentes] + origen[fin_estilos + 1:ini_script] if l not in sueltos] + ['<script type="module" src="/src/main.js"></script>'] + origen[fin_script + 1:]
tomas = open(sys.argv[2], encoding="utf-8").read() if len(sys.argv) > 2 else ""

# ---- Cambios del refactor sobre el script ----
def cambiar(texto, viejo, nuevo, veces=1):
    if texto.count(viejo) < 1:
        raise SystemExit("No se pudo reaplicar un cambio del refactor; revisar a mano:\n" + viejo[:200])
    return texto.replace(viejo, nuevo, veces) if veces else texto.replace(viejo, nuevo)

inicio = script.index("// Precios estándar en US$ por millón de tokens")
fin = script.index("function recordAiUsage(")
script = script[:inicio] + "const MAX_AI_USAGE = 500;\n\n" + script[fin:]
script = cambiar(script, "Object.keys(localStorage)", "almacen.claves()", 0)
script = cambiar(script, "localStorage.", "almacen.", 0)
script = cambiar(script, 'indexedDB.open("contraplano", 1)', 'indexedDB.open(nombreBD("contraplano"), 1)')
script = cambiar(script, 'indexedDB.open("contraplano-audio", 1)', 'indexedDB.open(nombreBD("contraplano-audio"), 1)')
script = cambiar(script, '''function recordWaveUsage(job, { model, purpose, units, unit, cost }) {
  if (state.id !== job.projectId) return;
''', '''function recordWaveUsage(job, { model, purpose, units, unit, cost }) {
  // El gasto se anota en la cuenta aunque el proyecto ya no esté abierto: el dinero se gastó igual.
  reportarGasto({ proveedor: "wavespeed", modelo: model, costo: cost, detalle: purpose });
  if (state.id !== job.projectId) return;
''')
script = cambiar(script, '''    cost: Number.isFinite(cost) ? Math.round(cost * 1e6) / 1e6 : null, unit, credits: Number.isFinite(credits) && credits > 0 ? Math.round(credits) : 0,
  });''', '''    cost: Number.isFinite(cost) ? Math.round(cost * 1e6) / 1e6 : null, unit, credits: Number.isFinite(credits) && credits > 0 ? Math.round(credits) : 0,
  });
  reportarGasto({ proveedor: "elevenlabs", modelo: model, costo: cost, detalle: purpose });''')

script = cambiar(script, 'window.open("reproductor.html?p=" + encodeURIComponent(state.id)', 'window.open("reproductor.html?p=" + encodeURIComponent(state.id) + cuentaEnDireccion()')

cabecera = '''import { aiPrice, aiTokens } from "../compartido/precios.js";
import { reportarGasto } from "./cuentas.js";
import { almacen, nombreBD, cuentaEnDireccion } from "./almacen.js";
import "./recorte-mp4.js";

'''
gancho = '''

// Acceso para las pruebas automáticas (tests/e2e): con módulos, las funciones ya no son globales.
// Solo expone lectura del estado y acciones que la interfaz ya permite; nunca claves.
window.contraplano = Object.freeze({
  get state() { return state; },
  get stage() { return stage; },
  loadDemo,
  setStage,
});
'''
open("src/fuentes.css", "w", encoding="utf-8").write(fuentes)
open("src/estilos.css", "w", encoding="utf-8").write(estilos)
if tomas:
    tomas = tomas.replace("localStorage.", "almacen.").replace("indexedDB.open(", "indexedDB.open(nombreBD(")
    assert "indexedDB.open(nombreBD(" not in tomas, "tomas.js abre IndexedDB: revisar a mano"
    tomas = "\n\n// ---------- Tomas largas (antes tomas.js; usa funciones de este archivo por su nombre) ----------\n" + tomas
open("src/app.js", "w", encoding="utf-8").write(cabecera + script + tomas + gancho)
open("index.html", "w", encoding="utf-8").write("\n".join(html))
print("Listo: index.html, src/fuentes.css, src/estilos.css y src/app.js actualizados desde", sys.argv[1])
