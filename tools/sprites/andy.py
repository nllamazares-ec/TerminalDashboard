"""Andy desde hojas/andy.png (espera, dormido y poses) y hojas/andy_podio.png (las 3 del podio, 20 cuadros c/u):
  andy.png:       trofeo (7) · teclado (6) · derrota (6) · dormido con el mate (4) · espera (4) · mate (8)
  andy_podio.png: guitarra (1.º) · mate (2.º/3.º) · piano (4.º)

Uso:  python andy.py hojas/andy.png salida/andy
"""
import sys, os
from magenta import procesar

# Pasos de cada animación: (cuadro de la hoja desde 0, duración en ms, movimiento).
# Los cuadros son poses; lo que pasa entre una y otra lo mueve el motor (MOVIMIENTOS en avatars/engine.js).
FESTEJO = [        # púa en alto, solo de guitarra, salto, cae abierto de piernas y saluda
    (0, 800, 'respira'), (2, 650, ''), (3, 260, 'agacha'), (4, 420, 'cae'), (5, 450, 'mece:2'), (6, 380, 'tiembla:.6'),
    (5, 380, 'mece:2'), (6, 480, 'tiembla:.6'), (7, 240, 'agacha'), (8, 620, 'salto:26'), (9, 480, 'cae'), (11, 850, 'mece:1.5'),
    (12, 1300, 'mece:2.5'), (3, 200, 'agacha'), (13, 460, 'salto:16'), (14, 1000, 'cae'), (15, 480, ''), (16, 300, ''), (18, 700, 'respira')]
MATE = [           # sin el cuadro 15: en la hoja tiene tres manos
    (0, 900, 'respira'), (1, 600, ''), (2, 450, ''), (3, 900, 'tiembla:.5'), (4, 450, ''), (5, 400, ''), (6, 950, 'respira'),
    (7, 350, ''), (8, 500, ''), (9, 900, 'respira'), (10, 1200, 'suspira'), (11, 450, ''), (12, 700, 'respira'), (13, 420, ''),
    (14, 1200, 'mece:1.5'), (13, 250, ''), (16, 650, ''), (17, 700, 'respira')]
PIANO = [          # sin el 3 (otra escala), el 9 (sin piano) ni el 15 (sin Andy)
    (0, 1200, 'respira:1.5'), (1, 600, 'suspira'), (2, 450, ''), (4, 550, ''), (5, 380, ''), (6, 380, ''), (5, 380, ''), (6, 380, ''),
    (7, 550, 'respira'), (8, 420, 'tiembla:.8'), (10, 450, 'tiembla:1'), (11, 900, 'tiembla:1.5'), (12, 420, ''), (13, 1500, 'cae'),
    (14, 700, 'respira'), (17, 600, ''), (18, 900, 'suspira'), (19, 700, 'respira:1.5')]
ESPERA = [         # respira siempre y pestañea cada tanto (una vez doble)
    (0, 2900, 'respira'), (2, 130, 'respira'), (0, 2500, 'respira'), (2, 110, 'respira'), (0, 130, 'respira'), (2, 110, 'respira')]
DORMIDO = [        # toma mate, cabecea, se despierta, y al final se duerme
    (0, 1600, 'respira'), (1, 1300, 'respira'), (0, 900, 'respira'), (2, 1000, 'suspira'), (0, 700, 'respira'), (2, 700, 'suspira'),
    (3, 5200, 'respira:2'), (2, 450, '')]
procesar(sys.argv[1], sys.argv[2],
    filas=['trofeo', 'teclado', 'derrota', 'dormido', 'espera', 'mate'],
    cuadros=[7, 6, 6, 4, 4, 8],
    referencia=('espera', 0),
    igualar={'guitarra': 'guitarra', 'mate_podio': 'guitarra', 'piano': 'guitarra'},
    extras=[dict(src=os.path.join(os.path.dirname(sys.argv[1]), 'andy_podio.png'),
                 filas=['guitarra', 'mate_podio', 'piano'], cuadros=[19, 19, 20], grilla=['guitarra', 'mate_podio', 'piano'])],
    poses={'parado': ('espera', 0), 'festejo': ('guitarra', 15), 'sentado': ('dormido', 0)},
    anims={
        'festejo': dict(fila='guitarra',   titulo='festeja como héroe del rock', ms=200, pausa=1400, anclaje='talon', secuencia=FESTEJO),
        'mate':    dict(fila='mate_podio', titulo='se consuela con un mate', ms=200, pausa=1400, anclaje='talon', secuencia=MATE),
        'piano':   dict(fila='piano',      titulo='se le cierra la tapa del piano', ms=200, pausa=1400, anclaje='grande', secuencia=PIANO),
        'espera':  dict(fila='espera',  titulo='espera', ms=600, pausa=600, secuencia=ESPERA),
        'dormido': dict(fila='dormido', titulo='se queda dormido', ms=700, pausa=2400, secuencia=DORMIDO),
    },
    podio={'gana': 'festejo', 'otro': 'mate', 'ultimo': 'piano'},
    prev='salida/prev_andy.png')
