"""Genera public/mapa/ciudad.json (edificios, calles, parques y portales del mapa 3D de /mapa).

Fuentes: Overture Maps (edificios y calles de OpenStreetMap, IGN y Microsoft; portales oficiales de España vía OpenAddresses).
Uso:  python -m venv v && v/bin/pip install pyarrow shapely numpy && v/bin/python scripts/mapa-datos.py [carpeta_cache] [version_overture]
"""
import collections, json, math, os, re, sys, unicodedata
import numpy as np, pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq, shapely
from shapely import STRtree
from shapely.geometry import Point, Polygon, box

CACHE = sys.argv[1] if len(sys.argv) > 1 else "/tmp/geo"
VER = sys.argv[2] if len(sys.argv) > 2 else "2026-12-16.0"
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "mapa", "ciudad.json")
LON0, LAT0 = 2.0125, 41.3135           # centro del mapa: Viladecans
RADIO = 2900                           # metros
BBOX = (1.96, 41.28, 2.05, 41.345)
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110950
TIPOS = {"building": "buildings", "building_part": "buildings", "segment": "transportation", "water": "base", "land_use": "base", "division": "divisions", "division_area": "divisions", "address": "addresses"}


def leer(tipo):
    f = os.path.join(CACHE, f"{tipo}.parquet")
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True)
        p = os.environ.get("HTTPS_PROXY")
        s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", **({"proxy_options": p} if p else {}))
        d = ds.dataset(f"overturemaps-us-west-2/release/{VER}/theme={TIPOS[tipo]}/type={tipo}/", filesystem=s3)
        x0, y0, x1, y1 = BBOX
        pq.write_table(d.to_table(filter=(pc.field("bbox", "xmin") < x1) & (pc.field("bbox", "xmax") > x0) & (pc.field("bbox", "ymin") < y1) & (pc.field("bbox", "ymax") > y0)), f)
    filas = pq.read_table(f).to_pylist()
    for r in filas:  # a metros, con el origen en el centro del mapa
        r["g"] = shapely.transform(shapely.from_wkb(r["geometry"]), lambda a: (a - [LON0, LAT0]) * [KX, KY])
    return filas


nombre = lambda r: (r["names"] or {}).get("primary") if r["names"] else None
CIRC = Point(0, 0).buffer(RADIO, 64)
dm = lambda xy: [int(round(v * 10)) for v in xy]     # decímetros


def anillo(coords):
    """Lista plana: primer punto absoluto y el resto en diferencias (se comprime mucho mejor)."""
    pts = [dm(c) for c in coords]
    out, prev = [], (0, 0)
    for p in pts:
        out += [p[0] - prev[0], p[1] - prev[1]]
        prev = p
    return out


def poligonos(g):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == "Polygon" and not p.is_empty]


# ---------- Municipios y suelo ----------
munis = [(nombre(r), r["g"]) for r in leer("division_area") if r["subtype"] == "locality" and r["class"] == "land" and nombre(r) != "Baix Llobregat"]
MUN = sorted({m for m, _ in munis})
suelo = leer("land_use")
indus = STRtree([r["g"] for r in suelo if r["class"] in ("industrial", "commercial", "retail", "works", "greenhouse_horticulture", "school", "stadium", "clinic")])

# ---------- Edificios ----------
partes = collections.defaultdict(list)
for r in leer("building_part"):
    if r["height"] or r["num_floors"]:
        partes[r["building_id"]].append(r)
eds = []
for r in leer("building"):
    if r["is_underground"] or r["class"] in ("roof", "greenhouse"):
        continue
    for g in poligonos(r["g"].buffer(0)):
        if g.area >= 18 and CIRC.contains(g.centroid):
            eds.append({"r": r, "g": g, "a": g.area, "c": g.centroid})
