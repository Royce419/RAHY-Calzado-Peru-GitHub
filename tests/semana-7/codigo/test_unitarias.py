"""38 pruebas en Python unittest sobre las funciones TypeScript reales de RAHY.

El adaptador Node.js solo transporta los datos y llama a las funciones.
Los datos, los resultados esperados y las aserciones están en Python.
"""
import copy
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3]
ITEM = {"productId": 1000000, "color": "Negro", "size": 40, "quantity": 1}


def js(tipo):
    """Representa valores JavaScript que JSON no puede transportar directamente."""
    return {"$js": tipo}


class PruebasUnitariasRAHY(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        node = shutil.which("node")
        if not node:
            raise RuntimeError("Se requiere Node.js para evaluar el código TypeScript de RAHY")
        cls.errores = tempfile.TemporaryFile(mode="w+t", encoding="utf-8")
        cls.proceso = subprocess.Popen(
            [node, "--import", str(ROOT / "tests/helpers/register-ts.mjs"),
             str(Path(__file__).with_name("puente_rahy.mjs"))],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=cls.errores, text=True, encoding="utf-8", bufsize=1,
        )
        cls.addClassCleanup(cls.cerrar)

    @classmethod
    def cerrar(cls):
        if cls.proceso.stdin:
            cls.proceso.stdin.close()
        try:
            cls.proceso.wait(timeout=10)
        except subprocess.TimeoutExpired:
            cls.proceso.kill()
            cls.proceso.wait()
        finally:
            if cls.proceso.stdout:
                cls.proceso.stdout.close()
            cls.errores.close()

    def invocar(self, funcion, *argumentos):
        self.proceso.stdin.write(json.dumps(
            {"function": funcion, "args": argumentos}, allow_nan=False) + "\n")
        self.proceso.stdin.flush()
        # Un fallo o bloqueo del adaptador termina la prueba en un tiempo acotado.
        import select
        if os.name != "nt" and not select.select([self.proceso.stdout], [], [], 15)[0]:
            raise TimeoutError("El adaptador RAHY no respondió en 15 segundos")
        linea = self.proceso.stdout.readline()
        if not linea:
            self.errores.seek(0)
            raise RuntimeError("El adaptador terminó sin respuesta: " + self.errores.read())
        respuesta = json.loads(linea)
        self.assertTrue(respuesta["ok"], respuesta.get("error"))
        return respuesta

    def valor(self, funcion, *argumentos):
        return self.invocar(funcion, *argumentos)["value"]

    def clave(self, elementos):
        return self.valor("registrationItemsKey", elementos)

    def disponible(self, stock, borrador):
        return self.valor("availableForRegistration", stock, ITEM, borrador)

    def test_U07_19_orden_no_cambia_identidad(self):
        otro = dict(ITEM, color="Arena")
        self.assertEqual(self.clave([ITEM, otro]), self.clave([otro, ITEM]))

    def test_U07_20_acumula_cantidad_de_variante(self):
        self.assertEqual(self.clave([ITEM, ITEM]), self.clave([dict(ITEM, quantity=2)]))

    def test_U07_21_producto_distinto(self):
        self.assertNotEqual(self.clave([ITEM]), self.clave([dict(ITEM, productId=1000100)]))

    def test_U07_22_color_distinto(self):
        self.assertNotEqual(self.clave([ITEM]), self.clave([dict(ITEM, color="Arena")]))

    def test_U07_23_talla_distinta(self):
        self.assertNotEqual(self.clave([ITEM]), self.clave([dict(ITEM, size=40.5)]))

    def test_U07_24_cantidad_distinta(self):
        self.assertNotEqual(self.clave([ITEM]), self.clave([dict(ITEM, quantity=2)]))

    def test_U07_25_json_equivale_a_lista(self):
        self.assertEqual(self.clave(json.dumps([ITEM])), self.clave([ITEM]))

    def test_U07_26_rechaza_borradores_invalidos(self):
        invalidos = ["{malformado", "{}", "null", None, [], [None],
                     [dict(ITEM, productId=1.5)], [dict(ITEM, color="")],
                     [dict(ITEM, size=js("NaN"))], [dict(ITEM, quantity=0)],
                     [dict(ITEM, quantity=-1)], [dict(ITEM, quantity=1.5)],
                     [dict(ITEM, quantity=js("Infinity"))],
                     [dict(ITEM, productId=js("symbol"))]]
        for valor in invalidos:
            with self.subTest(valor=valor):
                self.assertEqual(self.clave(valor), "")

    def test_U07_27_identidad_no_modifica_argumentos(self):
        borrador = [ITEM, dict(ITEM, quantity=2)]
        esperado = copy.deepcopy(borrador)
        respuesta = self.invocar("registrationItemsKey", borrador)
        self.assertEqual(respuesta["args"][0], esperado)

    def test_U07_28_colores_no_se_fusionan(self):
        self.assertNotEqual(self.clave([ITEM, dict(ITEM, color="Arena")]),
                            self.clave([dict(ITEM, quantity=2)]))

    def test_U07_29_borrador_vacio_conserva_stock(self):
        self.assertEqual(self.disponible(5, []), 5)

    def test_U07_30_descuenta_cantidades_acumuladas(self):
        self.assertEqual(self.disponible(5, [ITEM, dict(ITEM, quantity=2)]), 2)

    def test_U07_31_otras_variantes_no_consumen_stock(self):
        otros = [dict(ITEM, productId=1000100, quantity=10),
                 dict(ITEM, color="Arena", quantity=10),
                 dict(ITEM, size=40.5, quantity=10)]
        self.assertEqual(self.disponible(5, otros), 5)

    def test_U07_32_reserva_exacta_agota_stock(self):
        self.assertEqual(self.disponible(5, [dict(ITEM, quantity=5)]), 0)

    def test_U07_33_exceso_no_devuelve_negativo(self):
        self.assertEqual(self.disponible(2, [dict(ITEM, quantity=3)]), 0)

    def test_U07_34_stock_cero(self):
        self.assertEqual(self.disponible(0, []), 0)

    def test_U07_35_disponibilidad_no_modifica_argumentos(self):
        borrador = [dict(ITEM, quantity=2)]
        esperado = copy.deepcopy(borrador)
        respuesta = self.invocar("availableForRegistration", 5, ITEM, borrador)
        self.assertEqual(respuesta["args"], [5, ITEM, esperado])

    def test_U07_36_arreglo_no_es_talla(self):
        self.assertIs(self.valor("isValidShoeSize", [40]), False)

    def test_U07_37_objeto_numerico_no_es_talla(self):
        self.assertIs(self.valor("isValidShoeSize", js("numericObject")), False)

    def test_U07_38_simbolo_se_rechaza_sin_excepcion(self):
        self.assertIs(self.valor("isValidShoeSize", js("symbol")), False)


def prueba_talla(valor, esperado):
    def comprobar(self):
        self.assertIs(self.valor("isValidShoeSize", valor), esperado)
    return comprobar


# Mantiene un resultado individual por cada identificador del diseño original.
VALIDAS = [30, 30.5, 40, 49.5, 50, "40.5"]
INVALIDAS = [29.5, 50.5, 40.25, js("NaN"), js("Infinity"), js("-Infinity"),
             None, js("undefined"), "", "cuarenta", True, 0]
for numero, dato in enumerate(VALIDAS + INVALIDAS, start=1):
    setattr(PruebasUnitariasRAHY, f"test_U07_{numero:02d}_talla_{dato!s}",
            prueba_talla(dato, numero <= len(VALIDAS)))


if __name__ == "__main__":
    unittest.main(verbosity=2)
