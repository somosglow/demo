"""Arma la red de calles para calcular rutas en el celular, sin servidor ni llaves. Datos © colaboradores de OpenStreetMap (ODbL).
Uso: python3 rutas.py panama.osm.pbf data/rutas   (completo: sentido de las calles, giros prohibidos, límites; necesita pip install osmium)
     python3 rutas.py data/pa data/rutas          (con las teselas del mapa: sin sentido de las calles, solo sirve para ir a pie)
base.json: vías principales; X_Y.json: calles menores por cuadro de 0.1°; giros.json: giros prohibidos; indice.json."""
import sys, json, math, os, glob, collections
F, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
CL = {'motorway':0,'motorway_link':1,'trunk':2,'trunk_link':3,'primary':4,'primary_link':5,'secondary':6,'secondary_link':7,'tertiary':8,'tertiary_link':9,'unclassified':10,'residential':11,'living_street':12,'service':13,'road':10,'pedestrian':14,'footway':15,'path':15,'steps':16,'track':17}
NO = {'no','private','agricultural','forestry','delivery'}
ways, uso, sem, barr, restr, pos = [], collections.Counter(), set(), set(), [], {}
def cuenta(ns):
    for i, n in enumerate(ns): uso[n] += 2 if i in (0, len(ns)-1) else 1
def de_pbf():
    import osmium
    class P(osmium.SimpleHandler):
        def node(s, n):
            if n.tags.get('highway') == 'traffic_signals': sem.add(n.id)
            if n.tags.get('barrier') in ('bollard','block') or (n.tags.get('barrier') and n.tags.get('access') in ('private','no')): barr.add(n.id)
        def way(s, w):
            t = w.tags; h = t.get('highway')
            if h not in CL or t.get('area') == 'yes': return
            c = CL[h]
            if c == 13 and t.get('service') in ('driveway','parking_aisle','drive-through','emergency_access'): return
            if c == 17 and t.get('tracktype') not in (None,'grade1','grade2','grade3'): return
            acc = t.get('access'); mv = t.get('motorcar') or t.get('motor_vehicle') or t.get('vehicle'); ft = t.get('foot')
            car = c not in (14,15,16) and (mv or acc) not in NO
            foot = c not in (0,1) and ft not in ('no','private') and not (acc in NO and ft not in ('yes','designated','permissive'))
            if not car and not foot: return
            o = t.get('oneway'); rot = t.get('junction') in ('roundabout','circular'); ow = -1 if o in ('-1','reverse') else 1 if o in ('yes','true','1') or ((rot or c in (0,1)) and o != 'no') else 0
            ms = t.get('maxspeed',''); d = ''.join(x for x in ms.split(' ')[0] if x.isdigit()); v = int(d or 0); v = round(v*1.609) if 'mph' in ms else v
            ns = [n.ref for n in w.nodes]
            if len(ns) < 2: return
            ways.append((w.id, c, car, foot, ow, rot, v, t.get('name') or t.get('ref') or '', t.get('destination') or '', ns, t.get('surface') in ('dirt','ground','earth','mud','gravel','unpaved','sand'))); cuenta(ns)
        def relation(s, r):
            t = r.tags; k = t.get('restriction') or t.get('restriction:motorcar') or ''
            if k[:3] not in ('no_','onl'): return
            f = [x.ref for x in r.members if x.role=='from' and x.type=='w']; to = [x.ref for x in r.members if x.role=='to' and x.type=='w']; via = [x.ref for x in r.members if x.role=='via' and x.type=='n']
            if via and f and to: restr.append((k[0]=='o', f, via[0], to))
    P().apply_file(F)
    class Q(osmium.SimpleHandler):
        def node(s, n):
            if n.id in uso: pos[n.id] = (n.location.lon, n.location.lat)
    Q().apply_file(F)
def junto(x, y): # entre teselas el redondeo puede variar 1 m
    return next((q for q in ((x, y), (x+1, y), (x-1, y), (x, y+1), (x, y-1), (x+1, y+1), (x-1, y-1), (x+1, y-1), (x-1, y+1)) if q in pos), (x, y))
def de_teselas():
    for f in glob.glob(F + '/*_*.json'):
        if f.endswith('e.json'): continue
        x, y = map(int, os.path.basename(f)[:-5].split('_')); ox, oy = round((x*.1-180)*1e5), round((y*.1-90)*1e5)
        for m, a in json.load(open(f)).get('c', []):
            ns, px, py = [], ox, oy
            for i in range(0, len(a), 2): px += a[i]; py += a[i+1]; k = junto(px, py); pos[k] = (px/1e5, py/1e5); (not ns or ns[-1] != k) and ns.append(k)
            if len(ns) < 2: continue
            ways.append((len(ways), {1:2,2:4,3:8,4:11}[m[0]], True, m[0] > 1, 0, False, 0, m[1] if len(m) > 1 else '', '', ns, False))
    une()
