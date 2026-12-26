import {box, disk, finite, gradient, ink, line, path, random} from './paint.js';

const centers=[105,243,380,517,655];
const top=130, bottom=400;

export function createGame(onRecord) {
  let status='idle', best=0, score=0, lives=3, lane=2, combo=0, tick=0, streak=0, falling=[], rng=random(17);
  let flash=0, feedback='';

  function start() {
    status='playing';score=0;lives=3;lane=2;combo=0;tick=.3;streak=0;falling=[];
    rng=random(17);flash=0;feedback='';
  }

  function advance(dt) {
    if(status!=='playing') return;
    flash=Math.max(0,flash-dt);
    tick-=dt;
    if(tick<=0) {
      const next=Math.floor(rng()*5), hazard=streak>3 && rng()<.24;
      falling.push({lane:next,y:top,hazard,spin:rng()*7});
      if(hazard) falling.push({lane:(next+1+Math.floor(rng()*4))%5,y:top,hazard:false,spin:rng()*7});
      streak++;
      tick=Math.max(.38,.95-score*.005);
    }
    const speed=Math.min(340,150+score*1.5);
    for(const star of falling) {
      star.y+=speed*dt;
      star.spin+=dt*2;
      if(star.y<bottom) continue;
      if(star.lane===lane && !star.hazard) {
        combo++;
        score+=1+Math.min(4,Math.floor(combo/4));
        feedback=combo>=4 ? combo+' 連擊' : '接住了';
        flash=.52;
        if(score>best){best=score;onRecord();}
      } else if(star.lane===lane || !star.hazard) {
        lives--;
        combo=0;
        feedback=star.hazard?'碰到碎石':'漏接星光';
        flash=.68;
      }
    }
    falling=falling.filter(star=>star.y<bottom);
    if(lives<=0) status='ended';
  }

  function key(k) {
    if(k===' ' || k==='Enter') {
      if(status==='playing') status='paused';
      else if(status==='paused') status='playing';
      else start();
      return true;
    }
    if(status!=='playing') return false;
    if(k==='ArrowLeft' || k==='ArrowRight'){
      lane=finite(lane+(k==='ArrowLeft'?-1:1),0,4);return true;
    }
    return false;
  }
  function pointer(x,y) {
    if(y<58)return false;
    if(y>=503 && x>=540) return key('Enter');
    if(status!=='playing') return false;
    if(y>=125 && y<486){
      lane=finite(Math.floor((x-37)/137),0,4);return true;
    }
    return false;
  }

  function draw(c) {
    box(c,0,58,760,508,gradient(c,55,67,670,550,['#142b44','#1d3850','#23484e']));
    ink(c,'分數  '+score,30,103,28,'#f5e9c3',750);
    ink(c,'最高  '+best,220,103,27,'#c5dbe1',650);
    ink(c,'生命  '+Math.max(0,lives)+' / 3',567,103,27,'#f5e9c3',650);
    centers.forEach((x,i)=>{
      box(c,x-58,125,116,348,lane===i?'#a6d4cd23':'#081c3044',9);
      for(let y=151;y<386;y+=28) box(c,x-1,y,2,4,'#b0dfe94b',1);
      box(c,x-52,bottom,104,2,'#9bc0c375',1);
    });
    for(const star of falling){
      const x=centers[star.lane],y=star.y;
      c.save();
      c.translate(x,y);
      c.rotate(star.spin);
      if(star.hazard) {
        path(c,[[-13,-12],[10,-14],[18,0],[7,16],[-11,12],[-17,2]],'#df806f');
        line(c,[[-7,-5],[7,6],[-2,11]],'#563944',3);
      } else {
        disk(c,0,0,22,'#f9de6d31');
        path(c,[[0,-19],[5,-5],[18,0],[5,5],[0,19],[-5,5],[-18,0],[-5,-5]],'#fff0aa');
      }
      c.restore();
    }
    const x=centers[lane];
    path(c,[[x-36,402],[x-20,426],[x+20,426],[x+36,402],[x+22,441],[x-22,441]],'#8cddd3');
    box(c,x-23,449,46,4,'#a4e6e280',2);
    if(flash>0 && status==='playing') {
      c.textAlign='center';
      ink(c,feedback,380,466,23,'#f9df9d',740);
      c.textAlign='left';
    }
    if(status!=='playing'){
      box(c,110,171,540,195,'#101e35f4',18);
      c.textAlign='center';
      ink(c,status==='ended'?'本局結束':status==='paused'?'暫停':'星光落下來了',380,239,45,'#f9e7b0',760);
      ink(c,status==='ended'?'本局分數 '+score:'接住星光，避開珊瑚色碎石。',380,301,26,'#dcebe9',600);
      c.textAlign='left';
    }
    ink(c,'方向鍵或點選軌道',29,536,24,'#d7e7e6',610);
    box(c,544,503,184,47,'#b2dfd2',10);
    const label={playing:'暫停',paused:'繼續',idle:'開始遊戲',ended:'再玩一次'}[status];
    c.textAlign='center';
    ink(c,label,636,535,25,'#12363b',750);
    c.textAlign='left';
  }

  return {
    draw,key,pointer,advance,
    running:()=>status==='playing',
    best:()=>best,
    restore(v){best=Math.trunc(finite(v,0,1e9));status='idle';},
  };
}
