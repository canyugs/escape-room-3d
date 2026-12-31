import {box, canvas, disk, finite, font, gradient, ink, inputTypes, line, path, surface} from './paint.js';
import {landscape, themes} from './wallpaper.js';
import {createGame} from './game.js';

const W = 1280, H = 720;
const colors = ['#193e43','#257b88','#af452c','#dd9c2e','#844f8b'];
const sizes = [3,8,18];
const maxPoints = 7500, maxStrokes = 300;
const maxNote = 6400;
const segmenter = new Intl.Segmenter('zh-Hant',{granularity:'grapheme'});
const notesDefault = () => [
  '今天\n\n把桌上的東西收好。\n晚一點泡茶，看看窗外。',
  '待辦\n\n□ 整理照片\n□ 把書放回書架',
  '隨手記\n\n想寫什麼，就從這裡開始。',
];
const apps = [
  {id:'notes', label:'記事本', short:'筆記', x:250,y:96,w:830,h:522, color:'#f2cb82'},
  {id:'draw', label:'畫布', short:'繪圖', x:217,y:91,w:865,h:536, color:'#99d8c9'},
  {id:'game', label:'拾光', short:'遊戲', x:277,y:68,w:760,h:566, color:'#c5bafa'},
  {id:'settings', label:'設定', short:'設定', x:307,y:150,w:700,h:405, color:'#b6d4e7'},
];
const time = () => window.roomClock?.now() ?? new Date();   // 跟房間其他東西看同一個時間；單獨開的示範頁沒有，就用現在
const clock = new Intl.DateTimeFormat('zh-TW',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const date = new Intl.DateTimeFormat('zh-TW',{month:'long',day:'numeric',weekday:'short'});

function glyph(c, id, x, y, s) {
  c.save();
  c.translate(x,y);
  c.scale(s/40,s/40);
  c.lineCap='round';
  c.lineJoin='round';
  const stroke='#173c47';
  if(id==='notes'){
    box(c,9,5,22,30,'#fff3cc',4);
    for(let y=13;y<=27;y+=7) line(c,[[13,y],[27,y]],stroke,2);
  } else if(id==='draw'){
    line(c,[[12,28],[28,12]],stroke,7);
    path(c,[[8,33],[12,21],[20,29]],'#f0fff5');
    disk(c,30,10,4,'#f0fff5');
  } else if(id==='game'){
    box(c,5,12,30,18,stroke,8);
    line(c,[[11,21],[20,21]],'#e9e1ff',2);
    line(c,[[15.5,16.5],[15.5,25.5]],'#e9e1ff',2);
    disk(c,27,19,2,'#e9e1ff');
    disk(c,30,23,2,'#e9e1ff');
  } else if(id==='settings'){
    [12,20,28].forEach((v,i)=>{
      line(c,[[8,v],[32,v]],stroke,2);
      disk(c,[15,24,18][i],v,4,stroke);
    });
  } else {
    c.beginPath();
    c.arc(20,21,11,-.87,4.01);
    c.strokeStyle=stroke;
    c.lineWidth=3;
    c.stroke();
    line(c,[[20,5],[20,19]],stroke,3);
  }
  c.restore();
}

const includes = (x,y,a,b,w,h) => x>=a && y>=b && x<a+w && y<b+h;
const segments = s => Array.from(segmenter.segment(s), part => part.segment);

export function createComputer(options = {}) {
  const frame = surface(W,H,options), c = frame.c;
  const backgrounds = themes.map((_,i)=>landscape(W,H,i));
  const paper = canvas(784,384), p = paper.getContext('2d');
  let on=true, boot=.75, wallpaper=0, windows=[], drag=null;
  let note=0, notes=notesDefault(), caret=0, selection=0, composing='', noteScroll=0, editing=false;
  let strokes=[], cleared=null, active=null, brush=0, size=1, erasing=false, points=0;
  let blink=0, lastMinute=-1, displayTime=time(), gameFrame=0;
  let rowSource=null, rowCache=[];

  function focused(id) { return windows.at(-1)?.id===id; }
  function textFocus() { return on && !boot && focused('notes') && editing; }
  function changed() { frame.dirty(); frame.change(); }
  function repaintPaper() {
    p.clearRect(0,0,paper.width,paper.height);
    for (const stroke of strokes) {
      if (stroke.xy.length) drawPoint(stroke,0);
      for (let i=2;i<stroke.xy.length;i+=2) drawPoint(stroke,i);
    }
  }
  function drawPoint(stroke,i) {
    const {xy,b,s} = stroke;
    p.globalCompositeOperation = b===-1 ? 'destination-out' : 'source-over';
    p.lineCap='round';
    if (!i) disk(p,xy[0],xy[1],sizes[s]/2,colors[b] || '#000');
    else line(p,[[xy[i-2],xy[i-1]],[xy[i],xy[i+1]]],colors[b] || '#000',sizes[s]);
    p.globalCompositeOperation='source-over';
  }
  function commitStroke() {
    if (!active) return;
    active=null;
    changed();
  }

  const game = createGame(changed);

  function open(id) {
    const definition = apps.find(a=>a.id===id);
    if (!definition) return;
    const selected = windows.find(w=>w.id===id) || {...definition};
    windows=windows.filter(w=>w!==selected);
    windows.push(selected);
    editing=id==='notes';
    composing='';
    frame.sound('mouse_click');
    frame.dirty();
  }

  function power(value) {
    value=Boolean(value);
    if(on===value) return;
    commitStroke();
    on=value;
    boot=on ? .75 : 0;
    drag=null;
    editing=false;
    composing='';
    frame.sound('switch');
    changed();
  }

  function noteRows() {
    const source=notes[note];
    c.font='500 24px '+font;
    if(source===rowSource) return rowCache;
    const result=[{start:0,end:0,text:''}];
    let at=0;
    for (const part of segmenter.segment(source)) {
      let row=result.at(-1);
      if (part.segment==='\n') {
        at+=1;
        result.push({start:at,end:at,text:''});
        continue;
      }
      if (row.text && c.measureText(row.text+part.segment).width>542) {
        row={start:at,end:at,text:''};
        result.push(row);
      }
      row.text+=part.segment;
      at+=part.segment.length;
      row.end=at;
    }
    rowSource=source;
    rowCache=result;
    return result;
  }
  function caretRow(rows, value) {
    return Math.max(0,rows.findLastIndex(row=>row.start<=value));
  }
  function placeAt(row,x) {
    let position=row.start, width=0;
    for (const char of segments(row.text)) {
      const step=c.measureText(char).width;
      if (x<width+step/2) break;
      width+=step;
      position+=char.length;
    }
    return position;
  }
  function scrollToCaret() {
    const row=caretRow(noteRows(),caret);
    noteScroll=Math.max(0,Math.min(row,Math.max(noteScroll,row-9)));
  }
  function setCaret(next, extend=false) {
    caret=next;
    if(!extend) selection=caret;
    blink=0;
    scrollToCaret();
    frame.dirty();
  }
  function insert(text) {
    const left=Math.min(caret,selection), right=Math.max(caret,selection);
    const source=notes[note];
    const room=maxNote-source.length+right-left;
    text=text.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,'');
    if (text.length>room) {
      let end=0;
      for (const {segment} of segmenter.segment(text)) {
        if(end+segment.length>room) break;
        end+=segment.length;
      }
      text=text.slice(0,end);
    }
    const next=source.slice(0,left)+text+source.slice(right);
    notes[note]=next;
    composing='';
    setCaret(left+text.length);
    if(next!==source) changed();
  }
  function noteKey(e) {
    const source=notes[note];
    const left=()=>Array.from(segmenter.segment(source.slice(0,caret))).at(-1)?.index ?? 0;
    const right=()=>caret+(segmenter.segment(source.slice(caret))[Symbol.iterator]().next().value?.segment.length || 0);
    if (e.isComposing || e.key==='Process' || e.key==='Dead') return false;
    if (e.metaKey || e.ctrlKey) {
      if(e.key.toLowerCase()==='a'){selection=0;setCaret(source.length,true);return true;}
      return false;
    }
    switch(e.key) {
      case 'Backspace':
      case 'Delete':
        if(caret===selection) selection=e.key==='Backspace' ? left() : right();
        insert('');
        break;
      case 'ArrowLeft': setCaret(!e.shiftKey && caret!==selection ? Math.min(caret,selection) : left(),e.shiftKey); break;
      case 'ArrowRight': setCaret(!e.shiftKey && caret!==selection ? Math.max(caret,selection) : right(),e.shiftKey); break;
      case 'ArrowUp':
      case 'ArrowDown':
      case 'Home':
      case 'End': {
        const rows=noteRows(), index=caretRow(rows,caret), row=rows[index];
        if(e.key==='Home' || e.key==='End') setCaret(e.key==='Home' ? row.start : row.end,e.shiftKey);
        else {
          const next=rows[index+(e.key==='ArrowUp' ? -1 : 1)];
          if(next) setCaret(placeAt(next,c.measureText(source.slice(row.start,caret)).width),e.shiftKey);
        }
        break;
      }
      case 'Enter': insert('\n'); break;
      default:
        if (typeof e.key!=='string' || !e.key || segments(e.key).length!==1) return false;
        insert(e.key);
    }
    frame.sound('key_click');
    return true;
  }

  function key(e) {
    if (!on || boot || !e) return false;
    const type=inputTypes(e);
    if (textFocus()) {
      if(type==='text' && typeof e.text==='string') { insert(e.text); return true; }
      if(type==='composition') { composing=String(e.text ?? '').slice(0,150);blink=0;frame.dirty();return true; }
      if(type==='keydown') return noteKey(e);
    }
    if(focused('game') && type==='keydown' && game.key(e.key)) {frame.dirty();return true;}
    return false;
  }

  function desktop() {
    c.drawImage(backgrounds[wallpaper],0,0);
    box(c,18,20,239,53,'#101e37a8',15);
    disk(c,43,46,6,'#8cdbc7');
    ink(c,'晴嶼工作桌',64,56,27,'#f4fbfa',730);
    apps.forEach((a,i)=>{
      const y=103+i*125;
      box(c,38,y,66,63,a.color,16);
      glyph(c,a.id,49,y+10,44);
      box(c,20,y+72,102,34,'#14243ad9',9);
      c.textAlign='center';
      ink(c,a.label,71,y+97,25,'#fff',650);
      c.textAlign='left';
    });
    for(const win of windows) drawWindow(win);
    box(c,0,650,W,70,'#142637');
    box(c,0,650,W,1,'#b4d5e158');
    apps.forEach((a,i)=>{
      const x=18+i*127;
      box(c,x,662,114,47,focused(a.id)?'#41616d':'#243c4e',11);
      box(c,x+8,670,30,30,a.color,7);
      glyph(c,a.id,x+9,671,28);
      ink(c,a.short,x+44,694,23,'#f6f8fc',680);
      if(windows.some(w=>w.id===a.id)) box(c,x+47,704,35,2,'#aee8cf',1);
    });
    c.textAlign='right';
    ink(c,date.format(displayTime),1137,694,23,'#c2d8de',600);
    ink(c,clock.format(displayTime),1247,695,35,'#fff',740);
    c.textAlign='left';
  }

  function drawWindow(w) {
    const {x,y} = w;
    c.shadowColor='#071722a0';
    c.shadowBlur=30;
    c.shadowOffsetY=12;
    box(c,x,y,w.w,w.h,'#f1f5f3',17);
    c.shadowBlur=0;
    c.shadowOffsetY=0;
    c.save();
    c.beginPath();c.roundRect(x,y,w.w,w.h,17);c.clip();
    c.translate(x,y);
    box(c,0,0,w.w,58,focused(w.id)?'#eff7f4':'#dbe5e3');
    box(c,16,11,36,36,w.color,9);
    glyph(c,w.id,19,14,30);
    ink(c,w.label,65,39,28,'#18343c',750);
    box(c,w.w-52,10,42,38,'#dce8e5',9);
    line(c,[[w.w-38,22],[w.w-24,36]],'#2b4750',2.5);
    line(c,[[w.w-24,22],[w.w-38,36]],'#2b4750',2.5);
    box(c,0,57,w.w,1,'#c1d1cf');
    if(w.id==='notes') drawNotes(w);
    if(w.id==='draw') drawDrawing(w);
    if(w.id==='game') game.draw(c);
    if(w.id==='settings') drawSettings(w);
    c.restore();
  }

  function drawNotes(w) {
    box(c,0,58,222,w.h-58,'#e2ede8');
    ink(c,'我的筆記',24,108,22,'#4a6466',700);
    notes.forEach((value,i)=>{
      const y=132+i*83;
      box(c,12,y,198,70,i===note?'#bcdad1':'#eef4f0',10);
      const title=segments(value.split('\n')[0]).slice(0,7).join('') || '空白筆記';
      ink(c,title,25,y+32,24,'#18353a',730);
      ink(c,'筆記 '+(i+1),25,y+57,18,'#4b6465',650);
    });
    ink(c,'本機儲存',24,486,21,'#4b6465',600);
    box(c,222,58,w.w-222,w.h-58,'#fffdf7');
    c.save();
    c.beginPath();c.rect(240,77,568,382);c.clip();
    const rows=noteRows(), selectedRow=caretRow(rows,caret);
    c.font='500 24px '+font;
    for(let i=noteScroll;i<Math.min(rows.length,noteScroll+10);i++){
      const row=rows[i], y=113+(i-noteScroll)*36;
      const l=Math.max(row.start,Math.min(caret,selection));
      const r=Math.min(row.end,Math.max(caret,selection));
      if(r>l && textFocus()) {
        const x=254+c.measureText(notes[note].slice(row.start,l)).width;
        box(c,x,y-26,c.measureText(notes[note].slice(l,r)).width,33,'#b7ddd5',3);
      }
      ink(c,row.text,254,y,24);
      if(i===selectedRow && textFocus()) {
        const x=254+c.measureText(notes[note].slice(row.start,caret)).width;
        if(composing) {
          const width=c.measureText(composing).width;
          box(c,x,y-25,width,30,'#e0eee5');
          ink(c,composing,x,y,24);
          box(c,x,y+4,width,2,'#248173');
        } else if(blink<.55) box(c,x,y-25,2,30,'#26756a');
      }
    }
    c.restore();
    ink(c,'點一下文字即可編輯',254,492,20,'#566f71',550);
    c.textAlign='right';
    ink(c,notes[note].length+' 字元',805,492,20,'#566f71',650);
    c.textAlign='left';
  }

  function drawDrawing() {
    box(c,0,58,865,478,'#e3eeea');
    colors.forEach((color,i)=>{
      box(c,18+i*46,70,41,43,i===brush&&!erasing?'#90bdae':'#f2f7f2',9);
      disk(c,38+i*46,91,13,color);
    });
    sizes.forEach((width,i)=>{
      box(c,259+i*44,70,40,43,i===size?'#90bdae':'#f2f7f2',8);
      disk(c,279+i*44,91,Math.max(2,width/2),'#33564f');
    });
    [['橡皮擦',414,105,erasing],['復原',529,76,false],['清空',616,75,false]].forEach(([label,x,w,enabled])=>{
      box(c,x,70,w,43,enabled?'#90bdae':'#f2f7f2',9);
      ink(c,label,x+14,100,23,'#254846',650);
    });
    box(c,39,124,786,386,'#a9bfba',4);
    box(c,40,125,784,384,'#fffaf0');
    c.drawImage(paper,40,125);
  }

  function drawSettings(w) {
    box(c,0,58,w.w,w.h-58,'#f2f7f3');
    ink(c,'桌布',30,118,34,'#18353a',750);
    ink(c,'選一張喜歡的風景',31,156,23,'#4a6668',550);
    themes.forEach((theme,i)=>{
      const x=28+i*220;
      box(c,x,185,206,175,i===wallpaper?'#b8dbcb':'#e3eeea',12);
      c.save();
      c.beginPath();c.roundRect(x+8,193,190,108,8);c.clip();
      c.drawImage(backgrounds[i],x+8,193,190,108);
      c.restore();
      ink(c,theme.label,x+15,338,27,'#254846',730);
      if(i===wallpaper) ink(c,'使用中',x+107,336,20,'#25584f',650);
    });
  }

  function drawingPointer(type,x,y) {
    if(type==='down' && y>=70 && y<113){
      const color=Math.floor((x-18)/46), width=Math.floor((x-259)/44);
      if(color>=0 && color<colors.length) {brush=color;erasing=false;}
      else if(width>=0 && width<sizes.length) size=width;
      else if(x>=414&&x<519) erasing=!erasing;
      else if(x>=529&&x<605&&(cleared||strokes.length)) {
        if(cleared) {   // 剛清空：一次救回整張，跟桌上畫圖一樣
          strokes=cleared;cleared=null;
          points=strokes.reduce((n,s)=>n+s.xy.length/2,0);
        } else points-=strokes.pop().xy.length/2;
        repaintPaper();changed();
      } else if(x>=616&&x<691&&strokes.length) {
        cleared=strokes;strokes=[];points=0;repaintPaper();changed();
      }
      frame.dirty();
      return;
    }
    if(type==='down' && includes(x,y,40,125,784,384)) {
      if(points>=maxPoints || strokes.length>=maxStrokes) return;
      active={b:erasing?-1:brush,s:size,xy:[]};
      strokes.push(active);cleared=null;
      frame.sound('pencil');
    }
    if(!active || !['down','move','up'].includes(type)) return;
    const px=Math.round(finite(x-40,0,783)),py=Math.round(finite(y-125,0,383));
    const xy=active.xy, dx=px-xy.at(-2), dy=py-xy.at(-1);
    if(points<maxPoints && (!xy.length || dx*dx+dy*dy>=4)) {
      xy.push(px,py);points++;
      drawPoint(active,xy.length-2);
      frame.dirty();
    }
    if(type==='up') commitStroke();
  }

  function pointer(type,u,v,detail={}) {
    if(!on || boot || !Number.isFinite(u) || !Number.isFinite(v)) return false;
    const x=u*W,y=v*H;
    if(drag) {
      if(type==='move'||type==='up') {
        drag.win.x=finite(x-drag.x,4,W-drag.win.w-4);
        drag.win.y=finite(y-drag.y,4,646-drag.win.h);
        frame.dirty();
      }
      if(type==='up') drag=null;
      return true;
    }
    if(active) {
      const win=windows.at(-1);
      drawingPointer(type,x-win.x,y-win.y);
      return true;
    }
    if(type==='up') return false;
    if(type==='wheel'){
      if(focused('notes')) {
        const win=windows.at(-1);
        if(includes(x,y,win.x+222,win.y+58,win.w-222,407)){
          const delta=typeof detail==='number'?detail:detail?.deltaY;
          noteScroll=finite(noteScroll+(delta<0?-3:3),0,Math.max(0,noteRows().length-10));
          frame.dirty();
          return true;
        }
      }
      return false;
    }
    if(type==='down' && y>=650) {
      const a=apps[Math.floor((x-18)/127)];
      if(a) open(a.id);
      return !!a;
    }
    const hit=windows.findLast(w=>includes(x,y,w.x,w.y,w.w,w.h));
    if(!hit) {
      if(type==='down'){
        const a=apps.find((_,i)=>includes(x,y,20,103+i*125,102,106));
        if(a){open(a.id);return true;}
        editing=false;composing='';frame.dirty();
      }
      return false;
    }
    if(type!=='down') return false;
    if(hit!==windows.at(-1)) open(hit.id);
    const lx=x-hit.x, ly=y-hit.y;
    if(ly<58) {
      if(lx>=hit.w-55) {
        windows.pop();composing='';editing=false;frame.sound('mouse_click');
      } else drag={win:hit,x:lx,y:ly};
      frame.dirty();
      return true;
    }
    if(hit.id==='notes'){
      editing=true;composing='';
      if(lx<222 && ly>=132 && ly<368) {
        const next=Math.floor((ly-132)/83);
        if(next<3){note=next;noteScroll=0;setCaret(0);}
      } else if(lx>=222 && ly<475) {
        const rows=noteRows();
        const index=finite(noteScroll+Math.floor((ly-82)/36),0,rows.length-1);
        setCaret(placeAt(rows[index],lx-254));
      }
      frame.dirty();
    }
    if(hit.id==='draw') drawingPointer(type,lx,ly);
    if(hit.id==='game' && game.pointer(lx,ly)) {frame.sound('mouse_click');frame.dirty();}
    if(hit.id==='settings' && ly>=185 && ly<360 && lx>=28 && lx<674) {
      wallpaper=Math.floor((lx-28)/220);
      frame.sound('mouse_click');changed();
    }
    return true;
  }

  function update(dt) {
    dt=finite(dt,0,.1);
    if(on) {
      if(boot>0){boot=Math.max(0,boot-dt);frame.dirty();}
      else {
        const minute=Math.floor(time()/60000);
        if(minute!==lastMinute){lastMinute=minute;displayTime=time();frame.dirty();}
        if(textFocus()){
          const visible=blink<.55;
          blink=(blink+dt)%1.1;
          if(!composing && visible!==(blink<.55)) frame.dirty();
        }
        if(focused('game') && game.running()) {
          gameFrame+=dt;
          if(gameFrame>=1/30){game.advance(gameFrame);gameFrame=0;frame.dirty();}
        } else gameFrame=0;
      }
    }
    return frame.paint(()=>{
      if(!on){box(c,0,0,W,H,'#070b0e');return;}
      if(boot) {
        box(c,0,0,W,H,gradient(c,0,0,W,H,['#132a3d','#215b5c']));
        c.textAlign='center';
        ink(c,'晴嶼',640,349,72,'#eaf8ed',760);
        ink(c,'正在啟動',640,401,26,'#d3ebe2',600);
        c.textAlign='left';
        box(c,528,432,224,6,'#ffffff30',3);
        box(c,528,432,224*(1-boot/.75),6,'#a5ebce',3);
        return;
      }
      desktop();
    });
  }

  function getState() {
    return {version:1,on,wallpaper,notes:[...notes],strokes:strokes.map(s=>({...s,xy:[...s.xy]})),best:game.best()};
  }

  function setState(state) {
    if(!state || typeof state!=='object') return;
    if(typeof state.on==='boolean' && state.on!==on){on=state.on;boot=on ? .75 : 0;}
    wallpaper=Math.trunc(finite(state.wallpaper,0,themes.length-1));
    const defaults=notesDefault();
    notes=defaults.map((fallback,i)=>typeof state.notes?.[i]==='string'?state.notes[i].slice(0,maxNote):fallback);
    active=null;drag=null;points=0;strokes=[];cleared=null;
    if(Array.isArray(state.strokes)){
      for(const item of state.strokes.slice(0,maxStrokes)){
        if(!Array.isArray(item?.xy)) continue;
        const stroke={b:Math.trunc(finite(item.b,-1,colors.length-1)),s:Math.trunc(finite(item.s,0,sizes.length-1)),xy:[]};
        for(let i=0;i+1<item.xy.length && points<maxPoints;i+=2){
          stroke.xy.push(Math.round(finite(item.xy[i],0,783)),Math.round(finite(item.xy[i+1],0,383)));
          points++;
        }
        if(stroke.xy.length) strokes.push(stroke);
      }
    }
    caret=0;selection=0;noteScroll=0;composing='';
    game.restore(state.best);
    repaintPaper();frame.dirty();
  }

  return {canvas:frame.screen,update,power,isOn:()=>on,pointer,key,getState,setState,dispose:frame.dispose,acceptsText:textFocus};
}
