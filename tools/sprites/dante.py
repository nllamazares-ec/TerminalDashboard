"""Dante desde hojas/dante.png (espera, dormido y poses) y hojas/dante_podio.png (las 3 del podio, 20 cuadros c/u):
  dante.png:       espera (4) · trofeo (7) · moto (8) · derrota (6) · dormido en el casco (4) · caminar (8)
  dante_podio.png: trompo (1.º) · moto rugiendo (2.º/3.º) · se le planta la moto (4.º)

Uso:  python dante.py hojas/dante.png salida/dante
"""
import sys, os
from magenta import procesar

# Pasos de cada animación: (cuadro de la hoja desde 0, duración en ms, movimiento).
# Los cuadros son poses; lo que pasa entre una y otra lo mueve el motor (MOVIMIENTOS en avatars/engine.js).
FESTEJO = [        # acelera, salta en willy, da dos vueltas de trompo y festeja (sin los cuadros con antiparras: aparecían y desaparecían)
    (0, 800, 'respira'), (2, 700, 'tiembla:.8'), (0, 180, 'agacha'), (4, 620, 'salto:22'), (0, 260, 'cae'),
    (5, 100, 'tiembla:.6'), (7, 100, 'tiembla:.6'), (6, 100, 'tiembla:.6'), (0, 100, 'tiembla:.6'),
    (5, 110, 'tiembla:.6'), (7, 120, 'tiembla:.6'), (6, 130, 'tiembla:.6'), (9, 700, 'cae'),
    (10, 550, ''), (11, 1400, 'mece:1.5'), (12, 450, ''), (14, 800, 'mece:1'), (15, 350, ''), (17, 140, ''), (19, 700, 'respira')]
MOTO = [           # mira al ganador, se enoja, acelera cada vez más y se le pasa
    (0, 900, 'respira'), (1, 750, ''), (2, 300, ''), (3, 750, 'tiembla:.4'), (5, 260, 'tiembla:.8'), (6, 260, 'tiembla:.8'),
    (5, 260, 'tiembla:.8'), (6, 260, 'tiembla:.8'), (8, 900, 'tiembla:1.5'), (9, 1300, 'tiembla:1.1'), (10, 700, 'cae'),
    (11, 700, 'suspira'), (13, 650, ''), (14, 650, ''), (15, 900, 'suspira'), (19, 700, 'respira')]
DERROTA = [        # no arranca, le explota en la cara, la patea y termina en el piso
    (0, 1200, 'respira:1.5'), (1, 500, ''), (2, 500, ''), (3, 400, 'cae'), (4, 260, 'agacha'), (3, 260, ''), (4, 260, 'agacha'),
    (5, 500, 'tiembla:.7'), (6, 750, 'tiembla:1.4'), (7, 1000, 'cae'), (8, 750, 'tiembla:.6'), (9, 650, ''), (10, 420, 'cae'),
    (11, 850, 'tiembla:.9'), (13, 1500, 'cae'), (14, 500, ''), (15, 1100, 'suspira'), (16, 800, 'suspira'), (19, 800, 'respira:1.5')]
ESPERA = [         # respira siempre y pestañea cada tanto (una vez doble)
    (0, 2400, 'respira'), (2, 130, 'respira'), (0, 3300, 'respira'), (2, 110, 'respira'), (0, 130, 'respira'), (2, 110, 'respira')]
DORMIDO = [        # cabecea, se despierta, y al final se duerme sobre el casco
    (0, 2000, 'respira'), (1, 700, 'suspira'), (0, 1000, 'respira'), (1, 500, ''), (2, 900, 'suspira'), (3, 5200, 'respira:2'), (2, 450, '')]
procesar(sys.argv[1], sys.argv[2],
    filas=['espera', 'trofeo', 'moto_vieja', 'derrota_vieja', 'dormido', 'caminar'],
    cuadros=[4, 7, 8, 6, 4, 8],
    referencia=('espera', 0),
    igualar={'caminar': 'caminar', 'trompo': 'trompo', 'ruge': 'trompo', 'plantada': 'trompo'},
    extras=[dict(src=os.path.join(os.path.dirname(sys.argv[1]), 'dante_podio.png'),
                 filas=['trompo', 'ruge', 'plantada'], cuadros=[20, 20, 20], grilla=['trompo', 'ruge', 'plantada'])],
    por_columnas=['moto_vieja', 'derrota_vieja'],
    sin_tinte=True,
    poses={'parado': ('espera', 0), 'caminando': ('caminar', 2), 'festejo': ('trompo', 10), 'sentado': ('dormido', 0)},
    anims={
        'festejo': dict(fila='trompo',   titulo='festeja con un trompo en la moto', ms=200, pausa=1400, anclaje='grande', secuencia=FESTEJO),
        'moto':    dict(fila='ruge',     titulo='hace rugir la moto de bronca', ms=200, pausa=1200, anclaje='grande', secuencia=MOTO),
        'derrota': dict(fila='plantada', titulo='se le planta la moto', ms=200, pausa=1600, anclaje='grande', secuencia=DERROTA),
        'espera':  dict(fila='espera',  titulo='espera', ms=600, pausa=600, secuencia=ESPERA),
        'dormido': dict(fila='dormido', titulo='se queda dormido', ms=700, pausa=2400, secuencia=DORMIDO),
    },
    podio={'gana': 'festejo', 'otro': 'moto', 'ultimo': 'derrota'},
    prev='salida/prev_dante.png')
