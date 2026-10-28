# Práctica de campo 8

Informe: `Informe_Practica_Campo_8.docx`.

## Código Selenium

`codigo/field_practice_08_selenium.py` automatiza la interfaz real con API local simulada.
`datos/` contiene el escenario y el archivo ficticio.
`datos/COMPROBANTE_FICTICIO.png` es una imagen visible con importe simulado de adelanto S/50, total S/200 y saldo S/150. Incluye la leyenda «SOLO PRUEBAS — SIN VALIDEZ DE PAGO» y no acredita un pago. La fecha pertenece al escenario ficticio. El SVG editable está junto al PNG. Selenium usa el PNG existente y no lo reemplaza por una imagen en blanco. La prueba comprueba la carga del archivo y la respuesta de una API simulada; no verifica la autenticidad del pago.
`evidencias/ejecucion_2026-10-24/` contiene la ejecución comprobada, capturas y resultados.
Las ejecuciones posteriores se guardan en `evidencias/ultima_ejecucion/`.

Desde la raíz del repositorio, con Chrome y Python disponibles:

```sh
python -m pip install -r tests/semana-8/codigo/requirements.txt
npm run start -- --hostname 127.0.0.1 --port 3108
```

En otra terminal:

```sh
python tests/semana-8/codigo/field_practice_08_selenium.py
```

El servidor requiere una compilación válida de RAHY. Para indicar Chrome manualmente se puede añadir `--chrome-binary` y su ruta. Los scripts se ejecutan dentro de este repositorio, no como una aplicación independiente.

## Material anterior

`anexos_originales/` conserva el soporte histórico y sus rutas originales. El informe Word mantiene sus referencias a `docs/trabajo-de-campo/`, que sigue disponible; aquí se reúne una copia del material para la entrega. Las rutas actuales para ejecutar el código son las de esta guía. Los archivos originales de `tests/functional/` y las pruebas compartidas se conservan para mantener compatibilidad.
