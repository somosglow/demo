"""Parte OpenStreetMap en teselas livianas para el Mapa Glow: el celular solo baja la zona que está mirando.
Uso: python3 teselas.py archivo.osm.pbf pa   ->  data/pa/index.json, base.json y <x>_<y>.json"""
import sys, json, os, osmium
from shapely.geometry import LineString
TS = 0.1  # tamaño de tesela en grados (~11 km)
TIPO = {'motorway': 1, 'trunk': 1, 'motorway_link': 1, 'trunk_link': 1, 'primary': 2, 'primary_link': 2, 'secondary': 3, 'tertiary': 3, 'secondary_link': 3, 'tertiary_link': 3, 'residential': 4, 'unclassified': 4, 'living_street': 4}
VERDE = {'park', 'garden', 'golf_course', 'pitch', 'nature_reserve'}
def enc(cs, tol, ox, oy):
    if tol: cs = list(LineString(cs).simplify(tol).coords)
    out = []; px = py = 0
    for x, y in cs:
        ix, iy = round((x - ox) * 1e5), round((y - oy) * 1e5); out += [ix - px, iy - py]; px, py = ix, iy
    return out
T = {}; BASE = []
def tes(x, y): return (int((x + 180) // TS), int((y + 90) // TS))
def add(k, cs, item, tol, extra=None):
    tx, ty = tes(*cs[0]); ox, oy = tx * TS - 180, ty * TS - 90
    d = T.setdefault((tx, ty), {'c': [], 'v': [], 'a': [], 'e': []}); e = enc(cs, tol, ox, oy)
    d[k].append([extra, e] if extra is not None else e)
LUG = {'city': 1, 'town': 2, 'suburb': 3, 'village': 3, 'neighbourhood': 4, 'quarter': 4, 'hamlet': 5}
class H(osmium.SimpleHandler):
    def node(s, n):
        k = n.tags.get('place')
        if k in LUG and n.tags.get('name'):
            tx, ty = tes(n.location.lon, n.location.lat); d = T.setdefault((tx, ty), {'c': [], 'v': [], 'a': [], 'e': []})
            d.setdefault('l', []).append([LUG[k], n.tags['name'], round(n.location.lon, 5), round(n.location.lat, 5)])
    def way(s, w):
        t = w.tags
        try: cs = [(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(cs) < 2: return
        h = t.get('highway')
        if h in TIPO:
            k = TIPO[h]; nm = t.get('name', '') if k <= 3 else ''
            add('c', cs, None, .00002, [k, nm] if nm else [k])
            if k <= 2: BASE.append([k, [round(v, 4) for xy in LineString(cs).simplify(.0003).coords for v in xy]])
        elif w.is_closed() and len(cs) >= 4:
            if t.get('leisure') in VERDE or t.get('landuse') in ('grass', 'recreation_ground', 'forest') or t.get('natural') == 'wood': add('v', cs, None, .00005)
            elif t.get('natural') == 'water' or t.get('landuse') == 'reservoir': add('a', cs, None, .00005)
            elif 'building' in t: add('e', cs, None, .00001)
H().apply_file(sys.argv[1], locations=True)
d = f'../data/{sys.argv[2]}'; os.makedirs(d, exist_ok=True)
for f in os.listdir(d): os.remove(os.path.join(d, f))
idx = []
for (tx, ty), v in T.items():
    e = v.pop('e'); json.dump(v, open(f'{d}/{tx}_{ty}.json', 'w'), separators=(',', ':'), ensure_ascii=False); idx.append([tx, ty, 1 if e else 0])
    if e: json.dump(e, open(f'{d}/{tx}_{ty}e.json', 'w'), separators=(',', ':'))
json.dump({'ts': TS, 't': idx}, open(f'{d}/index.json', 'w'), separators=(',', ':'))
json.dump(BASE, open(f'{d}/base.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(idx), 'teselas', len(BASE), 'vias base')
