"""Limpia los cuadros de Andy ya pixelados (se corre después de pixelize.py y antes de empaquetar.py):
  - los restos rosados del fondo magenta: en los efectos amarillos pasan a dorado y en el resto toman el color
    del dibujo que tienen al lado
  - se borran los efectos que quedaron rotos (notas cortadas, humo, rayitas)
  - los saltos se apoyan en el piso: la altura la pone el motor, de forma continua
  - en los cuadros donde se cae, el piano estaba dibujado más chico: se cambia por el de los demás cuadros

Uso:  python andy_pulir.py salida/andy
"""
import sys, os, glob, numpy as np
from PIL import Image
from scipy import ndimage as nd
from pulir import OCHO, al_piso, borrar, correr, debajo, en_zonas, guardar, leer, sin_sueltos

MINIMO = {      # pieza suelta más chica que se conserva; 500 = solo la figura, sin efectos
    'festejo': {3: 500, 4: 500, 5: 500, 6: 500, 7: 500, 8: 500, 9: 500, 13: 500},
    'mate': {3: 500, 6: 500, 10: 500}, 'piano': {1: 500, 2: 500, 10: 500, 11: 500, 12: 500, 13: 25},
    'espera': {1: 500}, 'dormido': {2: 500},
}
BORRAR = {'festejo': {6: [(54, 50, 62, 76)], 8: [(0, 30, 16, 48)], 12: [(63, 48, 72, 68)]},
          'mate': {3: [(62, 88, 82, 102)], 14: [(54, 37, 62, 53), (43, 62, 55, 65)]},
          'piano': {11: [(57, 36, 62, 46)], 12: [(51, 86, 61, 93)]}}
HUECO = {'festejo': {15: (60, 68, 75, 82)}}         # fondo que quedó rosa entre el brazo y la guitarra: transparente
BOCA = {'festejo': {6: (36, 60, 46, 74), 8: (40, 48, 56, 64), 12: (36, 62, 56, 78), 13: (44, 36, 60, 48)}}      # ahí el rosa es de verdad
AL_PISO = {'festejo': [8, 13]}
MOVER = {'festejo': {8: 11, 9: -4, 11: 4, 12: 7, 13: 5}, 'piano': {10: 3, 11: 3, 12: 1, 13: 3, 14: 4}, 'dormido': {1: 1, 2: 3, 3: 8}}
MARGEN = {'festejo': (0, 8), 'piano': (0, 6), 'dormido': (0, 8)}
DORADO = np.array([255, 190, 40])


def limpiar(a, anim, i):
    a = borrar(a, en_zonas(a, BORRAR.get(anim, {}).get(i, [])))
    a = sin_sueltos(a, MINIMO.get(anim, {}).get(i, 8))
    vis = a[..., 3] > 0
    r, g, b = (a[..., k].astype(int) for k in range(3))
    lab, n = nd.label(vis, OCHO)
    efecto = vis & (nd.sum(vis, lab, range(n + 1))[lab] < 500)
    rosa = vis & (r - g > 25) & (b - g > np.where(r > 180, 8, 3)) 
    if anim in ('festejo', 'pose'):                 # el rojo de la guitarra no
        rosa &= ~((r > 180) & (g < 75) & (b < 85) & (np.indices(vis.shape)[0] < len(a) - 13))
    if (z := BOCA.get(anim, {}).get(i)): rosa &= ~en_zonas(a, [z])
    if (z := HUECO.get(anim, {}).get(i)):
        h = rosa & en_zonas(a, [z]); a[h] = 0; rosa &= ~h; vis &= ~h
    if anim == 'dormido':                            # halo de las zzz
        a[efecto & rosa] = 0; return limpiar_resto(a, vis, rosa & ~efecto)
    a[..., :3][efecto & (r - b < 235) & (r - g > 60)] = DORADO
    a[..., :3][efecto & rosa] = DORADO
    return limpiar_resto(a, vis, rosa & ~efecto)


def limpiar_resto(a, vis, rosa):
    """Lo rosado toma el color del dibujo que tiene al lado."""
    if rosa.any():
        iy, ix = nd.distance_transform_edt(~(vis & ~rosa), return_distances=False, return_indices=True)
        a[rosa] = a[iy[rosa], ix[rosa]]
    return a


def partes_del_piano(a):
    """Máscara del piano (con sus contornos) en un cuadro donde Andy lo tapa por la derecha."""
    vis = a[..., 3] > 0
    r, g, b = (a[..., k].astype(int) for k in range(3))
    oscuro = vis & (r < 62)
    madera = vis & ~oscuro & (r < 135) & (r - b > 28) & (g < 88)
    lab, _ = nd.label(madera | oscuro, OCHO)
    otros = vis & ~oscuro & ~madera                 # Andy: pelo, piel, ropa
    otros |= vis & ~oscuro & (abs(r - g) < 22)      # pantalón
    lo, n = nd.label(otros); tam = nd.sum(otros, lo, range(n + 1))
    andy = otros & (tam[lo] >= 60)
    xs = np.indices(vis.shape)[1]
    andy &= xs > 27
    contorno = nd.binary_dilation(andy, OCHO, iterations=2) & (oscuro | otros)
    return vis & ~andy & ~contorno


# lo que sobra del piano chico alrededor del pelo, donde los colores se confunden
TAPA = {10: [(0, 0, 40, 31), (0, 0, 34, 38)], 12: [(0, 0, 38, 30), (0, 0, 32, 36)],
        13: [(0, 28, 61, 34), (0, 28, 39, 40)], 14: [(0, 0, 43, 29), (0, 0, 37, 34)]}


def arreglar_piano(c):
    solo = lambda i, *zonas: borrar(c[i], ~en_zonas(c[i], zonas))
    piano = debajo(solo(0, (0, 24, 61, 37), (0, 37, 43, 45), (0, 45, 41, 68), (0, 68, 42, 93)),
                   solo(2, (0, 24, 61, 32), (0, 32, 48, 55), (0, 55, 34, 93)))
    fila = np.indices(piano.shape[:2])[0]
    for i in (10, 11, 12, 13, 14):
        m = partes_del_piano(c[i]) & ((piano[..., 3] > 0) | (fila < 38))
        if i == 13: m &= fila > 28                  # las estrellas quedan
        c[i] = debajo(borrar(c[i], m | en_zonas(c[i], TAPA.get(i, []))), piano)
    return c


if __name__ == '__main__':
    base = sys.argv[1]
    for d in sorted(glob.glob(os.path.join(base, '*', ''))):
        anim = os.path.basename(os.path.dirname(d))
        c = []
        for i, a in enumerate(leer(base, anim)):
            a = np.pad(limpiar(a, anim, i), ((0, 0), MARGEN.get(anim, (0, 0)), (0, 0)))
            if i in AL_PISO.get(anim, ()): a = al_piso(a)
            c.append(correr(a, MOVER.get(anim, {}).get(i, 0)))
        guardar(base, anim, arreglar_piano(c) if anim == 'piano' else c)
        if anim == 'festejo':                       # la pose suelta sale del cuadro 15 ya limpio
            ys, xs = np.where(c[15][..., 3]); pose = c[15][ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    for f in glob.glob(os.path.join(base, '*.png')):
        Image.fromarray(pose if f.endswith('festejo.png') else limpiar(np.array(Image.open(f).convert('RGBA')), 'pose', 0), 'RGBA').save(f, optimize=True)
    print(f'{base}: limpio')
