"""Limpia los cuadros de Dante ya pixelados (se corre después de pixelize.py y antes de empaquetar.py):
  - se borran los efectos que quedaron rotos (rayitas, polvo, restos rojos)
  - se alinea la moto en todos los cuadros: el humo corría el dibujo hacia un lado
  - en 'derrota' la moto desaparecía o cambiaba de tamaño: se completa con la de otros cuadros

Uso:  python dante_pulir.py salida/dante
"""
import sys, os, glob, numpy as np
from pulir import al_piso, borrar, correr, debajo, en_zonas, guardar, leer, sin_sueltos

MINIMO = {      # pieza suelta más chica que se conserva; 900 = solo la figura, sin efectos
    'festejo': {2: 60, 4: 900, 5: 900, 6: 900, 7: 900, 9: 60},
    'moto': {3: 900, 5: 60, 6: 60, 8: 60, 9: 60, 10: 60, 13: 900},
    'derrota': {3: 900, 4: 60, 5: 20, 6: 40, 7: 900, 8: 900, 10: 60, 11: 900, 13: 50, 14: 900, 15: 900, 16: 60},
    'dormido': {2: 900},
}
BORRAR = {
    'festejo': {7: [(0, 97, 200, 130)]},           # el anillo de humo del piso
    'moto': {8: [(0, 60, 5, 110), (28, 96, 55, 110)], 5: [(14, 96, 27, 104)], 9: [(0, 50, 19, 84), (0, 84, 14, 104)]},
    'derrota': {2: [(91, 40, 150, 96)], 13: [(95, 43, 150, 70), (103, 70, 150, 81), (116, 80, 150, 96)],
                14: [(90, 50, 120, 70), (97, 70, 120, 80), (107, 78, 120, 83)], 15: [(88, 54, 120, 75), (97, 72, 120, 81), (108, 72, 120, 84)]},
}
AMARILLO = {'moto': {8: (28, 86, 60, 110)}, 'derrota': {13: (58, 25, 88, 34)}}      # restos de chispas pegados al dibujo
AL_PISO = {'festejo': [4, 5, 6, 7], 'moto': [6, 8], 'derrota': [7]}
MOVER = {       # cuadro → píxeles a la derecha
    'festejo': {5: 32, 6: 32, 7: 50, 9: -29, 10: 2, 11: 1, 12: 1, 14: 1, 15: 2, 17: 1},
    'moto': {1: 1, 3: 2, 5: -6, 8: -14, 9: 3, 10: -35, 11: 1, 13: -20, 14: 2, 15: 2, 17: 1, 19: 1},
    'derrota': {4: 1, 5: 4, 6: 4, 8: 1, 10: 12, 11: 9, 18: 3, 19: 1},
    'dormido': {1: 1, 2: 2, 3: 2},
}
MARGEN = {'moto': (24, 0), 'derrota': (0, 6), 'dormido': (0, 2)}
SOMBRA = (16, 12, 12, 255)


def completar_moto(c):
    solo = lambda i, *zonas: borrar(c[i], ~en_zonas(c[i], zonas))
    # sentado: la moto del cuadro 0, detrás de él
    atras = solo(0, (98, 0, 170, 43), (92, 43, 170, 72), (97, 72, 170, 78), (112, 78, 170, 96))
    atras[50:70, 84:92] = SOMBRA
    for i in (13, 14, 15, 16): c[i] = debajo(c[i], atras)
    # rueda de atrás: la del cuadro 3; en el 5 y el 6 estaba rota
    rueda = solo(3, (50, 73, 77, 88), (50, 88, 86, 96))
    for i in (5, 6): c[i] = debajo(rueda, borrar(c[i], en_zonas(c[i], [(50, 88, 64, 96)])))
    # parado: la moto del cuadro 9, con esa rueda, detrás de él
    lado = debajo(solo(9, (91, 30, 170, 96), ), np.roll(rueda, (-5, -2), (0, 1)))
    for x0, y0, x1, y1 in ((64, 56, 92, 61), (72, 61, 92, 82)):      # asiento y motor, en sombra
        z = lado[y0:y1, x0:x1]; z[z[..., 3] == 0] = SOMBRA
    for i in (2, 9, 10, 11): c[i] = debajo(c[i], lado)
    return c


def completar_rueda(c):
    rueda = borrar(c[0], ~en_zonas(c[0], [(0, 72, 62, 110)]))
    for i in (8, 9): c[i] = debajo(c[i], rueda)
    return c


if __name__ == '__main__':
    base = sys.argv[1]
    for d in sorted(glob.glob(os.path.join(base, '*', ''))):
        anim = os.path.basename(os.path.dirname(d))
        c = []
        for i, a in enumerate(leer(base, anim)):
            a = sin_sueltos(borrar(a, en_zonas(a, BORRAR.get(anim, {}).get(i, []))), MINIMO.get(anim, {}).get(i, 8))
            if (z := AMARILLO.get(anim, {}).get(i)):
                a = borrar(a, en_zonas(a, [z]) & (a[..., 0] > 90) & (a[..., 0].astype(int) - a[..., 2] > 45))
            a = np.pad(a, ((0, 0), MARGEN.get(anim, (0, 0)), (0, 0)))
            if i in AL_PISO.get(anim, ()): a = al_piso(a)
            c.append(correr(a, MOVER.get(anim, {}).get(i, 0)))
        guardar(base, anim, completar_moto(c) if anim == 'derrota' else completar_rueda(c) if anim == 'moto' else c)
    print(f'{base}: limpio')
