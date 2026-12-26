import {box, finite, gradient, ink, inputTypes, surface} from './paint.js';
import {channelFactories, channelNames} from './channels.js';

const W=960,H=540, interval=1/30, transition=.31;

export function createTV(options = {}) {
  const frame=surface(W,H,options), c=frame.c;
  const programs=Array(channelFactories.length);
  let on=true, channel=0, volume=.45, overlay=2, fade=transition, elapsed=0, time=0, tuning=0;

  function update(dt) {
    elapsed+=finite(dt,0,.25);
    if(elapsed>=interval && (on||fade>0)) {
      const step=elapsed-elapsed%interval;
      elapsed%=interval;
      fade=Math.max(0,fade-step);
      overlay=Math.max(0,overlay-step);
      tuning=Math.max(0,tuning-step);
      if(on) time+=step;
      frame.dirty();
    }
    return frame.paint(draw);
  }

  function draw(){
    if(!on) {
      box(c,0,0,W,H,'#060a0f');
      if(fade){
        const p=fade/transition,w=Math.round(W*p),h=Math.max(2,Math.round(H*p*p*.12));
        box(c,(W-w)/2,(H-h)/2,w,h,gradient(c,0,0,W,0,['#102631','#cbe7e5','#102631']),h*.5);
      }
      return;
    }
    programs[channel] ??= channelFactories[channel]();
    programs[channel](c,time);
    if(tuning>0){
      c.globalAlpha=tuning*.52;
      for(let i=0;i<11;i++){
        const y=(time*754+i*47)%H;
        box(c,0,y,W,2+i%4,i%2?'#e6f8f0':'#20323d');
      }
      c.globalAlpha=1;
    }
    if(fade>0) box(c,0,0,W,H,'rgba(5,12,18,'+(.85*fade/transition)+')');
    if(overlay>0){
      c.globalAlpha=Math.min(1,overlay*3);
      const w=286;
      box(c,W-w-28,26,w,87,'#142630ee',12);
      box(c,W-w-27,26,65,87,'#e1ece4',12);
      ink(c,String(channel+1).padStart(2,'0'),W-w-19,78,36,'#183840',790);
      ink(c,channelNames[channel],W-w+51,63,27,'#f2fbf7',750);
      ink(c,'音量',W-w+52,94,20,'#d9ebed',650);
      box(c,W-w+104,79,127,9,'#516973',4);
      box(c,W-w+104,79,127*volume,9,'#a6e2ce',4);
      c.globalAlpha=1;
    }
  }

  function changeChannel(channelIndex) {
    channel=(channelIndex+channelFactories.length)%channelFactories.length;
    overlay=2.3;tuning=.34;time=0;
    if(on) frame.dirty();
    frame.change();
  }

  function setVolume(value){
    if(!Number.isFinite(value)) return;
    const next=finite(value,0,1);
    overlay=2.3;
    if(on) frame.dirty();
    if(volume===next) return;
    volume=next;
    frame.change();
  }

  function power(value){
    value=Boolean(value);
    if(value===on) return;
    on=value;
    fade=transition;
    if(on) overlay=2.3;
    frame.sound(on?'tv_on':'tv_off');
    frame.dirty();frame.change();
  }

  function key(e){
    if(inputTypes(e)!=='keydown') return false;
    if(e.key===' ' || e.key==='Enter'){power(!on);return true;}
    if(!on) return false;
    if(e.key==='ArrowRight') changeChannel(channel+1);
    else if(e.key==='ArrowLeft') changeChannel(channel-1);
    else if(e.key==='ArrowUp') setVolume(volume+.1);
    else if(e.key==='ArrowDown') setVolume(volume-.1);
    else if(/^[1-9]$/.test(e.key) && Number(e.key)<=programs.length) changeChannel(Number(e.key)-1);
    else return false;
    return true;
  }

  function pointer(type,u,v,detail={}) {
    if(!on || !Number.isFinite(u) || !Number.isFinite(v)) return false;
    if(type==='down') {
      if(u>=.68 && v<=.21 && overlay>0) setVolume((u-.81)/.135);
      else changeChannel(channel+(u<.24?-1:1));
      return true;
    }
    if(type==='wheel') {
      setVolume(volume+((typeof detail==='number'?detail:detail?.deltaY)<0?.1:-.1));
      return true;
    }
    return false;
  }

  function setState(state){
    if(!state||typeof state!=='object') return;
    if(typeof state.on==='boolean') on=state.on;
    volume=finite(state.volume,0,1,.45);
    channel=Math.trunc(finite(state.channel,0,channelFactories.length-1));
    overlay=on?2.3:0;fade=0;time=0;tuning=0;
    frame.dirty();
  }

  return {
    canvas:frame.screen,update,power,isOn:()=>on,pointer,key,setVolume,
    nextChannel:()=>changeChannel(channel+1),prevChannel:()=>changeChannel(channel-1),
    getState:()=>({version:1,on,channel,volume}),setState,dispose:frame.dispose,
  };
}
