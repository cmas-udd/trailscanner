#!/usr/bin/env python3
"""Senderos de los parques nacionales de Chile desde OpenStreetMap.

Tres pasos, que se pueden correr por separado:

  descubrir   Busca en OSM los parques nacionales de Chile y agrega a
              data/osm/parques.json los que falten (con su región).
  descargar   Para cada parque de parques.json baja su límite y los caminos
              (path, footway, bridleway, steps, track) que caen dentro, y los
              guarda en data/osm/parques/<slug>.geojson. Si un parque falla se
              conserva el archivo anterior.
  construir   Arma, a partir de data/osm/parques/, el KMZ de todo Chile, el
              resumen CSV y los archivos livianos que usa la app en
              public/data/parques/ (uno por parque más index.json).

Uso:
  python3 scripts/osm/senderos_parques.py descubrir
  python3 scripts/osm/senderos_parques.py descargar [--solo slug,slug]
  python3 scripts/osm/senderos_parques.py construir
  python3 scripts/osm/senderos_parques.py todo

Solo usa la biblioteca estándar de Python. Datos © colaboradores de
OpenStreetMap, licencia ODbL.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import html
import json
import math
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "osm"
CRUDO = DATOS / "parques"
PARQUES_JSON = DATOS / "parques.json"
APP = RAIZ / "public" / "data" / "parques"

SERVIDORES = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
AGENTE = "TrailScanner/1.0 (+https://github.com/cmas-udd/trailscanner)"
CAMINOS = "path|footway|bridleway|steps|track"
ATRIBUCION = "© colaboradores de OpenStreetMap, licencia ODbL (https://www.openstreetmap.org/copyright)"

# Regiones de norte a sur, con el nombre corto que usa la app.
REGIONES = {
    "CL-AP": "Arica y Parinacota",
    "CL-TA": "Tarapacá",
    "CL-AN": "Antofagasta",
    "CL-AT": "Atacama",
    "CL-CO": "Coquimbo",
    "CL-VS": "Valparaíso",
    "CL-RM": "Metropolitana",
    "CL-LI": "O'Higgins",
    "CL-ML": "Maule",
    "CL-NB": "Ñuble",
    "CL-BI": "Biobío",
    "CL-AR": "La Araucanía",
    "CL-LR": "Los Ríos",
    "CL-LL": "Los Lagos",
    "CL-AI": "Aysén",
    "CL-MA": "Magallanes",
}
ORDEN_REGION = {nombre: i for i, nombre in enumerate(REGIONES.values())}


# ----------------------------------------------------------------- Overpass


def overpass(consulta: str, intentos: int = 8) -> dict:
    """Corre una consulta en Overpass, rotando servidores y esperando entre intentos."""
    datos = urllib.parse.urlencode({"data": consulta}).encode()
    ultimo = ""
    for intento in range(intentos):
        url = SERVIDORES[intento % len(SERVIDORES)]
        pedido = urllib.request.Request(url, data=datos, headers={"User-Agent": AGENTE})
        try:
            with urllib.request.urlopen(pedido, timeout=360) as r:
                texto = r.read().decode("utf-8")
            respuesta = json.loads(texto)
            aviso = respuesta.get("remark", "")
            if "runtime error" in aviso or "timed out" in aviso:
                raise ValueError(aviso)
            return respuesta
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError) as e:
            ultimo = f"{url}: {e}"
            espera = min(20 * (intento + 1), 120)
            print(f"    reintento {intento + 1}/{intentos} en {espera}s ({ultimo[:120]})", flush=True)
            time.sleep(espera)
    raise RuntimeError(f"Overpass no respondió: {ultimo}")


# ----------------------------------------------------------------- Utilidades


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")


def nombre_corto(nombre: str) -> str:
    return re.sub(r"^(Parque Nacional|y Reserva Nacional)\s+", "", nombre.strip())


def distancia_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Haversine entre dos puntos (lon, lat)."""
    r = 6371.0
    dlat = math.radians(b[1] - a[1])
    dlon = math.radians(b[0] - a[0])
    h = math.sin(dlat / 2) ** 2 + math.cos(math.radians(a[1])) * math.cos(math.radians(b[1])) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def largo_km(linea: list[list[float]]) -> float:
    return sum(distancia_km(linea[i - 1], linea[i]) for i in range(1, len(linea)))


