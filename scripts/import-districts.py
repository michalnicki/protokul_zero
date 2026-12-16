#!/usr/bin/env python3
"""Download municipal CC BY district datasets and simplify to WGS84 GeoJSON.
Run from repository root with: pip install geopandas; python scripts/import-districts.py
No case or player information is sent to these public data sources.
"""
import json, tempfile, pathlib, urllib.request, zipfile
import geopandas as gpd
from shapely import make_valid
SOURCES = [
 ("Gdańsk","https://ckan.multimediagdansk.pl/dataset/6a7eb20f-7b5a-478c-a5c6-385ff0c4247d/resource/9ebca2d2-7771-49c3-9321-2165cc61e3a3/download/dzielnice.zip"),
 ("Gdynia","https://otwartedane.gdynia.pl/pl/dataset/6197975f-bfb2-4ccd-a56f-6dd645048a88/resource/973c73dc-82cd-4da6-a771-f4b7826036e1/download/dzielnice_gdyni.zip"),
]
features=[]
with tempfile.TemporaryDirectory() as temp:
 for i,(city,url) in enumerate(SOURCES):
  folder=pathlib.Path(temp)/str(i);folder.mkdir()
  archive=folder/'data.zip'
  req=urllib.request.Request(url,headers={'User-Agent':'ProtokolZero development district import/1.0'})
  with urllib.request.urlopen(req,timeout=45) as response:
   data=response.read(12_000_001)
  if len(data)>12_000_000: raise ValueError('archive too large')
  archive.write_bytes(data)
  with zipfile.ZipFile(archive) as z:
   for item in z.infolist():
    p=(folder/item.filename).resolve()
    if not p.is_relative_to(folder.resolve()): raise ValueError('invalid ZIP path')
   z.extractall(folder)
  shp=next(folder.rglob('*.shp'),None)
  if shp is None: raise ValueError(f'{city}: no shapefile')
  frame=gpd.read_file(shp)
  print(city,frame.columns.tolist(),len(frame),frame.crs)
  cols=[c for c in frame.columns if c!='geometry']
  preferred=[c for c in cols if any(t in c.casefold() for t in ['nazwa','name','dziel','district'])]
  if not preferred:
   preferred=[c for c in cols if frame[c].dtype=='object' and frame[c].nunique()>=10]
  if not preferred: raise ValueError(f'{city}: no name column {cols}')
  field=preferred[0]
  print(city,field,frame[field].head().tolist())
  if frame.crs is None: raise ValueError(f'{city}: unknown CRS')
  frame=frame.to_crs(2180)
  frame.geometry=frame.geometry.map(make_valid).simplify(22,preserve_topology=True)
  frame=frame.to_crs(4326)
  from shapely.geometry import mapping
  for _,row in frame.iterrows():
   geom=row.geometry
   if geom.is_empty or geom.geom_type not in ('Polygon','MultiPolygon'): continue
   if not (17.9<geom.bounds[0]<19.3 and 54.0<geom.bounds[1]<54.9): raise ValueError('invalid bounds')
   name=str(row[field]).strip()
   if not name or name.isdigit(): raise ValueError(f'bad district name: {name}')
   features.append({'type':'Feature','properties':{'name':name,'city':city},'geometry':mapping(geom)})
  if sum(f['properties']['city']==city for f in features)<10:raise ValueError('district coverage too low')
output={'type':'FeatureCollection','features':features}
def rounded(x):
 if isinstance(x,float):return round(x,6)
 if isinstance(x,(tuple,list)):return [rounded(v) for v in x]
 if isinstance(x,dict):return {k:rounded(v) for k,v in x.items()}
 return x
pathlib.Path('engine/districts.json').write_text(json.dumps(rounded(output),ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print('District count',len(features))

# Emit deterministic chunks to allow verified import into the working branch.
encoded=pathlib.Path('engine/districts.json').read_text(encoding='utf-8').strip()
for i in range(0,len(encoded),800): print('DISTRICT_DATA '+encoded[i:i+800])
