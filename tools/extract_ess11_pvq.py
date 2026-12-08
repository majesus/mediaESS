"""Extrae del archivo integrado oficial ESS11e04_2.csv los campos que necesita el
importador PVQ de la consola, con los códigos originales (1-6, sin recodificar).
Uso: python tools/extract_ess11_pvq.py ESS11e04_2.csv data/ess11_europa_pvq.csv

Conserva todas las entrevistas, la edición, la fecha de producción, los pesos y los
identificadores de diseño. Sin puntuación, imputación ni recodificación.
Los 21 ítems conservan su nombre oficial en la ronda 11 (sufijo «a»).
"""
import csv
import sys

ITEMS = ["ipcrtiva", "impricha", "ipeqopta", "ipshabta", "impsafea", "impdiffa", "ipfrulea",
         "ipudrsta", "ipmodsta", "ipgdtima", "impfreea", "iphlppla", "ipsucesa", "ipstrgva",
         "ipadvnta", "ipbhprpa", "iprspota", "iplylfra", "impenva", "imptrada", "impfuna"]
FIELDS = ["essround", "edition", "proddate", "cntry", "idno", "anweight", "pspwght", "pweight",
          "dweight", "stratum", "psu", "gndr", "agea"]


def main(src, dst):
    n = 0
    with open(src, encoding="utf-8-sig", newline="") as fi, open(dst, "w", encoding="utf-8", newline="") as fo:
        reader = csv.reader(fi)
        header = next(reader)
        idx = [header.index(k) for k in FIELDS + ITEMS]
        w = csv.writer(fo, lineterminator="\n")
        w.writerow(FIELDS + ITEMS)
        for row in reader:
            w.writerow([row[i] for i in idx])
            n += 1
    print(n, "filas;", len(FIELDS) + len(ITEMS), "columnas")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
