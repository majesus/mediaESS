# Referencia R de los cuantiles ponderados de mediaESS (P1-1). Uso: Rscript tests/cuantiles-reference.R casos.json
# 1) Implementación independiente con la MISMA convención: Q(p) = mín{x : F_w(x) ≥ p} (CDF ponderada por valor).
# 2) survey::svyquantile(qrule = "math") coincide con ella salvo si p < F_w(mínimo): survey (qs() con last() = 1) devuelve
#    entonces el segundo valor ordenado. Ese caso se cuenta y se informa, no se toma como discrepancia del motor.
suppressPackageStartupMessages({ library(jsonlite); library(survey) })
cases <- fromJSON(commandArgs(TRUE)[1], simplifyVector = FALSE)
wq <- function(x, w, p) { o <- order(x); x <- x[o]; w <- w[o]; u <- unique(x); F <- sapply(u, function(v) sum(w[x <= v])) / sum(w)
  sapply(p, function(pp) { i <- which(F >= pp - 1e-12); if (length(i)) u[i[1]] else u[length(u)] }) }
n <- 0; borde <- 0
for (cs in cases) {
  x <- unlist(cs$x); w <- unlist(cs$w); p <- unlist(cs$p); js <- unlist(cs$js)
  r <- wq(x, w, p)
  if (!isTRUE(all.equal(r, js, tolerance = 0))) stop(sprintf("%s: JS %s frente a R %s", cs$nombre, paste(js, collapse = ","), paste(r, collapse = ",")))
  n <- n + length(p)
  d <- svydesign(ids = ~1, weights = ~w, data = data.frame(x = x, w = w))
  sq <- as.numeric(svyquantile(~x, d, p, qrule = "math", ci = FALSE)$x)
  F1 <- sum(w[x == min(x)]) / sum(w)
  for (k in seq_along(p)) {
    if (p[k] < F1 - 1e-12) { borde <- borde + 1; next }
    if (abs(sq[k] - js[k]) > 1e-12) stop(sprintf("%s: svyquantile(math) %s frente a JS %s en p = %s", cs$nombre, sq[k], js[k], p[k]))
  }
}
cat(sprintf("Cuantiles ponderados: %d valores coinciden con la referencia R; svyquantile(qrule = \"math\") coincide fuera del borde p < F(mínimo) (%d casos de borde excluidos).\n", n, borde))
