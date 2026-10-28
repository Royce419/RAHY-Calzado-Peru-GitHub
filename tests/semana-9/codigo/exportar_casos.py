"""Valida y exporta la plantilla estructurada de la práctica 9."""
import csv
import html
import json
from pathlib import Path

PRACTICA = Path(__file__).resolve().parents[1]
CAMPOS = ["id", "titulo", "prioridad", "historia_usuario", "nivel",
          "precondiciones", "datos_prueba", "pasos", "resultado_esperado",
          "criterio_aceptacion", "estado", "resultado_obtenido", "evidencia",
          "automatizacion"]


def main():
    registro = json.loads((PRACTICA / "registro_casos.json").read_text(encoding="utf-8"))
    casos = registro["casos"]
    ids = set()
    for caso in casos:
        for campo in CAMPOS:
            if campo not in caso:
                raise ValueError(f"{caso.get('id')}: falta {campo}")
        for campo in ("id", "titulo", "prioridad", "datos_prueba", "pasos",
                      "resultado_esperado", "criterio_aceptacion"):
            if not caso[campo]:
                raise ValueError(f"{caso['id']}: {campo} vacío")
        if caso["id"] in ids:
            raise ValueError(f"Identificador duplicado: {caso['id']}")
        ids.add(caso["id"])
    salida = PRACTICA / "reportes"
    salida.mkdir(exist_ok=True)
    filas = [{campo: " | ".join(caso[campo]) if isinstance(caso[campo], list)
              else caso[campo] for campo in CAMPOS} for caso in casos]
    with (salida / "casos.csv").open("w", newline="", encoding="utf-8-sig") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=CAMPOS)
        escritor.writeheader()
        escritor.writerows(filas)
    (salida / "casos.json").write_text(
        json.dumps(registro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    encabezado = "".join(f"<th>{html.escape(c)}</th>" for c in CAMPOS)
    cuerpo = "".join("<tr>" + "".join(
        f"<td>{html.escape(str(fila[c]))}</td>" for c in CAMPOS) + "</tr>" for fila in filas)
    (salida / "casos.html").write_text(
        '<!doctype html><html lang="es"><meta charset="utf-8">'
        '<title>Registro de casos de semana 9</title><style>'
        'body{font-family:Arial;margin:24px}table{border-collapse:collapse}'
        'td,th{border:1px solid #ccc;padding:10px;min-width:100px}'
        'th{background:#eee}td{vertical-align:top}</style>'
        '<h1>Registro de casos de semana 9</h1>'
        '<p>Plantilla estructurada. Esta exportación no ejecuta pruebas ni cambia sus estados.</p>'
        f'<table><thead><tr>{encabezado}</tr></thead><tbody>{cuerpo}</tbody></table></html>',
        encoding="utf-8")
    print(f"APROBADO: {len(casos)} fichas válidas; exportadas a {salida}")


if __name__ == "__main__":
    main()
