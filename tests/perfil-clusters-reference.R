# Referencia independiente (R survey) del perfil de los grupos de una clusterización (assets/js/perfil-clusters.js).
# Uso: node tests/perfil-clusters.test.js --dump /tmp/pc.csv /tmp/pc.json && Rscript tests/perfil-clusters-reference.R /tmp/pc.json
# Comprueba, con los grupos de un k-means real, la F de Rao–Scott (svychisq), la F de Wald con gl de diseño (regTermTest),
# la V de Cramér y la η² ponderadas, las medias ponderadas con IC, el χ² de Pearson, el ANOVA de Welch (oneway.test)
# y Holm sobre la familia planificada (p.adjust(p, "holm", n = m)): la receta R que exporta la consola.
suppressMessages({library(survey); library(jsonlite)})
options(survey.lonely.psu="fail")
args <- commandArgs(trailingOnly=TRUE)
j <- fromJSON(args[1], simplifyVector=FALSE)
near <- function(x,y,tol=1e-7,what="") { x <- as.numeric(x); y <- as.numeric(y); if(length(x)!=1||length(y)!=1||is.na(x)||is.na(y)||!(abs(x-y)<tol*max(1,abs(y)))) stop(sprintf("%s: R %s != JS %s",what,format(x,digits=10),format(y,digits=10))) }
for(nm in names(j)){
  o <- j[[nm]]
  datos <- read.csv(o$file, na.strings=c("","NA"), encoding="UTF-8", colClasses=c(stratum="character", psu="character"))
  datos$grupo <- factor(datos$grupo)
  des <- svydesign(ids=~psu, strata=~interaction(cntry, stratum, drop=TRUE), weights=~anweight, nest=TRUE, data=datos)
  v_cramer <- function(f, d = des) { pt <- prop.table(svytable(f, d)); e <- outer(rowSums(pt), colSums(pt)); sqrt(sum((pt - e)^2 / e) / (min(dim(pt)) - 1)) }
  eta2 <- function(y) { d <- na.omit(data.frame(y = datos[[y]], g = datos$grupo, w = datos$anweight)); m <- weighted.mean(d$y, d$w); mg <- tapply(d$w * d$y, d$g, sum) / tapply(d$w, d$g, sum); sum(tapply(d$w, d$g, sum) * (mg - m)^2) / sum(d$w * (d$y - m)^2) }
  pD <- c(); pC <- c()
  for(i in seq_along(o$design)){
    t <- o$design[[i]]; tc <- o$classic[[i]]; k <- t$k
    if(!is.null(t$merged)){ datos[[paste0(k,"_c")]] <- ifelse(datos[[k]] %in% unlist(t$merged), "Otras categorías (agrupadas)", datos[[k]]); k2 <- paste0(k,"_c"); des <- update(des, tmp = datos[[k2]]); names(des$variables)[names(des$variables)=="tmp"] <- k2 } else k2 <- k
    if(k == "edad"){
      wt <- regTermTest(svyglm(edad ~ grupo, des), ~grupo, df = degf(des))
      near(wt$Ftest, t$stat, what=paste(nm,k,"F Wald")); near(wt$df, t$df1, what=paste(nm,k,"gl1")); near(wt$ddf, t$df2, what=paste(nm,k,"gl2")); near(wt$p, t$p, what=paste(nm,k,"p"))
      near(eta2("edad"), t$es, what=paste(nm,k,"eta2 pond."))
      ow <- oneway.test(edad ~ grupo, data = datos, var.equal = FALSE)
      near(ow$statistic, tc$stat, what=paste(nm,k,"Welch F")); near(ow$parameter[2], tc$df2, what=paste(nm,k,"Welch gl2")); near(ow$p.value, tc$p, what=paste(nm,k,"Welch p"))
      near(summary(lm(edad ~ grupo, data = datos))$r.squared, tc$es, what=paste(nm,k,"eta2"))
      byc <- svyby(~edad, ~grupo, des, svymean, na.rm = TRUE, covmat = TRUE)
      for(q in o$pairsD){ a <- sub("Grupo ","",q$a); b <- sub("Grupo ","",q$b); L <- setNames(numeric(nrow(byc)), rownames(byc)); L[a] <- 1; L[b] <- -1; ct <- svycontrast(byc, L)
        near(coef(ct), q$diff, what=paste(nm,"par",a,b,"dif")); near(2*pt(-abs(coef(ct)/SE(ct)), degf(des)), q$p, what=paste(nm,"par",a,b,"p")) }
      hp <- p.adjust(sapply(o$pairsD, function(q) q$p), "holm"); for(i in seq_along(hp)) near(hp[i], o$pairsD[[i]]$pHolm, what=paste(nm,"par Holm",i))
      pw <- pairwise.t.test(datos$edad, datos$grupo, pool.sd = FALSE, p.adjust.method = "holm")$p.value
      for(q in o$pairsC){ a <- sub("Grupo ","",q$a); b <- sub("Grupo ","",q$b); near(pw[b,a], q$pHolm, what=paste(nm,"par Welch Holm",a,b)) }
      by <- svyby(~edad, ~grupo, des, svymean, na.rm = TRUE); ci <- confint(by, df = degf(des))
      for(q in o$means){ g <- sub("Grupo ","",q$label); near(coef(by)[g], q$m, what=paste(nm,"media",g)); near(ci[g,1], q$lo, what=paste(nm,"IC inf",g)); near(ci[g,2], q$hi, what=paste(nm,"IC sup",g)) }
    } else {
      f <- as.formula(paste0("~grupo+", k2))
      sc <- svychisq(f, des, statistic = "F")
      near(sc$statistic, t$stat, what=paste(nm,k,"F Rao-Scott")); near(sc$parameter[1], t$df1, what=paste(nm,k,"gl1")); near(sc$parameter[2], t$df2, what=paste(nm,k,"gl2")); near(sc$p.value, t$p, what=paste(nm,k,"p"))
      near(v_cramer(f), t$es, what=paste(nm,k,"V pond."))
      ct <- suppressWarnings(chisq.test(table(datos$grupo, datos[[k2]]), correct = FALSE))
      near(ct$statistic, tc$stat, what=paste(nm,k,"chi2")); near(ct$p.value, tc$p, tol=1e-6, what=paste(nm,k,"chi2 p")); near(sqrt(ct$statistic/(sum(ct$observed)*(min(dim(ct$observed))-1))), tc$es, what=paste(nm,k,"V"))
    }
    pD[k] <- t$p; pC[k] <- tc$p
  }
  # Pares de grupos en categóricas (tabla 2 x C como dominio: el resto de grupos como NA en el diseño completo) y Holm dentro de la variable
  for(key in c("D","C")) for(v in names(o$catPairs[[key]])){
    cp <- o$catPairs[[key]][[v]]; k2 <- if(!is.null(cp$merged)) paste0(v,"_c") else v
    if(!is.null(cp$merged)) datos[[k2]] <- ifelse(datos[[v]] %in% unlist(cp$merged), "Otras categorías (agrupadas)", datos[[v]])
    if(key=="D"){ des2 <- svydesign(ids=~psu, strata=~interaction(cntry, stratum, drop=TRUE), weights=~anweight, nest=TRUE, data=datos) }
    ps <- c()
    for(q in cp$pairs){
      a <- sub("Grupo ","",q$a); b <- sub("Grupo ","",q$b)
      if(key=="D"){
        d2 <- update(des2, gp = factor(ifelse(grupo %in% c(a,b), as.character(grupo), NA)))
        f2 <- as.formula(paste0("~gp+", k2))
        r <- tryCatch(list(p=svychisq(f2, d2, statistic="F")$p.value, V=v_cramer(f2, d2)), error=function(e) NULL)
      } else {
        dd <- datos[datos$grupo %in% c(a,b), ]; r0 <- tryCatch(suppressWarnings(chisq.test(table(droplevels(dd$grupo), dd[[k2]]), correct=FALSE)), error=function(e) NULL)
        r <- if(is.null(r0)) NULL else list(p=r0$p.value, V=sqrt(r0$statistic/(sum(r0$observed)*(min(dim(r0$observed))-1))))
      }
      if(is.null(q$p)||is.null(r)){ if(!(is.null(q$p)&&is.null(r))) stop(sprintf("%s %s par %s-%s: estimabilidad distinta (JS %s, R %s)",nm,v,a,b,is.null(q$p),is.null(r))); ps <- c(ps, NA); next }
      near(r$p, q$p, tol=1e-6, what=paste(nm,key,v,"par",a,b,"p")); near(r$V, q$es, tol=1e-6, what=paste(nm,key,v,"par",a,b,"V")); ps <- c(ps, q$p)
    }
    hh <- p.adjust(ps, "holm", n = length(ps)); for(i in seq_along(hh)) if(!is.na(hh[i])) near(hh[i], cp$pairs[[i]]$pHolm, what=paste(nm,key,v,"par Holm",i))
  }
  m <- length(o$design)
  hD <- p.adjust(pD, "holm", n = m); hC <- p.adjust(pC, "holm", n = m)
  for(i in seq_along(o$design)){ near(hD[i], o$design[[i]]$pHolm, what=paste(nm,"Holm diseño",names(hD)[i])); near(hC[i], o$classic[[i]]$pHolm, what=paste(nm,"Holm clásico",names(hC)[i])) }
  pt <- prop.table(svytable(~grupo + sexo, des), 1)
  for(q in o$sexo){ g <- sub("Grupo ","",q$label); near(pt[g,"Hombre"], q$props[[1]], what=paste(nm,"% hombres",g)) }
  cat(nm, ": perfil de grupos coincide con R survey (", m, " contrastes, Holm planificado)\n", sep="")
}
