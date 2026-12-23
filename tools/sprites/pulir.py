"""Herramientas para limpiar cuadros ya pixelados; las usan andy_pulir.py y dante_pulir.py.
Todo trabaja con arrays RGBA. Los cuadros se numeran desde 0 y las zonas son (x0, y0, x1, y1)."""
import os, glob, numpy as np
from PIL import Image
from scipy import ndimage as nd

OCHO = np.ones((3, 3))


def en_zonas(a, zonas):
    m = np.zeros(a.shape[:2], bool)
    for x0, y0, x1, y1 in zonas: m[y0:y1, x0:x1] = True
    return m


def borrar(a, m):
    a = a.copy(); a[m] = 0
    return a


def sin_sueltos(a, minimo):
    """Borra las piezas sueltas de menos de `minimo` píxeles (las figuras tienen miles)."""
    lab, n = nd.label(a[..., 3] > 0, OCHO)
    tam = nd.sum(a[..., 3] > 0, lab, range(n + 1))
    return borrar(a, tam[lab] < minimo)


def correr(a, dx):
    if not dx: return a
    assert not (a[:, -dx:, 3] if dx > 0 else a[:, :-dx, 3]).any(), 'el dibujo se sale del cuadro'
    return np.roll(a, dx, axis=1)


def al_piso(a):
    return np.roll(a, len(a) - 1 - np.where((a[..., 3] > 0).any(1))[0].max(), axis=0)


def debajo(a, fondo):
    """Pone `fondo` detrás del dibujo."""
    return np.where(a[..., 3:] > 0, a, fondo)


def leer(base, anim):
    n = len(glob.glob(os.path.join(base, anim, '*.png')))
    return [np.array(Image.open(os.path.join(base, anim, f'{i + 1}.png')).convert('RGBA')) for i in range(n)]


def guardar(base, anim, cuadros):
    for i, a in enumerate(cuadros):
        Image.fromarray(a, 'RGBA').save(os.path.join(base, anim, f'{i + 1}.png'), optimize=True)
