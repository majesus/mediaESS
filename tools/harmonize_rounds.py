"""Prepare user-supplied official ESS CSVs locally; never download or redistribute.

Usage: python tools/harmonize_rounds.py manifest.json output.csv
The manifest explicitly declares harmonization decisions. See docs/armonizacion.md.
"""
import csv
import json
import math
import pathlib
import sys

PVQ = {
    "self_direction": ("ipcrtiva", "impfreea"),
    "stimulation": ("impdiffa", "ipadvnta"),
    "hedonism": ("ipgdtima", "impfuna"),
    "achievement": ("ipshabta", "ipsucesa"),
    "power": ("impricha", "iprspota"),
    "security": ("impsafea", "ipstrgva"),
    "conformity": ("ipfrulea", "ipbhprpa"),
    "tradition": ("ipmodsta", "imptrada"),
    "benevolence": ("iphlppla", "iplylfra"),
    "universalism": ("ipeqopta", "ipudrsta", "impenva"),
}
ITEMS = tuple(item for subset in PVQ.values() for item in subset)


def pvq_centered(row):
    """Higher score = more important; strict complete-21 scoring, no imputation."""
    try:
        raw = {item: float(row[item]) for item in ITEMS}
    except (KeyError, ValueError, TypeError):
        return ({key: "" for key in PVQ}, "")
    if any(v not in (1, 2, 3, 4, 5, 6) for v in raw.values()):
        return ({key: "" for key in PVQ}, "")
    rev = {item: 7-v for item, v in raw.items()}
    center = sum(rev.values()) / 21
    return ({key: sum(rev[item] for item in items)/len(items)-center
             for key, items in PVQ.items()}, center)


def prepare(manifest, dest):
    root = manifest.parent
    spec = json.loads(manifest.read_text(encoding="utf-8"))
    rounds = spec["rounds"]
    variables = spec["variables"]
    if len(rounds) < 2 or len({str(r["round"]) for r in rounds}) != len(rounds):
        raise ValueError("Declare al menos dos rondas distintas.")
    if not variables or not spec.get("comparability_note", "").strip():
        raise ValueError("Faltan variables o justificación de comparabilidad.")
    reserved = {"cntry", "essround", "idno", "anweight", "psu", "stratum", "mode", "fieldwork"}
    if reserved.intersection(variables):
        raise ValueError("No sobrescriba columnas de diseño.")
    keys = list(variables)
    header = list(sorted(reserved)) + keys + [f"{k}_raw" for k in keys]
    include_pvq = bool(spec.get("center_pvq"))
    if include_pvq:
        header += list(ITEMS) + ["pvq_mrat"] + ["pvq_"+k for k in PVQ]
    results, coverage = [], {}
    seen = set()
    for r in rounds:
        tag = str(r["round"])
        if not all(r.get(k, "").strip() for k in ("edition", "citation", "fieldwork_note", "mode_note")):
            raise ValueError(f"{tag}: documente edición, cita, fechas y modo.")
        path = (root / r["file"]).resolve()
        n = 0
        with path.open(encoding="utf-8-sig", newline="") as fp:
            reader = csv.DictReader(fp)
            fields = set(reader.fieldnames or [])
            required = {"cntry", "idno", "anweight", "psu", "stratum"}
            if not required <= fields:
                raise ValueError(f"{tag}: faltan columnas {required-fields}")
            if include_pvq and not set(ITEMS) <= fields:
                raise ValueError(f"{tag}: no contiene los 21 ítems; no se puede centrar.")
            maps = {}
            for name, cfg in variables.items():
                m = cfg["by_round"][tag]
                if m["source"] not in fields or not m.get("codebook", "").strip():
                    raise ValueError(f"{tag}/{name}: falta columna o codebook.")
                if not cfg.get("comparability_note", "").strip() or not isinstance(m.get("recode"), dict):
                    raise ValueError(f"{name}: declare comparabilidad y mapa exhaustivo de códigos.")
                maps[name] = m
            for row in reader:
                identity = (tag,row["cntry"],row["idno"])
                if identity in seen or not all(identity):
                    raise ValueError(f"Identificador repetido o incompleto: {identity}")
                seen.add(identity)
                w = float(row["anweight"])
                if not math.isfinite(w) or w <= 0 or not row["psu"] or not row["stratum"]:
                    raise ValueError(f"{tag}: diseño incompleto.")
                o = {k: row.get(k,"") for k in required}
                o.update(essround=tag, mode=row.get(r.get("mode_column","mode"),""),
                         fieldwork=row.get(r.get("fieldwork_column",""),""))
                for name, m in maps.items():
                    raw = row[m["source"]]
                    o[name+"_raw"] = raw
                    if raw in ("", "NA"):
                        o[name] = ""
                    elif raw not in m["recode"]:
                        raise ValueError(f"{tag}/{name}: código no declarado {raw!r}")
                    else:
                        o[name] = m["recode"][raw]
                if include_pvq:
                    o.update({i:row[i] for i in ITEMS})
                    val, mrat = pvq_centered(row)
                    o["pvq_mrat"] = mrat
                    o.update({"pvq_"+k:v for k,v in val.items()})
                results.append(o)
                n += 1
        coverage[tag] = n
    with dest.open("x", encoding="utf-8", newline="") as fp:
        writer=csv.DictWriter(fp,fieldnames=header)
        writer.writeheader()
        writer.writerows(results)
    meta = dest.with_suffix(".provenance.json")
    with meta.open("x",encoding="utf-8") as fp:
        json.dump({"manifest":spec,"n_by_round":coverage,"pvq_rule":"complete 21, reverse 7-x and subtract respondent MRAT","not_panel":True},fp,ensure_ascii=False,indent=2)
    return coverage


if __name__ == "__main__":
    if len(sys.argv)!=3:
        raise SystemExit(__doc__)
    print(prepare(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2])))
