#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Codex Hobby Center — las firmas con las que el escáner del panel reconoce las cartas.

De cada dibujo de Magic se lee una vez la imagen pequeña de Scryfall y se guardan 64 números (84 bytes
con su identificación). Las imágenes no se guardan. Todo queda en data/huellas/ y se publica con la página.

    npm run huellas                          las cartas del catálogo (data/inventario.js)
    npm run huellas -- --edicion fdn tmt     además, todas las de esas ediciones
    npm run huellas -- --todas               todas las cartas en papel: unos 850 MB de lectura y media hora larga
    npm run huellas -- --entrenar            vuelve a aprender el modelo (solo si cambian las medidas de vision.js)

Solo agrega lo que falte, así que se puede cortar y volver a correr. Necesita Python 3.9+ con Pillow y
numpy (y scipy para entrenar):  python -m pip install pillow numpy
"""
import argparse
import gzip
import hashlib
import io
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

try:
    import numpy as np
    from PIL import Image
except ImportError:
    sys.exit("Faltan Pillow y numpy. Instálalos con:  python -m pip install pillow numpy")

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "huellas"
API = "https://api.scryfall.com"
AGENTE = "ArcaneCodexCatalog/1.0"
POR_ARCHIVO = 8192  # firmas por archivo: al agregar cartas solo cambia el último
K, ESCALA, FILA = 64, 212, 84
W, H = 16, 22  # la firma mira la carta en 16 x 22 cuadros
MW, MH = 48, 67  # tamaño al que se reduce cada imagen
MARCOS = ["1993", "1997", "2003", "2015", "future"]
BORDES = ["black", "white", "borderless", "silver", "gold", "yellow"]


# ------------------------------------------------------------ Scryfall

def leer(url, intentos=4, json_=True):
    for i in range(intentos):
        try:
            pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": "application/json" if json_ else "*/*"})
            with urllib.request.urlopen(pedido, timeout=40) as r:
                return json.load(r) if json_ else r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(31 if e.code == 429 else 1 + i)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(1 + 2 * i)
    if json_:
        sys.exit("No pudimos conectar con Scryfall. Vuelve a intentarlo: lo que ya se hizo queda guardado.")
    return None


def clase(c):
    """Marco y borde en un número: el mismo dibujo con otro marco necesita su propia firma. Igual que claseDe() en scryfall.js."""
    efectos = c.get("frame_effects") or []
    otro = 1 if "extendedart" in efectos else 2 if c.get("full_art") or "showcase" in efectos else 0
    marco, borde = c.get("frame"), c.get("border_color")
    return (MARCOS.index(marco) if marco in MARCOS else 5) * 18 + (BORDES.index(borde) if borde in BORDES else 0) * 3 + otro


def entrada(c):
    """Lo que hace falta de una carta, o None si no sirve para escanear."""
    caras = c.get("card_faces") or [{}]
    dibujo = c.get("illustration_id") or caras[0].get("illustration_id")
    carta = c.get("oracle_id") or caras[0].get("oracle_id")
    if not dibujo or not carta or c.get("digital") or c.get("image_status") not in ("highres_scan", "lowres"):
        return None
    if c.get("layout") in ("token", "double_faced_token", "emblem", "art_series") or c.get("oversized"):
        return None
    clave = bytes.fromhex(dibujo.replace("-", "")) + bytes.fromhex(carta[:6]) + bytes([clase(c)])
    # de varias iguales se prefiere un buen escaneo en inglés de una edición normal
    nota = (c["image_status"] == "highres_scan") * 4 + (c.get("lang") == "en") * 2 + (not c.get("promo"))
    return clave, nota, c["id"], c.get("released_at") or ""


def del_catalogo():
    texto = (RAIZ / "data" / "inventario.js").read_text(encoding="utf-8")
    datos = json.loads(texto[texto.index("{", texto.index("AC_DATA")):texto.rindex("}") + 1])
    ids = [c["id"] for c in datos["cartas"] if c.get("img")]
    for k in range(0, len(ids), 75):
        cuerpo = json.dumps({"identifiers": [{"id": i} for i in ids[k:k + 75]]}).encode()
        pedido = urllib.request.Request(API + "/cards/collection", cuerpo, {"User-Agent": AGENTE, "Accept": "application/json", "Content-Type": "application/json"})
        with urllib.request.urlopen(pedido, timeout=40) as r:
            yield from json.load(r)["data"]
        time.sleep(0.55)


def de_edicion(codigo):
    url = API + "/cards/search?" + urllib.parse.urlencode({"q": f"set:{codigo} game:paper", "unique": "prints", "include_extras": "true", "include_variations": "true"})
    while url:
        r = leer(url)
        if r is None:
            return print(f"  Scryfall no tiene la edición «{codigo}».")
        yield from r["data"]
        url = r.get("next_page")
        time.sleep(0.55)


def todas():
    lista = next(b for b in leer(API + "/bulk-data")["data"] if b["type"] == "default_cards")
    print(f"Leyendo la lista de cartas de Scryfall ({lista['compressed_size'] / 1e6:.0f} MB)…", flush=True)
    with urllib.request.urlopen(urllib.request.Request(lista["jsonl_download_uri"], headers={"User-Agent": AGENTE}), timeout=60) as r:
        for linea in gzip.GzipFile(fileobj=r):
            c = json.loads(linea)
            if c.get("lang") == "en" and "paper" in c.get("games", []):
                yield c


def miniatura(id_):
    datos = leer(f"https://cards.scryfall.io/small/front/{id_[0]}/{id_[1]}/{id_}.jpg", json_=False)
    if not datos:
        return None
    return np.asarray(Image.open(io.BytesIO(datos)).convert("RGB").resize((MW, MH), Image.BOX), dtype=np.uint8)


# ------------------------------------------------------------- firmas

CUADRO = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
SUB = 3
GX, GY = np.meshgrid((np.arange(W * SUB) + .5) / (W * SUB), (np.arange(H * SUB) + .5) / (H * SUB))


def muestrear(m, e):
    """Las miniaturas m (n,67,48,3) vistas entre las esquinas e (n,4,2): nueve puntos por cuadro y cuáles caen fuera."""
    n = len(m)
    p = sum(e[:, i, None, None] * f[None, ..., None] for i, f in enumerate([(1 - GX) * (1 - GY), GX * (1 - GY), GX * GY, (1 - GX) * GY]))
    x, y = p[..., 0], p[..., 1]
    fuera = (x < 0) | (x > 1) | (y < 0) | (y > 1)
    return bilineal(m.astype(np.float32) / 255, x * MW, y * MH), fuera


def bilineal(f, x, y):
    n, h, w = f.shape[:3]
    x = np.clip(x - .5, 0, w - 1.001)
    y = np.clip(y - .5, 0, h - 1.001)
    i, j, k = x.astype(np.int32), y.astype(np.int32), np.arange(n)[:, None, None]
    a, b = (x - i)[..., None].astype(np.float32), (y - j)[..., None].astype(np.float32)
    return f[k, j, i] * (1 - a) * (1 - b) + f[k, j, i + 1] * a * (1 - b) + f[k, j + 1, i] * (1 - a) * b + f[k, j + 1, i + 1] * a * b


def emparejar(s):
    """Raíz, y cada canal con promedio 0 y variación 1: igual que mirar() en vision.js."""
    s = np.sqrt(np.maximum(s, 0))
    s = s - s.mean((1, 2), keepdims=True)
    return s / (np.sqrt((s ** 2).mean((1, 2), keepdims=True)) + .02)


def rasgos(s):
    c = s.reshape(len(s), H, SUB, W, SUB, 3).mean((2, 4)) if s.shape[1] != H else s
    return (emparejar(c).reshape(len(c), -1) / np.sqrt(H * W * 3)).astype(np.float32)


def firmar(minis, media, base):
    a = (rasgos(muestrear(minis, np.repeat(CUADRO[None], len(minis), 0))[0]) - media) @ base.T
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    return np.clip(np.round(a * ESCALA), -127, 127).astype(np.int8)


# ------------------------------------------------------------- modelo

PASOS, RW, RH, MARGEN = 6, 18, 24, .13
RDIM = RW * RH * 3 + (RW - 1) * RH + RW * (RH - 1) + 1
DIM = W * H * 3


def guardar_modelo(pasos, media, base):
    """Números de 16 bits con su escala: 71 escalas y 1 de relleno, el localizador, el promedio y la base."""
    grupos = [*pasos.astype(np.float64), media.astype(np.float64), *base.astype(np.float64)]
    escalas = np.array([np.abs(g).max() / 32767 for g in grupos] + [0], "<f4")
    enteros = np.concatenate([np.round(g / e).astype("<i2").ravel() for g, e in zip(grupos, escalas)])
    (SALIDA / "modelo.bin").write_bytes(escalas.tobytes() + enteros.tobytes())


def abrir_modelo():
    datos = (SALIDA / "modelo.bin").read_bytes()
    n = PASOS + 1 + K + 1
    e, v = np.frombuffer(datos, "<f4", n), np.frombuffer(datos, "<i2", offset=n * 4).astype(np.float32)
    a, b = PASOS * RDIM * 8, PASOS * RDIM * 8 + DIM
    return v[a:b] * e[PASOS], v[b:].reshape(K, DIM) * e[PASOS + 1:-1, None]


def entrenar(minis):
    """Aprende de fotos simuladas: la base de la firma y las seis correcciones del localizador. Tarda cerca de 20 minutos."""
    from scipy.linalg import eigh

    r = np.random.default_rng(5)
    u = r.uniform
    print(f"Entrenando con {len(minis)} cartas…", flush=True)

    # 1. La base: las direcciones donde las cartas se diferencian mucho entre sí y poco entre una foto y otra de la misma
    limpias = rasgos(muestrear(minis, np.repeat(CUADRO[None], len(minis), 0))[0])
    media, ruido = limpias.mean(0), np.zeros((DIM, DIM))
    yy, xx = (np.mgrid[0:H, 0:W] + .5) / np.array([H, W])[:, None, None]
    asp, vueltas, n = 88 / 63, 14, len(minis)
    for _ in range(vueltas):
        # mal alineada
        a = np.radians(r.normal(0, 1.1, n))[:, None]
        q = (CUADRO - .5)[None] * [1, asp]
        q = np.stack([q[..., 0] * np.cos(a) - q[..., 1] * np.sin(a), q[..., 0] * np.sin(a) + q[..., 1] * np.cos(a)], -1)
        e = (q * (1 + r.normal(0, .02, (n, 1, 1))) + r.normal(0, .014, (n, 1, 2)) + r.normal(0, .009, (n, 4, 2))) / [1, asp] + .5
        s, fuera = muestrear(minis, e)
        otra = muestrear(minis[r.permutation(n)], np.clip(e[:, ::-1], 0, 1))[0]
        s = np.where(fuera[..., None], np.where(r.random((n, 1, 1, 1)) < .4, otra, u(0, 1, (n, 1, 1, 3))), s)
        c = s.reshape(n, H, SUB, W, SUB, 3).mean((2, 4))
        # desenfocada, con otra luz, un brillo o un dedo
        k = u(0, .13, (n, 1, 1, 1))
        p = np.pad(c, ((0, 0), (1, 1), (1, 1), (0, 0)), mode="edge")
        c = c * (1 - 4 * k) + k * (p[:, :-2, 1:-1] + p[:, 2:, 1:-1] + p[:, 1:-1, :-2] + p[:, 1:-1, 2:])
        a = u(0, 6.28, (n, 1, 1))
        luz = u(.5, 1.25, (n, 1, 1)) * (1 + ((xx - .5) * np.cos(a) + (yy - .5) * np.sin(a)) * u(0, .75, (n, 1, 1)))
        c = c ** u(.75, 1.35, (n, 1, 1, 1)) * luz[..., None] * u(.84, 1.16, (n, 1, 1, 3))
        g = u(.06, .2, (n, 1, 1))
        brillo = (r.random((n, 1, 1)) < .4) * u(.2, .9, (n, 1, 1)) * np.exp(-(((xx - u(0, 1, (n, 1, 1))) / (g * u(1, 2.2, (n, 1, 1)))) ** 2 + ((yy - u(0, 1, (n, 1, 1))) * asp / g) ** 2))
        c = c + brillo[..., None] + u(0, .05, (n, 1, 1, 1))
        lado, punta = r.random((n, 1, 1)) < .5, np.round(r.random((n, 1, 1)))
        fx, fy = np.where(lado, u(0, 1, (n, 1, 1)), punta), np.where(lado, punta, u(0, 1, (n, 1, 1)))
        dedo = (r.random((n, 1, 1)) < .2) & (((xx - fx) / .09) ** 2 + ((yy - fy) * asp / .12) ** 2 < 1)
        c = np.where(dedo[..., None], np.array([.88, .67, .55]) * u(.45, 1, (n, 1, 1, 1)), c)
        x = rasgos(np.clip(np.clip(c, 0, 1) + r.normal(0, .01, c.shape), 0, 1))
        d = (x - (x * limpias).sum(1, keepdims=True) / (limpias ** 2).sum(1, keepdims=True) * limpias).astype(np.float64)
        ruido += d.T @ d / (n * vueltas)
    z = (limpias - media).astype(np.float64)
    _, v = eigh(z.T @ z / n, ruido + .02 * np.trace(ruido) / DIM * np.eye(DIM), subset_by_index=[DIM - K, DIM - 1])
    base = v[:, ::-1].T.astype(np.float32)
    print("  base lista", flush=True)

    # 2. El localizador: desde la guía, hacia dónde correr cada esquina
    lw, lh = 96, 128
    alto = lh * .82
    ancho = alto / asp
    guia = (CUADRO * [ancho, alto] + [(lw - ancho) / 2, (lh - alto) / 2]).astype(np.float32)
    yy, xx = np.mgrid[0:lh, 0:lw].astype(np.float32) + .5

    def suavizar(f, k):
        m = 2 * k + 1
        for eje in (1, 2):
            p = np.pad(f, [(0, 0)] + [(k + 1, k) if e == eje else (0, 0) for e in (1, 2)] + [(0, 0)], mode="edge")
            c = np.cumsum(p, eje, dtype=np.float32)
            f = (np.take(c, range(m, c.shape[eje]), eje) - np.take(c, range(0, c.shape[eje] - m), eje)) / m
        return f

    def pegar(fondo, m, q):
        x, y = q[..., 0], q[..., 1]
        a1, a2, a3 = x[:, 1] - x[:, 2], x[:, 3] - x[:, 2], x[:, 0] - x[:, 1] + x[:, 2] - x[:, 3]
        b1, b2, b3 = y[:, 1] - y[:, 2], y[:, 3] - y[:, 2], y[:, 0] - y[:, 1] + y[:, 2] - y[:, 3]
        den = a1 * b2 - a2 * b1
        g, h = (a3 * b2 - a2 * b3) / den, (a1 * b3 - a3 * b1) / den
        t = np.stack([x[:, 1] - x[:, 0] + g * x[:, 1], x[:, 3] - x[:, 0] + h * x[:, 3], x[:, 0], y[:, 1] - y[:, 0] + g * y[:, 1], y[:, 3] - y[:, 0] + h * y[:, 3], y[:, 0], g, h, np.ones(len(q))], 1).reshape(-1, 3, 3)
        p = (np.linalg.inv(t) @ np.stack([xx.ravel(), yy.ravel(), np.ones(lw * lh, np.float32)])).astype(np.float32)
        u_, v_ = (p[:, 0] / p[:, 2]).reshape(-1, lh, lw), (p[:, 1] / p[:, 2]).reshape(-1, lh, lw)
        borde = np.clip(np.minimum(np.minimum(u_, 1 - u_) * ancho, np.minimum(v_, 1 - v_) * alto) + .5, 0, 1)[..., None]
        return fondo * (1 - borde) + bilineal(m, u_ * MW, v_ * MH) * borde

    def simular(n):
        m, otras = (minis[r.choice(len(minis), n)].astype(np.float32) / 255 for _ in range(2))
        manchas = np.repeat(np.repeat(r.normal(0, 1, (n, 9, 7, 1)), 16, 1), 16, 2)[:, :lh, :lw].astype(np.float32)
        f = np.clip(u(.05, .95, (n, 1, 1, 3)) * u(.3, 1, (n, 1, 1, 1)) + suavizar(manchas, 6) * u(0, .2, (n, 1, 1, 1)), 0, 1).astype(np.float32)
        a = np.radians(u(-11, 11, n))[:, None]
        q = (CUADRO - .5)[None] * [ancho, alto] * u(.74, 1.17, (n, 1, 1)) + u(-.03, .03, (n, 4, 2)) * ancho
        q = np.stack([q[..., 0] * np.cos(a) - q[..., 1] * np.sin(a), q[..., 0] * np.sin(a) + q[..., 1] * np.cos(a)], -1) + [lw / 2, lh / 2] + u(-.11, .11, (n, 1, 2)) * ancho
        pila = np.where(r.random(n) < .45)[0]  # se asoma la carta de abajo
        if len(pila):
            f[pila] = pegar(f[pila], otras[pila], q[pila] + u(-.07, .07, (len(pila), 1, 2)) * ancho + u(-.03, .03, (len(pila), 4, 2)) * ancho)
        f = pegar(f, m, q).astype(np.float32)
        for i in np.where(r.random(n) < .25)[0]:
            l, t = r.integers(4), u(.05, .95)
            c = q[i, l] * (1 - t) + q[i, (l + 1) % 4] * t
            f[i][((xx - c[0]) / u(4, 9)) ** 2 + ((yy - c[1]) / u(5, 12)) ** 2 < 1] = np.array([.88, .67, .55]) * u(.4, 1)
        a = u(0, 6.28, (n, 1, 1))
        luz = u(.5, 1.25, (n, 1, 1)) * (1 + ((xx / lw - .5) * np.cos(a) + (yy / lh - .5) * np.sin(a)) * u(0, .8, (n, 1, 1)))
        f = f ** u(.75, 1.35, (n, 1, 1, 1)) * luz[..., None] * u(.84, 1.16, (n, 1, 1, 3))
        brillo = (r.random((n, 1, 1)) < .4) * u(.2, .9, (n, 1, 1)) * np.exp(-(((xx - u(10, 86, (n, 1, 1))) / u(5, 26, (n, 1, 1))) ** 2 + ((yy - u(10, 118, (n, 1, 1))) / u(5, 18, (n, 1, 1))) ** 2))
        f = np.clip(f + brillo[..., None], 0, 1)
        z = r.random(n) < .5
        f[z] = suavizar(f[z], 1)
        return (suavizar(np.clip(f + r.normal(0, .02, f.shape), 0, 1).astype(np.float32), 1) * 255 + .5).astype(np.uint8), q.astype(np.float32)

    gx, gy = np.meshgrid((np.arange(RW) + .5) / RW * (1 + 2 * MARGEN) - MARGEN, (np.arange(RH) + .5) / RH * (1 + 2 * MARGEN) - MARGEN)

    def mirar(f, q):
        p = sum(q[:, i, None, None] * t[None, ..., None] for i, t in enumerate([(1 - gx) * (1 - gy), gx * (1 - gy), gx * gy, (1 - gx) * gy]))
        s = emparejar(bilineal(f.astype(np.float32) / 255, p[..., 0], p[..., 1]))
        h, v = np.abs(s[:, :, 1:] - s[:, :, :-1]).max(-1), np.abs(s[:, 1:] - s[:, :-1]).max(-1)
        return np.concatenate([s.reshape(len(s), -1), np.minimum(h, 2).reshape(len(s), -1), np.minimum(v, 2).reshape(len(s), -1), np.ones((len(s), 1))], 1).astype(np.float32)

    ejes = lambda q: (((q[:, 1] - q[:, 0]) + (q[:, 2] - q[:, 3])) / 2, ((q[:, 3] - q[:, 0]) + (q[:, 2] - q[:, 1])) / 2)

    def a_local(q, d):
        ex, ey = ejes(q)
        det = (ex[:, 0] * ey[:, 1] - ex[:, 1] * ey[:, 0])[:, None]
        return np.stack([(d[..., 0] * ey[:, None, 1] - d[..., 1] * ey[:, None, 0]) / det, (d[..., 1] * ex[:, None, 0] - d[..., 0] * ex[:, None, 1]) / det], -1)

    total, lote, fotos, metas = 48000, 2000, [], []
    for k in range(0, total, lote):
        f, q = simular(lote)
        fotos.append(f)
        metas.append(q)
        print(f"\r  fotos simuladas: {k + lote} de {total}", end="", flush=True)
    print()
    actual = guia[None] - guia.mean(0)
    actual = (actual * u(.88, 1.06, (total, 1, 1)) + guia.mean(0) + r.normal(0, .02, (total, 1, 2)) * ancho).astype(np.float32).reshape(-1, lote, 4, 2)
    pasos = []
    for p in range(PASOS):
        a, b = 3 * total / 1000 * np.eye(RDIM), np.zeros((RDIM, 8))
        for f, q, c in zip(fotos, metas, actual):
            x, y = mirar(f, c), a_local(c, q - c).reshape(lote, -1)
            bien = np.abs(y).max(1) < .4
            a += x[bien].T @ x[bien]
            b += x[bien].T @ y[bien]
        pasos.append(np.linalg.solve(a, b).astype(np.float32))
        error = []
        for f, q, c in zip(fotos, metas, actual):
            d = np.clip(mirar(f, c) @ pasos[-1], -.35, .35).reshape(-1, 4, 2)
            ex, ey = ejes(c)
            c += d[..., :1] * ex[:, None] + d[..., 1:] * ey[:, None]
            error.append(np.sqrt(((c - q) ** 2).sum(-1)).mean(1) / ancho)
        print(f"  paso {p + 1}: error típico {np.median(np.concatenate(error)):.1%} del ancho", flush=True)
    guardar_modelo(np.stack(pasos), media, base)


# ----------------------------------------------------------- principal

def existentes():
    r = set()
    for f in SALIDA.glob("[0-9]*.bin"):
        b = f.read_bytes()
        r.update(b[k:k + 20] for k in range(0, len(b), FILA))
    return r


def agregar(filas):
    """Escribe las firmas nuevas al final del último archivo y empieza otro cuando se llena."""
    archivos = sorted(SALIDA.glob("[0-9]*.bin"))
    n = len(archivos) or 1
    actual = archivos[-1].read_bytes() if archivos else b""
    for fila in filas:
        if len(actual) == POR_ARCHIVO * FILA:
            (SALIDA / f"{n:03}.bin").write_bytes(actual)
            n, actual = n + 1, b""
        actual += fila
    (SALIDA / f"{n:03}.bin").write_bytes(actual)


def indice(todas_):
    """data/huellas/indice.json: qué archivos hay y su huella, para que el navegador solo baje lo que cambió."""
    viejo = {}
    try:
        viejo = json.loads((SALIDA / "indice.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        pass
    huella = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()[:12]
    archivos = sorted(SALIDA.glob("[0-9]*.bin"))
    datos = {
        "fecha": date.today().isoformat(),
        "dibujos": sum(f.stat().st_size // FILA for f in archivos),
        "todas": date.today().isoformat() if todas_ else viejo.get("todas", ""),
        "modelo": huella(SALIDA / "modelo.bin"),
        "archivos": [[f.name, huella(f)] for f in archivos],
    }
    (SALIDA / "indice.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return datos


def principal():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Firmas para el escáner de cartas del panel.")
    p.add_argument("--edicion", nargs="+", default=[], metavar="CODIGO", help="lee además todas las cartas de esas ediciones")
    p.add_argument("--todas", action="store_true", help="lee todas las cartas en papel (unos 850 MB)")
    p.add_argument("--entrenar", action="store_true", help="vuelve a aprender el modelo y rehace todas las firmas")
    o = p.parse_args()
    SALIDA.mkdir(parents=True, exist_ok=True)

    print("Buscando qué dibujos faltan…", flush=True)
    fuentes = [todas()] if o.todas else [del_catalogo(), *(de_edicion(e.lower()) for e in o.edicion)]
    mejores = {}
    for fuente in fuentes:
        for c in fuente:
            x = entrada(c)
            if x and (x[0] not in mejores or x[1] > mejores[x[0]][0]):
                mejores[x[0]] = x[1:]
    hechas = set() if o.entrenar else existentes()
    # las más nuevas primero: si se corta, lo que falta es lo más viejo
    faltan = sorted((k for k in mejores if k not in hechas), key=lambda k: mejores[k][2], reverse=True)
    print(f"{len(mejores)} dibujos; faltan {len(faltan)}.", flush=True)

    media = base = None
    if not o.entrenar:
        if not (SALIDA / "modelo.bin").exists():
            sys.exit("Falta data/huellas/modelo.bin. Recupéralo del repositorio o entrénalo con:  npm run huellas -- --entrenar")
        media, base = abrir_modelo()
    inicio, sin_imagen, guardadas = time.time(), 0, []
    with ThreadPoolExecutor(10) as hilos:
        for k in range(0, len(faltan), 1000):
            claves = faltan[k:k + 1000]
            pares = [(c, m) for c, m in zip(claves, hilos.map(lambda c: miniatura(mejores[c][1]), claves)) if m is not None]
            sin_imagen += len(claves) - len(pares)
            if o.entrenar:
                guardadas += pares
            elif pares:
                f = firmar(np.stack([m for _, m in pares]), media, base)
                agregar([c + f[i].tobytes() for i, (c, _) in enumerate(pares)])
                indice(False)
            hecho = k + len(claves)
            resta = (time.time() - inicio) / hecho * (len(faltan) - hecho)
            print(f"  {hecho} de {len(faltan)}; faltan unos {resta / 60:.0f} min", flush=True)
    if o.entrenar:
        if len(guardadas) < 2000:
            sys.exit("Para entrenar hacen falta al menos 2.000 cartas en el catálogo.")
        minis = np.stack([m for _, m in guardadas])
        entrenar(minis)
        media, base = abrir_modelo()
        for f in SALIDA.glob("[0-9]*.bin"):
            f.unlink()
        f = firmar(minis, media, base)
        agregar([c + f[i].tobytes() for i, (c, _) in enumerate(guardadas)])
    d = indice(o.todas)
    print(f"Listo: el escáner reconoce {d['dibujos']} dibujos." + (f" {sin_imagen} no tienen imagen todavía." if sin_imagen else ""))


if __name__ == "__main__":
    principal()
