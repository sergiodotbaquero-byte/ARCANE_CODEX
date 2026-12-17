#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Codex Hobby Center — constructor del inventario.

Lee los CSV de inventario que haya en la carpeta del proyecto (exportaciones de
ManaBox o listas tipo "list_export"), consulta la API de Scryfall para enriquecer
cada carta (nombres y textos en español, tipos, colores, legalidades, precios de
mercado, imágenes) y escribe data/inventario.js, que es lo que carga la página.

Uso (desde la carpeta del proyecto):
    python scripts/construir_inventario.py
    python scripts/construir_inventario.py --csv "otra/carpeta"   # CSV en otra carpeta
    python scripts/construir_inventario.py --refrescar            # ignora la caché

Es el catálogo inicial. Desde que hay panel de staff, las cartas se suben ahí y quedan en la base de datos:
para publicarlas se usa «npm run catalogo», y este script no corre si la base ya existe (salvo con --forzar).

Solo usa la librería estándar de Python (3.8+). Los precios de compra de los CSV
("Purchase price") nunca se leen ni se publican: si Scryfall no tiene precio de
mercado para una carta, la página aplica el mínimo por rareza de assets/js/config.js.
"""
import argparse
import csv
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
CACHE = DATA / "cache"
API = "https://api.scryfall.com"
CABECERAS = {"User-Agent": "ArcaneCodexCatalog/1.0", "Accept": "application/json"}
PAUSA = 0.12  # Scryfall admite 10 consultas por segundo en la mayoría de sus rutas
PAUSA_LOTES = 0.55  # pero solo 2 por segundo en /cards/collection y /cards/search
ESPERA_429 = 31  # tras un HTTP 429, Scryfall bloquea durante 30 segundos
VERSION_CACHE = 3
HORAS_PRECIOS = 20  # los datos de cartas (precios) se refrescan pasado este tiempo
DIAS_ES = 30  # una carta sin impresión en español se vuelve a consultar pasado este tiempo

# Orden fijo de formatos: cada carta guarda una letra por formato
# (l = legal, n = no legal, b = prohibida, r = restringida).
FORMATOS = [
    "standard", "pioneer", "modern", "legacy", "vintage", "commander", "pauper",
    "brawl", "standardbrawl", "historic", "timeless", "alchemy", "explorer",
    "oathbreaker", "penny", "duel", "paupercommander", "predh", "premodern",
    "oldschool", "gladiator", "future",
]
LEGAL = {"legal": "l", "not_legal": "n", "banned": "b", "restricted": "r"}
RAREZA = {"common": "c", "uncommon": "u", "rare": "r", "mythic": "m", "special": "s", "bonus": "s"}
CONDICION = {
    "mint": "NM", "near_mint": "NM", "nm": "NM", "m": "NM",
    # ManaBox usa la escala europea: su «light_played» es más gastada que el «lightly played» de EE. UU.
    "excellent": "LP", "lightly_played": "LP", "lp": "LP", "ex": "LP",
    "good": "MP", "moderately_played": "MP", "light_played": "MP", "mp": "MP", "gd": "MP",
    "heavily_played": "HP", "played": "HP", "hp": "HP", "pl": "HP",
    "poor": "DMG", "damaged": "DMG", "dmg": "DMG", "po": "DMG",
}

_ultima = [0.0]


def log(*partes):
    print(*partes, flush=True)


class ErrorScryfall(Exception):
    pass


def peticion(url, cuerpo=None, intentos=5, pausa=PAUSA):
    """GET/POST JSON a Scryfall respetando su límite de ritmo."""
    ultimo_error = ""
    for intento in range(intentos):
        espera = pausa - (time.time() - _ultima[0])
        if espera > 0:
            time.sleep(espera)
        _ultima[0] = time.time()
        datos = json.dumps(cuerpo).encode("utf-8") if cuerpo is not None else None
        cab = dict(CABECERAS)
        if datos is not None:
            cab["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=datos, headers=cab)
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                try:
                    return json.load(e)
                except Exception:
                    return {"object": "error", "code": "not_found" if e.code == 404 else "bad_request"}
            ultimo_error = f"HTTP {e.code}"
            reintento = e.headers.get("Retry-After") if e.headers else None
            espera = float(reintento) if reintento and reintento.isdigit() else 3 * (intento + 1)
            if e.code == 429:
                espera = max(espera, ESPERA_429)
            time.sleep(espera)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            ultimo_error = str(getattr(e, "reason", e))
            time.sleep(3 * (intento + 1))
        log(f"      reintento {intento + 1}/{intentos} ({ultimo_error})")
    raise ErrorScryfall(ultimo_error or "sin respuesta")


def leer_json(ruta, defecto):
    try:
        return json.loads(ruta.read_text(encoding="utf-8"))
    except Exception:
        return defecto


def escribir_json(ruta, datos):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    tmp = ruta.with_suffix(ruta.suffix + ".tmp")
    tmp.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(ruta)


def ahora():
    return time.time()


# --------------------------------------------------------------------- CSV

def campo(fila, *nombres):
    for n in nombres:
        v = fila.get(n)
        if v is not None and str(v).strip() != "":
            return str(v).strip()
    return ""


def numero(v):
    try:
        return float(str(v).replace(",", "."))
    except ValueError:
        return None


def leer_csv(ruta):
    filas = []
    with open(ruta, encoding="utf-8-sig", newline="") as fh:
        for fila in csv.DictReader(fh):
            sid = campo(fila, "Scryfall ID", "scryfall_id", "Scryfall Id", "ScryfallID").lower()
            acab = campo(fila, "Foil", "Finish", "Printing").lower()
            if acab in ("", "normal", "nonfoil", "false", "no"):
                acab = "nonfoil"
            elif "etched" in acab:
                acab = "etched"
            else:
                acab = "foil"
            cond_raw = campo(fila, "Condition", "condition").lower().replace(" ", "_")
            cond = CONDICION.get(cond_raw, cond_raw.upper() or "NM")
            lang = (campo(fila, "Language", "language") or "en").lower()
            cant = int(numero(campo(fila, "Quantity", "Count", "Qty") or 1) or 1)
            # precio de mercado de respaldo, si el CSV lo trae (solo las columnas "Price (USD…)").
            # El precio de compra ("Purchase price") NUNCA se usa: el inventario generado es público.
            if acab == "foil":
                ref = numero(campo(fila, "Price (USD Foil)"))
            elif acab == "etched":
                ref = numero(campo(fila, "Price (USD Etched)"))
            else:
                ref = numero(campo(fila, "Price (USD)"))
            agregado = campo(fila, "Added", "Date Added")[:10] or None
            filas.append({
                "sid": sid,
                "nombre": campo(fila, "English Name", "Name", "Card Name"),
                "set": campo(fila, "Set code", "Set Code", "Edition").lower(),
                "cn": campo(fila, "Collector number", "Collector Number"),
                "acabado": acab,
                "cond": cond,
                "lang": lang,
                "cant": max(1, cant),
                "ref": ref if ref and ref > 0 else None,
                "agregado": agregado,
                "origen": ruta.name,
            })
    return filas


# ------------------------------------------------------------ Scryfall data

def texto_caras(carta, clave, sep):
    caras = carta.get("card_faces") or []
    if carta.get(clave):
        return carta[clave]
    vals = [c.get(clave) for c in caras if c.get(clave)]
    return sep.join(vals) if vals else None


def quitar_recordatorio(txt):
    if not txt:
        return txt
    txt = re.sub(r"\s*\([^()]*\)", "", txt)
    txt = re.sub(r"[ \t]+\n", "\n", txt)
    txt = re.sub(r"\n{2,}", "\n", txt)
    return txt.strip()


def oracle_id(carta):
    if carta.get("oracle_id"):
        return carta["oracle_id"]
    for cara in carta.get("card_faces") or []:
        if cara.get("oracle_id"):
            return cara["oracle_id"]
    return None


def compactar(carta):
    """Reduce un objeto de Scryfall a lo que usa la página."""
    caras = carta.get("card_faces") or []
    colores = carta.get("colors")
    if colores is None:
        colores = sorted({c for cara in caras for c in (cara.get("colors") or [])})
    orden = "WUBRG"
    ordenar = lambda cs: "".join(sorted(set(cs), key=lambda x: orden.index(x) if x in orden else 9))
    img = 0
    if carta.get("image_uris"):
        img = 1
    if len(caras) > 1 and all(c.get("image_uris") for c in caras[:2]):
        img = 2
    efectos = carta.get("frame_effects") or []
    banderas = []
    if carta.get("full_art"):
        banderas.append("fa")
    if carta.get("textless"):
        banderas.append("tl")
    if carta.get("promo"):
        banderas.append("pr")
    if carta.get("reprint"):
        banderas.append("rp")
    if carta.get("reserved"):
        banderas.append("rl")
    if carta.get("game_changer"):
        banderas.append("gc")
    if carta.get("border_color") == "borderless":
        banderas.append("bl")
    if "showcase" in efectos:
        banderas.append("sc")
    if "extendedart" in efectos:
        banderas.append("ea")
    if "etched" in efectos:
        banderas.append("et")
    if carta.get("oversized"):
        banderas.append("ov")
    if carta.get("story_spotlight"):
        banderas.append("ss")
    if carta.get("variation"):
        banderas.append("va")
    leg = carta.get("legalities") or {}
    precios = carta.get("prices") or {}
    p = lambda k: numero(precios.get(k)) if precios.get(k) else None
    pod = carta.get("power") or (caras[0].get("power") if caras else None)
    res = carta.get("toughness") or (caras[0].get("toughness") if caras else None)
    lea = carta.get("loyalty") or (caras[0].get("loyalty") if caras else None)
    defe = carta.get("defense") or (caras[0].get("defense") if caras else None)
    if carta.get("image_status") in ("missing", "placeholder"):
        img = 0
    artista = carta.get("artist") or (caras[0].get("artist") if caras else None)
    return {
        "id": carta["id"],
        "o": oracle_id(carta),
        "n": carta.get("name"),
        "pn": texto_caras(carta, "printed_name", " // ") if carta.get("lang") != "en" else None,
        "m": texto_caras(carta, "mana_cost", " // ") or "",
        "v": carta.get("cmc") if carta.get("cmc") is not None else (caras[0].get("cmc") if caras else 0),
        "t": texto_caras(carta, "type_line", " // ") or "",
        "x": texto_caras(carta, "oracle_text", "\n//\n") or "",
        "c": ordenar(colores or []),
        "ci": ordenar(carta.get("color_identity") or []),
        "p": pod,
        "to": res,
        "l": lea,
        "d": defe,
        "k": carta.get("keywords") or [],
        "r": RAREZA.get(carta.get("rarity"), "c"),
        "s": carta.get("set"),
        "cn": carta.get("collector_number"),
        "y": carta.get("released_at"),
        "lg": "".join(LEGAL.get(leg.get(f, "not_legal"), "n") for f in FORMATOS),
        "a": artista,
        "f": banderas,
        "fr": carta.get("frame"),
        "b": carta.get("border_color"),
        "lay": carta.get("layout"),
        "pm": "".join(carta.get("produced_mana") or []),
        "er": carta.get("edhrec_rank"),
        "img": img,
        "lang": carta.get("lang", "en"),
        "u": p("usd"), "uf": p("usd_foil"), "ue": p("usd_etched"),
        "e": p("eur"), "ef": p("eur_foil"),
        "fin": carta.get("finishes") or [],
        "uri": (carta.get("scryfall_uri") or "").split("?")[0],
        "pt": texto_caras(carta, "printed_type_line", " // ") if carta.get("lang") == "es" else None,
        "px": quitar_recordatorio(texto_caras(carta, "printed_text", "\n//\n")) if carta.get("lang") == "es" else None,
    }


def traer_cartas(ids, cache, refrescar):
    """POST /cards/collection en lotes de 75. Devuelve {id: compacta} y lista de no encontradas."""
    limite = ahora() - HORAS_PRECIOS * 3600
    faltan = [i for i in ids if refrescar or i not in cache or cache[i].get("_ts", 0) < limite]
    log(f"  Scryfall: {len(ids) - len(faltan)} cartas en caché, {len(faltan)} por consultar")
    no_encontradas = []
    for k in range(0, len(faltan), 75):
        lote = faltan[k:k + 75]
        try:
            r = peticion(API + "/cards/collection", {"identifiers": [{"id": i} for i in lote]}, pausa=PAUSA_LOTES)
        except ErrorScryfall as e:
            log(f"    ! lote {k // 75 + 1} falló ({e}); se usará la caché si existe")
            continue
        for carta in r.get("data", []):
            c = compactar(carta)
            c["_ts"] = ahora()
            cache[carta["id"]] = c
        for nf in r.get("not_found", []):
            no_encontradas.append(nf.get("id"))
        log(f"    lote {k // 75 + 1}/{(len(faltan) + 74) // 75}")
    return no_encontradas


def traer_por_set(pares, cache_loc, refrescar):
    """Busca impresiones concretas set/número/idioma (para cartas físicas no inglesas)."""
    limite = ahora() - HORAS_PRECIOS * 3600
    for (s, cn, lang) in pares:
        clave = f"{s}/{cn}/{lang}"
        previo = cache_loc.get(clave)
        if previo is not None and not refrescar and previo.get("_ts", 0) >= limite:
            continue
        url = f"{API}/cards/{urllib.parse.quote(s)}/{urllib.parse.quote(cn)}/{urllib.parse.quote(lang)}"
        try:
            r = peticion(url)
        except ErrorScryfall as e:
            log(f"      ! {clave}: {e}")
            continue
        if r.get("object") == "card":
            c = compactar(r)
            c["_ts"] = ahora()
            cache_loc[clave] = c
        else:
            cache_loc[clave] = {"_ts": ahora(), "_nada": True}


def nombres_es(carta):
    caras = carta.get("card_faces") or []
    out = []
    if carta.get("printed_name"):
        out.append(carta["printed_name"])
    nombres_caras = [c.get("printed_name") for c in caras if c.get("printed_name")]
    if nombres_caras:
        if len(nombres_caras) > 1:
            out.append(" // ".join(nombres_caras))
        out.extend(nombres_caras)
    return out


def traer_espanol(oids, cache_es, refrescar):
    """Busca impresiones en español (lang:es) por oracle id, en lotes con OR."""
    limite_vacios = ahora() - DIAS_ES * 86400
    faltan = []
    for o in oids:
        e = cache_es.get(o)
        if refrescar or e is None or (not e.get("n") and e.get("_ts", 0) < limite_vacios):
            faltan.append(o)
    log(f"  Español: {len(oids) - len(faltan)} en caché, {len(faltan)} por consultar")

    fallidas = []

    def consultar(lote):
        acumulado = {o: {"n": [], "t": None, "x": None} for o in lote}
        q = "lang:es (" + " or ".join("oracleid:" + o for o in lote) + ")"
        url = API + "/cards/search?" + urllib.parse.urlencode({
            "q": q, "unique": "prints", "order": "released", "dir": "desc",
            "include_extras": "true", "include_variations": "true",
        })
        try:
            while url:
                r = peticion(url, intentos=3, pausa=PAUSA_LOTES)
                if r.get("object") != "list":
                    break
                for carta in r.get("data", []):
                    o = oracle_id(carta)
                    if o not in acumulado:
                        continue
                    a = acumulado[o]
                    for n in nombres_es(carta):
                        if n and n not in a["n"]:
                            a["n"].append(n)
                    if not a["t"]:
                        a["t"] = texto_caras(carta, "printed_type_line", " // ")
                    if not a["x"]:
                        a["x"] = quitar_recordatorio(texto_caras(carta, "printed_text", "\n//\n"))
                url = r.get("next_page") if r.get("has_more") else None
        except ErrorScryfall as e:
            if len(lote) > 1:  # lote problemático: se parte en dos
                mitad = len(lote) // 2
                consultar(lote[:mitad])
                consultar(lote[mitad:])
            else:
                fallidas.append(lote[0])
                log(f"      ! sin respuesta para {lote[0]} ({e}); se reintentará en la próxima ejecución")
            return
        for o, a in acumulado.items():
            a["_ts"] = ahora()
            cache_es[o] = a

    LOTE = 18  # Scryfall corta las consultas de más de ~1000 caracteres
    total = (len(faltan) + LOTE - 1) // LOTE
    for k in range(0, len(faltan), LOTE):
        consultar(faltan[k:k + LOTE])
        n_lote = k // LOTE + 1
        if n_lote % 20 == 0 or n_lote == total:
            log(f"    lote {n_lote}/{total}")
            escribir_json(CACHE / "espanol.json", cache_es)
    if fallidas:
        log(f"  ! {len(fallidas)} cartas quedaron sin consultar; vuelve a ejecutar el script para completarlas")


def traer_sets(cache_sets, refrescar):
    if not refrescar and cache_sets.get("_ts", 0) > ahora() - 7 * 86400 and cache_sets.get("sets"):
        return cache_sets["sets"]
    r = peticion(API + "/sets")
    sets = {}
    for s in r.get("data", []):
        sets[s["code"]] = {
            "n": s.get("name"),
            "y": s.get("released_at"),
            "t": s.get("set_type"),
            "i": s.get("icon_svg_uri", "").split("?")[0],
            "p": s.get("parent_set_code"),
        }
    cache_sets.clear()
    cache_sets.update({"_ts": ahora(), "sets": sets})
    return sets


# ------------------------------------------------------------------ main

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Genera data/inventario.js desde los CSV + Scryfall")
    ap.add_argument("--csv", default=str(RAIZ), help="Carpeta con los CSV (por defecto, la del proyecto)")
    ap.add_argument("--refrescar", action="store_true", help="Ignora la caché de Scryfall")
    ap.add_argument("--forzar", action="store_true", help="Reemplaza el catálogo aunque ya exista la base de datos")
    args = ap.parse_args()

    if (RAIZ / "datos" / "tienda.db").exists() and not args.forzar:
        log("El inventario ya se maneja desde el panel de staff (datos/tienda.db).")
        log("Este script lo reemplazaría solo con los CSV de esta carpeta, sin lo que se subió por el panel.")
        log("Para publicar lo que hay en la base:  npm run catalogo")
        log("Si de verdad quieres rehacerlo desde los CSV:  python scripts/construir_inventario.py --forzar")
        sys.exit(1)

    carpeta = Path(args.csv)
    archivos = sorted(carpeta.glob("*.csv"))
    if (carpeta / "inventario").is_dir():
        archivos += sorted((carpeta / "inventario").glob("*.csv"))
    if not archivos:
        log("No encontré archivos .csv en", carpeta)
        sys.exit(1)

    log("1) Leyendo CSV")
    filas = []
    for a in archivos:
        f = leer_csv(a)
        log(f"  {a.name}: {len(f)} filas")
        filas += f
    sin_id = [f for f in filas if not f["sid"]]
    if sin_id:
        log(f"  ! {len(sin_id)} filas sin Scryfall ID (se omiten): " + ", ".join(sorted({f['nombre'] for f in sin_id})[:10]))
    filas = [f for f in filas if f["sid"]]

    cache_meta = leer_json(CACHE / "meta.json", {})
    if cache_meta.get("v") != VERSION_CACHE:
        cartas_cache, loc_cache = {}, {}
    else:
        cartas_cache = leer_json(CACHE / "cartas.json", {})
        loc_cache = leer_json(CACHE / "localizadas.json", {})
    es_cache = leer_json(CACHE / "espanol.json", {})
    sets_cache = leer_json(CACHE / "sets.json", {})

    log("2) Datos de Scryfall")
    ids = sorted({f["sid"] for f in filas})
    no_encontradas = traer_cartas(ids, cartas_cache, args.refrescar)
    escribir_json(CACHE / "cartas.json", cartas_cache)
    escribir_json(CACHE / "meta.json", {"v": VERSION_CACHE})
    if no_encontradas:
        log(f"  ! {len(no_encontradas)} IDs no existen en Scryfall: {no_encontradas[:8]}")

    # cartas físicas en otro idioma cuyo ID apunta a la impresión inglesa
    pares = set()
    for f in filas:
        c = cartas_cache.get(f["sid"])
        if c and f["lang"] != c.get("lang", "en") and f["lang"] != "en":
            pares.add((c["s"], c["cn"], f["lang"]))
    if pares:
        log(f"  Buscando {len(pares)} impresiones en su idioma original")
        traer_por_set(sorted(pares), loc_cache, args.refrescar)
        escribir_json(CACHE / "localizadas.json", loc_cache)

    log("3) Nombres y textos en español")
    oids = set()
    for c in list(cartas_cache.values()) + list(loc_cache.values()):
        if c.get("o"):
            oids.add(c["o"])
    traer_espanol(sorted(oids), es_cache, args.refrescar)
    escribir_json(CACHE / "espanol.json", es_cache)

    log("4) Ediciones")
    sets = traer_sets(sets_cache, args.refrescar)
    escribir_json(CACHE / "sets.json", sets_cache)
    escribir_json(CACHE / "meta.json", {"v": VERSION_CACHE})

    log("5) Armando el catálogo")
    productos = {}
    for f in filas:
        base = cartas_cache.get(f["sid"])
        if not base:
            continue
        carta = base
        if f["lang"] != base.get("lang", "en") and f["lang"] != "en":
            loc = loc_cache.get(f"{base['s']}/{base['cn']}/{f['lang']}")
            if loc and not loc.get("_nada"):
                carta = loc
        clave = (carta["id"], f["acabado"], f["cond"], f["lang"])
        p = productos.get(clave)
        if not p:
            p = productos[clave] = {"carta": carta, "base": base, "acabado": f["acabado"], "cond": f["cond"],
                                    "lang": f["lang"], "cant": 0, "ref": None, "agregado": None}
        p["cant"] += f["cant"]
        if f["ref"] and not p["ref"]:
            p["ref"] = f["ref"]
        if f["agregado"] and (not p["agregado"] or f["agregado"] > p["agregado"]):
            p["agregado"] = f["agregado"]

    campo_acabado = {"nonfoil": "u", "foil": "uf", "etched": "ue"}
    otros_acabados = {"nonfoil": ("uf", "ue"), "foil": ("u", "ue"), "etched": ("uf", "u")}

    def precio_mercado(c, base, acabado):
        """El mismo acabado en la impresión y luego en la del CSV; después, otro acabado.
        Es el mismo orden que usa scripts/actualizar_precios.mjs."""
        k = campo_acabado[acabado]
        v = c.get(k) or base.get(k)
        for otro in otros_acabados[acabado]:
            v = v or c.get(otro) or base.get(otro)
        return v

    cartas_out, indice = [], {}
    productos_out = []
    sin_precio = 0
    for (cid, acabado, cond, lang), p in sorted(productos.items(), key=lambda kv: (kv[1]["carta"]["n"] or "", kv[0])):
        c = p["carta"]
        if cid not in indice:
            es = es_cache.get(c.get("o")) or {}
            nombres = list(es.get("n") or [])
            if c.get("lang") == "es" and c.get("pn") and c["pn"] not in nombres:
                nombres.insert(0, c["pn"])
            reg = {k: v for k, v in c.items() if not k.startswith("_") and k not in ("pt", "px", "u", "uf", "ue", "e", "ef")}
            reg["es"] = nombres
            reg["te"] = c.get("pt") or es.get("t")
            reg["xe"] = c.get("px") or es.get("x")
            reg = {k: v for k, v in reg.items() if v not in (None, "", [])}
            indice[cid] = len(cartas_out)
            cartas_out.append(reg)
        usd = precio_mercado(c, p["base"], acabado) or p["ref"]
        if not usd:
            sin_precio += 1
        prod = {
            "c": indice[cid],
            "f": {"nonfoil": "n", "foil": "f", "etched": "e"}[acabado],
            "q": p["cant"],
            "cd": cond,
            "lg": lang,
            "u": round(usd, 2) if usd else None,
        }
        if p["agregado"]:
            prod["ad"] = p["agregado"]
        productos_out.append(prod)

    usados = {c["s"] for c in cartas_out}
    sets_out = {k: v for k, v in sets.items() if k in usados}
    # algunas ediciones (tokens, promos) usan el icono de su edición padre
    for k, v in sets_out.items():
        if not v.get("i") and v.get("p") in sets:
            v["i"] = sets[v["p"]].get("i")

    salida = {
        "generado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "formatos": FORMATOS,
        "sets": sets_out,
        "cartas": cartas_out,
        "productos": productos_out,
    }
    destino = DATA / "inventario.js"
    DATA.mkdir(parents=True, exist_ok=True)
    js = ("/* Generado por scripts/construir_inventario.py — no editar a mano. */\n"
          "window.AC_DATA = " + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ";\n")
    destino.write_text(js, encoding="utf-8")

    con_es = sum(1 for c in cartas_out if c.get("es"))
    total = sum(p["q"] for p in productos_out)
    log("")
    log(f"Listo: {destino.relative_to(RAIZ)} ({destino.stat().st_size / 1024:.0f} KB)")
    log(f"  {len(productos_out)} productos · {total} cartas en stock · {len(cartas_out)} impresiones · {len(sets_out)} ediciones")
    log(f"  {con_es} impresiones con nombre en español ({con_es * 100 // max(1, len(cartas_out))}%)")
    if sin_precio:
        log(f"  {sin_precio} productos sin precio de mercado (se usará el mínimo por rareza)")
    log("")
    log("Para poner al día data/precios.js (precios y TRM) con este inventario:")
    log("  node scripts/actualizar_precios.mjs")


if __name__ == "__main__":
    main()
