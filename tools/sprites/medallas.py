"""Medallas y trofeos: recorta las hojas con fondo magenta y arma las dos imágenes que usa avatars/logros.js.

  hojas/medallas.png   12 medallas en 4×3 (se usan 5; el resto cambió de metal o pasó a ser trofeo)
  hojas/medallas_2.png  6 medallas en 3×2
  hojas/trofeos.png     6 trofeos en 3×2
  → salida/medallas.png (4 columnas) y salida/trofeos.png (3 columnas), con fondo transparente.

El orden de MEDALLAS y TROFEOS tiene que ser el mismo que el de DEFS en avatars/logros.js.

Uso:  python medallas.py hojas salida
"""
import sys, os, shutil, numpy as np
from PIL import Image
from scipy import ndimage as nd
from pixelize import pixelize

# (hoja, celda desde 0, de izquierda a derecha y de arriba a abajo)
MEDALLAS = [
    ('medallas_2', 3), ('medallas_2', 2), ('medallas_2', 1), ('medallas', 7), ('medallas_2', 5),    # oro: semana, perfecto, racha5, maraton, v25
    ('medallas_2', 0), ('medallas', 8), ('medallas', 11), ('medallas_2', 4),                        # plata: racha3, remontada, photo, v10
    ('medallas', 0), ('medallas', 6),                                                               # bronce: primera, constante
]
TROFEOS = [('trofeos', i) for i in range(6)]    # relampago, racha10, semperfecta, mes, record, v50
CELDAS = {'medallas': (4, 3), 'medallas_2': (3, 2), 'trofeos': (3, 2)}      # columnas, filas


def recortar(src, cols, filas):
    """Una imagen por celda, con todas sus piezas (las estrellas de la corona o el 50 están sueltos)."""
    a = np.array(Image.open(src).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # no hay nada magenta en los dibujos: también es fondo el que queda encerrado (asas, laureles)
    fondo = (r > 150) & (b > 150) & (g < 120) & (np.abs(r - b) < 70)
    fg = nd.binary_opening(~fondo, iterations=1)
    lab, n = nd.label(fg, structure=np.ones((3, 3)))
    tam = nd.sum(fg, lab, range(1, n + 1))
    piezas = [[] for _ in range(cols * filas)]
    for i, (cy, cx) in enumerate(nd.center_of_mass(fg, lab, range(1, n + 1))):
        if tam[i] >= 30: piezas[int(cy * filas // a.shape[0]) * cols + int(cx * cols // a.shape[1])].append(i + 1)
    res = []
    for ids in piezas:
        m = nd.binary_erosion(np.isin(lab, ids), iterations=2)        # sin el borde rosado
        ys, xs = np.where(m)
        t, bt, l, rr = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        res.append(Image.fromarray(np.dstack([a[t:bt, l:rr].astype(np.uint8), (m[t:bt, l:rr] * 255).astype(np.uint8)]), 'RGBA'))
    return res


def armar(lista, cols, lado, salida, parejos=False):
    """parejos: misma escala para todos y apoyados abajo (los pedestales quedan alineados)."""
    hojas = {h: recortar(os.path.join(sys.argv[1], h + '.png'), *CELDAS[h]) for h in {h for h, _ in lista}}
    ims = [hojas[h][i] for h, i in lista]
    mayor = max(max(im.size) for im in ims)
    tmp = os.path.join(sys.argv[2], '_medallas')
    shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    for j, im in enumerate(ims):
        k = (lado - 2) / (mayor if parejos else max(im.size))
        im = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
        im.save(os.path.join(tmp, f'{j:02d}.png'))
    pixelize(tmp)
    hoja = Image.new('RGBA', (lado * cols, lado * -(-len(ims) // cols)))
    for j in range(len(ims)):
        im = Image.open(os.path.join(tmp, f'{j:02d}.png'))
        y = lado - 1 - im.height if parejos else (lado - im.height) // 2
        hoja.alpha_composite(im, (j % cols * lado + (lado - im.width) // 2, j // cols * lado + y))
    shutil.rmtree(tmp)
    hoja.save(os.path.join(sys.argv[2], salida), optimize=True)
    print(f'{salida}: {len(ims)} en {hoja.width}x{hoja.height}')


armar(MEDALLAS, 4, 64, 'medallas.png')
armar(TROFEOS, 3, 96, 'trofeos.png', parejos=True)
