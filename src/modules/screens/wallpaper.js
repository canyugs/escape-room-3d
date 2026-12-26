import {box, canvas, disk, gradient, path, random} from './paint.js';

export const themes = [
  {label:'潮汐', sky:['#102a46','#255b71','#dbad88'], layers:['#2c6477','#18596b','#164452','#102c40'], sun:'#fee2ac'},
  {label:'晚霞', sky:['#272140','#8f4f67','#f4ad83'], layers:['#b86f75','#81495e','#563c58','#392d4a'], sun:'#ffe1aa'},
  {label:'山霧', sky:['#17343c','#427575','#c4cdab'], layers:['#749a89','#477e73','#275b55','#173a40'], sun:'#f0efc0'},
];

export function landscape(w,h,t=0) {
  const el = canvas(w,h), c = el.getContext('2d');
  const {sky,layers,sun} = themes[t];
  box(c,0,0,w,h,gradient(c,0,0,w*.46,h*.76,sky));
  disk(c,w*.74,h*.37,h*.115,'#fff1b025');
  disk(c,w*.74,h*.37,h*.096,sun);
  const rng = random(431);
  for (let j = 0; j < 240; j++) {
    const x=rng()*w, y=rng()*h*.58;
    box(c,x,y,1+rng()*2,1,'#ffffff22');
  }
  for (let layer=0;layer<layers.length;layer++) {
    const points=[[0,h]];
    for(let x=0;x<=w+12;x+=12){
      const f=x/w;
      const ridge=Math.sin(f*5+layer)*.10 + Math.sin(f*11+layer*.7)*.042 + Math.sin(f*25+layer)*.017 + rng()*.013;
      points.push([x,h*(.60+layer*.10+ridge)]);
    }
    points.push([w+12,h]);
    path(c,points,gradient(c,0,h*(.33+layer*.1),0,h,[layers[layer],layers[Math.min(layer+1,3)]]));
  }
  for (let j=0;j<160;j++) {
    const x=rng()*w,y=h*(.8+rng()*.2);
    box(c,x,y,3+rng()*w*.06,1,'#caeee012');
  }
  return el;
}