con = [(e["c"].x, e["c"].y, e["r"]["num_floors"], e["a"]) for e in eds if e["r"]["num_floors"]]
CON = np.array(con, float)
for e in eds:
    r = e["r"]
    e["real"] = bool(r["num_floors"])
    if r["num_floors"]:
        fl = r["num_floors"]
    elif r["height"]:
        fl = max(1, round(r["height"] / 3.1))
        e["real"] = r["height"] > 0 and r["sources"][0]["dataset"].startswith(("Open", "Inst"))
    else:  # sin dato: como los edificios parecidos de alrededor
        d = np.hypot(CON[:, 0] - e["c"].x, CON[:, 1] - e["c"].y) + 60 * np.abs(np.log(CON[:, 3] / e["a"]))
        fl = int(np.median(CON[np.argsort(d)[:7], 2]))
    e["f"] = int(min(fl, 25))
    e["h"] = float(r["height"] or e["f"] * 3.05 + 0.9)
    if r["height"] and r["num_floors"] and not 2.2 < r["height"] / r["num_floors"] < 6:
        e["h"] = e["f"] * 3.05 + 0.9
    noviv = r["subtype"] in ("industrial", "commercial", "education", "civic", "agricultural", "religious", "outbuilding", "medical", "transportation", "service", "entertainment", "military") or r["class"] in ("garage", "garages", "retail", "warehouse", "shed", "school")
    if not noviv and r["subtype"] != "residential":
        noviv = e["a"] < 32 or (e["a"] > 3500 and e["f"] <= 3) or len(indus.query(e["c"], predicate="within")) > 0
    e["viv"] = not noviv
    e["m"] = next((MUN.index(n) for n, g in munis if g.contains(e["c"])), -1)

# ---------- Calles ----------
CLASES = {"motorway": 4, "trunk": 4, "primary": 3, "secondary": 3, "tertiary": 2, "residential": 1, "living_street": 1, "unclassified": 1, "pedestrian": 1, "service": 0}
segs = leer("segment")
calles = []
for r in segs:
    k = CLASES.get(r["class"]) if r["subtype"] == "road" else (5 if r["subtype"] == "rail" else None)
    if k is None:
        continue
    g = r["g"].intersection(CIRC).simplify(0.8)
    for ls in (g.geoms if hasattr(g, "geoms") else [g]):
        if ls.geom_type == "LineString" and ls.length > 4:
            calles.append([k, anillo(ls.coords)])

# ---------- Portales: dirección de cada edificio ----------
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip()
VACIAS = {"calle", "carrer", "avenida", "avinguda", "plaza", "placa", "pasaje", "passatge", "paseo", "passeig", "camino", "cami", "de", "del", "la", "el", "l", "d", "les", "els", "los", "las", "dels", "rambla", "ronda", "carretera"}
clave = lambda s: {w for w in norm(s).split() if w not in VACIAS}
TIPO = {"CALLE": "Carrer", "AVENIDA": "Avinguda", "PLAZA": "Plaça", "PASAJE": "Passatge", "PASEO": "Passeig", "CAMINO": "Camí", "RAMBLA": "Rambla", "RONDA": "Ronda", "CARRETERA": "Carretera", "TRAVESIA": "Travessia"}


def bonito(s):
    ws = s.split()
    t = TIPO.get(ws[0], ws[0].capitalize())
    resto = ws[1:]
    if resto and resto[-1] in ("L'", "LA", "EL", "LES", "ELS", "D'", "DE", "DEL", "DELS", "LOS", "LAS"):
        art = resto.pop().lower()
        resto = ([art + resto[0].capitalize()] + resto[1:]) if art.endswith("'") and resto else [art] + resto
    t = " ".join([t] + [w.lower() if w.lower() in VACIAS or w == "I" else w.capitalize() for w in resto])
    return re.sub(r"\b([dl])'(\w)", lambda m: m[1].lower() + "'" + m[2].upper(), t, flags=re.I)


con_nombre = [r for r in segs if nombre(r) and r["subtype"] == "road"]
arbol_c = STRtree([r["g"] for r in con_nombre])
dirs = [r for r in leer("address") if CIRC.buffer(20).contains(r["g"]) and r["street"] and re.match(r"^\d", r["number"] or "")]
votos = collections.defaultdict(collections.Counter)
for r in dirs:
    k = (r["street"], r["address_levels"][0]["value"])
    for i in arbol_c.query(r["g"].buffer(45)):
        n = nombre(con_nombre[i])
        if clave(n) & clave(r["street"]):
            votos[k][n] += len(clave(n) & clave(r["street"])) / max(1, len(clave(n) | clave(r["street"])))
