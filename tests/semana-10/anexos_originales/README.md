# Práctica de campo Semana 10

Reporte exportado de la plantilla estructurada utilizada en semana 9.

- Informe Word: ../RAHY_Peru_Practica_de_Campo_Semana_10.docx
- reporte_ejecucion.json: fichas completas y resultados nuevos.
- reporte_ejecucion.csv: exportación tabular para Excel u otra herramienta.
- reporte_ejecucion.html: reporte legible en navegador.
- registro_defectos_incidencias.json: cero defectos confirmados y bloqueo INC10-01.
- evidencias/01_api.txt: nueva ejecución de API, 11 pruebas aprobadas incluyendo la contenedora.
- evidencias/02_selenium.txt e interfaz/: nueve comprobaciones nuevas de Selenium y seis capturas.

Resultado por casos: 13 aprobados, cero fallidos y un bloqueado de 14 registrados. La tasa sobre los 13 ejecutados es 100%; la ejecución cubre 13/14 casos (92,9%), no cobertura de código. CP09-14 no se ejecutó por falta de ambiente integrado verificado. Los servicios externos están simulados y PGlite es una base aislada. El mensaje order_save_failed de la API corresponde al fallo de almacenamiento inyectado S06-10 que pasó; no es un defecto observado.

Repetición desde la raíz:

```sh
node --import ./tests/helpers/register-ts.mjs --test tests/field-practice-06.integration.mjs
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3108
python tests/functional/field_practice_10_selenium.py --chrome-binary /ruta/a/Chrome
```

Selenium requiere las dependencias de tests/functional/requirements-semana8.txt. En esta ejecución se usó el runtime Python de Codex con PYTHONPATH=/private/tmp/rahy-selenium-deps y SE_CACHE_PATH=/private/tmp/rahy-selenium-cache. El escenario conserva los datos sintéticos S08 para repetir los casos registrados; las evidencias nuevas se guardan en semana-10. El servidor de fixture intercepta todas las API en localhost. No hubo despliegue ni operaciones sobre producción.
