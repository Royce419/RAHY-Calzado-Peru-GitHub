# Práctica de campo de la semana 8

PF-08-01: prueba funcional básica con Selenium WebDriver sobre la interfaz real de RAHY, desde el detalle de un calzado hasta la confirmación y el vaciado de la bolsa. La sesión, el catálogo dinámico, el inventario y la respuesta de pedidos se simulan en localhost. No es una compra real ni una prueba completa del backend de producción.

## Archivos

- Informe: `../RAHY_Peru_Practica_de_Campo_Semana_8.docx`.
- Automatización: `../../../tests/functional/field_practice_08_selenium.py`.
- Dependencia: `../../../tests/functional/requirements-semana8.txt` (Selenium 4.37.0).
- Datos: `datos/escenario.json` y `datos/COMPROBANTE_FICTICIO.png` (PNG de un píxel, no un pago).
- Resultados: `evidencias/resultado.json`, `ejecucion.txt` y `solicitudes_simuladas.json`.
- Capturas: `01_talla_seleccionada.png`, `02_bolsa_dos_pares.png`, `03_formulario_completo.png`, `04_confirmacion_simulada.png` y `05_bolsa_vacia.png`.
- Trazabilidad: `evidencias/entorno.json` e `integridad_sha256.txt`.
- `evidencias/ensayo_inicial/` conserva una ejecución histórica que falló por leer el texto de confirmación antes de terminar la transición visual. El script final espera explícitamente el código esperado; el ensayo histórico no es el resultado final.

## Preparación

Desde la raíz del repositorio:

```sh
npm ci
npm run build
npm run start -- --hostname 127.0.0.1 --port 3108
```

La última orden mantiene el servidor local abierto. En otra terminal, crear un entorno Python separado (por ejemplo `/private/tmp/rahy-s08-venv` en macOS) e instalar la dependencia:

```sh
python3 -m venv /private/tmp/rahy-s08-venv
/private/tmp/rahy-s08-venv/bin/python -m pip install -r tests/functional/requirements-semana8.txt
/private/tmp/rahy-s08-venv/bin/python tests/functional/field_practice_08_selenium.py
```

Se requiere Google Chrome instalado y conectividad inicial para que Selenium Manager descargue el controlador oficial compatible. Puede indicarse el binario con `--chrome-binary` o con `CHROME_BINARY`. En otros sistemas, ajustar la ruta del entorno virtual. Los puertos se cambian con `--app-port` y `--fixture-port`.

La ejecución documentada usó el Python del entorno Codex, Selenium instalado en una carpeta temporal y las variables `PYTHONPATH=/private/tmp/rahy-selenium-deps`, `SE_CACHE_PATH=/private/tmp/rahy-selenium-cache` y `SE_AVOID_STATS=true`. No son necesarias para una instalación estándar en un entorno virtual.

## Pasos y resultado esperado

1. Abrir `http://127.0.0.1:3109/?producto=1000000` y esperar el modelo CALZADO PRUEBA S08.
2. Elegir talla 40 y verificar la selección.
3. Añadir un par a la bolsa y comprobar S/100.
4. Aumentar a dos pares y comprobar S/200.
5. Continuar con el pedido, completar los datos ficticios e intentar enviar sin comprobante: no debe emitirse POST de pedido.
6. Adjuntar el archivo ficticio y comprobar la vista previa.
7. Confirmar: el servicio simulado valida el formulario recibido y devuelve HTTP 201 con RAHY-TEST-S08. La interfaz debe mostrar ese código.
8. Finalizar y abrir la bolsa: contador cero y mensaje de bolsa vacía.

El script valida los pasos con aserciones y esperas explícitas. Guarda el resultado incluso al fallar y termina con código distinto de cero ante una excepción. La sesión de Chrome usa un perfil temporal, sin la sesión personal del usuario.

## Separación de servicios

El servidor de pruebas en 127.0.0.1:3109 intercepta todas las rutas `/api/`. Solo reenvía la portada y los recursos estáticos al Next.js local en 3108. Rutas administrativas y APIs no previstas se rechazan. La prueba no envía pedidos al endpoint real, no actualiza inventario y no verifica pagos.

La imagen del producto reutiliza una foto local del catálogo, pero el modelo y el precio son ficticios. La autenticación simulada representa una precondición; no prueba el inicio de sesión. La confirmación visible demuestra la reacción de la interfaz al contrato de la API simulada, no la persistencia real en PostgreSQL. La semana 6 contiene una prueba de backend aislado complementaria.

## Referencias

- Selenium Manager: https://www.selenium.dev/documentation/selenium_manager/
- Esperas de WebDriver: https://www.selenium.dev/documentation/webdriver/waits/

No se realizó un despliegue ni un push durante esta práctica. Los archivos de entrega permanecen en el repositorio local.
