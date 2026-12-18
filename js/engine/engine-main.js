
if(typeof importScripts==='function'){
  self.onmessage=function(e){
    var J=e.data;
    if(J.type==='orbit'){setOrbit(J.key,J.zr,J.zi,J.n);return;} // 1.16.0: orbita di riferimento (copia strutturata)
    if(J.type==='ifs'||J.type==='buddha'||J.type==='attr'||J.type==='bif'||J.type==='geo'){
      var R=J.type==='geo'?computeGeo(J):(J.type==='ifs'?computeIFS(J):(J.type==='buddha'?computeBuddha(J):(J.type==='attr'?computeAttractor(J):computeBif(J))));
      self.postMessage({id:J.id,target:J.target,type:'ifs',cnt:R.cnt,col:R.col,lyap:R.lyap,geo:R.geo},[R.cnt.buffer,R.col.buffer]);
    }
    else {
      var B=J.ms?computeMS(J):computeBand(J);
      self.postMessage({id:J.id,target:J.target,pass:J.pass,r0:J.r0,r1:J.r1,oi:J.oi|0,oj:J.oj|0,W:J.W,H:J.H,mu:B.mu,de:B.de,tp:B.tp,tx:B.tx,kind:B.kind,ph:B.ph},[B.mu.buffer,B.de.buffer,B.tp.buffer,B.tx.buffer,B.kind.buffer,B.ph.buffer]);
    }
  };
}
