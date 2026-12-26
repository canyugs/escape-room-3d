import {box, canvas, disk, gradient, ink, line, path, random} from './paint.js';
import {landscape} from './wallpaper.js';

export const channelNames = ['島嶼氣象','潮下紀錄','灶邊食堂','阿尾送郵','夜間巡航'];
const W=960,H=540;

function ellipse(c,x,y,rx,ry,fill,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function bg(draw){
  const el=canvas(W,H);
  draw(el.getContext('2d'));
  return el;
}
function headline(c,tag,title,detail,col='#8fe2d2') {
  box(c,36,38,157,36,col,4);
  ink(c,tag,48,64,22,'#122932',750);
  ink(c,title,36,124,45,'#fff',790);
  if(detail) ink(c,detail,38,162,25,'#e7f2ef',580);
}
function strap(c,headlineText,detail,accent='#abe3d5'){
  box(c,36,421,888,84,'#101e2bee',7);
  box(c,36,421,6,84,accent,3);
  ink(c,headlineText,57,454,27,'#fff',760);
  ink(c,detail,58,488,22,'#d1e6e8',530);
}

function weather() {
  const coast=[[654,87],[694,80],[711,105],[701,137],[682,172],[667,200],[650,218],[635,252],[622,289],[603,321],[585,349],[571,379],[562,405],[547,391],[548,371],[526,357],[511,335],[499,307],[488,280],[496,254],[522,235],[535,207],[553,183],[564,154],[580,122],[621,103]];
  const base=bg(c=>{
    box(c,0,0,W,H,gradient(c,100,0,770,540,['#0e253c','#153d53','#27576d']));
    for(let x=390;x<960;x+=40) line(c,[[x,0],[x,540]],'#aeeafa19');
    for(let y=20;y<540;y+=40) line(c,[[355,y],[960,y]],'#aeeafa19');
    c.shadowBlur=23;c.shadowColor='#99d4c895';
    path(c,coast,gradient(c,490,125,735,385,['#b7dbbf','#529b89','#30736a']));
    c.shadowBlur=0;
    for(let i=0;i<7;i++){
      line(c,[[553+i*12,240-i*11],[580+i*10,198-i*7],[610+i*10,164-i*7],[641+i*6,135-i*4]],'#d9eee06b',2);
    }
    [[440,260,5],[450,270,4],[452,283,4],[702,303,4],[664,365,5]].forEach(([x,y,r])=>disk(c,x,y,r,'#95c7ae'));
    headline(c,'天氣圖解','沿岸風場','傍晚至入夜');
    [['北岸','21°'],['西部平原','24°'],['南端','26°']].forEach(([label,temp],i)=>{
      const y=193+i*66;
      box(c,37,y,303,59,'#102c43',5);
      ink(c,label,52,y+38,26,'#e2f0f3',660);
      c.textAlign='right';ink(c,temp,321,y+41,32,'#f2db9b',750);c.textAlign='left';
    });
    strap(c,'東北風增強','入夜後沿岸風勢較明顯，山區可能飄雨。');
  });
  return (c,t)=>{
    c.drawImage(base,0,0);
    for(let i=0;i<15;i++) {
      const p=(t*.32+i*.173)%1, y=129+i*17+23*p, x=890-134*p+Math.sin(i*2)*30;
      line(c,[[x,y],[x-23,y+9],[x-41,y+17]],'#c8eeff82',2);
      path(c,[[x-43,y+17],[x-34,y+9],[x-32,y+19]],'#bde9f7bd');
    }
    [[630,130],[541,245],[572,345]].forEach(([x,y],i)=>{
      disk(c,x,y,9+Math.sin(t*3+i)*3,'#ffdd9266');
      disk(c,x,y,4,'#ffeeb9');
    });
  };
}
function nature(){
  const rng=random(5284);
  const base=bg(c=>{
    box(c,0,0,W,H,gradient(c,250,0,710,540,['#82d0c4','#2c797d','#123c52','#092838']));
    for(let i=0;i<92;i++){
      const x=rng()*W,y=395+rng()*152,r=7+rng()*44;
      ellipse(c,x,y,r,r*.44,['#254953','#2e535a','#486768','#20414c'][i%4],rng()*.7);
    }
    for(let i=0;i<25;i++){
      const x=rng()*W,y=470+rng()*45,h=25+rng()*86;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-17,y-h*.25,x+20,y-h*.75,x+8,y-h);
      c.strokeStyle=['#3a7869','#285c61','#508c79'][i%3];c.lineWidth=3+rng()*5;c.stroke();
    }
  });
  return(c,t)=>{
    c.drawImage(base,0,0);
    for(let i=0;i<5;i++){
      const x=135+i*118+Math.sin(t*.5+i)*35;
      path(c,[[x,0],[x+18,0],[x+265,438],[x+126,405]],'#d9fff00d');
    }
    for(let i=0;i<14;i++){
      const x=1000-((t*(35+i%3*10)+i*73)%1090), y=205+i%5*32+Math.sin(x/94+i)*24, k=.59+i%3*.18;
      c.save();c.translate(x,y);c.scale(k,k);
      path(c,[[14,0],[38,-14],[32,0],[38,14]],'#7ba7a6');
      ellipse(c,0,0,24,11,gradient(c,0,-12,0,12,['#263e54','#a2c2b3','#d7dfc6']));
      path(c,[[-2,-7],[8,-19],[17,-6]],'#527779');
      line(c,[[-18,3],[19,0]],'#e4e4b480',2);
      disk(c,-15,-2,3,'#172d39');disk(c,-15.5,-2.6,1,'#ebeee0');
      c.restore();
    }
    for(let i=0;i<27;i++){
      const x=(i*91.3+Math.sin(t*.45+i)*18)%W,y=540-(i*56+t*(21+i%6))%550;
      disk(c,x,y,1+(i%3)*.65,'#bcf1ea71');
    }
    box(c,0,354,W,186,gradient(c,0,354,0,540,['#09243100','#061625dc']));
    ink(c,'潮下紀錄',35,436,45,'#f3fbf4',760);
    ink(c,'潮池外緣的魚群',38,481,28,'#bde9df',600);
  };
}
function cooking(){
  const rng=random(6281);
  const base=bg(c=>{
    box(c,0,0,W,H,gradient(c,0,0,910,520,['#513a33','#8b5944','#6f473c']));
    for(let i=0;i<80;i++){
      const y=rng()*H;line(c,[[0,y],[480,y+rng()*6],[960,y+rng()*12]],i%2?'#2f24212b':'#ffc3931d',1+rng()*2);
    }
    const board=gradient(c,550,90,850,410,['#b78059','#e6b884','#9f6345']);
    c.shadowBlur=25;c.shadowColor='#392019c0';c.shadowOffsetY=14;
    box(c,525,41,378,432,board,24);
    c.shadowBlur=0;c.shadowOffsetY=0;
    for(let i=0;i<30;i++){
      const x=530+rng()*364;line(c,[[x,58],[x+4,445]],i%2?'#8c4e3223':'#f9d3a231');
    }
    c.shadowBlur=28;c.shadowColor='#2c181ae0';c.shadowOffsetY=15;
    disk(c,705,247,166,'#3f3d3d');
    c.shadowBlur=0;c.shadowOffsetY=0;
    disk(c,699,233,163,gradient(c,596,84,800,389,['#f5e1bb','#e0c9a3','#9e8873']));
    disk(c,699,233,139,'#654830');
    disk(c,699,233,133,gradient(c,600,121,786,343,['#804432','#c78341','#754236']));
    for(let i=0;i<205;i++){
      const a=rng()*Math.PI*2,r=Math.sqrt(rng())*121;
      const x=699+Math.cos(a)*r,y=233+Math.sin(a)*r,s=2+rng()*7;
      ellipse(c,x,y,s,s*.46,i%3===0?'#ffbe61ab':'#4b352d5c',a);
    }
    for(let i=0;i<30;i++){
      const a=rng()*Math.PI*2, r=Math.sqrt(rng())*104,x=699+Math.cos(a)*r,y=233+Math.sin(a)*r;
      ellipse(c,x,y,5+rng()*12,3+rng()*5,i%2?'#568750':'#abac5a',a);
    }
    for(let i=0;i<5;i++) {
      const x=[648,718,687,752,717][i],y=[196,165,253,230,308][i];
      ellipse(c,x,y,32,15,'#643b31',i);
      ellipse(c,x-2,y-3,30,13,'#dfad6d',i);
      ellipse(c,x-4,y-4,19,7,'#b9774c',i);
    }
    headline(c,'家常料理','菇菇炊飯','用一鍋煮出晚餐','#f0cd9b');
    [['01','把菇炒香'],['02','拌入生米'],['03','燜到吸飽高湯']].forEach(([number,label],i)=>{
      const y=194+i*58;
      box(c,37,y,369,51,i===2?'#6a3e2b':'#402d29d9',6);
      ink(c,number,53,y+35,23,'#f6cb99',720);
      ink(c,label,111,y+35,27,'#fff0db',680);
    });
    strap(c,'燜煮中','熄火後先別掀鍋蓋，讓米粒慢慢吸收水氣。','#edb780');
  });
  return(c,t)=>{
    c.drawImage(base,0,0);
    for(let i=0;i<7;i++){
      const p=(t*.32+i*.147)%1;
      const x=640+i*19+Math.sin(t*1.5+i)*20*p,y=251-168*p;
      c.save();c.globalAlpha=Math.sin(p*Math.PI)*.20;
      ellipse(c,x,y,8+26*p,14+38*p,'#fff3de',-.22);
      c.restore();
    }
  };
}
function cartoon() {
  const base=bg(c=>{
    box(c,0,0,W,H,gradient(c,0,0,0,540,['#a5d3cd','#f5dcac']));
    disk(c,786,123,70,'#ffeed0');
    for(let i=0;i<4;i++) {
      const x=86+224*i,y=110+Math.sin(i*4)*25;
      ellipse(c,x,y,70,20,'#f6eee0');
      ellipse(c,x-23,y-14,34,23,'#f6eee0');
    }
    path(c,[[0,307],[120,278],[220,294],[430,239],[597,271],[716,252],[960,292],[960,540],[0,540]],'#6b9b87');
    path(c,[[0,352],[172,323],[345,346],[514,300],[707,307],[845,283],[960,310],[960,540],[0,540]],'#9ab18a');
    path(c,[[0,414],[251,369],[712,365],[960,353],[960,452],[0,518]],'#f3d097');
    box(c,741,190,128,155,'#e7b575',6);
    path(c,[[725,198],[810,125],[887,201]],'#ad634f');
    box(c,790,245,44,100,'#765b56',7);
    box(c,754,218,27,31,'#f6eac2',5);
    ink(c,'郵局',786,223,24,'#604436',750);
    box(c,0,427,W,113,'#214343');
    ink(c,'阿尾送郵',34,473,40,'#fff1c5',770);
    ink(c,'今天要把信送到海邊！',36,510,24,'#cce4d4',620);
  });
  return(c,t)=>{
    c.drawImage(base,0,0);
    const x=166+(t*57)%566, y=345+Math.sin(t*9)*7;
    ellipse(c,x+8,401,75,12,'#654a422d');
    c.save();c.translate(x,y);
    ellipse(c,-52,10,52,24,'#ba6b4e',-.49);
    ellipse(c,-85,23,21,14,'#fff0d0',-.43);
    for(let i=0;i<4;i++){
      const shift=Math.sin(t*9+i*Math.PI)*13;
      line(c,[[-37+i*23,18],[-27+i*23+shift,52]],'#6f4c51',10);
      ellipse(c,-25+i*23+shift,54,10,5,'#6f4c51');
    }
    ellipse(c,-4,11,54,29,'#cf8558');
    box(c,-40,-5,39,39,'#647d65',8);
    box(c,-38,-4,35,16,'#8caf8d',5);
    box(c,28,-73,21,51,'#ad634f',9);
    path(c,[[6,-25],[10,-72],[33,-45]],'#ad634f');
    ellipse(c,29,-27,39,27,'#d99562');
    ellipse(c,53,-16,27,16,'#fceed0');
    disk(c,76,-22,7,'#604352');
    ellipse(c,43,-36,4,Math.sin(t*2.4)>.95?1:5,'#503a4d');
    box(c,46,13,44,29,'#fff1cb',4);
    line(c,[[47,15],[68,31],[89,15]],'#bb8363',2.5);
    c.restore();
  };
}
function night(){
  const scene=landscape(W,H,0),rng=random(801);
  const lamps=[];
  const base=bg(c=>{
    c.drawImage(scene,0,0);
    box(c,0,0,W,H,'#00143062');
    for(let i=0;i<74;i++){
      const x=i*14,y=180+rng()*168,w=9+rng()*15;
      box(c,x,y,w,435-y,['#1a3040','#223a47','#162c40'][i%3]);
      for(let a=0;a<3;a++) for(let b=0;b<6;b++){
        if(rng()<.43) {
          const lamp=[x+3+a*4,y+9+b*18];
          lamps.push(lamp);box(c,...lamp,2,4,'#f1cc7777');
        }
      }
    }
    box(c,0,368,W,37,'#344953');
    box(c,0,368,W,4,'#799399');
    box(c,0,409,W,7,'#15222c');
    box(c,0,416,W,124,gradient(c,0,416,0,540,['#111d2d','#0c1620']));
    headline(c,'夜景直播','港灣末班車','海堤沿線');
  });
  return(c,t)=>{
    c.drawImage(base,0,0);
    for(let i=0;i<31;i++){
      const [x,y]=lamps[(i*41)%lamps.length];
      box(c,x,y,2,4,'rgba(255,217,139,'+(.2+.5*(.5+.5*Math.sin(i+t*.5)))+')');
    }
    const x=1120-((t*74+478)%1540);
    for(let i=0;i<3;i++){
      const k=x+i*101;
      box(c,k,373,94,28,'#d5e3cf',7);
      box(c,k,393,94,5,'#7ba8a4');
      for(let j=0;j<5;j++) box(c,k+7+j*16,378,11,11,'#fff0ae',2);
      box(c,k+29,400,37,3,'#feefc7a1',1);
    }
    strap(c,'港灣線行駛中','發車方向　海堤 → 北站','#b2d7eb');
  };
}

export const channelFactories = [weather,nature,cooking,cartoon,night];
