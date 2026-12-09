# Referencia R survey para tests/schwartz-dump.js: medias, EE y IC de perfiles (centrado y bruto), brechas por dominio, Holm, tramos y Wald de heterogeneidad.
suppressMessages({library(survey);library(jsonlite)})
options(survey.lonely.psu="fail")
d<-read.csv(file.path(dirname(sub("--file=","",grep("--file=",commandArgs(FALSE),value=TRUE))),"..","data","ess11_europa_pvq.csv"),stringsAsFactors=FALSE)
js<-fromJSON(commandArgs(TRUE)[1],simplifyVector=FALSE)
items<-c('ipcrtiv','impfree','impdiff','ipadvnt','ipgdtim','impfun','ipshabt','ipsuces','imprich','iprspot','impsafe','ipstrgv','ipfrule','ipbhprp','ipmodst','imptrad','iphlppl','iplylfr','ipeqopt','ipudrst','impenv')
defs<-list(c('ipcrtiv','impfree'),c('impdiff','ipadvnt'),c('ipgdtim','impfun'),c('ipshabt','ipsuces'),c('imprich','iprspot'),c('impsafe','ipstrgv'),c('ipfrule','ipbhprp'),c('ipmodst','imptrad'),c('iphlppl','iplylfr'),c('ipeqopt','ipudrst','impenv'))
high<-list(c(1,2,3),c(4,5),c(6,7,8),c(9,10))
R<-sapply(items,function(k)d[[paste0(k,"a")]]);R<-7-R
ok<-complete.cases(R)&apply(R,1,function(x)all(x%in%1:6))
mrat<-rowMeans(R)
sc<-function(cen){off<-if(cen)mrat else 0
 cbind(sapply(defs,function(g)rowMeans(R[,g,drop=FALSE])-off),sapply(high,function(h)rowMeans(R[,unlist(lapply(h,function(i)defs[[i]])),drop=FALSE])-off))}
d$cs<-paste(d$cntry,d$stratum);d$psuid<-d$psu
maxd<-0;cmp<-function(a,b,lab){x<-max(abs(a-b),na.rm=TRUE);if(x>1e-8)cat("DIF",lab,x,"\n");maxd<<-max(maxd,x)}
for(cn in c("ES","DE")){
 sel<-if(cn=="ALL")rep(TRUE,nrow(d)) else d$cntry==cn
 for(cen in c(TRUE,FALSE)){
  S<-sc(cen);dd<-d[sel,];S2<-S[sel,];ok2<-ok[sel]
  dsg<-svydesign(ids=~psuid,strata=~cs,weights=~anweight,data=dd,nest=TRUE)
  mm<-sapply(1:14,function(j){dd$v<-S2[,j];dsg2<-update(dsg,v=dd$v);dm<-subset(update(dsg,v=dd$v),ok2);m<-svymean(~v,dm);ci<-confint(m,df=degf(dsg));c(coef(m),SE(m),ci[1],ci[2])})
  jj<-js[[paste0(cn,"|",tolower(cen),"|profile")]];J<-t(sapply(jj[1:14],unlist))
  cmp(t(mm),J,paste(cn,cen,"profile"))
 }
 S<-sc(TRUE);dd<-d[sel,];S2<-S[sel,];ok2<-ok[sel]&!is.na(dd$gndr)&dd$gndr%in%1:2
 dsg<-svydesign(ids=~psuid,strata=~cs,weights=~anweight,data=dd,nest=TRUE)
 J<-js[[paste0(cn,"|sexage")]];df<-degf(dsg);cmp(df,J$df,paste(cn,"df"))
 K<-14;hol<-numeric(0);G<-matrix(NA,K,6)
 for(j in 1:K){dd$v<-S2[,j];ds<-update(dsg,v=dd$v)
  b<-svyby(~v,~I(gndr==2),subset(ds,ok2),svymean,covmat=TRUE);V<-vcov(b)
  # b filas: FALSE (hombres), TRUE (mujeres)
  g<-coef(b)[2]-coef(b)[1];se<-sqrt(V[1,1]+V[2,2]-2*V[1,2]);p<-2*pt(-abs(g/se),df)
  ci<-g+c(-1,1)*qt(1-.05/K/2,df)*se;G[j,]<-c(coef(b)[2],coef(b)[1],g,se,ci[1],p);G[j,]<-c(G[j,1:4],ci[1],p);hol<-c(hol,p)}
 oj<-t(sapply(J$overall,unlist));ph<-p.adjust(hol,"holm")
 cmp(G[,1],oj[,1],paste(cn,"f"));cmp(G[,2],oj[,2],paste(cn,"m"));cmp(G[,3],oj[,3],paste(cn,"gap"));cmp(G[,4],oj[,4],paste(cn,"se"));cmp(G[,5],oj[,5],paste(cn,"lo"));cmp(G[,6],oj[,7],paste(cn,"p"));cmp(ph,oj[,8],paste(cn,"holm"))
 # bandas y heterogeneidad (valor 7 = conformidad, indice 6)
 dd$v<-S2[,7];ds<-update(dsg,v=dd$v);dd$band<-cut(dd$agea,c(14,29,44,59,74,110),labels=FALSE)
 ds<-update(ds,band=dd$band);dm<-subset(ds,ok2&!is.na(dd$band))
 b<-svyby(~v,~band+I(gndr==2),dm,svymean,covmat=TRUE);V<-vcov(b);cf<-coef(b)
 # orden: band1 H, band2 H,... band5 H, band1 M...
 gaps<-cf[6:10]-cf[1:5];Vg<-sapply(1:5,function(i)sapply(1:5,function(k)V[i,k]+V[5+i,5+k]-V[i,5+k]-V[5+i,k]))
 bj<-t(sapply(J$bands,unlist));cmp(gaps,bj[,5],paste(cn,"bandgap"));cmp(sqrt(diag(Vg)),bj[,6],paste(cn,"bandse"))
 p<-2*pt(-abs(gaps/sqrt(diag(Vg))),df);cmp(p.adjust(p,"holm"),bj[,10],paste(cn,"bandholm"))
 C<-cbind(-1,diag(4));est<-C%*%gaps;W<-t(est)%*%solve(C%*%Vg%*%t(C))%*%est;Fs<-as.numeric(W)/4;pF<-pf(Fs,4,df,lower.tail=FALSE)
 cmp(Fs,J$hetero$stat,paste(cn,"hetF"));cmp(pF,J$hetero$p,paste(cn,"hetp"))
 cat(cn,"ok. F=",Fs,"p=",pF,"\n")
}
cat("max abs diff",maxd,"\n");if(maxd>1e-7)quit(status=1)
cat("Schwartz: referencia R survey coincide (perfiles, dominios por sexo y edad, Holm, Wald).\n")
