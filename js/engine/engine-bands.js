
"use strict";
// 1.16.0 — Deep zoom, parte A: perturbazione per Mandelbrot d=2 con rebasing.
// 1.16.5 — parte B: perturbazione anche per Julia d=2, derivata scalata per il DE, test privi di quadrati (nessun underflow sotto ~1e-154).
// Convenzione: per un job con J.orb, x0,y0,s sono OFFSET dal centro di riferimento C0 (non coordinate assolute).
//  Mandelbrot: il pixel (i,j) ha c = C0 + (x0+i*s, y0-j*s); z0 = 0; orbita Z_k (Z_0=0) del centro.
//  Julia (J.fam===1): il pixel ha z0 = C0 + (x0+i*s, y0-j*s) e c fisso (alta precisione, solo nell'orbita); dc = 0.
//   Orbita A = Z_k del centro (Z_0 = C0) con quel c; orbita B (J.orbB) = orbita di 0 con lo stesso c (Z_0 = 0): e' il bersaglio del rebasing.
// Le orbite arrivano da fuori (messaggio 'orbit', copia strutturata): zr, zi = Float64Array.
var ORBITS={}, ORBK=[];
function setOrbit(key,zr,zi,n){
  if(ORBITS[key])return;
  ORBITS[key]={zr:zr,zi:zi,n:n};ORBK.push(key);
  while(ORBK.length>10){delete ORBITS[ORBK.shift()];}
}
// norma euclidea senza quadrati che vanno in underflow/overflow (a,b qualsiasi double finiti)
function nrm2(a,b){a=a<0?-a:a;b=b<0?-b:b;if(a<b){var t=a;a=b;b=t;}if(a===0)return 0;var q=b/a;return a*Math.sqrt(1+q*q);}
function computePert(J){
  var jul=(J.fam===1), O=ORBITS[J.orb], OB=jul?ORBITS[J.orbB]:O;
  if(!O||O.n<2||!OB||OB.n<2){ // orbita assente: ripiego FP64 con coordinate assolute (centro di vista passato nel job; non dovrebbe accadere)
    var J2={};for(var q in J)J2[q]=J[q];J2.orb=null;J2.x0=J.x0+(J.cx0||0);J2.y0=J.y0+(J.cy0||0);return computeBand(J2);
  }
  var W=J.W, r0=J.r0, r1=J.r1, n=(r1-r0)*W;
  var mu=new Float32Array(n), de=new Float32Array(n), tp=new Float32Array(n), tx=new Float32Array(n), kind=new Uint8Array(n), ph=new Float32Array(n);
  var phm=(J.phm|0), phs=(J.phs>0?J.phs:5), TWOPI=2*Math.PI;
  var maxIt=J.maxIt, s=J.s, x0=J.x0, y0=J.y0, R2=1e6, lnR=Math.log(1000), PR=J.pr;
  var ZR,ZI,L, ZRA=O.zr, ZIA=O.zi, LA=O.n, ZRB=OB.zr, ZIB=OB.zi, LB=OB.n, k=0;
  for(var j=r0;j<r1;j++){
    var dcy=y0-j*s;
    for(var i=0;i<W;i++,k++){
      var dcx=x0+i*s;
      var dx,dy,m=0,zx,zy,ddx,ddy,cdx,cdy,r2=0,prevx=0,prevy=0;
      ZR=ZRA;ZI=ZIA;L=LA;
      if(jul){dx=dcx;dy=dcy;cdx=0;cdy=0;zx=ZR[0]+dx;zy=ZI[0]+dy;ddx=s;ddy=0;} // z0 = Z_0 + dz0; derivata scalata E = s*dz/dz0, E_0 = s
      else {dx=0;dy=0;cdx=dcx;cdy=dcy;zx=0;zy=0;ddx=0;ddy=0;}                 // z0 = 0 = Z_0; E = s*dz/dc, E_0 = 0
      var mtp=1e30,mtx=1e30,it=0,esc=false,per=8,pc=0,sZx=0,sZy=0,sdx=0,sdy=0,hitD=1e30,shr=0;
      var pSum=0,pCnt=0,pLast=0,pSS=0,pSC=0;
      for(it=0;it<maxIt;it++){
        if(m+1>=L){ // l'orbita di riferimento e' finita: rebasing sul valore completo z = Z + dz (Julia: sull'orbita B di 0)
          if(jul){dx=zx;dy=zy;ZR=ZRB;ZI=ZIB;L=LB;}
          else {dx+=ZR[m];dy+=ZI[m];}
          m=0;
        }
        var Zr=ZR[m], Zi=ZI[m];
        // derivata SCALATA col passo del pixel: E = s*d z/d(param). Mandelbrot: E' = 2 z E + s; Julia: E' = 2 z E. z = valore completo dell'iterazione precedente.
        // Cosi' E resta O(1) per i punti vicini al bordo anche con span 1e-250 (la derivata non scalata supererebbe 1e308) e il DE in pixel e' 2|z|ln|z|/|E|.
        var nddx=2*(zx*ddx-zy*ddy)+(jul?0:s), nddy=2*(zx*ddy+zy*ddx);
        ddx=nddx;ddy=nddy;
        // dz_{n+1} = 2 Z_n dz_n + dz_n^2 + dc   (Julia: dc = 0)
        var ndx=2*(Zr*dx-Zi*dy)+dx*dx-dy*dy+cdx, ndy=2*(Zr*dy+Zi*dx)+2*dx*dy+cdy;
        m++; prevx=zx; prevy=zy;
        dx=ndx; dy=ndy;
        zx=ZR[m]+dx; zy=ZI[m]+dy; // z completo = Z_{m} + dz
        r2=zx*zx+zy*zy;
        // rebasing: |Z+dz| < |dz|. Con |dz| < ~1e-140 i quadrati vanno in underflow: confronto in norma 1 (stesso criterio a meno di un fattore <= sqrt 2)
        var dn=dx*dx+dy*dy;
        if(dn>1e-280?(r2<dn):(Math.abs(zx)+Math.abs(zy)<Math.abs(dx)+Math.abs(dy))){dx=zx;dy=zy;m=0;if(jul){ZR=ZRB;ZI=ZIB;L=LB;}}
        var az=Math.sqrt(r2); if(az<mtp)mtp=az;
        var m2=Math.min(Math.abs(zx),Math.abs(zy)); if(m2<mtx)mtx=m2;
        if(phm>=2&&it>=2&&az>0){
          if(phm===2){pLast=0.5+0.5*Math.sin(phs*Math.atan2(zy,zx));pSum+=pLast;pCnt++;}
          else{pSC+=zx/az;pSS+=zy/az;pCnt++;}
        }
        if(r2>R2){esc=true;break;}
        // ciclo attrattivo: differenza dei valori completi calcolata come (dZ)+(ddz), cosi' non si perde il termine piccolo.
        // Mandelbrot: la tolleranza e' anche RELATIVA a |dz|: a zoom profondo tutta la dinamica locale di un minibrot sta entro ~1/D (D = moltiplicatore del periodo) da Z, quindi una soglia assoluta la scambierebbe per periodica.
        // Un'orbita che indugia vicino a un ciclo repulsivo e' «vicina» a lungo senza essere periodica: si accetta il ciclo solo dopo 3 ritorni consecutivi con differenza che si riduce (attrattivo).
        // Julia: la sola condizione di 3 ritorni con differenza decrescente (un ciclo repulsivo la fa crescere): la clausola relativa non e' applicabile (l'orbita nel bacino converge al ciclo insieme al riferimento).
        // 1.16.5: nessun quadrato (dd = ex*ex+ey*ey andava in underflow a 0 sotto ~1e-154 e dichiarava periodici tutti i pixel): norma scalata nrm2, calcolata solo se entrambe le componenti sono gia' piccole.
        var ex=(ZR[m]-sZx)+(dx-sdx), ey=(ZI[m]-sZy)+(dy-sdy);
        if((ex<1e-12&&ex>-1e-12)&&(ey<1e-12&&ey>-1e-12)){
          var en=nrm2(ex,ey);
          if(en<1e-12&&(jul||en<=1e-9*nrm2(dx,dy))){if(en<=hitD*0.9995){if(++shr>=3)break;}else shr=0;hitD=en;}
        }
        if(++pc===per){pc=0;per*=2;sZx=ZR[m];sZy=ZI[m];sdx=dx;sdy=dy;hitD=1e30;shr=0;}
      }
      tp[k]=mtp; tx[k]=mtx;
      if(PR){var o1=k*6;PR[o1]=esc?it+1:maxIt;PR[o1+1]=zx;PR[o1+2]=zy;PR[o1+3]=0;PR[o1+4]=0;PR[o1+5]=-1;}
      if(esc){
        var lz=0.5*Math.log(Math.max(r2,1e-30)), mm=it+1-Math.log(lz/lnR)/Math.log(2); if(mm<0)mm=0;
        mu[k]=mm; kind[k]=0; if(PR)PR[k*6+3]=mm;
        if(phm===1){var th=Math.atan2(zy,zx); if(th<0)th+=TWOPI; var fu=Math.fround(th/TWOPI); ph[k]=(fu>=1||!(fu>=0))?0:fu;}
        else if(phm===2){
          var A;
          if(pCnt<1)A=0.5;
          else {var An=pSum/pCnt, ff=mm-it; if(!(ff>0))ff=0; else if(ff>1)ff=1; A=(pCnt>1)?ff*An+(1-ff)*((pSum-pLast)/(pCnt-1)):An;}
          ph[k]=(A>=0&&A<=1)?A:0.5;
        } else if(phm===3){var tm=(pCnt>0)?Math.atan2(pSS,pSC):0; if(tm<0)tm+=TWOPI; var fm=Math.fround(tm/TWOPI); ph[k]=(fm>=1||!(fm>=0))?0:fm;}
        // DE in pixel = 2|z| ln|z| / |E| (E scalata: vedi sopra). Guardie: |E| nulla/non finita o risultato oltre il range Float32 -> 1e9 (come nel percorso FP64).
        var dm=nrm2(ddx,ddy); var dv1=(dm>0&&isFinite(dm))?(2*Math.sqrt(r2)*lz/dm):1e9; if(!(dv1<3e38))dv1=1e9; de[k]=dv1; if(PR)PR[k*6+4]=dv1;
      } else {mu[k]=0;de[k]=0;kind[k]=1;}
    }
  }
  return {mu:mu,de:de,tp:tp,tx:tx,kind:kind,ph:ph};
}
// valutatore puntuale in perturbazione: (dcx,dcy) = offset del punto da C0 (stessa orbita del job): Mandelbrot = offset di c, Julia = offset di z0.
// 1.16.5: orbB (orbita di 0, solo Julia) e sp (passo del pixel per la derivata scalata; il DE restituito e' comunque in unita' del piano). P.fam===1 -> Julia.
function evalPointDeep(P,orb,dcx,dcy,maxIt,orbB,sp){
  var J={};for(var q in P)J[q]=P[q];
  var sc=(sp>0&&isFinite(sp))?sp:1;
  J.fam=(P.fam===1)?1:0;J.d=2;J.orb=orb;J.orbB=orbB;J.W=1;J.H=1;J.r0=0;J.r1=1;J.x0=dcx;J.y0=dcy;J.s=sc;J.maxIt=maxIt|0;
  var pr=new Float64Array(6);J.pr=pr;
  var B=computeBand(J),zx=pr[1],zy=pr[2],dpx=pr[4];
  return {kind:B.kind[0],n:pr[0],mu:pr[3],zx:zx,zy:zy,mod:Math.sqrt(zx*zx+zy*zy),arg:Math.atan2(zy,zx),de:(dpx===1e9||dpx===0||dpx===-1)?dpx:dpx*sc,root:pr[5],ph:B.ph[0]};
}
function computeBand(J){
  if(J.orb&&(J.fam===0||J.fam===1)&&(J.d|0)===2&&!J.pt)return computePert(J); // 1.16.0: Mandelbrot d=2; 1.16.5: anche Julia d=2 (con orbita di riferimento -> perturbazione)
  var W=J.W, r0=J.r0, r1=J.r1, n=(r1-r0)*W;
  var mu=new Float32Array(n), de=new Float32Array(n), tp=new Float32Array(n), tx=new Float32Array(n), kind=new Uint8Array(n);
  // 1.10.0: ph = fonte di fase per pixel (Float32, in [0,1]); 0 per i punti interni e quando la fonte e' 'Iterazioni'.
  // Per J.phm: 0 = nessuna (ph resta 0), 1 = fase finale, 2 = stripe average, 3 = fase media. Convenzione: u = theta/(2*pi) in [0,1), theta in [0,2*pi).
  var ph=new Float32Array(n), phm=(J.phm|0), phs=(J.phs>0?J.phs:5), TWOPI=2*Math.PI;
  var fam=J.fam, maxIt=J.maxIt, s=J.s, x0=J.x0, y0=J.y0, d=J.d|0, cr=J.cr, ci=J.ci;
  var R2=1e6, lnR=Math.log(1000), lnd=Math.log(d>1?d:2); // bailout R=1000 (R2=1e6): invariato per tutte le fonti, e gia' >= 100 come richiesto dai modi di fase
  var k=0, PR=J.pr, PT=J.pt; // 1.9.0: PR = uscita opzionale per punto (n,zx,zy,mu,de,root), PT = override [z0x,z0y,cx,cy]; assenti = comportamento invariato
  if(fam<=4||fam===8||fam===9||fam===10||fam===11){
    for(var j=r0;j<r1;j++){
      var py=y0-j*s;
      for(var i=0;i<W;i++,k++){
        var px=x0+i*s;
        var zx,zy,c1,c2,dx,dy;
        var isJul=(fam===1||fam===4||((fam===2||fam===8||fam===9||fam===10||fam===11)&&J.jul));
        if(isJul){zx=px;zy=py;c1=cr;c2=ci;dx=1;dy=0;} else {c1=px;c2=py;dx=0;dy=0; if(fam===11){zx=Math.PI/2;zy=0;} else {zx=0;zy=0;}}
        if(fam===2&&!J.jul){c2=-py;}
        if(PT){zx=PT[0];zy=PT[1];c1=PT[2];c2=PT[3];}
        var pzx=0,pzy=0,pdx=0,pdy=0;
        var mtp=1e30,mtx=1e30,it=0,esc=false,szx=zx,szy=zy,per=8,pc=0,r2=zx*zx+zy*zy;
        var prevx=zx,prevy=zy;
        var pSum=0,pCnt=0,pLast=0,pSS=0,pSC=0; // 1.10.0: accumulatori di fase (usati solo se phm>=2)
        for(it=0;it<maxIt;it++){
          var nx,ny;
          if(fam<=1){
            if(d===2){
              var ndx=2*(zx*dx-zy*dy), ndy=2*(zx*dy+zy*dx);
              if(fam===0)ndx+=1;
              dx=ndx;dy=ndy;
              nx=zx*zx-zy*zy+c1; ny=2*zx*zy+c2;
            } else {
              var ax=1,ay=0;
              for(var q=1;q<d;q++){var t=ax*zx-ay*zy; ay=ax*zy+ay*zx; ax=t;}
              var ndx2=d*(ax*dx-ay*dy), ndy2=d*(ax*dy+ay*dx);
              if(fam===0)ndx2+=1;
              dx=ndx2;dy=ndy2;
              nx=ax*zx-ay*zy+c1; ny=ax*zy+ay*zx+c2;
            }
          } else if(fam===2){
            var vv=J.v|0, xx=zx*zx-zy*zy, yy=2*zx*zy;
            if(vv===0){var ax2=Math.abs(zx),ay2=Math.abs(zy);xx=ax2*ax2-ay2*ay2;yy=2*ax2*ay2;}
            else if(vv===1){xx=Math.abs(xx);}
            else if(vv===2){yy=-2*Math.abs(zx)*zy;}
            else if(vv===3){yy=-2*zx*Math.abs(zy);}
            else {yy=2*Math.abs(zx)*zy;}
            nx=xx+c1; ny=yy+c2;
          } else if(fam===8){
            var tr=zx*zx-zy*zy+c1-1, ti=2*zx*zy+c2, mbr=2*zx+c1-2, mbi=2*zy+c2, mdn=mbr*mbr+mbi*mbi;
            if(mdn<1e-30){nx=1e4;ny=0;} else {
              var qx=(tr*mbr+ti*mbi)/mdn, qy=(ti*mbr-tr*mbi)/mdn;
              // derivata analitica di w = (z²+c-1)/(2z+c-2), poi z ← w²
              var dnr,dni,ddr,ddi;
              if(J.jul){ // Julia: ∂/∂z₀, dc=0
                dnr=2*(zx*dx-zy*dy); dni=2*(zx*dy+zy*dx);
                ddr=2*dx; ddi=2*dy;
              } else { // Mandelbrot: ∂/∂c
                dnr=2*(zx*dx-zy*dy)+1; dni=2*(zx*dy+zy*dx);
                ddr=2*dx+1; ddi=2*dy;
              }
              var nr2=dnr*mbr-dni*mbi - (tr*ddr-ti*ddi);
              var ni2=dnr*mbi+dni*mbr - (tr*ddi+ti*ddr);
              var d2r=mbr*mbr-mbi*mbi, d2i=2*mbr*mbi, invn=1/(mdn*mdn);
              var dwr=(nr2*d2r+ni2*d2i)*invn, dwi=(ni2*d2r-nr2*d2i)*invn;
              var ndx=2*(qx*dwr-qy*dwi), ndy=2*(qx*dwi+qy*dwr);
              if(isFinite(ndx+ndy)){dx=ndx;dy=ndy;}
              nx=qx*qx-qy*qy; ny=2*qx*qy;
            }
          } else if(fam===9){
            // Magnet II: z ← [ (z³ + 3(c−1)z + (c−1)(c−2)) / (3z² + 3(c−2)z + (c−1)(c−2) + 1) ]²
            // de:false → non aggiorniamo dx,dy
            var cm1r=c1-1,cm1i=c2, cm2r=c1-2,cm2i=c2;
            var p1r=cm1r*cm2r-cm1i*cm2i, p1i=cm1r*cm2i+cm1i*cm2r;
            var z2r=zx*zx-zy*zy, z2i=2*zx*zy;
            var z3r=z2r*zx-z2i*zy, z3i=z2r*zy+z2i*zx;
            var t3r=3*(cm1r*zx-cm1i*zy), t3i=3*(cm1r*zy+cm1i*zx);
            var nr=z3r+t3r+p1r, ni=z3i+t3i+p1i;
            var tb_r=3*(cm2r*zx-cm2i*zy), tb_i=3*(cm2r*zy+cm2i*zx);
            var dr=3*z2r+tb_r+p1r+1, di=3*z2i+tb_i+p1i;
            var mdn=dr*dr+di*di;
            if(mdn<1e-30){nx=1e4;ny=0;} else {
              var inv=1/mdn, wr=(nr*dr+ni*di)*inv, wi=(ni*dr-nr*di)*inv;
              nx=wr*wr-wi*wi; ny=2*wr*wi;
            }
          } else if(fam===10){
            // Esponenziale: z ← c · exp(z) ; DE: Julia dz' = z_new·dz ; param dz' = exp(z) + z_new·dz
            var ez=Math.exp(Math.max(-40,Math.min(40,zx)));
            var ex=ez*Math.cos(zy), ey=ez*Math.sin(zy);
            nx=c1*ex-c2*ey; ny=c1*ey+c2*ex;
            if(J.jul){
              var ndx=nx*dx-ny*dy, ndy=nx*dy+ny*dx;
              if(isFinite(ndx+ndy)){dx=ndx;dy=ndy;}
            } else {
              var ndx=ex+(nx*dx-ny*dy), ndy=ey+(nx*dy+ny*dx);
              if(isFinite(ndx+ndy)){dx=ndx;dy=ndy;}
            }
          } else if(fam===11){
            // Seno: z ← c · sin(z) ; sin(x+iy)=sinx coshy + i cosx sinhy
            // DE Julia: dz' = c·cos(z)·dz ; param: sin(z) + c·cos(z)·dz
            var ay=Math.min(20,Math.abs(zy)), shy=Math.sinh(ay)*(zy>=0?1:-1), chy=Math.cosh(ay);
            var sx=Math.sin(zx)*chy, sy=Math.cos(zx)*shy;
            nx=c1*sx-c2*sy; ny=c1*sy+c2*sx;
            var cx_=Math.cos(zx)*chy, cy_=-Math.sin(zx)*shy; // cos(z)
            var ccr=c1*cx_-c2*cy_, cci=c1*cy_+c2*cx_; // c·cos
            if(J.jul){
              var ndx=ccr*dx-cci*dy, ndy=ccr*dy+cci*dx;
              if(isFinite(ndx+ndy)){dx=ndx;dy=ndy;}
            } else {
              var ndx=sx+(ccr*dx-cci*dy), ndy=sy+(ccr*dy+cci*dx);
              if(isFinite(ndx+ndy)){dx=ndx;dy=ndy;}
            }
          } else if(fam===3){
            var bx=zx, by=-zy, ex=1, ey=0;
            for(var q2=0;q2<d;q2++){var t2=ex*bx-ey*by; ey=ex*by+ey*bx; ex=t2;}
            nx=ex+c1; ny=ey+c2;
          } else {
            // Phoenix: z ← z² + p + q·z_prev ; dz ← 2z·dz + q·dz_prev
            var ndx=2*(zx*dx-zy*dy)+(J.qr*pdx-J.qi*pdy);
            var ndy=2*(zx*dy+zy*dx)+(J.qr*pdy+J.qi*pdx);
            nx=zx*zx-zy*zy+c1+J.qr*pzx-J.qi*pzy;
            ny=2*zx*zy+c2+J.qr*pzy+J.qi*pzx;
            pzx=zx;pzy=zy;pdx=dx;pdy=dy;
            dx=ndx;dy=ndy;
          }
          prevx=zx;prevy=zy;
          zx=nx;zy=ny;
          r2=zx*zx+zy*zy;
          var az=Math.sqrt(r2); if(az<mtp)mtp=az;
          var m2=Math.min(Math.abs(zx),Math.abs(zy)); if(m2<mtx)mtx=m2;
          if(phm>=2&&it>=2&&az>0){ // 1.10.0: si saltano z1 e z2 (it=0,1); l'ultimo z_n, quello della fuga, e' incluso
            if(phm===2){pLast=0.5+0.5*Math.sin(phs*Math.atan2(zy,zx));pSum+=pLast;pCnt++;}
            else{pSC+=zx/az;pSS+=zy/az;pCnt++;} // media circolare: somma dei versori, senza trigonometria
          }
          if(fam===10){if(zx>50){esc=true;break;}}
          else if(fam===11){if(Math.abs(zy)>50){esc=true;break;}}
          else if(r2>R2){esc=true;break;}
          if(fam!==4&&fam!==10&&fam!==11){
            var ddx=zx-szx, ddy=zy-szy;
            if(ddx*ddx+ddy*ddy<1e-24){break;}
            if(++pc===per){pc=0;per*=2;szx=zx;szy=zy;}
          }
        }
        tp[k]=mtp; tx[k]=mtx;
        if(PR){var o1=k*6;PR[o1]=esc?it+1:maxIt;PR[o1+1]=zx;PR[o1+2]=zy;PR[o1+3]=0;PR[o1+4]=0;PR[o1+5]=-1;}
        if(esc){
          var m, lz=0.5*Math.log(Math.max(r2,1e-30));
          if(fam===10||fam===11){
            // mu continuo da overshoot sulla soglia (evita banding; nessun log-log)
            if(fam===10){
              m=(zx>prevx)?(it+(50-prevx)/(zx-prevx)):it;
            } else {
              var aim=Math.abs(zy),paim=Math.abs(prevy);
              m=(aim>paim)?(it+(50-paim)/(aim-paim)):it;
            }
            if(m<0)m=0; if(m>it+1)m=it+1;
          } else {
            var dd=(fam===2||fam===3||fam===4||fam===8)?2:d;
            m=it+1-Math.log(lz/lnR)/Math.log(dd);
            if(m<0)m=0;
          }
          mu[k]=m; kind[k]=0; if(PR)PR[k*6+3]=m;
          if(phm===1){ // fase finale: theta = atan2(Im z_n, Re z_n) all'istante di fuga, mappato in [0,1)
            var th=Math.atan2(zy,zx); if(th<0)th+=TWOPI; var fu=Math.fround(th/TWOPI); ph[k]=(fu>=1||!(fu>=0))?0:fu;
          } else if(phm===2){
            // stripe average (Harkonen). A_n = media di a_j (j=3..n); A_(n-1) = (somma - a_n)/(conteggio - 1).
            // Interpolazione: ph = f*A_n + (1-f)*A_(n-1), con f = clamp(m-it, 0, 1) = 1 - log_d(ln|z_n| / ln R)  (parte frazionaria dell'iterazione liscia).
            // f=1 (|z_n|=R) da A_n; f=0 (|z_n|=R^d) da A_(n-1): e' lo stesso valore del punto che esce un'iterazione dopo -> nessuna banda.
            var A;
            if(pCnt<1)A=0.5; // fuga troppo precoce: media neutra
            else {
              var An=pSum/pCnt, ff=m-it; if(!(ff>0))ff=0; else if(ff>1)ff=1;
              A=(pCnt>1)?ff*An+(1-ff)*((pSum-pLast)/(pCnt-1)):An;
            }
            ph[k]=(A>=0&&A<=1)?A:0.5;
          } else if(phm===3){
            // fase media (sperimentale): media circolare atan2(sum sin, sum cos) degli angoli theta_k, k>=3
            var tm=(pCnt>0)?Math.atan2(pSS,pSC):0; if(tm<0)tm+=TWOPI; var fm=Math.fround(tm/TWOPI); ph[k]=(fm>=1||!(fm>=0))?0:fm;
          }
          if(fam<=1||fam===4||fam===8||fam===10||fam===11){var dm=Math.sqrt(dx*dx+dy*dy); var dv1=(dm>0&&isFinite(dm))?(2*Math.sqrt(r2)*lz/dm)/s:1e9;de[k]=dv1;if(PR)PR[k*6+4]=dv1;} else {de[k]=-1;if(PR)PR[k*6+4]=-1;}
        } else {mu[k]=0;de[k]=0;kind[k]=1;}
      }
    }
  } else {
    var co=J.co, nc=co?co.length/2:0, rt=J.roots, nr=rt?rt.length/2:0;
    var ar=J.ar, ai=J.ai, tol=(J.tol>0&&J.tol<1)?J.tol:1e-12, nova=(fam===6), trans=(J.trans===undefined?-1:J.trans|0), a0=J.a0||0, a1=J.a1||0;
    var Rmax=(J.Rmax>0)?J.Rmax:1e6, dmin=(J.dmin>0)?J.dmin:1e-14, ddmin=(J.ddmin>0)?J.ddmin:1e-30, rootTol=Math.max(1e-6,16*tol), DIVK=254, SINGK=253;
    for(var j2=r0;j2<r1;j2++){
      var py2=y0-j2*s;
      for(var i2=0;i2<W;i2++,k++){
        var px2=x0+i2*s, zx2, zy2, cx=0, cy=0;
        if(nova){zx2=1;zy2=0;cx=px2;cy=py2;} else {zx2=px2;zy2=py2;}
        if(PT){zx2=PT[0];zy2=PT[1];cx=PT[2];cy=PT[3];}
        var prev=1e30, it2=0, conv=false, mtp2=1e30, mtx2=1e30, lastd=0, exitk=1;
        for(it2=0;it2<maxIt;it2++){
          var nzx, nzy, dlt, den;
          if(!nova && trans>=0){ // 1.14.9: Nova esegue sempre il ramo polinomiale con + cx, + cy
            // funzioni trascendenti: passo di Newton in forma chiusa o f/f'
            var xr=zx2, xi=zy2, fr, fi, dfr, dfi;
            if(trans===0){ // sin: z - tan z
              // tan stabile: sin/cos con formula per |Im| grande
              var e2y=Math.exp(-2*Math.abs(xi)), t=Math.tan(xr), denT=1+e2y*e2y-2*e2y*Math.cos(2*xr); // approx
              // usa formula: tan(z) = sin(2x)/(cosh(2y)+cos(2x)) + i sinh(2y)/(cosh(2y)+cos(2x))
              var s2x=Math.sin(2*xr), c2x=Math.cos(2*xr), sh2y=Math.sinh(2*Math.min(20,Math.abs(xi)))*(xi>=0?1:-1), ch2y=Math.cosh(2*Math.min(20,Math.abs(xi)));
              var dd=ch2y+c2x; if(Math.abs(dd)<ddmin){exitk=SINGK;break;}
              fr=s2x/dd; fi=sh2y/dd;
              nzx=xr-ar*fr+ai*fi; nzy=xi-ar*fi-ai*fr; // a * tan
            } else if(trans===1){ // cos: z + cot z
              var s2x=Math.sin(2*xr), c2x=Math.cos(2*xr), sh2y=Math.sinh(2*Math.min(20,Math.abs(xi)))*(xi>=0?1:-1), ch2y=Math.cosh(2*Math.min(20,Math.abs(xi)));
              var dd=ch2y-c2x; if(Math.abs(dd)<ddmin){exitk=SINGK;break;}
              fr=s2x/dd; fi=-sh2y/dd; // cot = cos/sin ~ 
              // cot z = sin(2x)/(cosh(2y)-cos(2x)) - i sinh(2y)/(...)
              nzx=xr+ar*fr-ai*fi; nzy=xi+ar*fi+ai*fr;
            } else if(trans===2){ // tan: z - sin(2z)/2
              var s2r=Math.sin(2*xr)*Math.cosh(2*Math.min(20,xi)), s2i=Math.cos(2*xr)*Math.sinh(2*Math.min(20,xi));
              fr=0.5*s2r; fi=0.5*s2i;
              nzx=xr-ar*fr+ai*fi; nzy=xi-ar*fi-ai*fr;
            } else if(trans===3){ // sinh: z - tanh z
              // tanh z = sinh(2x)/(cosh(2x)+cos(2y)) + i sin(2y)/(...)
              var sh2x=Math.sinh(2*Math.min(20,Math.abs(xr)))*(xr>=0?1:-1), ch2x=Math.cosh(2*Math.min(20,Math.abs(xr)));
              var s2y=Math.sin(2*xi), c2y=Math.cos(2*xi);
              var dd=ch2x+c2y; if(Math.abs(dd)<ddmin){exitk=SINGK;break;}
              fr=sh2x/dd; fi=s2y/dd;
              nzx=xr-ar*fr+ai*fi; nzy=xi-ar*fi-ai*fr;
            } else if(trans===4){ // cosh: z - coth z
              var sh2x=Math.sinh(2*Math.min(20,Math.abs(xr)))*(xr>=0?1:-1), ch2x=Math.cosh(2*Math.min(20,Math.abs(xr)));
              var s2y=Math.sin(2*xi), c2y=Math.cos(2*xi);
              var dd=ch2x-c2y; if(Math.abs(dd)<ddmin){exitk=SINGK;break;}
              fr=sh2x/dd; fi=-s2y/dd;
              nzx=xr-ar*fr+ai*fi; nzy=xi-ar*fi-ai*fr;
            } else if(trans===5){ // e^z - a : z - 1 + a e^{-z}
              var er=Math.exp(-Math.min(40,Math.max(-40,xr)))*Math.cos(-xi), ei=Math.exp(-Math.min(40,Math.max(-40,xr)))*Math.sin(-xi);
              fr=1 - (a0*er - a1*ei); fi= -(a0*ei + a1*er);
              nzx=xr-ar*fr+ai*fi; nzy=xi-ar*fi-ai*fr;
            } else { // sin z - a z : f = sin - a*z, f' = cos - a
              var er=Math.exp(-Math.abs(xi)), sr=Math.sin(xr)*(er+1/er)*0.5, si=Math.cos(xr)*(er-1/er)*0.5*(xi>=0?1:-1); // sin approx stable?
              // better: sin(z) = sinx coshy + i cosx sinhy
              var chy=Math.cosh(Math.min(20,Math.abs(xi))), shy=Math.sinh(Math.min(20,Math.abs(xi)))*(xi>=0?1:-1);
              fr=Math.sin(xr)*chy - a0*xr + a1*xi; fi=Math.cos(xr)*shy - a0*xi - a1*xr;
              dfr=Math.cos(xr)*chy - a0; dfi=-Math.sin(xr)*shy - a1;
              den=dfr*dfr+dfi*dfi; if(den<dmin*dmin){exitk=SINGK;break;}
              var invd=1/den; var qr=(fr*dfr+fi*dfi)*invd, qi=(fi*dfr-fr*dfi)*invd;
              nzx=xr - (ar*qr - ai*qi); nzy=xi - (ar*qi + ai*qr);
            }
            if(trans<=5 && !isFinite(nzx+nzy)){exitk=SINGK;break;}
            dlt=(nzx-xr)*(nzx-xr)+(nzy-xi)*(nzy-xi);
            zx2=nzx; zy2=nzy;
          } else {
            // polinomio (esistente)
            var pr=co[0],pi=co[1],qr=0,qi=0;
            for(var u=1;u<nc;u++){
              var tq=qr*zx2-qi*zy2+pr; qi=qr*zy2+qi*zx2+pi; qr=tq;
              var tp2=pr*zx2-pi*zy2+co[2*u]; pi=pr*zy2+pi*zx2+co[2*u+1]; pr=tp2;
            }
            den=qr*qr+qi*qi;
            if(den<dmin*dmin){exitk=SINGK;break;}
            var fr=(pr*qr+pi*qi)/den, fi=(pi*qr-pr*qi)/den;
            var sx=ar*fr-ai*fi, sy=ar*fi+ai*fr;
            nzx=zx2-sx+cx; nzy=zy2-sy+cy;
            dlt=(nzx-zx2)*(nzx-zx2)+(nzy-zy2)*(nzy-zy2);
            zx2=nzx; zy2=nzy;
          }
          var a2=Math.sqrt(zx2*zx2+zy2*zy2); if(a2<mtp2)mtp2=a2;
          var m3=Math.min(Math.abs(zx2),Math.abs(zy2)); if(m3<mtx2)mtx2=m3;
          if(!isFinite(zx2) || !isFinite(zy2) || a2>Rmax){exitk=DIVK;break;}
          if(dlt<tol && it2>0){conv=true; lastd=dlt; break;}
          prev=dlt;
        }
        tp[k]=mtp2; tx[k]=mtx2; de[k]=-1;
        if(PR){var o2=k*6;PR[o2]=(conv||exitk===DIVK)?it2+1:(exitk===SINGK?it2:maxIt);PR[o2+1]=zx2;PR[o2+2]=zy2;PR[o2+3]=0;PR[o2+4]=-1;PR[o2+5]=-1;}
        if(conv){
          var fr2=0;
          if(prev<1e29 && prev>tol && lastd>0){
            var lp=Math.log(prev), lc=Math.log(lastd), lt=Math.log(tol);
            if(lp!==lc) fr2=(lp-lt)/(lp-lc);
            if(fr2<0)fr2=0; if(fr2>1)fr2=1;
          }
          mu[k]=it2+fr2; if(PR)PR[k*6+3]=it2+fr2;
          if(nova){kind[k]=0;}
          else if(trans>=0){
            // indice k periodico
            var kk=0;
            if(trans===0||trans===2) kk=Math.round(zx2/Math.PI);
            else if(trans===1) kk=Math.round((zx2-Math.PI/2)/Math.PI);
            else if(trans===3) kk=Math.round(zy2/Math.PI);
            else if(trans===4) kk=Math.round((zy2-Math.PI/2)/Math.PI);
            else if(trans===5){var arga=Math.atan2(a1,a0); kk=Math.round((zy2-arga)/(2*Math.PI));}
            else kk=Math.round(zx2/Math.PI); // mixed quantize
            kind[k]=2+((kk%8)+8)%8; if(PR)PR[k*6+5]=kk+0;
          } else {
            var best=-1,bd=1e30;
            for(var r=0;r<nr;r++){var ex2=zx2-rt[2*r], ey2=zy2-rt[2*r+1], e2=ex2*ex2+ey2*ey2; if(e2<bd){bd=e2;best=r;}}
            kind[k]=(best>=0&&bd<rootTol)?2+best:1; if(PR)PR[k*6+5]=(best>=0&&bd<rootTol)?best:-1;
          }
        } else {mu[k]=0;kind[k]=exitk;}
      }
    }
  }

  return {mu:mu,de:de,tp:tp,tx:tx,kind:kind,ph:ph};
}
// 1.9.0 - valutatore puntuale: stessa funzione computeBand su un solo punto (parita' per costruzione).
// fam = codice numerico; P = parametri di job (vedi famJobParams); (z0x,z0y) = partenza, (cx,cy) = parametro c gia' risolti.
// n = iterazioni eseguite (per i punti che non escono/convergono: maxIt); de in unita' del piano.
function evalPoint(fam,P,z0x,z0y,cx,cy,maxIt){
  var J={};for(var q in P)J[q]=P[q];
  J.fam=fam;J.W=1;J.H=1;J.r0=0;J.r1=1;J.x0=0;J.y0=0;J.s=1;J.maxIt=maxIt|0;J.pt=[z0x,z0y,cx,cy];
  var pr=new Float64Array(6);J.pr=pr;
  var B=computeBand(J),zx=pr[1],zy=pr[2];
  return {kind:B.kind[0],n:pr[0],mu:pr[3],zx:zx,zy:zy,mod:Math.sqrt(zx*zx+zy*zy),arg:Math.atan2(zy,zx),de:pr[4],root:pr[5],ph:B.ph[0]};
}
function computeMS(J){
  // Mariani-Silver: perimeter first; if all interior (kind===1) and fillFlat, fill block; else recurse to 4 or direct
  var W=J.W,H=J.H,fillFlat=!!J.fillFlat,minS=4;
  if(W<=minS||H<=minS||!J.ms)return computeBand(J);
  // compute only borders by 4 thin jobs (reuse computeBand on thin rects)
  function borderJob(x0,y0,tw,th){
    var Jj=Object.assign({},J,{W:tw,H:th,x0:x0,y0:y0,r0:0,r1:th,ms:false});
    return computeBand(Jj);
  }
  var s=J.s, x0=J.x0, y0=J.y0;
  // top
  var top=borderJob(x0,y0,W,1);
  // bottom
  var bot=borderJob(x0,y0-(H-1)*s,W,1);
  // left (excluding corners already done)
  var left=H>2?borderJob(x0,y0-s,1,H-2):{kind:new Uint8Array(0)};
  // right
  var right=H>2?borderJob(x0+(W-1)*s,y0-s,1,H-2):{kind:new Uint8Array(0)};
  var allIn=true;
  for(var i=0;i<W;i++){if(top.kind[i]!==1||bot.kind[i]!==1){allIn=false;break;}}
  if(allIn)for(var j=0;j<left.kind.length;j++){if(left.kind[j]!==1||right.kind[j]!==1){allIn=false;break;}}
  if(allIn&&fillFlat){
    var n=W*H,mu=new Float32Array(n),de=new Float32Array(n),tp=new Float32Array(n),tx=new Float32Array(n),kind=new Uint8Array(n),ph=new Float32Array(n);
    for(var p=0;p<n;p++){kind[p]=1;tp[p]=1e-6;tx[p]=1e-6;} // interno: ph resta 0 (stessa convenzione di computeBand)
    return {mu:mu,de:de,tp:tp,tx:tx,kind:kind,ph:ph};
  }
  // recurse 4 quadrants
  var hw=W>>1,hh=H>>1;
  if(hw<minS||hh<minS)return computeBand(J);
  var q1=computeMS(Object.assign({},J,{W:hw,H:hh,x0:x0,y0:y0,r0:0,r1:hh,ms:true,fillFlat:fillFlat})); // 1.16.0: r0/r1 del quadrante (prima ereditati dalla piastrella: righe in eccesso calcolate e scartate)
  var q2=computeMS(Object.assign({},J,{W:W-hw,H:hh,x0:x0+hw*s,y0:y0,r0:0,r1:hh,ms:true,fillFlat:fillFlat}));
  var q3=computeMS(Object.assign({},J,{W:hw,H:H-hh,x0:x0,y0:y0-hh*s,r0:0,r1:H-hh,ms:true,fillFlat:fillFlat}));
  var q4=computeMS(Object.assign({},J,{W:W-hw,H:H-hh,x0:x0+hw*s,y0:y0-hh*s,r0:0,r1:H-hh,ms:true,fillFlat:fillFlat}));
  // merge
  var n=W*H,mu=new Float32Array(n),de=new Float32Array(n),tp=new Float32Array(n),tx=new Float32Array(n),kind=new Uint8Array(n),ph=new Float32Array(n);
  function blit(src,ox,oy,sw,sh){
    for(var jj=0;jj<sh;jj++){
      var so=jj*sw, do_=(oy+jj)*W+ox;
      mu.set(src.mu.subarray(so,so+sw),do_);
      de.set(src.de.subarray(so,so+sw),do_);
      tp.set(src.tp.subarray(so,so+sw),do_);
      tx.set(src.tx.subarray(so,so+sw),do_);
      kind.set(src.kind.subarray(so,so+sw),do_);
      if(src.ph)ph.set(src.ph.subarray(so,so+sw),do_);
    }
  }
  blit(q1,0,0,hw,hh);blit(q2,hw,0,W-hw,hh);blit(q3,0,hh,hw,H-hh);blit(q4,hw,hh,W-hw,H-hh);
  return {mu:mu,de:de,tp:tp,tx:tx,kind:kind,ph:ph};
}