nom = {k: v.most_common(1)[0][0] for k, v in votos.items()}
arbol_e = STRtree([e["g"] for e in eds])
S, por_ed = {}, collections.defaultdict(list)
portales = {}
for r in dirs:
    mun = r["address_levels"][0]["value"]
    st = nom.get((r["street"], mun)) or bonito(r["street"])
    if mun not in MUN:
        continue
    si = S.setdefault((st, MUN.index(mun), r["postcode"] or ""), len(S))
    cerca = arbol_e.query_nearest(r["g"], max_distance=14)
    if not len(cerca):
        continue
    i = max(cerca, key=lambda j: eds[j]["a"])
    num = r["number"].lstrip("0") or "0"
    portales.setdefault((si, num), i)
    por_ed[int(i)].append((si, num))

B = []
for i, e in enumerate(eds):
    rs = []
    g = e["g"].simplify(0.35)
    if g.geom_type != "Polygon" or g.is_empty:
        g = e["g"]
    g = shapely.geometry.polygon.orient(g)
    rs = [anillo(g.exterior.coords[:-1])] + [anillo(h.coords[:-1]) for h in g.interiors if Polygon(h).area > 14]
    if por_ed[i]:  # la calle con más portales en este edificio
        si = collections.Counter(s for s, _ in por_ed[i]).most_common(1)[0][0]
        nums = sorted({n for s, n in por_ed[i] if s == si}, key=lambda n: (int(re.match(r"\d+", n)[0]), n))
        dire = [si, nums[0] if len(nums) == 1 else f"{nums[0]}-{nums[-1]}"]
    else:
        dire = 0
    ps = []
    for p in partes.get(e["r"]["id"], []) if e["r"]["has_parts"] else []:
        h = p["height"] or p["num_floors"] * 3.05 + 0.9
        for q in poligonos(p["g"].buffer(0).simplify(0.35)):
            if q.area > 6 and q.intersection(e["g"]).area > q.area * .5:
                ps.append([int(h * 10), int((p["min_height"] or 0) * 10), anillo(shapely.geometry.polygon.orient(q).exterior.coords[:-1])])
    B.append([int(e["h"] * 10), e["f"], (1 if e["viv"] else 0) | (2 if e["real"] else 0), e["m"], int(e["a"]), dire, rs] + ([ps] if ps else []))

# ---------- Verde, agua y barrios ----------
def capa(filas, tol, amin):
    out = []
    for r in filas:
        for p in poligonos(r["g"].buffer(0).intersection(CIRC).simplify(tol)):
            if p.area > amin:
                out.append(anillo(shapely.geometry.polygon.orient(p).exterior.coords[:-1]))
    return out


verde = capa([r for r in suelo if r["class"] in ("park", "garden", "grass", "playground", "village_green", "recreation_ground", "dog_park")], 1.5, 250)
campo = capa([r for r in suelo if r["class"] in ("farmland", "orchard", "allotments", "meadow", "greenfield")], 4, 1500)
agua = capa([r for r in leer("water") if r["g"].geom_type.endswith("Polygon")], .6, 12)
barrios = []
for r in leer("division"):
    n = nombre(r)
    if (r["subtype"] == "neighborhood" and not n.startswith(("Polígon", "Prologis", "Parc"))) or n in ("Gavà", "Viladecans", "Sant Climent de Llobregat"):
        if CIRC.buffer(-150).contains(r["g"]):
            barrios.append([n[0].upper() + n[1:], *dm((r["g"].x, r["g"].y)), 1 if r["subtype"] == "locality" else 0])

calles_idx = [[n, m, cp, {}] for (n, m, cp) in S]
for (si, num), i in portales.items():
    calles_idx[si][3][num] = int(i)
calles_idx = [[n, m, cp, [x for kv in sorted(d.items(), key=lambda kv: (int(re.match(r"\d+", kv[0])[0]), kv[0])) for x in kv]] for n, m, cp, d in calles_idx]
json.dump({"v": VER, "radio": RADIO, "centro": [LON0, LAT0], "municipios": MUN, "edificios": B, "vias": calles, "verde": verde, "campo": campo, "agua": agua, "barrios": barrios, "calles": calles_idx},
          open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
print("edificios", len(B), "viviendas", sum(b[2] & 1 for b in B), "con dirección", sum(b[5] != 0 for b in B), "viv+dir", sum(b[5] != 0 and b[2] & 1 for b in B), "plantas reales", sum(bool(b[2] & 2) for b in B))
print("vías", len(calles), "verde", len(verde), "campo", len(campo), "agua", len(agua), "calles", len(calles_idx), "barrios", len(barrios), MUN, collections.Counter(b[3] for b in B), os.path.getsize(OUT) // 1024, "KB")
print([c[0] for c in calles_idx[:400:14]])
