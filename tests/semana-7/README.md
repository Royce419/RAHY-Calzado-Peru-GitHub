# Práctica de campo 7 en Python

## Código principal

- `codigo/test_unitarias.py`: 38 pruebas con `unittest`, con datos, valores esperados y aserciones en Python.
- `codigo/ejecutar.py`: ejecutor Python que guarda la salida y el resumen JSON.
- `codigo/puente_rahy.mjs`: adaptador sin aserciones que llama a las funciones TypeScript reales del proyecto. Se necesita porque RAHY está implementado en TypeScript.
- `Informe_Practica_Campo_7.docx`: informe actualizado para la entrega en Python.
- `evidencias/ejecucion_python/`: resultados actuales de Python.
- `evidencias/historicas/` y `codigo/referencia_javascript/`: material anterior, identificado como referencia.

## Ejecutar en Visual Studio Code

Se requiere Python 3.9 o posterior, Node.js compatible con el proyecto y las dependencias de RAHY instaladas. Python usa únicamente su biblioteca estándar; no requiere pip, Selenium ni iniciar Next.js. El adaptador necesita los archivos `lib/shoe-size.ts`, `lib/order-registration.ts` y `tests/helpers/register-ts.mjs` del mismo repositorio.

Desde la raíz del repositorio:

```sh
python3 tests/semana-7/codigo/ejecutar.py
```

Si abriste solo la carpeta `tests/semana-7`:

```sh
python3 codigo/ejecutar.py
```

En Windows usa `python` en lugar de `python3` si corresponde a tu instalación. Para ejecutar directamente la suite, sin guardar el resumen:

```sh
python3 tests/semana-7/codigo/test_unitarias.py
```

## Alcance y resultados

Se evalúan las funciones reales `isValidShoeSize`, `registrationItemsKey` y `availableForRegistration`. Las 38 pruebas se distribuyen en 21 de tallas, 10 de identidad del pedido y 7 de disponibilidad. No se sustituye la lógica del proyecto por un modelo Python.

Los mensajes JSON del adaptador representan explícitamente valores que Python/JSON no transportan directamente: `undefined`, `NaN`, infinitos, símbolos y objetos con conversión numérica. El adaptador los reconstruye antes de invocar las funciones. Para verificar ausencia de mutaciones devuelve también los argumentos después de la llamada.

La suite comprueba unidades de lógica; el adaptador agrega una dependencia de ejecución en Node.js. No utiliza navegador, red, base de datos ni credenciales. Las pruebas no validan el flujo integrado de pedidos.

El resumen muestra casos ejecutados, aprobados, fallidos y errores. Esta ejecución Python no mide porcentajes de líneas o ramas del código TypeScript. El 100 % obtenido previamente con Node.js pertenece al registro anterior y no se atribuye a Python.

## Uso de IA y criterio técnico

La IA apoyó sugerencias de casos borde, revisión de cobertura y preparación del material. El informe justifica límites de tallas, incrementos de 0,5, identidad de variantes y acumulación de cantidades. Los integrantes deben revisar las expectativas, reproducir la ejecución y registrar su validación personal antes de entregar. Esa revisión se conserva pendiente; no se declara realizada por el equipo.
