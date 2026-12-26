import {createComputer,createTV} from './index.js';

const get=id=>document.getElementById(id);
const input=get('text');
const storage='room-screens-demo-v1';
const computer=createComputer({onChange:save}), tv=createTV({onChange:save});
let composing=false, last=performance.now();

function refreshControls(){
  get('computer-power').setAttribute('aria-pressed',String(computer.isOn()));
  get('tv-power').setAttribute('aria-pressed',String(tv.isOn()));
  get('volume').value=tv.getState().volume*100;
}

function save(){
  try {
    localStorage.setItem(storage,JSON.stringify({computer:computer.getState(),tv:tv.getState()}));
  } catch (error) {
    if(error.name!=='SecurityError' && error.name!=='QuotaExceededError') throw error;
  }
  refreshControls();
}
try {
  const data=JSON.parse(localStorage.getItem(storage));
  if(data){computer.setState(data.computer);tv.setState(data.tv);}
} catch (error) {
  if(!(error instanceof SyntaxError) && error.name!=='SecurityError') throw error;
}

function forward(module,event,type){
  const bounds=module.canvas.getBoundingClientRect();
  return module.pointer(type,(event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height,event);
}

function setup(module,container,label){
  const screen=module.canvas;
  screen.tabIndex=0;
  screen.setAttribute('aria-label',label);
  get(container).append(screen);
  let active=null;
  screen.addEventListener('pointerdown',event=>{
    if(active!==null || event.button!==0) return;
    active=event.pointerId;
    screen.setPointerCapture(active);
    forward(module,event,'down');
    if(module===computer && computer.acceptsText()) input.focus({preventScroll:true});
    else screen.focus({preventScroll:true});
    event.preventDefault();
  });
  screen.addEventListener('pointermove',event=>{
    if(event.pointerId===active) forward(module,event,'move');
  });
  function release(event) {
    if(event.pointerId!==active) return;
    active=null;
    forward(module,event,'up');
  }
  screen.addEventListener('pointerup',release);
  screen.addEventListener('pointercancel',release);
  screen.addEventListener('lostpointercapture',release);
  screen.addEventListener('wheel',event=>{
    if(forward(module,event,'wheel')) event.preventDefault();
  },{passive:false});
  screen.addEventListener('keydown',event=>{
    if(module.key(event)) event.preventDefault();
  });
}

setup(computer,'computer','晴嶼工作桌');
setup(tv,'tv','電視畫面');

input.addEventListener('keydown',event=>{
  if(composing || event.isComposing) return;
  const navigation=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter','Backspace','Delete'];
  if((navigation.includes(event.key) || ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a')) && computer.key(event)) event.preventDefault();
});
input.addEventListener('beforeinput',event=>{
  if(composing || event.isComposing) return;
  const key={deleteContentBackward:'Backspace',deleteContentForward:'Delete',insertLineBreak:'Enter',insertParagraph:'Enter'}[event.inputType];
  if(key && computer.key({type:'keydown',key})) event.preventDefault();
});
input.addEventListener('compositionstart',()=>{composing=true;});
input.addEventListener('compositionupdate',event=>computer.key({type:'composition',text:event.data}));
input.addEventListener('compositionend',event=>{
  composing=false;
  computer.key({type:'text',text:event.data});
  input.value='';
});
input.addEventListener('input',event=>{
  if(composing || event.isComposing || ['insertCompositionText','insertFromComposition'].includes(event.inputType))return;
  if(input.value) computer.key({type:'text',text:input.value});
  input.value='';
});
input.addEventListener('blur',()=>computer.key({type:'composition',text:''}));

get('computer-power').onclick=()=>computer.power(!computer.isOn());
get('tv-power').onclick=()=>tv.power(!tv.isOn());
get('prev').onclick=tv.prevChannel;
get('next').onclick=tv.nextChannel;
get('volume').oninput=event=>tv.setVolume(Number(event.target.value)/100);
refreshControls();

function paint(now) {
  const dt=(now-last)/1000;
  last=now;
  computer.update(dt);
  tv.update(dt);
  requestAnimationFrame(paint);
}
requestAnimationFrame(paint);
