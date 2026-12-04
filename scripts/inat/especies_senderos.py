#!/usr/bin/env python3
"""Especies de cada sendero a partir de observaciones de iNaturalist.

Pasos:

  descargar   Baja todas las observaciones con grado de investigación dentro
              del recuadro del parque y las guarda en
              data/inat/<parque>/observaciones.json (una línea por observación).
  taxones     Completa nombre común en español, grupo y foto (con su licencia)
              de cada especie observada: data/inat/<parque>/taxones.json.
  construir   Cruza las observaciones con el trazado de cada sendero
              (data/inat/senderos/<parque>.geojson) y genera:
                - data/inat/<parque>/especies_por_sendero.json (para la app)
                - data/inat/<parque>/revision.csv (para que el equipo revise)
  app         Arma lo que lee la app: public/data/guia/<parque>.json y las fotos
              (achicadas a 480 px) en public/data/guia/fotos/<parque>/.

Uso:
  python3 scripts/inat/especies_senderos.py todo --parque torres-del-paine

Reglas (se pueden ajustar con las opciones):
  - Una observación es "del sendero" si está a --buffer metros o menos del trazado
    (300 m). Si el sendero tiene menos de --minimo observaciones, se amplía a
    --buffer-amplio (1000 m) y queda marcado.
  - Las observaciones con ubicación difuminada no se asignan a senderos. Una
    especie es sensible si iNaturalist difumina el 80 % o más de sus
    observaciones, o si está amenazada.
  - Frecuencia: Frecuente si está en el 20 % de especies más observadas del
    sendero (con al menos 5 observaciones); Rara si tiene 1 o 2; Estacional si es
    planta y el 80 % de sus observaciones cae en 3 meses; Posible el resto.

Fotos, en orden de preferencia: fotos del equipo (data/equipo/fotos_flores.csv),
fotos que ya tiene la app (public/assets/species), y la foto por defecto del
taxón en iNaturalist si su licencia es CC0, CC-BY o CC-BY-NC. Las CC-BY-NC
quedan marcadas: sirven mientras la app sea gratuita.

Datos de observaciones: iNaturalist (https://www.inaturalist.org), cada
observación con la licencia que eligió su autor.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
INAT = RAIZ / "data" / "inat"
API = "https://api.inaturalist.org/v1"
AGENTE = "TrailScanner/1.0 (+https://github.com/cmas-udd/trailscanner)"
LICENCIAS_OK = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-nc": "CC BY-NC"}
GRUPOS = {
    "Plantae": "Flora",
    "Fungi": "Fungi",
    "Aves": "Fauna",
    "Mammalia": "Fauna",
    "Reptilia": "Fauna",
    "Amphibia": "Fauna",
    "Actinopterygii": "Fauna",
    "Insecta": "Fauna",
    "Arachnida": "Fauna",
    "Mollusca": "Fauna",
    "Animalia": "Fauna",
    "Chromista": "Otros",
    "Protozoa": "Otros",
}
TIPOS = {
    "Aves": "Ave",
    "Mammalia": "Mamífero",
    "Reptilia": "Reptil",
    "Amphibia": "Anfibio",
    "Actinopterygii": "Pez",
    "Insecta": "Insecto",
    "Arachnida": "Arácnido",
    "Mollusca": "Molusco",
    "Fungi": "Hongo",
    "Plantae": "Planta",
}
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


# ----------------------------------------------------------------- API


_ultimo_pedido = 0.0


def api(ruta: str, params: dict, intentos: int = 6) -> dict:
    """GET a la API de iNaturalist, respetando una consulta por segundo."""
    global _ultimo_pedido
    url = f"{API}/{ruta}?{urllib.parse.urlencode(params)}"
    for intento in range(intentos):
        espera = 1.05 - (time.time() - _ultimo_pedido)
        if espera > 0:
            time.sleep(espera)
        _ultimo_pedido = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENTE}), timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            pausa = 15 * (intento + 1)
            print(f"    reintento {intento + 1}/{intentos} en {pausa}s: {e}", flush=True)
            time.sleep(pausa)
    raise RuntimeError(f"iNaturalist no respondió: {url}")


# ----------------------------------------------------------------- Geometría


def leer_senderos(parque: str) -> list[dict]:
    return json.loads((INAT / "senderos" / f"{parque}.geojson").read_text(encoding="utf-8"))["features"]


def caja(senderos: list[dict], margen_km: float = 3.0) -> tuple[float, float, float, float]:
    pts = [p for f in senderos for s in f["geometry"]["coordinates"] for p in s]
    lat0 = sum(p[1] for p in pts) / len(pts)
    dlat = margen_km / 110.54
    dlon = margen_km / (111.32 * math.cos(math.radians(lat0)))
    return (
        min(p[1] for p in pts) - dlat,
        min(p[0] for p in pts) - dlon,
        max(p[1] for p in pts) + dlat,
        max(p[0] for p in pts) + dlon,
    )


class Linea:
    """Segmentos de un sendero en metros (proyección local) para medir distancias rápido."""

    def __init__(self, segmentos: list[list[list[float]]]):
        pts = [p for s in segmentos for p in s]
        self.lat0 = sum(p[1] for p in pts) / len(pts)
        self.kx = 111_320 * math.cos(math.radians(self.lat0))
        self.ky = 110_540
        self.trozos = []
        for s in segmentos:
            xy = [(lon * self.kx, lat * self.ky) for lon, lat in s]
            self.trozos += list(zip(xy, xy[1:]))
        xs = [c for t in self.trozos for c in (t[0][0], t[1][0])]
        ys = [c for t in self.trozos for c in (t[0][1], t[1][1])]
        self.caja = (min(xs), min(ys), max(xs), max(ys))

    def distancia_m(self, lon: float, lat: float, tope: float) -> float:
        x, y = lon * self.kx, lat * self.ky
        x0, y0, x1, y1 = self.caja
        if x < x0 - tope or x > x1 + tope or y < y0 - tope or y > y1 + tope:
            return math.inf
        mejor = math.inf
        for (ax, ay), (bx, by) in self.trozos:
            dx, dy = bx - ax, by - ay
            l2 = dx * dx + dy * dy
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0.0
            d = math.hypot(x - ax - t * dx, y - ay - t * dy)
            if d < mejor:
                mejor = d
        return mejor


# ----------------------------------------------------------------- Pasos


def descargar(parque: str) -> None:
    senderos = leer_senderos(parque)
    swlat, swlng, nelat, nelng = caja(senderos)
    destino = INAT / parque / "observaciones.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    base = {
        "quality_grade": "research",
        "swlat": f"{swlat:.5f}",
        "swlng": f"{swlng:.5f}",
        "nelat": f"{nelat:.5f}",
        "nelng": f"{nelng:.5f}",
        "per_page": 200,
        "order_by": "id",
        "order": "asc",
        "locale": "es",
    }
    total = api("observations", {**base, "per_page": 0})["total_results"]
    print(f"{total} observaciones con grado de investigación en el recuadro {swlat:.3f},{swlng:.3f} – {nelat:.3f},{nelng:.3f}")
    filas = []
    ultimo = 0
    while True:
        r = api("observations", {**base, "id_above": ultimo})
        res = r["results"]
        if not res:
            break
        for o in res:
            ultimo = max(ultimo, o["id"])
            t = o.get("taxon") or {}
            if not o.get("location") or not t:
                continue
            lat, lon = (float(v) for v in o["location"].split(","))
            mes = (o.get("observed_on_details") or {}).get("month")
            especie = t.get("min_species_taxon_id") or t.get("id")
            if t.get("rank_level", 100) > 10:  # más arriba que especie (género, familia…)
                continue
            filas.append(
                {
                    "id": o["id"],
                    "taxon": especie,
                    "lat": round(lat, 5),
                    "lon": round(lon, 5),
                    "mes": mes,
                    "difuminada": bool(o.get("obscured")) or o.get("geoprivacy") in ("obscured", "private") or o.get("taxon_geoprivacy") in ("obscured", "private"),
                    "precision_m": o.get("positional_accuracy"),
                }
            )
        print(f"  {len(filas)} / {total}", flush=True)
    with open(destino, "w", encoding="utf-8") as f:
        for fila in filas:
            f.write(json.dumps(fila, separators=(",", ":")) + "\n")
    print(f"Guardadas {len(filas)} observaciones de especies en {destino}")


def leer_observaciones(parque: str) -> list[dict]:
    ruta = INAT / parque / "observaciones.json"
    return [json.loads(l) for l in ruta.read_text(encoding="utf-8").splitlines() if l.strip()]


def taxones(parque: str) -> None:
    ids = sorted({o["taxon"] for o in leer_observaciones(parque)})
    destino = INAT / parque / "taxones.json"
    previos = json.loads(destino.read_text(encoding="utf-8")) if destino.exists() else {}
    faltan = [i for i in ids if str(i) not in previos]
    print(f"{len(ids)} especies, {len(faltan)} por consultar")
    for k in range(0, len(faltan), 30):
        lote = faltan[k : k + 30]
        r = api(f"taxa/{','.join(map(str, lote))}", {"locale": "es"})
        for t in r["results"]:
            previos[str(t["id"])] = {
                "cientifico": t["name"],
                "comun": t.get("preferred_common_name"),
                "grupo_inat": t.get("iconic_taxon_name"),
                "amenazada": bool(t.get("threatened")),
                "foto": elegir_foto(t),
                "wikipedia": t.get("wikipedia_url"),
            }
        print(f"  {min(k + 30, len(faltan))} / {len(faltan)}", flush=True)
    destino.write_text(json.dumps(previos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def elegir_foto(t: dict) -> dict | None:
    """La primera foto con licencia libre: la por defecto o alguna otra del taxón. Prefiere las que permiten uso comercial."""
    candidatas = [t.get("default_photo") or {}] + [tp.get("photo") or {} for tp in t.get("taxon_photos") or []]
    libres = [f for f in candidatas if (f.get("license_code") or "").lower() in LICENCIAS_OK]
    if not libres:
        return None
    foto = next((f for f in libres if f["license_code"].lower() != "cc-by-nc"), libres[0])
    url = foto.get("medium_url") or (foto.get("url") or "").replace("square", "medium")
    return {
        "url": url,
        "licencia": LICENCIAS_OK[foto["license_code"].lower()],
        "autor": foto.get("attribution"),
        "fuente": f"https://www.inaturalist.org/photos/{foto.get('id')}",
    }


def _norm(nombre: str) -> str:
    """Normaliza un nombre científico para comparar (minúsculas, sin autor ni tildes)."""
    nombre = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode().lower()
    partes = re.findall(r"[a-z]+", nombre)
    return " ".join(partes[:2])


def _distancia(a: str, b: str) -> int:
    """Distancia de edición (Levenshtein)."""
    previa = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        actual = [i]
        for j, cb in enumerate(b, 1):
            actual.append(min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + (ca != cb)))
        previa = actual
    return previa[-1]


def _parecido(a: str, b: str) -> bool:
    """Mismo nombre con errores de tipeo menores (Gautheria/Gaultheria, boronoides/boronioides)."""
    ga, ea = (a.split() + [""])[:2]
    gb, eb = (b.split() + [""])[:2]
    if not ea or not eb:
        return False
    return _distancia(ga, gb) <= 1 and _distancia(ea, eb) <= 2 and _distancia(a, b) <= 2


def fotos_conocidas() -> tuple[dict, dict]:
    """Fotos del equipo (por nombre científico) y especies que ya están en la app."""
    equipo = {}
    ruta = RAIZ / "data" / "equipo" / "fotos_flores.csv"
    if ruta.exists():
        with open(ruta, encoding="utf-8") as f:
            for fila in csv.DictReader(f):
                if fila["foto_url"]:
                    equipo[_norm(fila["nombre_cientifico"])] = fila
    app = {}
    datos = (RAIZ / "src" / "data.ts").read_text(encoding="utf-8")
    patrones = [r'id: "([^"]+)", name: "([^"]+)", scientific: "([^"]+)"', r'flora\(\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)"']
    for m in (m for patron in patrones for m in re.finditer(patron, datos)):
        id_app, nombre, cientifico = m.groups()
        foto = RAIZ / "public" / "assets" / "species" / f"{id_app}.jpg"
        app[_norm(cientifico)] = {"id_app": id_app, "nombre": nombre, "foto": foto.exists()}
    return equipo, app


def buscar(diccionario: dict, nombre: str):
    if nombre in diccionario:
        return diccionario[nombre]
    for k, v in diccionario.items():
        if _parecido(nombre, k):
            return v
    return None


def construir(parque: str, buffer_m: float, buffer_amplio_m: float, minimo: int) -> None:
    senderos = leer_senderos(parque)
    obs = leer_observaciones(parque)
    tax = json.loads((INAT / parque / "taxones.json").read_text(encoding="utf-8"))
    equipo, app = fotos_conocidas()

    def ficha(tid: int) -> dict:
        t = tax.get(str(tid), {})
        cien = t.get("cientifico", str(tid))
        n = _norm(cien)
        eq = buscar(equipo, n)
        ap = buscar(app, n)
        if eq:
            foto = {"url": eq["foto_url"], "licencia": "Equipo Trail Scanner", "autor": "Equipo Trail Scanner"}
            origen_foto = "equipo"
        elif ap and ap["foto"]:
            foto = {"archivo": f"assets/species/{ap['id_app']}.jpg"}
            origen_foto = "app"
        elif t.get("foto"):
            foto = t["foto"]
            origen_foto = "inaturalist-nc" if foto["licencia"] == "CC BY-NC" else "inaturalist"
        else:
            foto = None
            origen_foto = "falta"
        comun = (eq or {}).get("nombre_comun") or (ap or {}).get("nombre") or t.get("comun")
        grupo_inat = t.get("grupo_inat") or ""
        return {
            "taxon_id": tid,
            "cientifico": cien,
            "comun": comun,
            "nombre_por_revisar": not comun,
            "grupo": GRUPOS.get(grupo_inat, "Otros"),
            "tipo": TIPOS.get(grupo_inat, grupo_inat or "Otro"),
            "id_app": (ap or {}).get("id_app"),
            "foto": foto,
            "origen_foto": origen_foto,
            "inaturalist": f"https://www.inaturalist.org/taxa/{tid}",
        }

    # Especies del parque (incluye observaciones difuminadas).
    por_taxon = defaultdict(list)
    for o in obs:
        por_taxon[o["taxon"]].append(o)
    # Sensible: iNaturalist difumina casi todas sus observaciones (por la especie, no por decisión de
    # cada usuario) o la especie está amenazada.
    sensibles = {
        t
        for t, lista in por_taxon.items()
        if sum(o["difuminada"] for o in lista) >= 0.8 * len(lista) or tax.get(str(t), {}).get("amenazada")
    }

    resultado = {
        "parque": parque,
        "fuente": "Observaciones con grado de investigación de iNaturalist (https://www.inaturalist.org)",
        "reglas": {"buffer_m": buffer_m, "buffer_amplio_m": buffer_amplio_m, "minimo_observaciones": minimo},
        "senderos": [],
        "parque_especies": [],
    }
    filas = []
    utiles = [o for o in obs if not o["difuminada"]]
    for f in senderos:
        p = f["properties"]
        linea = Linea(f["geometry"]["coordinates"])
        distancias = [(o, linea.distancia_m(o["lon"], o["lat"], buffer_amplio_m)) for o in utiles]
        cerca = [o for o, d in distancias if d <= buffer_m]
        usado = buffer_m
        if len(cerca) < minimo:
            cerca = [o for o, d in distancias if d <= buffer_amplio_m]
            usado = buffer_amplio_m
        conteo = Counter(o["taxon"] for o in cerca)
        orden = [t for t, _ in conteo.most_common()]
        corte_top = max(1, math.ceil(len(orden) * 0.2))
        especies = []
        for pos, tid in enumerate(orden):
            n = conteo[tid]
            meses = Counter(o["mes"] for o in cerca if o["taxon"] == tid and o["mes"])
            fi = ficha(tid)
            top3 = sum(c for _, c in meses.most_common(3))
            if n <= 2:
                freq = "Rara"
            elif pos < corte_top and n >= 5:
                freq = "Frecuente"
            elif fi["grupo"] == "Flora" and n >= 5 and top3 >= 0.8 * sum(meses.values()):
                freq = "Estacional"
            else:
                freq = "Posible"
            meses_lista = [m for m in range(1, 13) if meses.get(m, 0) >= max(1, 0.05 * n)]
            especies.append({**fi, "observaciones": n, "frecuencia": freq, "meses": meses_lista, "sensible": tid in sensibles})
            filas.append([p["nombre"], fi["grupo"], fi["comun"] or "", fi["cientifico"], n, freq, " ".join(MESES[m - 1] for m in meses_lista), "sí" if tid in sensibles else "", fi["origen_foto"], fi["id_app"] or "", "", fi["inaturalist"]])
        resultado["senderos"].append(
            {
                "id": p["id"],
                "id_app": p.get("id_app"),
                "nombre": p["nombre"],
                "origen_trazado": p.get("origen"),
                "km": p.get("km"),
                "buffer_usado_m": usado,
                "observaciones": len(cerca),
                "especies": especies,
            }
        )
        print(f"{p['nombre']}: {len(cerca)} observaciones a {usado:.0f} m, {len(especies)} especies")

    for tid, lista in sorted(por_taxon.items(), key=lambda kv: -len(kv[1])):
        resultado["parque_especies"].append({**ficha(tid), "observaciones": len(lista), "sensible": tid in sensibles})

    destino = INAT / parque
    (destino / "especies_por_sendero.json").write_text(json.dumps(resultado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    with open(destino / "revision.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["sendero", "grupo", "nombre_comun", "nombre_cientifico", "observaciones", "frecuencia", "meses", "sensible", "foto", "id_app", "revision_equipo", "inaturalist"])
        w.writerows(filas)
    faltan = sum(1 for e in resultado["parque_especies"] if e["origen_foto"] == "falta")
    print(f"Parque: {len(resultado['parque_especies'])} especies, {len(sensibles)} sensibles, {faltan} sin foto utilizable.")


def _slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", texto).strip("-")


def _bajar_foto(url: str, destino: Path, lado: int = 480) -> bool:
    """Baja una foto y la achica a `lado` px por el lado mayor (si Pillow está instalado)."""
    if destino.exists():
        return True
    if "res.cloudinary.com" in url and "/upload/" in url:
        url = url.replace("/upload/", f"/upload/c_limit,w_{lado},h_{lado}/", 1)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENTE}), timeout=60) as r:
            datos = r.read()
    except (urllib.error.URLError, TimeoutError) as e:
        print(f"    no se pudo bajar {url}: {e}")
        return False
    destino.parent.mkdir(parents=True, exist_ok=True)
    try:
        from io import BytesIO

        from PIL import Image

        img = Image.open(BytesIO(datos)).convert("RGB")
        img.thumbnail((lado, lado))
        img.save(destino, "JPEG", quality=80, optimize=True, progressive=True)
    except ImportError:
        destino.write_bytes(datos)
    time.sleep(0.5)
    return True


def _ruta_svg(segmentos: list[list[list[float]]], ancho: int = 360, alto: int = 200, margen: int = 22) -> tuple[str, list[float]]:
    """Proyecta el trazado al lienzo del mapa de la app (360 x 200) y devuelve el path SVG."""
    pts = [p for s in segmentos for p in s]
    lat0 = sum(p[1] for p in pts) / len(pts)
    kx = math.cos(math.radians(lat0))
    xs = [p[0] * kx for p in pts]
    ys = [p[1] for p in pts]
    escala = min((ancho - 2 * margen) / ((max(xs) - min(xs)) or 1e-9), (alto - 2 * margen) / ((max(ys) - min(ys)) or 1e-9))
    dx = (ancho - (max(xs) - min(xs)) * escala) / 2
    dy = (alto - (max(ys) - min(ys)) * escala) / 2
    partes = []
    for s in segmentos:
        coords = [((lon * kx - min(xs)) * escala + dx, (max(ys) - lat) * escala + dy) for lon, lat in s]
        partes.append("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in coords))
    inicio = segmentos[0][0]
    return " ".join(partes), [round(inicio[1], 5), round(inicio[0], 5)]


def exportar_app(parque: str) -> None:
    """Guía compacta para la app más las fotos locales, para que funcione sin señal."""
    datos = json.loads((INAT / parque / "especies_por_sendero.json").read_text(encoding="utf-8"))
    obs = leer_observaciones(parque)
    meses_parque = defaultdict(Counter)
    for o in obs:
        if o["mes"]:
            meses_parque[o["taxon"]][o["mes"]] += 1
    trazados = {f["properties"]["id"]: f for f in leer_senderos(parque)}
    destino = RAIZ / "public" / "data" / "guia"
    fotos = destino / "fotos" / parque
    # Datos de un libro de flora del parque, si hay (data/libro/): familia, floración, altura, ambientes.
    datos_libro = {}
    fuente_libro = None
    for ruta in (RAIZ / "data" / "libro").glob("*.json"):
        libro = json.loads(ruta.read_text(encoding="utf-8"))
        fuente_libro = libro.get("fuente")
        for f in libro["especies"]:
            datos_libro[_norm(f["cientifico"])] = f
    ids = {}
    especies = []
    for e in datos["parque_especies"]:
        if e["grupo"] not in ("Flora", "Fauna", "Fungi"):
            continue
        sid = e["id_app"] or _slug(e["cientifico"])
        ids[e["taxon_id"]] = sid
        foto = None
        f = e.get("foto") or {}
        if e["origen_foto"] == "app":
            foto = {"archivo": f["archivo"]}
        elif f.get("url"):
            archivo = fotos / f"{sid}.jpg"
            if _bajar_foto(f["url"], archivo):
                credito = "Equipo Trail Scanner" if e["origen_foto"] == "equipo" else f"{f.get('autor') or 'Autor en iNaturalist (' + f['licencia'] + ')'} · iNaturalist"
                foto = {"archivo": str(archivo.relative_to(RAIZ / "public")), "credito": credito}
        conteo = meses_parque[e["taxon_id"]]
        total = sum(conteo.values())
        libro = buscar(datos_libro, _norm(e["cientifico"])) or {}
        extra = {
            k: v
            for k, v in {
                "fam": libro.get("familia"),
                "forma": libro.get("forma"),
                "flor": libro.get("florece"),
                "alt": libro.get("altura"),
                "amb": libro.get("ambientes"),
                "end": libro.get("endemica") or None,
                "lib": bool(libro) or None,
            }.items()
            if v
        }
        especies.append(
            {
                "id": sid,
                "n": e["comun"] or e["cientifico"],
                "s": e["cientifico"],
                "g": e["grupo"],
                "k": e["tipo"],
                "obs": e["observaciones"],
                "sens": e["sensible"],
                "m": [m for m in range(1, 13) if conteo.get(m, 0) >= max(1, 0.05 * total)],
                **({"foto": foto} if foto else {}),
                **extra,
            }
        )
    senderos = []
    for s in datos["senderos"]:
        lista = [[ids[e["taxon_id"]], e["frecuencia"]] for e in s["especies"] if e["taxon_id"] in ids]
        sendero = {"id": s["id_app"] or s["id"], "nombre": s["nombre"], "km": s["km"], "observaciones": s["observaciones"], "especies": lista}
        if not s["id_app"]:
            path, inicio = _ruta_svg(trazados[s["id"]]["geometry"]["coordinates"])
            km = s["km"] or 0
            sendero.update(
                {
                    "nuevo": True,
                    "path": path,
                    "inicio": inicio,
                    "horas": round(km / 2.5 + 0.25, 1),
                    "dificultad": "Fácil" if km < 4 else "Moderado" if km < 10 else "Difícil",
                }
            )
        senderos.append(sendero)
    destino.mkdir(parents=True, exist_ok=True)
    salida = {"parque": parque, "fuente": datos["fuente"], "fuente_libro": fuente_libro, "especies": especies, "senderos": senderos}
    (destino / f"{parque}.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    con_foto = sum(1 for e in especies if "foto" in e)
    peso = sum(f.stat().st_size for f in fotos.glob("*.jpg")) if fotos.exists() else 0
    print(f"Datos del libro en {sum(1 for e in especies if e.get('lib'))} especies.")
    print(f"Guía de la app: {len(especies)} especies ({con_foto} con foto, {peso / 1e6:.1f} MB de fotos), {len(senderos)} senderos.")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paso", choices=["descargar", "taxones", "construir", "app", "todo"])
    ap.add_argument("--parque", default="torres-del-paine")
    ap.add_argument("--buffer", type=float, default=300)
    ap.add_argument("--buffer-amplio", type=float, default=1000)
    ap.add_argument("--minimo", type=int, default=30)
    a = ap.parse_args()
    if a.paso in ("descargar", "todo"):
        descargar(a.parque)
    if a.paso in ("taxones", "todo"):
        taxones(a.parque)
    if a.paso in ("construir", "todo"):
        construir(a.parque, a.buffer, a.buffer_amplio, a.minimo)
    if a.paso in ("app", "todo"):
        exportar_app(a.parque)
    return 0


if __name__ == "__main__":
    sys.exit(main())
