"""Convierte un archivo de OpenStreetMap (.osm.pbf de Geofabrik, gratis) en data/calles-<pais>.json para el Mapa Glow.
Uso:  pip install osmium shapely  &&  python3 calles.py panama-latest.osm.pbf pa
Guarda cada calle (tipo 1 autopista/troncal, 2 primaria, 3 secundaria/terciaria, 4 residencial/servicio) con su nombre,
más parques, agua y edificios (simplificados) para que el mapa los dibuje solo, sin pagar a ningún proveedor."""
import sys, json, osmium
from shapely.geometry import LineString, Polygon
TIPO = {'motorway': 1, 'trunk': 1, 'motorway_link': 1, 'trunk_link': 1, 'primary': 2, 'primary_link': 2, 'secondary': 3, 'tertiary': 3, 'secondary_link': 3, 'tertiary_link': 3,
        'residential': 4, 'unclassified': 4, 'living_street': 4, 'service': 5, 'pedestrian': 5}
VERDE = {'park', 'garden', 'golf_course', 'pitch', 'nature_reserve'}
def plano(coords, tol): g = LineString(coords).simplify(tol); return [round(v, 5) for xy in g.coords for v in xy]
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.calles, s.verde, s.agua, s.edif = [], [], [], []
    def way(s, w):
        t = w.tags
        try: cs = [(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(cs) < 2: return
        if t.get('highway') in TIPO:
            k = TIPO[t['highway']]; s.calles.append([min(k, 4), plano(cs, .00002), t.get('name', '') if k <= 3 else ''])
        elif w.is_closed() and len(cs) >= 4:
            if t.get('leisure') in VERDE or t.get('landuse') in ('grass', 'recreation_ground', 'forest') or t.get('natural') == 'wood': s.verde.append(plano(cs, .00005))
            elif t.get('natural') == 'water' or t.get('landuse') == 'reservoir': s.agua.append(plano(cs, .00005))
            elif 'building' in t and len(s.edif) < 250000: s.edif.append(plano(cs, .00001))
h = H(); h.apply_file(sys.argv[1], locations=True)
out = {'calles': h.calles, 'verde': h.verde, 'agua': h.agua, 'edif': h.edif}
open(f'../data/calles-{sys.argv[2]}.json', 'w').write(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
print({k: len(v) for k, v in out.items()})
