"""Ejecuta las pruebas Python y guarda los resultados de la práctica 7."""
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import platform
import sys
import unittest
from zoneinfo import ZoneInfo

CODIGO = Path(__file__).resolve().parent
PRACTICA = CODIGO.parent
ROOT = PRACTICA.parents[1]


def main():
    inicio = datetime.now(timezone.utc)
    salida = PRACTICA / "evidencias/ejecucion_python"
    salida.mkdir(parents=True, exist_ok=True)
    suite = unittest.defaultTestLoader.discover(str(CODIGO), pattern="test_unitarias.py")
    registro = io.StringIO()
    resultado = unittest.TextTestRunner(stream=registro, verbosity=2).run(suite)
    texto = registro.getvalue()
    print(texto, end="")
    (salida / "01_unitarias.txt").write_text(texto, encoding="utf-8")
    archivos = [CODIGO / "test_unitarias.py", CODIGO / "puente_rahy.mjs",
                CODIGO / "ejecutar.py", ROOT / "lib/shoe-size.ts",
                ROOT / "lib/order-registration.ts"]
    total = resultado.testsRun
    fallos = len(resultado.failures)
    errores = len(resultado.errors)
    omitidas = len(resultado.skipped)
    resumen = {
        "inicioUTC": inicio.isoformat(),
        "finUTC": datetime.now(timezone.utc).isoformat(),
        "fechaLima": inicio.astimezone(ZoneInfo("America/Lima")).isoformat(),
        "python": platform.python_version(), "herramienta": "Python unittest",
        "estado": "APROBADO" if resultado.wasSuccessful() and total > 0 else "FALLIDO",
        "pruebas": total, "aprobadas": total - fallos - errores - omitidas,
        "fallidas": fallos, "errores": errores, "omitidas": omitidas,
        "alcance": "Aserciones Python sobre tres funciones TypeScript reales mediante adaptador Node.js",
        "coberturaFuncional": {"tallas": 21, "identidad": 10, "disponibilidad": 7},
        "coberturaCodigo": "No medida por esta ejecución Python; el porcentaje de Node.js anterior es histórico",
        "sha256": {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                   for p in archivos},
    }
    (salida / "00_resumen.json").write_text(
        json.dumps(resumen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0 if resumen["estado"] == "APROBADO" else 1


if __name__ == "__main__":
    sys.exit(main())
