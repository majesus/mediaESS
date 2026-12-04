"""Extract only the necessary PVQ fields locally from Kaggle v1's CSV zip.
Usage: python tools/extract_kaggle_pvq.py source.zip output_directory

Preserves all respondents, raw codes, edition, weights and design identifiers.
No scoring, invented design or automatic redistribution.
"""
import csv
import io
import json
import pathlib
import sys
import zipfile
from collections import Counter, defaultdict
from harmonize_rounds import ITEMS

SOURCE = "https://www.kaggle.com/datasets/aashkval/european-social-survey-2002-2023-round-1-11"
BASE = [x[:-1] for x in ITEMS]
FIELDS = ["essround", "edition", "cntry", "anweight", "stratum", "psu", "gndr", "agea"]

def extract(source, dest):
    dest.mkdir(parents=True, exist_ok=False)
    stats = defaultdict(Counter)
    countries = defaultdict(set)
    editions = defaultdict(set)
    writers, handles = {}, {}
    with zipfile.ZipFile(source) as z:
        files = [x for x in z.namelist() if x.endswith(".csv")]
        if len(files) != 1:
            raise ValueError("Se esperaba un solo CSV en el ZIP.")
        with io.TextIOWrapper(z.open(files[0]), encoding="utf-8-sig", newline="") as fp:
            reader = csv.reader(fp)
            header = next(reader)
            indices = {k: header.index(k) for k in FIELDS + BASE + list(ITEMS)}
            for row in reader:
                r = int(row[indices["essround"]])
                if r not in writers:
                    handles[r] = (dest / f"ESS_PVQ_R{r:02d}.csv").open("x", encoding="utf-8", newline="")
                    writers[r] = csv.writer(handles[r])
                    writers[r].writerow(FIELDS + BASE)
                base = [row[indices[k]] for k in FIELDS]
                pvq = []
                for k, ka in zip(BASE, ITEMS):
                    a, b = row[indices[k]], row[indices[ka]]
                    if a and b and a != b:
                        raise ValueError(f"Ronda {r}: códigos contradictorios {k}/{ka}")
                    pvq.append(b if r == 11 else a)
                writers[r].writerow(base + pvq)
                stats[r]["n"] += 1
                stats[r]["design"] += bool(base[4] and base[5] and base[3])
                stats[r]["complete21"] += all(x in {"1","2","3","4","5","6"} for x in pvq)
                countries[r].add(base[2])
                editions[r].add(base[1])
    for f in handles.values():
        f.close()
    report = {"source": SOURCE, "kaggle_version": 1, "licence": "CC BY-NC-SA 4.0", "rounds": {
        r: dict(stats[r], countries=len(countries[r]), editions=sorted(editions[r])) for r in sorted(stats)
    }, "rule": "PVQ original 1–6; names without a are normalized. R11 uses the a-suffixed originals. No imputation."}
    (dest / "PROVENANCE.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report

if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    print(json.dumps(extract(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])), ensure_ascii=False, indent=2))