def dentro(punto: tuple[float, float], aristas: list[tuple[tuple[float, float], tuple[float, float]]]) -> bool:
    """Punto en polígono por par-impar. Con todos los anillos (exteriores e interiores) respeta los huecos."""
    x, y = punto
    adentro = False
    for (x1, y1), (x2, y2) in aristas:
        if (y1 > y) != (y2 > y):
            xc = x1 + (y - y1) / (y2 - y1) * (x2 - x1)
            if x < xc:
                adentro = not adentro
    return adentro


def simplificar(linea: list[list[float]], tolerancia_m: float) -> list[list[float]]:
    """Douglas-Peucker en metros, aproximando la proyección localmente."""
    if len(linea) < 3:
        return linea
    kx = math.cos(math.radians(linea[0][1])) * 111_320
    ky = 110_540
    p = [(lon * kx, lat * ky) for lon, lat in linea]
    conservar = [False] * len(linea)
    conservar[0] = conservar[-1] = True
    pila = [(0, len(linea) - 1)]
    while pila:
        ini, fin = pila.pop()
        (x1, y1), (x2, y2) = p[ini], p[fin]
        dx, dy = x2 - x1, y2 - y1
        l2 = dx * dx + dy * dy
        peor, indice = 0.0, -1
        for i in range(ini + 1, fin):
            t = ((p[i][0] - x1) * dx + (p[i][1] - y1) * dy) / l2 if l2 else 0.0
            t = max(0.0, min(1.0, t))
            d = math.hypot(p[i][0] - x1 - t * dx, p[i][1] - y1 - t * dy)
            if d > peor:
                peor, indice = d, i
        if peor > tolerancia_m:
            conservar[indice] = True
            pila += [(ini, indice), (indice, fin)]
    return [c for c, k in zip(linea, conservar) if k]


def categoria(props: dict) -> str:
    if props.get("tipo") == "track":
        return "Huellas y caminos (track)"
    return "Senderos con nombre" if props.get("nombre") else "Senderos sin nombre"


def leer_parques() -> list[dict]:
    return json.loads(PARQUES_JSON.read_text(encoding="utf-8")) if PARQUES_JSON.exists() else []


def guardar_json(ruta: Path, datos, compacto: bool = False) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    if compacto:
        texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    else:
        texto = json.dumps(datos, ensure_ascii=False, indent=2)
    ruta.write_text(texto + "\n", encoding="utf-8")


# ----------------------------------------------------------------- Pasos


def descubrir() -> None:
    """Agrega a parques.json los parques nacionales de Chile que aún no estén."""
    parques = leer_parques()
    conocidos = {p["osm_id"] for p in parques}
    consulta = """[out:json][timeout:600];
area["ISO3166-1"="CL"]["admin_level"="2"]->.cl;
rel(area.cl)["boundary"~"^(national_park|protected_area)$"]["name"~"^Parque Nacional"];
out tags center;"""
    print("Buscando parques nacionales de Chile en OSM…", flush=True)
    encontrados = overpass(consulta)["elements"]
    nombres = {p["nombre"] for p in parques}
    nuevos = 0
    for rel in encontrados:
        nombre = rel["tags"].get("name", "").strip()
        if rel["id"] in conocidos or nombre in nombres or not rel.get("center"):
            continue
        c = rel["center"]
        region = ""
        try:
            r = overpass(
                f'[out:json][timeout:60];is_in({c["lat"]},{c["lon"]})->.a;'
                'area.a["admin_level"="4"]["ISO3166-2"~"^CL-"];out tags;',
                intentos=4,
            )
            if r["elements"]:
                region = REGIONES.get(r["elements"][0]["tags"]["ISO3166-2"], "")
        except RuntimeError as e:
            print(f"  sin región para {nombre}: {e}")
        parques.append({"osm_id": rel["id"], "nombre": nombre_corto(nombre), "slug": slug(nombre_corto(nombre)), "region": region})
        nombres.add(nombre)
        nuevos += 1
        print(f"  nuevo: {nombre} ({region or 'región por revisar'})")
    parques.sort(key=lambda p: (ORDEN_REGION.get(p["region"], 99), p["nombre"]))
    guardar_json(PARQUES_JSON, parques)
    print(f"{nuevos} parques nuevos, {len(parques)} en total.")


