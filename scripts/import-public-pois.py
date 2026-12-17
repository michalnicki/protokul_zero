#!/usr/bin/env python3
"""Reproduce the offline archival geography baseline. Not a current venue export."""
import argparse, collections, json, math, pathlib, re, os, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
def read(path):return json.loads(path.read_text(encoding="utf-8"))
def validate(rows):
    assert isinstance(rows,list) and rows, "Empty catalog"
    ids=set()
    for r in rows:
        assert isinstance(r,list) and len(r)==8, "Invalid row"
        key,name,lat,lng,city,zone,cat,address=r
        assert isinstance(key,str) and re.fullmatch(r"(?:osm_[nwr]\d+|gtfs_[gw]_\d+|district_\d+)",key) and key not in ids, "Invalid/duplicate id"
        ids.add(key)
        assert all(isinstance(s,str) and len(s)<=150 for s in [name,city,zone,cat,address]) and all([name,city,zone,cat]), "Missing place fields"
        assert isinstance(lat,(int,float)) and isinstance(lng,(int,float)) and math.isfinite(lat) and math.isfinite(lng) and 54.1<=lat<=54.8 and 18<=lng<=19.2, "Out-of-region coordinates"
        assert (not key.startswith("gtfs_") or cat=="Przystanek") and (not key.startswith("district_") or cat=="Dzielnica"), "Mislabelled place"
    return ids
def build(archive):
    assert archive["schemaVersion"]==1 and len(archive["sources"])==4
    raw=archive["rows"];validate(raw)
    rows=sorted((r for r in raw if not r[0].startswith("gtfs_")),key=lambda r:r[0])
    groups=collections.defaultdict(collections.deque)
    for r in sorted((r for r in raw if r[0].startswith("gtfs_")),key=lambda r:r[0]):groups[(r[4],r[5])].append(r)
    while len(rows)<500:
        progress=False
        for key in sorted(groups):
            if groups[key] and len(rows)<500:
                rows.append(groups[key].popleft());progress=True
        if not progress:break
    validate(rows)
    assert len(rows)==500, "Incomplete archival baseline"
    counts=collections.Counter(r[4] for r in rows)
    for city in ["Gdańsk","Gdynia","Sopot","Rumia","Reda"]:assert counts[city]>0, "Missing city: "+city
    assert sum(r[6]=="Dzielnica" for r in rows)==57, "Missing district coverage"
    return {"schemaVersion":1,"source":"Publiczne archiwalne dane geograficzne","status":"archival-baseline","sources":archive["sources"],"rows":rows}
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    output=ROOT/"engine/public-pois.json"
    catalog=build(read(ROOT/"data/public-city-archive.json"))
    if args.check:
        assert read(output)==catalog,"Committed catalog differs from reproducible archive"
    else:
        with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=output.parent,delete=False) as temp:
            temp.write(json.dumps(catalog,ensure_ascii=False,separators=(",",":"))+"\n");name=temp.name
        os.replace(name,output)
    print("Verified archive:",len(catalog["rows"]),"public geographic points; NOT 500 venues")
    print("Categories:",dict(collections.Counter(r[6] for r in catalog["rows"])))
    print("Cities:",dict(collections.Counter(r[4] for r in catalog["rows"])))
if __name__=="__main__":main()
