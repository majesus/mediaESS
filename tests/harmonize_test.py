import csv
import importlib.util
import json
import pathlib
import tempfile

root=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("harmonize",root/"tools/harmonize_rounds.py")
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert len(m.ITEMS)==21 and len(set(m.ITEMS))==21
v,center=m.pvq_centered({k:"2" for k in m.ITEMS})
assert center==5 and all(x==0 for x in v.values())
v,center=m.pvq_centered({**{k:"2" for k in m.ITEMS},"ipcrtiva":"77"})
assert center=="" and all(x=="" for x in v.values())
with tempfile.TemporaryDirectory() as tmp:
    base=pathlib.Path(tmp)
    rounds=[]
    for r in (10,11):
        name=f"r{r}.csv"
        with (base/name).open("w",newline="") as fp:
            w=csv.writer(fp);w.writerow(["cntry","idno","anweight","psu","stratum","q"])
            w.writerow(["ES","1","1","1","1","2"]);w.writerow(["ES","2","2","2","1","9"])
        rounds.append(dict(round=r,file=name,edition="synthetic",citation="synthetic",fieldwork_note="test",mode_note="test"))
    cfg=dict(rounds=rounds,comparability_note="synthetic",variables={"q":dict(comparability_note="test",by_round={str(r):dict(source="q",codebook="synthetic",recode={"2":2,"9":None}) for r in (10,11)})})
    manifest=base/"manifest.json";manifest.write_text(json.dumps(cfg))
    out=base/"output.csv"
    assert m.prepare(manifest,out)=={"10":2,"11":2}
    with out.open() as fp: rows=list(csv.DictReader(fp))
    assert rows[1]["q"]=="" and rows[1]["q_raw"]=="9"
    assert rows[0]["idno"]==rows[2]["idno"] and rows[0]["essround"]!=rows[2]["essround"]
print("Armonización y PVQ: pruebas sintéticas superadas")
