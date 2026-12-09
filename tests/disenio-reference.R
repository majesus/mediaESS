# Referencia independiente (R survey) de tests/disenio.test.js sobre los datos reales del ESS.
# Uso: node tests/disenio.test.js --dump /tmp/dis.json && Rscript tests/disenio-reference.R /tmp/dis.json
suppressMessages({library(survey); library(jsonlite)})
options(survey.lonely.psu="fail")
args <- commandArgs(trailingOnly=TRUE)
j <- fromJSON(args[1], simplifyVector=FALSE)
near <- function(x,y,tol=1e-7,what="") { x <- as.numeric(x); y <- as.numeric(y); if(length(x)!=1||length(y)!=1||is.na(x)||is.na(y)||!(abs(x-y)<tol*max(1,abs(y)))) stop(sprintf("%s: R %s != JS %s",what,format(x,digits=10),format(y,digits=10))) }
d0 <- read.csv("data/ess11_europa.csv", na.strings=c("","NA"), encoding="UTF-8")
for(nm in setdiff(names(j),"nested")){
  o <- j[[nm]]; d <- subset(d0, cntry %in% unlist(o$cs))
  des <- svydesign(ids=~psu, strata=~stratum, weights=~anweight, nest=TRUE, data=d); df <- degf(des)
  support <- function(ok){a<-d[which(ok),c("cntry","stratum","psu"),drop=FALSE];min(df,nrow(unique(a))-nrow(unique(a[,c("cntry","stratum")])))}
  near(df,o$chi$df,what=paste(nm,"degf"))
  # χ² de Rao–Scott (F de segundo orden)
  for(k in list(c("chi","sexo","fuma"),c("chi3","estudios","habitat"))){
    ct <- svychisq(as.formula(paste0("~",k[2],"+",k[3])),des,statistic="F")
    near(as.numeric(ct$statistic),o[[k[1]]]$F,what=paste(nm,k[1],"F")); near(ct$p.value,o[[k[1]]]$p,what=paste(nm,k[1],"p"))
    near(as.numeric(ct$parameter[1]),o[[k[1]]]$df1,what=paste(nm,k[1],"df1")); near(as.numeric(ct$parameter[2]),o[[k[1]]]$df2,what=paste(nm,k[1],"df2"))
    dfs<-support(!is.na(d[[k[2]]])&!is.na(d[[k[3]]])); near(pf(as.numeric(ct$statistic),as.numeric(ct$parameter[1]),as.numeric(ct$parameter[1])*dfs,lower.tail=FALSE),o[[k[1]]]$conservativeTest$p,what=paste(nm,k[1],"p sensibilidad"))
  }
  # Bondad de ajuste a proporciones iguales: F de Wald de H0: p_j = 1/k, gl = degf(des)
  m <- svymean(~factor(estudios), des, na.rm=TRUE); k <- length(coef(m)); b <- (coef(m)-1/k)[-k]; W <- as.numeric(t(b) %*% solve(vcov(m)[-k,-k]) %*% b)
  near(W/(k-1),o$gof$F,what=paste(nm,"gof F")); near(pf(W/(k-1),k-1,df,lower.tail=FALSE),o$gof$p,what=paste(nm,"gof p"))
  # Tercera variable: svyglm(y ~ z + x [+ x:z]) y F de Wald por término (gl de residuo del modelo)
  ctl <- function(key,f1,f0z,f0x,tx,tz,inter){
    vs <- all.vars(as.formula(f1)); dd <- des; des <- subset(dd, complete.cases(dd$variables[,vs]))   # misma muestra para todos los modelos
    ff <- svyglm(as.formula(f1),des); r <- o[[key]]
    near(as.numeric(regTermTest(ff,as.formula(paste0("~",tx)))$Ftest),r$xGivenZ$F,what=paste(nm,key,"x|z F"))
    near(as.numeric(regTermTest(svyglm(as.formula(f0x),des),as.formula(paste0("~",tx)))$Ftest),r$xAlone$F,what=paste(nm,key,"x F"))
    near(as.numeric(regTermTest(svyglm(as.formula(f0z),des),as.formula(paste0("~",tz)))$Ftest),r$z$F,what=paste(nm,key,"z F"))
    near(as.numeric(regTermTest(ff,as.formula(paste0("~",tx)))$p),r$xGivenZ$p,what=paste(nm,key,"x|z p"))
    if(inter){fi <- svyglm(as.formula(paste0(f1,"+",tx,":",tz)),des); near(as.numeric(regTermTest(fi,as.formula(paste0("~",tx,":",tz)))$Ftest),r$inter$F,what=paste(nm,key,"int F"))}
  }
  ctl("ctlA","stflife~factor(sexo)+factor(estudios)","stflife~factor(sexo)","stflife~factor(estudios)","factor(estudios)","factor(sexo)",TRUE)
  ctl("ctlB","stflife~ppltrst+edad","stflife~ppltrst","stflife~edad","edad","ppltrst",TRUE)
  ctl("ctlC","stflife~factor(sexo)+edad","stflife~factor(sexo)","stflife~edad","edad","factor(sexo)",FALSE)
  # Dos grupos: diferencia Mujer − Hombre, t con gl de diseño (equivale al F de Wald)
  by <- svyby(~stflife,~sexo,des,svymean,na.rm=TRUE,covmat=TRUE)
  cf <- svycontrast(by,c(Hombre=-1,Mujer=1)); diff <- as.numeric(coef(cf)); se <- as.numeric(SE(cf))
  near(diff,o$two$diff,what=paste(nm,"two diff")); near(se,o$two$se,what=paste(nm,"two se"))
  near(2*pt(-abs(diff/se),df),o$two$p,what=paste(nm,"two p"))
  q <- qt(.975,df); near(diff-q*se,o$two$ci[[1]],what=paste(nm,"two lo")); near(diff+q*se,o$two$ci[[2]],what=paste(nm,"two hi"))
  fit <- svyglm(stflife~factor(sexo),des); near(as.numeric(regTermTest(fit,~factor(sexo),df=df)$Ftest),o$two$F,what=paste(nm,"two F"))
  # k grupos: F de Wald, medias de dominio y η² ponderada
  fit <- svyglm(stflife~factor(estudios),des); rt <- regTermTest(fit,~factor(estudios),df=df)
  near(as.numeric(rt$Ftest),o$groups$F,what=paste(nm,"groups F")); near(as.numeric(rt$p),o$groups$p,what=paste(nm,"groups p"))
  by <- svyby(~stflife,~estudios,des,svymean,na.rm=TRUE,covmat=TRUE)
  for(r in o$groups$rows){i <- which(enc2utf8(as.character(by$estudios))==enc2utf8(r$label)); near(coef(by)[i],r$m,what=paste(nm,"mean",r$label)); near(SE(by)[i],r$se,what=paste(nm,"se",r$label))}
  ok <- !is.na(d$stflife)&!is.na(d$estudios); w <- d$anweight[ok]; y <- d$stflife[ok]; g <- d$estudios[ok]; gm <- weighted.mean(y,w)
  mg <- tapply(w*y,g,sum)/tapply(w,g,sum); eta2 <- sum(tapply(w,g,sum)*(mg-gm)^2)/sum(w*(y-gm)^2)
  near(eta2,o$groups$eta2,what=paste(nm,"eta2"))
  # Dos factores: F de Wald por término (regTermTest, gl de residuo del modelo) y η² parcial ponderada
  d$e <- factor(d$estudios); d$s <- factor(d$sexo)
  des3 <- subset(svydesign(ids=~psu, strata=~stratum, weights=~anweight, nest=TRUE, data=d), !is.na(stflife)&!is.na(e)&!is.na(s))   # misma muestra para todos los modelos
  fa <- svyglm(stflife~e,des3); fb <- svyglm(stflife~s,des3); fab <- svyglm(stflife~e+s,des3); fi <- svyglm(stflife~e*s,des3)
  tt <- function(m,f) regTermTest(m,f)
  near(as.numeric(tt(fa,~e)$Ftest),o$anova2$aAlone$F,what=paste(nm,"aAlone F")); near(as.numeric(tt(fb,~s)$Ftest),o$anova2$bAlone$F,what=paste(nm,"bAlone F"))
  near(as.numeric(tt(fab,~s)$Ftest),o$anova2$bGivenA$F,what=paste(nm,"bGivenA F")); near(as.numeric(tt(fab,~s)$p),o$anova2$bGivenA$p,what=paste(nm,"bGivenA p"))
  near(as.numeric(tt(fab,~e)$Ftest),o$anova2$aGivenB$F,what=paste(nm,"aGivenB F")); near(as.numeric(tt(fab,~s)$ddf),o$anova2$bGivenA$df,what=paste(nm,"bGivenA df"))
  near(as.numeric(tt(fi,~e:s)$Ftest),o$anova2$inter$F,what=paste(nm,"inter F")); near(as.numeric(tt(fi,~e:s)$p),o$anova2$inter$p,what=paste(nm,"inter p"))
  near((deviance(fa)-deviance(fab))/deviance(fa),o$anova2$eta2B,what=paste(nm,"eta2B")); near((deviance(fb)-deviance(fab))/deviance(fb),o$anova2$eta2A,what=paste(nm,"eta2A"))
  near(1-deviance(fi)/deviance(svyglm(stflife~1,des3)),o$anova2$r2,what=paste(nm,"r2"))
  cl <- svyby(~stflife,~e+s,des3,svymean,na.rm=TRUE,covmat=TRUE)
  for(q in o$anova2$cells){i <- which(enc2utf8(as.character(cl$e))==enc2utf8(q$a)&cl$s==q$b); near(coef(cl)[i],q$m,what=paste(nm,"cell",q$a,q$b)); near(coef(cl)[i]-qt(.975,df)*SE(cl)[i],q$lo,what=paste(nm,"cell lo",q$a,q$b))}
  if(!is.null(o$anova2c)){d$cc <- factor(d$cntry); des4 <- subset(svydesign(ids=~psu, strata=~stratum, weights=~anweight, nest=TRUE, data=d), !is.na(stflife)&!is.na(cc)&!is.na(s))
    f4 <- svyglm(stflife~cc+s,des4); near(as.numeric(regTermTest(f4,~s)$Ftest),o$anova2c$bGivenA$F,what="cntry×sexo bGivenA"); near(as.numeric(regTermTest(f4,~cc)$Ftest),o$anova2c$aGivenB$F,what="cntry×sexo aGivenB")}
  # Correlación ponderada
  e <- d$edad; p <- d$ppltrst; okc <- !is.na(e)&!is.na(p)
  des2 <- update(des, e2=ifelse(okc,edad^2,NA), p2=ifelse(okc,ppltrst^2,NA), ep=ifelse(okc,edad*ppltrst,NA), ed=ifelse(okc,edad,NA), pp=ifelse(okc,ppltrst,NA))
  m <- svymean(~ed+pp+e2+p2+ep,des2,na.rm=TRUE); cr <- svycontrast(m,quote((ep-ed*pp)/sqrt((e2-ed^2)*(p2-pp^2))))
  near(as.numeric(coef(cr)),o$cor$r,what=paste(nm,"cor r")); near(as.numeric(SE(cr)),o$cor$se,what=paste(nm,"cor se"))
  dfs<-support(okc);rho<-as.numeric(coef(cr));see<-as.numeric(SE(cr));q<-qt(.975,dfs)*see/(1-rho^2);near(dfs,o$cor$sensitivity$df,what="gl correlación soporte");near(tanh(atanh(rho)-q),o$cor$sensitivity$lo,what="IC correlación soporte");tz<-atanh(rho)*(1-rho^2)/see;near(2*pt(-abs(tz),dfs),o$cor$sensitivity$p,what="p correlación soporte");near(2*pt(-abs(tz),df),o$cor$p,what=paste(nm,"cor p (z de Fisher)"))
  # Proporción frente a p0 = 0,25: IC logit (svyciprop) y t de Wald en escala logit con gl de diseño
  d2 <- update(des, ind=ifelse(is.na(fuma),NA,as.numeric(fuma=="S\u00ed")))
  mp <- svymean(~ind,d2,na.rm=TRUE); pe <- as.numeric(coef(mp)); sp <- as.numeric(SE(mp))
  near(pe,o$bin$est,what=paste(nm,"bin est")); near(sp,o$bin$se,what=paste(nm,"bin se"))
  tl <- (qlogis(pe)-qlogis(.25))*pe*(1-pe)/sp; near(2*pt(-abs(tl),df),o$bin$p,what=paste(nm,"bin p (logit)"))
  ci <- svyciprop(~ind,d2,method="logit",na.rm=TRUE); cc <- as.numeric(confint(ci))
  near(cc[1],o$bin$ci[[1]],what=paste(nm,"bin lo")); near(cc[2],o$bin$ci[[2]],what=paste(nm,"bin hi"))
  dfs<-support(!is.na(d$fuma));q<-qt(.975,dfs)*sp/(pe*(1-pe));near(dfs,o$bin$sensitivity$df,what="gl proporción soporte");near(plogis(qlogis(pe)-q),o$bin$sensitivity$lo,what="IC proporción soporte");near(2*pt(-abs(tl),dfs),o$bin$sensitivity$p,what="p proporción soporte")
}
if(!is.null(j$nested)){
  a <- do.call(rbind,lapply(j$nested$data,as.data.frame)); des <- svydesign(ids=~psu,strata=~interaction(cntry,stratum,drop=TRUE),weights=~w,nest=TRUE,data=a); fit <- svyglm(y~x,des)
  near(fit$df.residual,j$nested$df,what="gl regresión estratos repetidos")
  for(i in 1:2)for(k in 1:2)near(vcov(fit)[i,k],j$nested$V[[i]][[k]],what="covarianza regresión estratos repetidos")
}
cat("Referencia R survey: χ² de Rao–Scott, t, F de Wald (1 y 2 factores), bondad de ajuste, tercera variable, correlación y proporción con diseño coinciden.\n")
