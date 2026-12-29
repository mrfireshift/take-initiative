// nature-family/007-r1/src/cord.py, guide. Al campione n il fusto
// disponibile misura questa lunghezza. La distanza di ogni attacco della
// pianta è misurata dalla punta. Il materiale in più rientra dalla base.
export function smooth(start,end,f) {
  const x=Math.min(1,Math.max(0,(f-start)/(end-start)));
  return x*x*(3-2*x);
}

export function lengthAt(f,miss=false,distance=6,pull=2) {
  const reach=miss ? Math.max(0,distance-.137) : distance-pull*smooth(13,24,f);
  const release=miss ? smooth(19,34,f) : smooth(26,38,f);
  return reach*smooth(0,10,f)*(1-release);
}

function samples(distance,miss,pull) {
  const frames=miss?35:39;
  return Array.from({length:frames},(_,f)=>{
    const wanted=lengthAt(f,miss,distance,pull);
    // Il master tira di due caselle. Su un bersaglio fermo e lontano
    // può mancare materiale fra la presa e il richiamo. Conserviamo
    // l'ultima posa tesa adatta fino al rientro, entro lo stesso film.
    let sample=f;
    while(sample>10 && lengthAt(sample,miss)<wanted)sample--;
    const surplus=lengthAt(sample,miss)-wanted;
    return [sample,Math.max(0,surplus)/8];
  });
}

// Primo ottavo di pellicola prima della mano, in entrambi i moduli.
// Le coppie sono [fotogramma della fonte, frazione di larghezza occultata].
// Il VTT può seguire la trazione dichiarata soltanto se anima il ritratto.
export function thornReel(distance,miss,pull=0) {
  if(!(distance>0 && distance<=6))return;
  const reel={lead:1/8,frames:samples(distance,miss,0)};
  if(!miss && pull>0 && pull<=Math.min(distance,2))
    reel.moving=samples(distance,false,pull);
  return reel;
}

export function reelFrame(reel,index,moving=false) {
  const frames=moving && reel?.moving || reel?.frames;
  const row=Array.isArray(frames)&&frames[Math.max(0,Math.min(index,frames.length-1))];
  const max=frames?.length===47 || frames?.length===45 ? frames.length : 39;
  if(reel?.lead!==.125 || !Array.isArray(row) || !Number.isInteger(row[0]) || row[0]<0 || row[0]>=max
    || !Number.isFinite(row[1]) || row[1]<0 || row[1]>.75)return;
  return row;
}
