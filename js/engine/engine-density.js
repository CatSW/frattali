
function computeIFS(J){
  var W=J.W,H=J.H,cnt=new Float32Array(W*H),col=new Float32Array(W*H);
  var m=J.maps, nm=m.length/7, cum=J.cum, x=0,y=0,c=0.5, seed=J.seed>>>0||1;
  var x0=J.x0, y0=J.y0, inv=1/J.s, N=J.n;
  for(var it=0;it<N;it++){
    seed^=seed<<13; seed>>>=0; seed^=seed>>>17; seed^=seed<<5; seed>>>=0;
    var r=seed/4294967296, k=0;
    while(k<nm-1 && r>cum[k])k++;
    var o=k*7, nx=m[o]*x+m[o+1]*y+m[o+4], ny=m[o+2]*x+m[o+3]*y+m[o+5];
    x=nx;y=ny; c=(c+m[o+6])*0.5;
    if(it<30)continue;
    var i=Math.floor((x-x0)*inv), j=Math.floor((y0-y)*inv);
    if(i>=0&&i<W&&j>=0&&j<H){var p=j*W+i; cnt[p]+=1; col[p]+=c;}
  }
  return {cnt:cnt,col:col,seed:seed};
}
function computeBuddha(J){
  var W=J.W,H=J.H,cnt=new Float32Array(W*H),col=new Float32Array(W*H),seed=J.seed>>>0||1,inv=1/J.s,x0=J.x0,y0=J.y0,M=J.maxIt,N=J.n,lm=Math.log(M);
  var ox=new Float64Array(M),oy=new Float64Array(M);
  function rnd(){seed^=seed<<13;seed>>>=0;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;return seed/4294967296;}
  for(var n=0;n<N;n++){
    var cx=-2.1+2.7*rnd(), cy=-1.3+2.6*rnd(), q=(cx-0.25)*(cx-0.25)+cy*cy;
    if(q*(q+cx-0.25)<cy*cy*0.25||(cx+1)*(cx+1)+cy*cy<0.0625)continue;
    var zx=0,zy=0,it=0;
    for(;it<M;it++){var t=zx*zx-zy*zy+cx;zy=2*zx*zy+cy;zx=t;if(zx*zx+zy*zy>16)break;ox[it]=zx;oy[it]=zy;}
    if(it>=M||it<20)continue;
    var cc=Math.log(it)/lm;
    for(var k=0;k<it;k++){
      var j=Math.floor((y0-ox[k])*inv); if(j<0||j>=H)continue;
      var i=Math.floor((oy[k]-x0)*inv), i2=Math.floor((-oy[k]-x0)*inv);
      if(i>=0&&i<W){cnt[j*W+i]+=1;col[j*W+i]+=cc;}
      if(i2>=0&&i2<W){cnt[j*W+i2]+=1;col[j*W+i2]+=cc;}
    }
  }
  return {cnt:cnt,col:col,seed:seed};
}
// 1.12.0 — Attrattori strani (Clifford / de Jong / Hénon): accumulo densità come IFS/Buddha
function computeAttractor(J){
  var W=J.W,H=J.H,cnt=new Float32Array(W*H),col=new Float32Array(W*H);
  var a=J.a,b=J.b,c=J.c,d=J.d,v=J.v|0; // 0 Clifford, 1 de Jong, 2 Hénon
  var x0=J.x0,y0=J.y0,inv=1/J.s,N=J.n|0,seed=J.seed>>>0||1;
  var x=0.1,y=0.1,nx,ny,i,j,it,tr=100,lim=1e6;
  var doLy=!!J.lyap,lx=x+1e-8,ly=y,d0=1e-8,lsum=0,lcnt=0;
  function step(xx,yy){
    if(v===0){nx=Math.sin(a*yy)+c*Math.cos(a*xx);ny=Math.sin(b*xx)+d*Math.cos(b*yy);}
    else if(v===1){nx=Math.sin(a*yy)-Math.cos(b*xx);ny=Math.sin(c*xx)-Math.cos(d*yy);}
    else{nx=1-a*xx*xx+yy;ny=b*xx;}
    return;
  }
  for(it=0;it<N;it++){
    step(x,y);
    if(!isFinite(nx)||!isFinite(ny)||Math.abs(nx)>lim||Math.abs(ny)>lim){
      seed^=seed<<13;seed>>>=0;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;
      x=(seed/4294967296)*0.2-0.1;y=((seed^0x9e3779b9)>>>0)/4294967296*0.2-0.1;
      if(doLy){lx=x+1e-8;ly=y;}
      continue;
    }
    if(doLy){
      var sx=nx,sy=ny;step(lx,ly);
      if(isFinite(nx)&&isFinite(ny)){
        var dx=nx-sx,dy=ny-sy,dist=Math.sqrt(dx*dx+dy*dy);
        if(dist>0&&it>=tr){lsum+=Math.log(dist/d0);lcnt++;}
        if(dist>0){lx=sx+dx*(d0/dist);ly=sy+dy*(d0/dist);}else{lx=sx+1e-8;ly=sy;}
      }
      nx=sx;ny=sy;
    }
    x=nx;y=ny;
    if(it<tr)continue;
    i=Math.floor((x-x0)*inv);j=Math.floor((y0-y)*inv);
    if(i>=0&&i<W&&j>=0&&j<H){var p=j*W+i;cnt[p]+=1;col[p]+=0.5;}
  }
  var lyap=0;if(doLy&&lcnt>0)lyap=lsum/lcnt;
  return {cnt:cnt,col:col,seed:seed,lyap:lyap};
}
// 1.13.0 — Diagramma di biforcazione (mappa logistica): motore a colonne deterministico
function computeBif(J){
  var W=J.W,H=J.H,cnt=new Float32Array(W*H),col=new Float32Array(W*H);
  var axis=J.axis|0, ntrans=J.ntrans|0, nplot=J.nplot|0;
  var x0=J.x0,y0=J.y0,s=J.s;
  if(!(ntrans>0))ntrans=200;
  if(!(nplot>0))nplot=400;
  if(!(s>0)||!isFinite(s))return {cnt:cnt,col:col};
  for(var i=0;i<W;i++){
    var rx=x0+(i+0.5)*s, r;
    if(axis===0){
      r=rx; if(!(r>=0&&r<=4)) continue;
    } else {
      var cc=rx; if(!(cc>=-2&&cc<=0.25)) continue;
      var disc=1-4*cc; if(disc<0) continue;
      r=1+Math.sqrt(disc);
    }
    var x=0.5, t, p, j, idx;
    for(t=0;t<ntrans;t++){ x=r*x*(1-x); if(!isFinite(x)){x=0.5; break;} }
    for(p=0;p<nplot;p++){
      x=r*x*(1-x);
      if(!isFinite(x)||x<0||x>1) continue;
      j=(y0-x)/s|0;
      if(j>=0&&j<H){ idx=j*W+i; cnt[idx]+=1; col[idx]+= (p+1)/nplot; }
    }
  }
  return {cnt:cnt,col:col};
}
// 1.14.8 - Geometrici (curva di Koch, fiocco di Koch, albero pitagorico): geometria per ricorsione rasterizzata sul buffer di densita' (cnt/col come IFS e attrattori).
// Antialiasing analitico: i segmenti sono campionati ogni 0,5 px con splat bilineare (peso = lunghezza in pixel), i quadrati con copertura esatta in x e 4 sotto-scanline in y.
// Culling: un sottoalbero il cui cerchio di contenimento esce dal viewport non viene visitato. Taglio: segmenti/quadrati sotto GEO_MINPX pixel non si suddividono piu'.
var GEO_MINPX=0.5,GEO_S3=0.8660254037844386;
function geoKochPts(ax,ay,bx,by,lev,out){
  if(lev<=0){out.push(bx,by);return;}
  var ux=(bx-ax)/3,uy=(by-ay)/3,p1x=ax+ux,p1y=ay+uy,p3x=ax+2*ux,p3y=ay+2*uy;
  var p2x=p1x+ux*0.5-uy*GEO_S3,p2y=p1y+ux*GEO_S3+uy*0.5;
  geoKochPts(ax,ay,p1x,p1y,lev-1,out);geoKochPts(p1x,p1y,p2x,p2y,lev-1,out);geoKochPts(p2x,p2y,p3x,p3y,lev-1,out);geoKochPts(p3x,p3y,bx,by,lev-1,out);
}
// riquadro della figura in coordinate del piano (per la vista iniziale); l'albero dipende da angolo e livello
function geoBBox(fig,ang,n){
  var x0=1e30,y0=1e30,x1=-1e30,y1=-1e30,out=[],i;
  function add(x,y){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(fig===0){out.push(-1.5,0);geoKochPts(-1.5,0,1.5,0,6,out);}
  else if(fig===1){
    out.push(-1.5,-GEO_S3);
    geoKochPts(-1.5,-GEO_S3,0,2*GEO_S3,5,out);geoKochPts(0,2*GEO_S3,1.5,-GEO_S3,5,out);geoKochPts(1.5,-GEO_S3,-1.5,-GEO_S3,5,out);
  } else {
    var th=(+ang||45)*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th),N=Math.max(1,Math.min(12,n|0));
    (function tr(ox,oy,ex,ey,d){
      var fx=-ey,fy=ex;add(ox,oy);add(ox+ex,oy+ey);add(ox+ex+fx,oy+ey+fy);add(ox+fx,oy+fy);
      if(d>=N)return;
      var lx=ox+fx,ly=oy+fy,cx=lx+cs*(cs*ex+sn*fx),cy=ly+cs*(cs*ey+sn*fy);
      tr(lx,ly,cx-lx,cy-ly,d+1);tr(cx,cy,ox+ex+fx-cx,oy+ey+fy-cy,d+1);
    })(-0.5,0,1,0,0);
  }
  for(i=0;i<out.length;i+=2)add(out[i],out[i+1]);
  return {x0:x0,x1:x1,y0:y0,y1:y1};
}
function computeGeo(J){
  var W=J.W|0,H=J.H|0,cnt=new Float32Array(Math.max(0,W*H)),col=new Float32Array(Math.max(0,W*H));
  var s=+J.s,X0=+J.x0,Y0=+J.y0,fig=J.fig|0,N=Math.max(1,Math.min(12,J.niter|0));
  var st={fig:fig,n:N,segs:0,sq:0,cut:0,cutD:0};
  if(!(s>0)||!isFinite(s)||!isFinite(X0)||!isFinite(Y0)||W<1||H<1)return {cnt:cnt,col:col,geo:st};
  var inv=1/s,i,t0=0,t1=1,QX=new Float64Array(4),QY=new Float64Array(4);
  // cerchio (piano) contro viewport (pixel), margine 2 px
  function vis(mx,my,r){var cx=(mx-X0)*inv,cy=(Y0-my)*inv,rr=r*inv+2;return !(cx+rr<0||cx-rr>W||cy+rr<0||cy-rr>H);}
  function put(ii,jj,w,c){if(ii<0||jj<0||ii>=W||jj>=H||w<=0)return;var p=jj*W+ii;cnt[p]+=w;col[p]+=w*c;}
  function lb(p,q){if(p===0)return q>=0;var r=q/p;if(p<0){if(r>t1)return false;if(r>t0)t0=r;}else{if(r<t0)return false;if(r<t1)t1=r;}return true;}
  // segmento: clipping Liang-Barsky sul viewport (+1 px), poi campionamento ogni 0,5 px
  function seg(ax,ay,bx,by,c){
    var u0=(ax-X0)*inv,v0=(Y0-ay)*inv,u1=(bx-X0)*inv,v1=(Y0-by)*inv,dx=u1-u0,dy=v1-v0;
    t0=0;t1=1;
    if(!lb(-dx,u0+1)||!lb(dx,W+1-u0)||!lb(-dy,v0+1)||!lb(dy,H+1-v0))return;
    var L=Math.sqrt(dx*dx+dy*dy)*(t1-t0);if(!(L>0))return;
    var m=Math.max(1,Math.ceil(L*2)),w=L/m,k;
    for(k=0;k<m;k++){
      var t=t0+(t1-t0)*(k+0.5)/m,fx=u0+dx*t-0.5,fy=v0+dy*t-0.5,ix=Math.floor(fx),iy=Math.floor(fy),a=fx-ix,b=fy-iy;
      put(ix,iy,w*(1-a)*(1-b),c);put(ix+1,iy,w*a*(1-b),c);put(ix,iy+1,w*(1-a)*b,c);put(ix+1,iy+1,w*a*b,c);
    }
    st.segs++;
  }
  // quadrato pieno (O, e1; e2 = e1 ruotato di 90 gradi): copertura esatta in x, 4 sotto-scanline in y
  function quad(ox,oy,ex,ey,c){
    var fx=-ey,fy=ex,k;
    QX[0]=(ox-X0)*inv;QY[0]=(Y0-oy)*inv;
    QX[1]=(ox+ex-X0)*inv;QY[1]=(Y0-oy-ey)*inv;
    QX[2]=(ox+ex+fx-X0)*inv;QY[2]=(Y0-oy-ey-fy)*inv;
    QX[3]=(ox+fx-X0)*inv;QY[3]=(Y0-oy-fy)*inv;
    var ymin=Math.min(QY[0],QY[1],QY[2],QY[3]),ymax=Math.max(QY[0],QY[1],QY[2],QY[3]);
    if(!(ymax>=0&&ymin<=H))return;
    var ja=Math.max(0,Math.floor(ymin)),jb=Math.min(H-1,Math.floor(ymax));
    for(var j=ja;j<=jb;j++){
      var base=j*W;
      for(var sk=0;sk<4;sk++){
        var yy=j+(sk+0.5)/4,xl=1e300,xr=-1e300;
        for(k=0;k<4;k++){
          var k2=(k+1)&3,ya=QY[k],yb=QY[k2];
          if((ya<=yy&&yb>yy)||(yb<=yy&&ya>yy)){var x=QX[k]+(yy-ya)*(QX[k2]-QX[k])/(yb-ya);if(x<xl)xl=x;if(x>xr)xr=x;}
        }
        if(xl>xr)continue;
        if(xl<0)xl=0;if(xr>W)xr=W;if(xr<=xl)continue;
        var i0=Math.floor(xl),i1=Math.min(W-1,Math.floor(xr)),p;
        if(i0===i1){p=base+i0;cnt[p]+=(xr-xl)*0.25;col[p]+=(xr-xl)*0.25*c;}
        else{
          p=base+i0;cnt[p]+=(i0+1-xl)*0.25;col[p]+=(i0+1-xl)*0.25*c;
          for(var ii=i0+1;ii<i1;ii++){p=base+ii;cnt[p]+=0.25;col[p]+=0.25*c;}
          if(xr>i1){p=base+i1;cnt[p]+=(xr-i1)*0.25;col[p]+=(xr-i1)*0.25*c;}
        }
      }
    }
  }
  // Koch: la sottocurva sul segmento AB sta nel cerchio di centro il punto medio e raggio |AB|/2 (il suo guscio convesso e' il triangolo di apice a 0,2887 |AB|)
  function koch(ax,ay,bx,by,d,ta,tb){
    var dx=bx-ax,dy=by-ay,L=Math.sqrt(dx*dx+dy*dy);
    if(!vis((ax+bx)/2,(ay+by)/2,L*0.5))return;
    var small=L*inv<GEO_MINPX;
    if(d>=N||small){
      if(small&&d<N){st.cut++;if(!st.cutD||d<st.cutD)st.cutD=d;}
      seg(ax,ay,bx,by,(ta+tb)/2);return;
    }
    var ux=dx/3,uy=dy/3,p1x=ax+ux,p1y=ay+uy,p3x=ax+2*ux,p3y=ay+2*uy;
    var p2x=p1x+ux*0.5-uy*GEO_S3,p2y=p1y+ux*GEO_S3+uy*0.5,q=(tb-ta)/4;
    koch(ax,ay,p1x,p1y,d+1,ta,ta+q);koch(p1x,p1y,p2x,p2y,d+1,ta+q,ta+2*q);koch(p2x,p2y,p3x,p3y,d+1,ta+2*q,ta+3*q);koch(p3x,p3y,bx,by,d+1,ta+3*q,tb);
  }
  if(fig===0){koch(-1.5,0,1.5,0,0,0,1);}
  else if(fig===1){
    // triangolo percorso in senso orario: l'esterno sta a sinistra della direzione, come per la curva
    koch(-1.5,-GEO_S3,0,2*GEO_S3,0,0,1/3);koch(0,2*GEO_S3,1.5,-GEO_S3,0,1/3,2/3);koch(1.5,-GEO_S3,-1.5,-GEO_S3,0,2/3,1);
  } else {
    var th=(+J.ang||45)*Math.PI/180;th=Math.max(0.0017,Math.min(Math.PI/2-0.0017,th));
    var cs=Math.cos(th),sn=Math.sin(th),Rb=new Float64Array(N+1),r;
    // raggio di contenimento (per unita' di lato, attorno al centro del quadrato) di un sottoalbero con r livelli ancora da generare
    Rb[0]=0.7071067811865476;
    for(r=1;r<=N;r++){
      var dL=0.7071067811865476*(1+cs),dR=0.7071067811865476+cs+0.7071067811865476*sn;
      Rb[r]=Math.max(0.7071067811865476,dL+cs*Rb[r-1],dR+sn*Rb[r-1]);
    }
    (function tree(ox,oy,ex,ey,d){
      var a=Math.sqrt(ex*ex+ey*ey),fx=-ey,fy=ex;
      if(!vis(ox+(ex+fx)/2,oy+(ey+fy)/2,a*Rb[N-d]))return;
      quad(ox,oy,ex,ey,d/N);st.sq++;
      if(d>=N)return;
      if(a*inv<GEO_MINPX){st.cut++;return;}
      var lx=ox+fx,ly=oy+fy,cx=lx+cs*(cs*ex+sn*fx),cy=ly+cs*(cs*ey+sn*fy);
      tree(lx,ly,cx-lx,cy-ly,d+1);tree(cx,cy,ox+ex+fx-cx,oy+ey+fy-cy,d+1);
    })(-0.5,0,1,0,0);
    // quadrati sovrapposti: copertura massima 1, colore medio conservato
    for(i=0;i<cnt.length;i++){var v=cnt[i];if(v>1){col[i]/=v;cnt[i]=1;}}
  }
  return {cnt:cnt,col:col,geo:st};
}