def une():
    """Las teselas vienen simplificadas y muchos cruces perdieron su punto: si una calle termina (o pasa) sobre otra, se vuelve a unir."""
    CE, us = collections.defaultdict(list), collections.Counter(n for w in ways for n in w[9])
    for wi, w in enumerate(ways):
        for i in range(len(w[9])-1):
            a, b = w[9][i], w[9][i+1]; k = max(abs(a[0]-b[0]), abs(a[1]-b[1]))//80 + 1
            for c in {(int(a[0]+(b[0]-a[0])*t/k)//100, int(a[1]+(b[1]-a[1])*t/k)//100) for t in range(k+1)}: CE[c].append((wi, i))
    mete = collections.defaultdict(list)
    for wi, w in enumerate(ways):
        for j, n in enumerate(w[9]):
            fin = j in (0, len(w[9])-1)
            if us[n] > 1 or (w[1] == 2 and not fin): continue
            tol, mejor = 3.6 if fin else 1.2, None
            for u in (-1, 0, 1):
                for v in (-1, 0, 1):
                    for wj, i in CE.get((n[0]//100+u, n[1]//100+v), ()):
                        if wj == wi or (not fin and ways[wj][1] == 2): continue
                        a, b = ways[wj][9][i], ways[wj][9][i+1]; dx, dy = b[0]-a[0], b[1]-a[1]; t = max(0, min(1, ((n[0]-a[0])*dx+(n[1]-a[1])*dy)/max(1, dx*dx+dy*dy))); d = math.hypot(a[0]+t*dx-n[0], a[1]+t*dy-n[1])*1.1
                        if d < tol and (mejor is None or d < mejor[0]): mejor = (d, wj, i, t)
            if mejor: mete[mejor[1]].append((mejor[2], mejor[3], n))
    for wj, l in mete.items():
        for i, t, n in sorted(l, key=lambda x: x[:2], reverse=True): n not in ways[wj][9] and ways[wj][9].insert(i+1, n)
    for w in ways: cuenta(w[9])
de_teselas() if os.path.isdir(F) else de_pbf()
def m(a,b): return math.hypot((b[0]-a[0])*111320*math.cos(a[1]*math.pi/180),(b[1]-a[1])*110570)
def simp(p, tol=2):
    if len(p) < 3: return p
    a,b=p[0],p[-1]; kx=111320*math.cos(a[1]*math.pi/180); dx,dy=(b[0]-a[0])*kx,(b[1]-a[1])*110570; L=math.hypot(dx,dy); mx,mi=0,0
    for i in range(1,len(p)-1):
        x,y=(p[i][0]-a[0])*kx,(p[i][1]-a[1])*110570; d=abs(x*dy-y*dx)/L if L>.5 else math.hypot(x,y)
        if d>mx: mx,mi=d,i
    return [a,b] if mx<tol else simp(p[:mi+1],tol)[:-1]+simp(p[mi:],tol)
E, porNV = [], collections.defaultdict(list)
for wid,c,car,foot,ow,rot,v,nm,dst,ns,tierra in ways:
    i0 = 0
    for i in range(1,len(ns)):
        if ns[i] not in pos or ns[i-1] not in pos: i0=i; continue
        if i == len(ns)-1 or uso[ns[i]] > 1 or ns[i] in barr:
            seg = ns[i0:i+1]; pts=[pos[x] for x in seg]; L=sum(m(pts[k],pts[k+1]) for k in range(len(pts)-1)); cr = car and not any(x in barr for x in seg); i0=i
            if L > 0 and (cr or foot): e=len(E); E.append([seg[0],seg[-1],c,cr,foot,ow,rot,v,nm,dst,simp(pts),L,sum(x in sem for x in seg[1:]),tierra]); porNV[(seg[0],wid)].append(e); porNV[(seg[-1],wid)].append(e)
par={}
def fi(x):
    while par.setdefault(x,x)!=x: par[x]=par[par[x]]; x=par[x]
    return x
for e in E: par[fi(e[0])]=fi(e[1])
tam=collections.Counter(fi(e[0]) for e in E); vivos=[i for i,e in enumerate(E) if tam[fi(e[0])]>=60]
nid, eid, TR, base = {}, {}, collections.defaultdict(list), []
for i in sorted(vivos, key=lambda i: E[i][2]>9):
    e=E[i]; eid[i]=len(eid); [nid.setdefault(x,len(nid)) for x in e[:2]]; q=e[10][len(e[10])//2]
    (base if e[2]<=9 else TR[(int((q[0]+180)//.1), int((q[1]+90)//.1))]).append(i)
R=collections.defaultdict(list)
for solo,f,via,to in restr:
    fs=[eid[x] for w in f for x in porNV.get((via,w),[]) if x in eid]; ts=[eid[x] for w in to for x in porNV.get((via,w),[]) if x in eid]
    if len(fs)==1 and ts and via in nid: R[nid[via]].append([1 if solo else 0, fs[0], ts])
def escribe(p, lst):
    names, ix, out = [''], {'':0}, []
    def nn(s):
        if s not in ix: ix[s]=len(names); names.append(s)
        return ix[s]
    for i in lst:
        a,b,c,car,foot,ow,rot,v,nm,dst,g,L,sm,tierra=E[i]; gg=[]; x0=y0=0
        for q in g: x,y=round(q[0]*1e5),round(q[1]*1e5); gg+=[x-x0,y-y0]; x0,y0=x,y
        out.append([eid[i],nid[a],nid[b],c,(1 if car else 0)|(2 if foot else 0)|(4 if ow==1 else 0)|(8 if ow==-1 else 0)|(16 if rot else 0)|(64 if tierra else 0),v,nn(nm),nn(dst),round(L),sm,gg])
    json.dump({'n':names,'e':out}, open(p,'w'), ensure_ascii=False, separators=(',',':')); return os.path.getsize(p)
tb=escribe(OUT+'/base.json', base); tt=[escribe(f'{OUT}/{x}_{y}.json',l) for (x,y),l in TR.items()]
json.dump(R, open(OUT+'/giros.json','w'), separators=(',',':')); json.dump({'sentidos': not os.path.isdir(F), 't': sorted(f'{x}_{y}' for x,y in TR)}, open(OUT+'/indice.json','w'), separators=(',',':'))
print(f'{len(ways)} vías, {len(E)} tramos, {len(vivos)} conectados; base {tb>>10} KB, {len(tt)} cuadros, mayor {max(tt)>>10} KB, total {sum(tt)>>20} MB, giros {sum(map(len,R.values()))}; componentes {[x for _,x in tam.most_common(5)]}')
