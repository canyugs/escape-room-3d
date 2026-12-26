// 窗外的其他頻道：2 海底、3 月球、4 巨大的貓。全部用著色器畫在一顆大球上，第一次轉台才建立；平常沒有這顆球。
import * as T from 'three';
export const NAMES = ['街上', '海底', '月球', '一隻很大的貓'];
const frag = `uniform float night,gain,time;uniform int ch;varying vec3 d;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
float px;                                                  // 一個像素多寬，邊緣用它來反鋸齒
float fill(float k){return clamp(.5-k/px,0.,1.);}
float ell(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y)*min(1.,.6+k*.4);}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
vec3 sea(vec2 p){float y=p.y;vec3 c=mix(vec3(.010,.085,.20),vec3(.10,.50,.62),smoothstep(-.55,.75,y));
float r=p.x/(1.6-y)*7.;c+=vec3(.35,.6,.55)*pow(ns(vec2(r+time*.12,time*.1))*ns(vec2(r*2.3-time*.09,3.)),2.)*smoothstep(-.5,.6,y)*1.1;
vec2 w=p-vec2(mod(time*.035+.9,3.4)-1.7,.2+.02*sin(time*.4));float b=min(ell(w,vec2(.30,.062)),seg(w,vec2(-.27,.0),vec2(-.37,.05+.02*sin(time*1.3)),.012));c=mix(c,c*.55,fill(b));   // 遠處游過的鯨魚
for(int i=0;i<4;i++){float f=float(i),x=p.x*(9.-f)+f*3.7,id=floor(x),h=h1(vec2(id,f)),t=(y+.62-.05*f)/(.16+.30*h);if(h<.4)continue;float s=fract(x)-.5+.28*sin(y*13.+time*.9+h*20.)*t;c=mix(c,mix(vec3(.02,.13,.10),vec3(.10,.36,.16),t)*(.6+.12*f),clamp((.20*(1.-t)-abs(s))/(px*9.)+.5,0.,1.)*step(t,1.));}
float g=-.36+.035*fbm(vec2(p.x*3.,1.));if(y<g){float k=(g-y)*6.;c=mix(vec3(.42,.46,.36),vec3(.16,.24,.24),clamp(k*.4,0.,1.))*(.72+.4*ns(vec2(p.x*26.+8.*fbm(p*5.),y*70.)))+vec3(.2,.3,.25)*pow(1.-abs(ns(p*vec2(14.,34.)+time*.35)*2.-1.),6.)*.6;}
for(int i=0;i<13;i++){float f=float(i),h=h1(vec2(f,3.)),k=h1(vec2(f,8.)),s=.030+.045*k,dir=h>.5?1.:-1.,x=mod(h*7.+time*(.035+.06*k)*dir+1.4,2.8)-1.4;vec2 q=(p-vec2(x,-.26+.62*h1(vec2(f,5.))+.012*sin(time*1.1+f)))/s;q.x*=dir;q.y+=.07*sin(q.x*3.-time*7.+f)*smoothstep(.5,-1.2,q.x);px/=s;
float body=ell(q,vec2(1.,.52)),tail=max(abs(q.y)-(-q.x-.72)*.62,-q.x-1.45),fin=max(ell(q-vec2(-.1,.42),vec2(.42,.30)),-q.y);float a=fill(min(body,min(tail,fin)));vec3 col=k>.66?vec3(1.,.42,.08):k>.33?vec3(.98,.80,.16):vec3(.35,.55,.95);col=mix(col,vec3(.97),step(abs(abs(q.x-.12)-.30),.085)*step(.33,k));col*=.62+.45*smoothstep(-.6,.5,q.y);col=mix(col,vec3(1.),fill(length(q-vec2(.62,.12))-.13));col=mix(col,vec3(.02),fill(length(q-vec2(.65,.12))-.07));c=mix(c,col,a*.96);px*=s;}
for(int i=0;i<16;i++){float f=float(i),h=h1(vec2(f,21.)),v=mod(h*3.+time*(.05+.05*h),1.3)-.5;float l=length(p-vec2(-.9+1.8*h1(vec2(f,4.))+.012*sin(time*2.+f),v))-(.005+.010*h);c+=vec3(.5,.7,.7)*fill(abs(l)-.0012);}return c;}
vec3 moon(vec2 p){vec3 c=vec3(.002,.003,.006);vec2 s=p*90.,i=floor(s);float h=h1(i);c+=step(.93,h)*vec3(1.,.95,.88)*(h-.92)*14.*smoothstep(.34,.0,length(fract(s)-.5));
vec2 e=(p-vec2(.21,.20))/.125;float l=length(e);c+=vec3(.12,.30,.7)*exp(-max(l-1.,0.)*9.)*.5*step(1.,l);if(l<1.02){vec3 n=vec3(e,sqrt(max(0.,1.-l*l)));vec2 q=vec2(atan(n.x,n.z)+time*.02,n.y*1.3);float land=smoothstep(.50,.54,fbm(q*2.2+4.)),cl=smoothstep(.50,.72,fbm(q*vec2(2.6,5.)+vec2(time*.012,9.)));vec3 k=mix(vec3(.02,.13,.42),mix(vec3(.10,.30,.09),vec3(.46,.36,.18),fbm(q*5.)),land);k=mix(k,vec3(.95),cl);k*=.05+1.25*max(0.,dot(n,normalize(vec3(-.65,.4,.65))));c=mix(c,k,fill((l-1.)*.125));}
float hill=-.10+.10*fbm(vec2(p.x*2.6+2.,1.))-.05,far=-.055+.09*fbm(vec2(p.x*4.+9.,5.))-.045;if(p.y<far)c=vec3(.20)*(.6+.7*fbm(p*vec2(12.,30.)));
if(p.y<hill){float z=.35/(hill-p.y+.10);vec2 q=vec2(p.x*z*2.2,z*3.);float a=fbm(q*3.);c=vec3(.40,.39,.37)*(.62+.6*a)*(.75+.5*smoothstep(.0,.35,hill-p.y));for(int j=0;j<2;j++){vec2 u=q*(1.+float(j)*1.3)+float(j)*4.,w=floor(u),v=fract(u)-.5;float k=h1(w+float(j)*9.);if(k<.45){float R=.16+.26*k,m=length(v)/R;c*=1.+.75*smoothstep(1.35,1.,m)*smoothstep(.75,1.,m)*(v.y+v.x>0.?1.:.2)-.55*smoothstep(1.,.55,m)*(.7-v.x-v.y);}}}
float hop=abs(sin(time*2.1)),x=-.24;vec2 q=(p-vec2(x,-.115+.018*hop))/.10;px/=.10;   // 玉兔：搗麻糬
float body=min(ell(q-vec2(0.,.05),vec2(.42,.52)),ell(q-vec2(.10,.72),vec2(.33,.29)));body=min(body,min(seg(q,vec2(-.02,.95),vec2(-.10,1.50),.085),seg(q,vec2(.18,.95),vec2(.24,1.52),.085)));body=min(body,length(q-vec2(-.44,-.18))-.14);body=min(body,seg(q,vec2(.2,.3),vec2(.72,.42),.08));vec3 k=vec3(.92,.91,.88)*(.55+.5*smoothstep(.6,-.5,q.x));k=mix(k,vec3(.95,.55,.55),fill(min(seg(q,vec2(-.03,1.02),vec2(-.10,1.44),.030),seg(q,vec2(.185,1.02),vec2(.235,1.46),.030))));k=mix(k,vec3(.55,.05,.05),fill(length(q-vec2(.24,.76))-.045));
float pole=min(seg(q,vec2(.72,.0),vec2(.72,.95),.035),seg(q,vec2(.72,.02),vec2(.72,.22),.10));c=mix(c,vec3(.45,.27,.13),fill(pole));c=mix(c,k,fill(body));vec2 m=q+vec2(0.,.18*hop);float tub=max(abs(m.x-.72)-.30+.12*(.0-m.y),max(m.y-.02,-m.y-.42));c=mix(c,vec3(.36,.21,.10)*(1.-.4*(m.x-.6)),fill(tub));px*=.10;return c;}
vec3 cat(vec2 p){p/=.74;px/=.74;p-=vec2(.27*clamp(sin(time*.32+.7)*3.,-1.,1.)+.012*sin(time*.5),.02+.010*sin(time*.8));vec3 c=mix(vec3(.72,.80,.86),vec3(.30,.50,.78),smoothstep(-.1,.7,p.y));vec2 s=vec2(abs(p.x),p.y);
float ang=atan(p.x,p.y+.12),fur=ns(vec2(ang*46.,length(p+vec2(0.,.12))*16.))*.6+ns(vec2(ang*120.,length(p)*34.))*.4,head=ell(p-vec2(0.,-.02),vec2(.60,.47))+(fur-.5)*.03;
vec2 e=s-vec2(.36,.36);e=mat2(.90,.43,-.43,.90)*e;float ear=max(abs(e.x)-(.20-e.y)*.50,-e.y-.20)+(fur-.5)*.02;vec3 base=mix(vec3(.80,.40,.13),vec3(.96,.60,.26),fur);
float st=smoothstep(.30,.75,sin(s.x*44.+1.2+2.*ns(p*8.))*.5+.5)*smoothstep(.13,.24,p.y)*smoothstep(.24,.12,s.x)+smoothstep(.45,.8,sin(p.y*42.+s.x*16.)*.5+.5)*smoothstep(.36,.47,s.x);vec3 coat=mix(base,vec3(.45,.17,.05)*(.7+.6*fur),clamp(st,0.,1.)*.85);
c=mix(c,coat*.9,fill(ear));c=mix(c,vec3(.86,.50,.46)*(.7+.4*fur),fill(max(abs(e.x)-(.13-e.y)*.42,-e.y-.17)));c=mix(c,coat*(.72+.35*smoothstep(.6,.1,length(p))),fill(head));
float mz=min(ell(s-vec2(.062,-.165),vec2(.098,.075)),ell(p-vec2(0.,-.235),vec2(.085,.06)))+(fur-.5)*.022;c=mix(c,vec3(.97,.94,.89)*(.80+.25*fur),clamp(.5-mz/.02,0.,1.));
float bl=mod(time,6.5),lid=1.-smoothstep(.0,.11,bl)*(1.-smoothstep(.16,.32,bl)),R=.112;vec2 q=s-vec2(.195,.055);q=mat2(.985,-.17,.17,.985)*q;float eye=max(length(q-vec2(0.,-.045))-.142,length(q-vec2(0.,.045))-.142);eye=max(eye,abs(q.y)-lid*.105);
c=mix(c,vec3(.10,.045,.03),fill(eye-.013));vec2 look=vec2(.030*sin(time*.6)*smoothstep(-.2,.6,sin(time*.23)),.008*sin(time*.9));vec2 o=vec2(p.x-sign(p.x)*.195,p.y-.055)-look;float l=length(o);vec3 iris=mix(vec3(.93,.83,.22),vec3(.30,.58,.18),smoothstep(.03,.105,l))*(.75+.45*ns(vec2(atan(o.x,o.y)*16.,l*30.)))*(1.+night*2.2);iris*=1.-.55*smoothstep(.03,.10,q.y+.02);
float open=.020+.012*sin(time*.7)+.030*night;iris=mix(iris,vec3(.006),fill(max(length(o*vec2(.085/open,1.))-.085,-1.)*open/.085));iris=mix(iris,vec3(1.),fill(length(o-vec2(-.032,.038))-.016)*.95);iris+=.35*fill(length(o-vec2(.030,-.036))-.008);c=mix(c,iris,fill(eye));
vec2 n=p-vec2(0.,-.095);float nose=max(max(abs(n.x)-(.034+n.y*.9),n.y-.020),-n.y-.034)-.008;c=mix(c,vec3(.88,.42,.42)*(.85+8.*max(0.,n.y)),fill(nose));float line=min(seg(p,vec2(0.,-.135),vec2(0.,-.165),.0025),abs(length(s-vec2(.040,-.158))-.040)+step(-.160,p.y)*.1-.0028);c=mix(c,vec3(.22,.09,.06),fill(line));
for(int i=0;i<3;i++){float f=float(i);vec2 a=s-vec2(.10,-.150-.018*f);float y=a.y-(.10-.10*f)*a.x-.16*a.x*a.x*(1.-f)*.6;c=mix(c,vec3(1.),fill(abs(y)-.0022*(1.-a.x*1.6))*step(0.,a.x)*step(a.x,.42)*.9);c=mix(c,vec3(.35,.2,.15),fill(length(s-vec2(.075+.022*f*(f>1.?.4:1.),-.150-.018*f))-.0035));}return c;}
void main(){vec3 n=normalize(d);vec2 p=vec2(atan(n.x,-n.z),n.y);px=max(1e-4,length(vec2(dFdx(n.x),dFdy(n.y)))*1.1);vec3 c=ch==1?sea(p):ch==2?moon(p):cat(p);c=pow(max(c,0.),vec3(1.75))*.62*(ch==2?1.25:mix(1.,.2,night));gl_FragColor=vec4(max(c,0.)*gain,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createChannels(group, u) {
  let ball = null; const time = { value: 0 }, ch = { value: 0 };
  return { get now() { return ch.value; }, tick(dt) { time.value += dt; }, set(n) { ch.value = n;
    if (n && !ball) { ball = new T.Mesh(new T.SphereGeometry(180, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...u, time, ch }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: frag })); ball.name = 'outside_channel'; ball.frustumCulled = false; ball.raycast = () => {}; group.parent.add(ball); }
    group.visible = !n; if (ball) ball.visible = !!n; } };
}
