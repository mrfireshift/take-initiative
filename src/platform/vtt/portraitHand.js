// R7 scene.py. Local space is aligned with the hand. A push is a board
// move controlled by the table. The image only takes the contact impulse.
function smooth(a,b,f) {
  const x = Math.max(0, Math.min(1,(f-a)/(b-a)));
  return x**3*(10+x*(-15+6*x));
}
const compress=(f,a,b,c)=>smooth(a,b,f)*(1-smooth(b+2,c,f));
export function handMotion(layer) {
  const id=layer.handSubject;
  const match=/^s-hand-(urto|critico|resiste|spingi|fallita[23]?|sfugge[23]?)-A--/.exec(layer.effectId);
  if (!id || !match) return [];
  const name=match[1], cell=layer.radius*2, angle=layer.rotation*Math.PI/180;
  const n=Math.round(layer.effect.variants[0].duration*.03);
  const keys=[];
  for(let f=0;f<n;f++) {
    let x=0,y=0,tilt=0,scale=1;
    if(name==="urto"||name==="critico"){
      const t=Math.max(0,f-3);
      x=(name==="critico"?.52:.34)*Math.exp(-.19*t)*Math.sin(.31*t);
      tilt=x*.83;
      scale-=.073*compress(t,0,2,10);
    }else if(name==="resiste"||name==="spingi"){
      const pressure=compress(f,15,18,27);
      if(name==="resiste"){scale-=.077*pressure;x=.047*pressure;}
      else {scale-=.072*pressure;tilt=.16*Math.sin(Math.PI*Math.max(0,Math.min(1,(f-16)/27)));}
    }else {
      const dodge=name.startsWith("fallita");
      const small=!/[23]$/.test(name);
      // The reference leaves the picture displaced. Return it before
      // retiring the local track, without touching the actual board piece.
      const u=(dodge?smooth(small?12:16,35,f):smooth(12,36,f))*(1-smooth(n-7,n-1,f));
      x=(small ? (dodge ? .64 : .77) : (dodge ? .33 : .37))*u;
      y=(small ? (dodge ? .93 : -.68) : (dodge ? .89 : -.76))*u;
    }
    keys.push([f,cell*(x*Math.cos(angle)-y*Math.sin(angle)),cell*(x*Math.sin(angle)+y*Math.cos(angle)),1,scale,tilt*180/Math.PI]);
  }
  return [{id,keys}];
}
