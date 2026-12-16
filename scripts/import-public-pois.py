#!/usr/bin/env python3
"""Public POIs only. No private package, investigation data, residences or personal data."""
import json, urllib.parse, urllib.request, math, collections, pathlib, hashlib, time
bbox='54.255,18.30,54.665,18.84'
query='[out:json][timeout:60];(nwr["name"]["amenity"~"^(cafe|restaurant|fast_food|library|cinema|theatre|community_centre|marketplace|ferry_terminal|bus_station|pub|bar|ice_cream|arts_centre)$"]('+bbox+');nwr["name"]["leisure"~"^(park|sports_centre|stadium|garden|marina|playground)$"]('+bbox+');nwr["name"]["tourism"~"^(museum|attraction|viewpoint|hotel|gallery|information)$"]('+bbox+');nwr["name"]["railway"~"^(station|halt)$"]('+bbox+');nwr["name"]["shop"~"^(supermarket|mall|bakery|books|convenience|florist)$"]('+bbox+'););out center tags;'
raw=None
for url in ['https://overpass.private.coffee/api/interpreter','https://overpass-api.de/api/interpreter']:
 try:
  req=urllib.request.Request(url+'?'+urllib.parse.urlencode({'data':query}),headers={'User-Agent':'ProtokolZero public city catalog/0.4 (one-time data import)'})
  with urllib.request.urlopen(req,timeout=85) as r: raw=json.loads(r.read(24_000_001))
  if not raw.get('elements'): raise ValueError('empty')
  break
 except Exception as e:
  print('Source unavailable',type(e).__name__,getattr(e,'code',''));raw=None;time.sleep(2)
if not raw: raise SystemExit('No verified public POI data')
districts=json.loads(pathlib.Path('engine/districts.json').read_text(encoding='utf-8'))['features']
def inside(x,y,ring):
 out=False
 for i in range(len(ring)):
  a,b=ring[i-1],ring[i]
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:out=not out
 return out
def area(lat,lng,t):
 for f in districts:
  g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
  if any(inside(lng,lat,p[0]) and not any(inside(lng,lat,hole) for hole in p[1:]) for p in polys):return f['properties']['city'],f['properties']['name']
 town=t.get('addr:city','')
 if town in ['Sopot','Rumia','Reda','Kowale','Gdańsk','Gdynia','Kosakowo','Pruszcz Gdański']:return town,town
 # Geographic labels are explicitly approximate, never legal boundaries.
 if 54.422<=lat<=54.465 and 18.52<=lng<=18.60:return 'Okolice Sopotu','Okolice Sopotu'
 if lat>54.59 and lng<18.43:return 'Okolice Redy','Okolice Redy'
 if lat>54.54 and lng<18.43:return 'Okolice Rumi','Okolice Rumi'
 if lat<54.32 and lng<18.59:return 'Południe aglomeracji','Południe aglomeracji'
 return 'Aglomeracja','Okolice'
labels={'cafe':'Kawiarnia','restaurant':'Restauracja','fast_food':'Gastronomia','pub':'Pub','bar':'Bar','ice_cream':'Lodziarnia','library':'Biblioteka','cinema':'Kino','theatre':'Teatr','arts_centre':'Kultura','community_centre':'Dom kultury','marketplace':'Targowisko','ferry_terminal':'Transport','bus_station':'Transport','park':'Park','garden':'Ogród','sports_centre':'Sport','stadium':'Sport','marina':'Marina','playground':'Rekreacja','museum':'Muzeum','attraction':'Atrakcja','viewpoint':'Punkt widokowy','hotel':'Hotel','gallery':'Galeria','information':'Informacja','station':'Dworzec','halt':'Przystanek','supermarket':'Sklep','mall':'Centrum handlowe','bakery':'Piekarnia','books':'Księgarnia','convenience':'Sklep','florist':'Kwiaciarnia'}
groups=collections.defaultdict(list);seen=set()
for e in raw['elements']:
 t=e.get('tags',{});n=' '.join(t.get('name','').split())[:100]
 if not n:continue
 c=e.get('center',e);lat=c.get('lat');lng=c.get('lon')
 if not isinstance(lat,(float,int)) or not isinstance(lng,(float,int)):continue
 cat=next((labels[t[k]] for k in ['amenity','leisure','tourism','railway','shop'] if t.get(k) in labels),None)
 if not cat:continue
 key=(n.casefold(),round(lat,3),round(lng,3))
 if key in seen:continue
 seen.add(key)
 city,zone=area(lat,lng,t)
 address=' '.join(filter(None,[t.get('addr:street',''),t.get('addr:housenumber','')]))[:100]
 row=[f"osm_{e['type'][0]}{e['id']}",n,round(lat,6),round(lng,6),city,zone,cat,address]
 # Round robin across neighborhoods and categories; avoid central restaurant dominance.
 groups[(city,zone,cat)].append(row)
for v in groups.values():v.sort(key=lambda x:hashlib.sha256(x[0].encode()).digest())
keys=sorted(groups,key=lambda k:hashlib.sha256(('|'.join(k)).encode()).digest())
result=[]
while len(result)<500 and keys:
 for k in list(keys):
  if groups[k]:result.append(groups[k].pop())
  if not groups[k]:keys.remove(k)
  if len(result)==500:break
if len(result)<400:raise SystemExit('Insufficient real POIs: '+str(len(result)))
payload={'source':'OpenStreetMap contributors','license':'ODbL-1.0','url':'https://www.openstreetmap.org/copyright','rows':result}
pathlib.Path('engine/public-pois.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print('POI_COUNT',len(result),dict(collections.Counter(r[4] for r in result)))
encoded=json.dumps(payload,ensure_ascii=False,separators=(',',':'))
for i in range(0,len(encoded),800): print('POI_DATA '+encoded[i:i+800])
