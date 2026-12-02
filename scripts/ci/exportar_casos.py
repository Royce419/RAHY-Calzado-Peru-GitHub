#!/usr/bin/env python3
"""Convierte la matriz de casos (Matriz_Trazabilidad.xlsx) en tests/casos/casos.json.

Uso:
    pip install openpyxl
    python scripts/ci/exportar_casos.py ruta/Matriz_Trazabilidad.xlsx

Lee las hojas «Registro de casos» y «Ejecución». De la columna «Evidencia de ejecución»
toma los archivos tests/*.mjs que respaldan cada caso; ese vínculo es el que usa
scripts/ci/reporte-casos.mjs para marcar cada CP-RP según los resultados del pipeline.
"""
import json
import re
import sys
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit("Falta openpyxl: pip install openpyxl")

if len(sys.argv) != 2:
    sys.exit(__doc__)

origen = Path(sys.argv[1])
if not origen.is_file():
    sys.exit(f"No existe el archivo: {origen}")

destino = Path(__file__).resolve().parents[2] / "tests" / "casos" / "casos.json"
libro = openpyxl.load_workbook(origen, data_only=True)


def tabla(nombre):
    if nombre not in libro.sheetnames:
        sys.exit(f"La hoja «{nombre}» no existe en {origen.name}")
    filas = list(libro[nombre].iter_rows(values_only=True))
    try:
        inicio = next(i for i, f in enumerate(filas) if f and f[0] == "Código")
    except StopIteration:
        sys.exit(f"No se encontró la cabecera «Código» en la hoja «{nombre}»")
    cabecera = filas[inicio]
    return [dict(zip(cabecera, f)) for f in filas[inicio + 1:] if f and str(f[0] or "").startswith("CP-")]


casos = {}
for f in tabla("Registro de casos"):
    casos[f["Código"]] = {
        "codigo": f["Código"], "requisito": f["Requisito"], "criterio": f["Criterio ID"],
        "funcionalidad": f["Funcionalidad"], "tipo": f["Tipo"], "prioridad": f["Prioridad"],
        "caso": f["Caso de prueba"], "resultadoEsperado": f["Resultado esperado"],
    }

for f in tabla("Ejecución"):
    caso = casos.get(f["Código"])
    if caso is None:
        print(f"Aviso: {f['Código']} está en «Ejecución» pero no en «Registro de casos»", file=sys.stderr)
        continue
    evidencia = str(f["Evidencia de ejecución"] or "")
    archivos = sorted({a for a in re.findall(r"tests/[\w./-]+\.(?:mjs|py)", evidencia) if "/semana-" not in a})
    # Casos con una prueba dedicada en el pipeline (k6/benchmark o navegador): esa prueba es su vínculo CI;
    # los scripts citados en la evidencia quedan como apoyo en «scripts».
    codigo = f["Código"].lower()
    dedicadas = [r for r in (f"tests/nonfunctional/{codigo}.nonfunctional.mjs", f"tests/e2e/{codigo}.e2e.mjs")
                 if (destino.parents[2] / r).is_file()]
    if dedicadas:
        caso["scripts"] = [a for a in archivos if a not in dedicadas]
        archivos = dedicadas
    caso["archivos"] = archivos
    caso["requiereUI"] = "aceptación UI pendiente" in evidencia
    caso["estadoExcel"] = f["Estado"]
    caso["ejecucion"] = "automatizada" if archivos else ("historica" if "semana-7" in evidencia else "pendiente")
    caso["herramientaPendiente"] = evidencia.replace("Pendiente de generar con ", "") if caso["ejecucion"] == "pendiente" else None

sin_ejecucion = [c for c, v in casos.items() if "ejecucion" not in v]
if sin_ejecucion:
    sys.exit(f"Casos sin fila en «Ejecución»: {', '.join(sin_ejecucion)}")

raiz = destino.parents[2]
faltan = sorted({a for c in casos.values() for a in c["archivos"] if not (raiz / a).is_file()})
if faltan:
    sys.exit("La matriz referencia archivos que no existen: " + ", ".join(faltan))

destino.parent.mkdir(parents=True, exist_ok=True)
destino.write_text(json.dumps(list(casos.values()), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{len(casos)} casos exportados a {destino.relative_to(raiz)}")