def descargar(solo: set[str] | None = None) -> list[str]:
    """Baja los senderos de cada parque. Devuelve los slugs que fallaron."""
    fallidos = []
    parques = [p for p in leer_parques() if not solo or p["slug"] in solo]
    for n, parque in enumerate(parques, 1):
        print(f"[{n}/{len(parques)}] {parque['nombre']}", flush=True)
        try:
            limite = overpass(f"[out:json][timeout:180];rel({parque['osm_id']});out geom;")["elements"][0]
            aristas = []
            lats, lons = [], []
            for m in limite.get("members", []):
                if m["type"] != "way" or not m.get("geometry"):
                    continue
                g = [(q["lon"], q["lat"]) for q in m["geometry"] if q]
                aristas += list(zip(g, g[1:]))
                lons += [q[0] for q in g]
                lats += [q[1] for q in g]
            if not aristas:
                raise RuntimeError("el límite no tiene geometría")
            caja = f"{min(lats)},{min(lons)},{max(lats)},{max(lons)}"
            caminos = overpass(
                f'[out:json][timeout:600];way["highway"~"^({CAMINOS})$"]({caja});out tags geom;'
            )["elements"]
            rasgos = []
            for w in caminos:
                linea = [[round(q["lon"], 6), round(q["lat"], 6)] for q in w.get("geometry", []) if q]
                if len(linea) < 2:
                    continue
                paso = max(1, len(linea) // 6)
                muestras = linea[::paso] + [linea[-1]]
                if not any(dentro((x, y), aristas) for x, y in muestras):
                    continue
                t = w.get("tags", {})
                props = {
                    "osm_id": w["id"],
                    "nombre": t.get("name"),
                    "tipo": t.get("highway"),
                    "sac_scale": t.get("sac_scale"),
                    "trail_visibility": t.get("trail_visibility"),
                    "surface": t.get("surface"),
                    "access": t.get("access"),
                    "largo_km": round(largo_km(linea), 3),
                }
                rasgos.append({"type": "Feature", "properties": {k: v for k, v in props.items() if v is not None}, "geometry": {"type": "LineString", "coordinates": linea}})
            rasgos.sort(key=lambda f: f["properties"]["osm_id"])
            guardar_json(
                CRUDO / f"{parque['slug']}.geojson",
                {
                    "type": "FeatureCollection",
                    "parque": {**parque, "descargado": dt.date.today().isoformat()},
                    "attribution": ATRIBUCION,
                    "features": rasgos,
                },
                compacto=True,
            )
            print(f"    {len(rasgos)} tramos de {len(caminos)} en el recuadro", flush=True)
        except Exception as e:  # noqa: BLE001 - seguimos con los demás parques
            print(f"    FALLÓ: {e}. Se conserva el archivo anterior si existe.", flush=True)
            fallidos.append(parque["slug"])
    if fallidos:
        print("Parques que fallaron:", ", ".join(fallidos))
    return fallidos


def _kml(parques: list[tuple[dict, list[dict]]]) -> str:
    e = html.escape
    estilos = {
        "Senderos con nombre": ("sen", "ff0000ff", 3),
        "Senderos sin nombre": ("sin", "ff00a5ff", 2),
        "Huellas y caminos (track)": ("hue", "ff13458b", 2),
    }
    partes = [
        '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
        "<name>Senderos de los parques nacionales de Chile</name>",
        f"<description>{e(ATRIBUCION)}. Generado por scripts/osm/senderos_parques.py. Verificar en terreno y con CONAF.</description>",
    ]
    for sid, color, ancho in estilos.values():
        partes.append(f'<Style id="{sid}"><LineStyle><color>{color}</color><width>{ancho}</width></LineStyle></Style>')
    for parque, rasgos in parques:
        grupos: dict[str, list[dict]] = {k: [] for k in estilos}
        for f in rasgos:
            grupos[categoria(f["properties"])].append(f)
        partes.append(f"<Folder><name>{e(parque['nombre'])} ({e(parque['region'])}) · {len(rasgos)} tramos</name>")
        partes.append(f"<description>https://www.openstreetmap.org/relation/{parque['osm_id']}</description>")
        for nombre_grupo, lista in grupos.items():
            if not lista:
                continue
            km = sum(f["properties"]["largo_km"] for f in lista)
            partes.append(f"<Folder><name>{nombre_grupo} ({len(lista)}, {km:.1f} km)</name>")
            for f in sorted(lista, key=lambda f: (f["properties"].get("nombre") or "~")):
                p = f["properties"]
                filas = [
                    ("Tipo", p.get("tipo")),
                    ("Dificultad SAC", p.get("sac_scale")),
                    ("Visibilidad", p.get("trail_visibility")),
                    ("Superficie", p.get("surface")),
                    ("Acceso", p.get("access")),
                    ("Largo del tramo", f"{p['largo_km']:.2f} km"),
                    ("OSM", f"https://www.openstreetmap.org/way/{p['osm_id']}"),
                ]
                desc = "<br/>".join(f"{k}: {e(str(v))}" for k, v in filas if v)
                coords = " ".join(f"{x},{y}" for x, y in f["geometry"]["coordinates"])
                partes.append(
                    f"<Placemark><name>{e(p.get('nombre') or 'Sendero sin nombre')}</name>"
                    f"<description><![CDATA[{desc}]]></description><styleUrl>#{estilos[nombre_grupo][0]}</styleUrl>"
                    f"<LineString><tessellate>1</tessellate><coordinates>{coords}</coordinates></LineString></Placemark>"
                )
            partes.append("</Folder>")
        partes.append("</Folder>")
    partes.append("</Document></kml>")
    return "".join(partes)


def construir() -> None:
    """Genera el KMZ, el resumen CSV y los archivos livianos de la app."""
    parques = leer_parques()
    con_datos: list[tuple[dict, list[dict]]] = []
    sin_datos: list[str] = []
    for parque in parques:
        ruta = CRUDO / f"{parque['slug']}.geojson"
        if not ruta.exists():
            sin_datos.append(parque["nombre"])
            continue
        crudo = json.loads(ruta.read_text(encoding="utf-8"))
        info = {**parque, "descargado": crudo.get("parque", {}).get("descargado")}
        con_datos.append((info, crudo["features"]))

    # KMZ completo.
    DATOS.mkdir(parents=True, exist_ok=True)
    kmz = DATOS / "senderos_parques_nacionales_chile.kmz"
    con_tramos = [(p, r) for p, r in con_datos if r]
    with zipfile.ZipFile(kmz, "w", zipfile.ZIP_DEFLATED) as z:
        info = zipfile.ZipInfo("doc.kml", date_time=(2026, 1, 1, 0, 0, 0))  # fecha fija: el archivo solo cambia si cambian los datos
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, _kml(con_tramos))

    # Archivos de la app y resumen.
    APP.mkdir(parents=True, exist_ok=True)
    vigentes = set()
    indice = []
    filas_csv = []
    for parque, rasgos in con_datos:
        grupos = {"senderos": 0.0, "huellas": 0.0}
        livianos = []
        for f in rasgos:
            p = f["properties"]
            grupos["huellas" if p.get("tipo") == "track" else "senderos"] += p["largo_km"]
            linea = [[round(x, 5), round(y, 5)] for x, y in simplificar(f["geometry"]["coordinates"], 5)]
            props = {"id": p["osm_id"], "t": p.get("tipo")}
            for corto, largo in (("n", "nombre"), ("sac", "sac_scale"), ("vis", "trail_visibility")):
                if p.get(largo):
                    props[corto] = p[largo]
            props["km"] = round(p["largo_km"], 2)
            livianos.append({"type": "Feature", "properties": props, "geometry": {"type": "LineString", "coordinates": linea}})
        coords = [c for f in rasgos for c in f["geometry"]["coordinates"]]
        caja = [min(c[0] for c in coords), min(c[1] for c in coords), max(c[0] for c in coords), max(c[1] for c in coords)] if coords else None
        archivo = f"{parque['slug']}.geojson"
        if rasgos:
            guardar_json(APP / archivo, {"type": "FeatureCollection", "attribution": ATRIBUCION, "features": livianos}, compacto=True)
            vigentes.add(archivo)
        con_nombre = sum(1 for f in rasgos if f["properties"].get("nombre") and f["properties"].get("tipo") != "track")
        entrada = {
            "slug": parque["slug"],
            "nombre": parque["nombre"],
            "region": parque["region"],
            "osm_id": parque["osm_id"],
            "tramos": len(rasgos),
            "tramos_con_nombre": con_nombre,
            "km_senderos": round(grupos["senderos"], 1),
            "km_huellas": round(grupos["huellas"], 1),
            "bbox": [round(v, 5) for v in caja] if caja else None,
            "archivo": archivo if rasgos else None,
            "bytes": (APP / archivo).stat().st_size if rasgos else 0,
            "descargado": parque.get("descargado"),
        }
        indice.append(entrada)
        filas_csv.append(entrada)

    # Borra archivos de parques que ya no tienen datos.
    for viejo in APP.glob("*.geojson"):
        if viejo.name not in vigentes:
            viejo.unlink()

    indice.sort(key=lambda p: (ORDEN_REGION.get(p["region"], 99), p["nombre"]))
    guardar_json(
        APP / "index.json",
        {"fuente": ATRIBUCION, "parques": indice, "sin_datos": sorted(sin_datos)},
    )
    with open(DATOS / "resumen_parques.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["parque", "region", "tramos", "tramos_con_nombre", "km_senderos", "km_huellas", "km_total", "descargado", "osm"])
        for p in sorted(filas_csv, key=lambda p: (ORDEN_REGION.get(p["region"], 99), p["nombre"])):
            w.writerow([p["nombre"], p["region"], p["tramos"], p["tramos_con_nombre"], p["km_senderos"], p["km_huellas"], round(p["km_senderos"] + p["km_huellas"], 1), p["descargado"], f"https://www.openstreetmap.org/relation/{p['osm_id']}"])

    total = sum(p["tramos"] for p in indice)
    km = sum(p["km_senderos"] for p in indice)
    print(f"{len(con_tramos)} parques con senderos, {total} tramos, {km:.0f} km de senderos.")
    print(f"Sin archivo descargado: {', '.join(sin_datos) or 'ninguno'}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paso", choices=["descubrir", "descargar", "construir", "todo"])
    ap.add_argument("--solo", help="slugs separados por coma, para descargar solo esos parques")
    a = ap.parse_args()
    solo = set(a.solo.split(",")) if a.solo else None
    if a.paso in ("descubrir", "todo"):
        try:
            descubrir()
        except RuntimeError as e:
            print(f"No se pudo descubrir parques nuevos, se sigue con la lista actual: {e}")
    if a.paso in ("descargar", "todo"):
        descargar(solo)
    if a.paso in ("construir", "todo"):
        construir()
    return 0


if __name__ == "__main__":
    sys.exit(main())
