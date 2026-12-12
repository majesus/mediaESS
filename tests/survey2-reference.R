# Independent reference with CRAN survey; called by CI after JS test.
library(survey)
library(jsonlite)
args <- commandArgs(trailingOnly=TRUE)
d <- read.csv(args[1])
j <- fromJSON(args[2], simplifyVector=FALSE)
d$h <- interaction(d$c,d$h,drop=TRUE)
d$x2 <- d$x^2
d$y2 <- d$y^2
d$xy <- d$x*d$y
d$xf <- factor(d$x)
options(survey.lonely.psu="fail")
des <- svydesign(ids=~p, strata=~h, weights=~w, nest=TRUE, data=d)
near <- function(x,y,tol=1e-7) stopifnot(is.finite(x), is.finite(y), abs(x-y)<tol)
m <- svymean(~x+y+x2+y2+xy,des)
cor <- svycontrast(m,quote((xy-x*y)/sqrt((x2-x^2)*(y2-y^2))))
near(as.numeric(coef(cor)),j$cor$m)
near(as.numeric(SE(cor)),j$cor$se)
ct <- svychisq(~xf+g,des,statistic="F")
near(as.numeric(ct$statistic),j$cross$F)
near(ct$p.value,j$cross$p)
near(as.numeric(ct$parameter[1]),j$cross$df1)
near(as.numeric(ct$parameter[2]),j$cross$df2)
by <- svyby(~y,~xf,des,svymean,covmat=TRUE)
for(i in seq_along(j$gr$rows)){
  near(coef(by)[i],j$gr$rows[[i]]$m)
  near(SE(by)[i],j$gr$rows[[i]]$se)
}
fit <- svyglm(y~xf,des)
test <- regTermTest(fit,~xf,df=degf(des))
near(as.numeric(test$Ftest),j$gr$test$stat)
# Fixture exclusivamente sintético: particiones por PSU disjuntas, ajuste WLS
# sobre entrenamiento y métricas calculadas de nuevo sin reutilizar coeficientes JS.
tr <- unlist(j$partition$train)+1L; te <- unlist(j$partition$test)+1L
stopifnot(!length(intersect(with(d[tr,],paste(h,p)),with(d[te,],paste(h,p)))))
modp <- lm(y~x, data=d[tr,],weights=w); yp <- predict(modp,newdata=d[te,]); yp0 <- weighted.mean(d$y[tr],d$w[tr]);
rmse <- sqrt(weighted.mean((d$y[te]-yp)^2,d$w[te])); base <- sqrt(weighted.mean((d$y[te]-yp0)^2,d$w[te]));
near(rmse,j$pred$rmse);near(base,j$pred$baselineRMSE);near(rmse/base,j$pred$relativeRMSE)
# Índice Rand ajustado de Hubert-Arabie, calculado independientemente a partir
# de cada tabla de contingencia agregada de las particiones de prueba.
ar <- sapply(j$clusterAudit,function(a){tab<-do.call(rbind,lapply(a$cells,unlist));t<-choose(sum(tab),2);u<-sum(choose(rowSums(tab),2));v<-sum(choose(colSums(tab),2));e<-u*v/t;z<-(sum(choose(tab,2))-e)/((u+v)/2-e);near(z,a$ari);z})
near(median(ar),j$cluster$median);near(min(ar),j$cluster$min);near(max(ar),j$cluster$max)
# Dominio concentrado: la varianza se estima sobre el diseño original; el
# número de PSU/estratos contribuyentes se cuenta independientemente en R.
dsparse <- update(des, yy=ifelse(p<x+2,y,NA_real_))
bs <- svyby(~yy,~xf,dsparse,svymean,na.rm=TRUE,covmat=TRUE)
df_support <- function(mask) with(d[mask,],nrow(unique(data.frame(h,p)))-length(unique(h)))
dfs <- sapply(0:2,function(a) df_support(d$x==a & d$p<d$x+2)); pp <- numeric(3)
for(i in 1:3){e <- j$sparse$rows[[i]];near(dfs[i],e$sensitivity$df);near(SE(bs)[i],e$sensitivity$se);near(coef(bs)[i]-qt(.975,dfs[i])*SE(bs)[i],e$sensitivity$lo)}
for(i in 1:3){e <- j$sparse$pairs[[i]];a <- as.integer(e$a)+1;b <- as.integer(e$b)+1;L <- rep(0,3);L[a]<-1;L[b]<- -1;z <- svycontrast(bs,L);df0 <- min(dfs[a],dfs[b]);near(SE(z)[1],e$sensitivity$se);near(df0,e$sensitivity$df);pp[i] <- 2*pt(-abs(coef(z)/SE(z)),df0);near(pp[i],e$sensitivity$p);near(coef(z)-qt(1-.05/6,df0)*SE(z),e$sensitivity$lo)}
for(i in 1:3)near(p.adjust(pp,"holm")[i],j$sparse$pairs[[i]]$sensitivity$pHolm)
byc <- svyby(~y,~c,des,svymean,covmat=TRUE)
eq <- svycontrast(byc,rep(1/length(coef(byc)),length(coef(byc))))
near(as.numeric(coef(eq)),j$c$equal$m)
near(as.numeric(SE(eq)),j$c$equal$se)
pop <- svymean(~y,des)
near(as.numeric(coef(pop)),j$c$population$m)
near(as.numeric(SE(pop)),j$c$population$se)
byg <- svyby(~y,~c+g,des,svymean,covmat=TRUE)
eqgap <- svycontrast(byg,ifelse(byg$g=="A",.5,-.5))
near(as.numeric(coef(eqgap)),j$g$equal$m)
near(as.numeric(SE(eqgap)),j$g$equal$se)
rawgap <- svyby(~y,~g,des,svymean,covmat=TRUE)
rawcontrast <- svycontrast(rawgap,ifelse(rawgap$g=="A",1,-1))
near(as.numeric(coef(rawcontrast)),j$g$raw$m)
near(as.numeric(SE(rawcontrast)),j$g$raw$se)
for (row in j$g$rows) {
  cg <- svycontrast(byg,ifelse(byg$c==row$label,ifelse(byg$g=="A",1,-1),0))
  near(as.numeric(coef(cg)),row$m)
  near(as.numeric(SE(cg)),row$se)
  # E01 (12-dic): cada brecha nacional con los gl del diseño de su país (como la pestaña 07 y countries()).
  dfn <- degf(subset(des,c==row$label)); near(dfn,row$df)
  q <- qt(.975,dfn); near(as.numeric(coef(cg)-q*SE(cg)),row$lo); near(as.numeric(coef(cg)+q*SE(cg)),row$hi)
  near(2*pt(-abs(as.numeric(coef(cg)/SE(cg))),dfn),row$p)
}
adj <- svyglm(y~g*x+factor(c),des)
newA <- d;newA$g <- factor(rep("A",nrow(d)),levels=c("A","B"));newB <- d;newB$g <- factor(rep("B",nrow(d)),levels=c("A","B"))
Xa <- model.matrix(delete.response(terms(adj)),newA)
Xb <- model.matrix(delete.response(terms(adj)),newB)
wa <- colSums(Xa*d$w)/sum(d$w); wb <- colSums(Xb*d$w)/sum(d$w)
est <- coef(adj); V <- vcov(adj)
near(sum(wa*est),j$adj$A$m)
near(sum(wb*est),j$adj$B$m)
near(sqrt(drop((wa-wb)%*%V%*%(wa-wb))),j$adj$gap$se)
es <- subset(read.csv("data/ess11_europa.csv",na.strings=c("","NA")),cntry=="ES")
ds <- svydesign(ids=~psu,strata=~stratum,weights=~anweight,nest=TRUE,data=es)
ds <- subset(ds,!is.na(edad)&!is.na(polintr))
w <- weights(ds); x <- ds$variables$edad; mu <- weighted.mean(x,w); sd <- sqrt(weighted.mean((x-mu)^2,w))
ds <- update(ds,yo=ordered(polintr),xz=(edad-mu)/sd)
ord <- svyolr(yo~xz,ds)
near(as.numeric(coef(ord,intercepts=FALSE)),j$ordinal$m,1e-4)
near(sqrt(vcov(ord)[1,1]),j$ordinal$se,1e-3)
cat("Referencia R survey: coincidencia en correlación, Rao-Scott, Wald, medias y brechas.\n")
des <- update(des, inferior=as.numeric(x==0), central=as.numeric(x==1), superior=as.numeric(x==2))
ps <- numeric(3)
for (i in seq_along(ps)) {
  k <- c("inferior","central","superior")[i]; b <- svyby(reformulate(k),~g,des,svymean,covmat=TRUE)
  e <- svycontrast(b,c(1,-1)); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); q <- qt(1-.05/6,degf(des)); p <- 2*pt(-abs(est/se),degf(des)); ps[i] <- p
  for (j0 in 1:2) { near(coef(b)[j0],j$dist$rows[[j0]]$parts[[i]]$m); near(SE(b)[j0],j$dist$rows[[j0]]$parts[[i]]$se) }
  row <- j$dist$pairs[[i]]; near(est,row$m); near(se,row$se); near(est-q*se,row$lo); near(est+q*se,row$hi); near(p,row$p)
}
for (i in 1:3) near(p.adjust(ps,"holm")[i],j$dist$pairs[[i]]$pHolm)
des <- update(des, indicator=as.numeric(x==0))
for (type in c("eq","ep")) {
  z <- if(type=="eq") "y" else "indicator"; b <- svyby(reformulate(z),~g,des,svymean,covmat=TRUE); e <- svycontrast(b,c(1,-1)); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); df0 <- degf(des); o <- j[[type]]; delta <- o$margin
  near(est,o$estimate$m); near(se,o$estimate$se); near(df0,o$df); near(est-qt(.95,df0)*se,o$lo); near(est+qt(.95,df0)*se,o$hi)
  pl <- pt((est+delta)/se,df0,lower.tail=FALSE); pu <- pt((est-delta)/se,df0); near(pl,o$pL); near(pu,o$pU); near(max(pl,pu),o$pTOST)
}
# Oaxaca–Blinder: cálculo independiente sin tipificar x (invarianza de la descomposición agregada).
fa <- svyglm(y~x, subset(des,g=="A")); fb <- svyglm(y~x, subset(des,g=="B")); fp <- svyglm(y~x+I(g=="A"), des)
ma <- coef(svymean(~y+x,subset(des,g=="A"))); mb <- coef(svymean(~y+x,subset(des,g=="B")))
delta <- unname(ma["y"]-mb["y"]); C <- unname((ma["x"]-mb["x"])*coef(fp)["x"]); R <- delta-C
for (i in 1:3) near(c(delta,C,R)[i],j$ob$components[[i]]$m)
X <- model.matrix(fp); w <- weights(des); bread <- solve(crossprod(X,w*X)); A <- d$g=="A"; W <- ifelse(A,sum(w[A]),sum(w[!A])); sg <- ifelse(A,1,-1)
IFd <- sg*(d$y-ifelse(A,ma["y"],mb["y"]))/W
IFx <- sg*(d$x-ifelse(A,ma["x"],mb["x"]))/W
IFb <- (X%*%bread)[,2]*residuals(fp,type="response")
IFc <- coef(fp)["x"]*IFx+(ma["x"]-mb["x"])*IFb
dd <- update(des, iD=IFd, iC=IFc, iR=IFd-IFc)
VV <- vcov(svytotal(~iD+iC+iR,dd))
for (i in 1:3) for (k in 1:3) near(VV[i,k],j$ob$V[[i]][[k]])
df0 <- min(degf(subset(des,g=="A"))-length(coef(fa))+1,degf(subset(des,g=="B"))-length(coef(fb))+1,degf(des)-length(coef(fp))+1)
near(df0,j$ob$df)
for (i in 1:3) {se <- sqrt(VV[i,i]); est <- c(delta,C,R)[i]; q <- qt(.975,df0); near(se,j$ob$components[[i]]$se); near(est-q*se,j$ob$components[[i]]$lo); near(est+q*se,j$ob$components[[i]]$hi)}
