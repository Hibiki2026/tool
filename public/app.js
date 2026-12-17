const $=s=>document.querySelector(s),play=$('#play'),list=$('#list'),nav=$('nav');
const defaults={style:0,weight:1,color:0,rate:1,grid:true,ghost:true,auto:true,loop:false,sound:true,volume:30};
const pref={...defaults},key='kakijun-settings-v2';
try{Object.assign(pref,JSON.parse(localStorage.getItem(key)))}catch{}
const board=$('.board canvas'),ctx=board.getContext('2d'),dialog=$('dialog');
let paths,i,f,running=false,single,last,frame,metrics=[],audio,noise,voice;
const scale=[.73,1,1.24],colors=['#c33724','#0069ce','#18181b'];
function unlock(){
 if(!pref.sound||!pref.volume)return;
 try{
 if(!audio){
 audio=new (window.AudioContext||window.webkitAudioContext)();
 noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
 const a=noise.getChannelData(0);
 for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1
 }
 if(audio.state==='suspended')audio.resume().catch(()=>{})
 }catch{}
}
function hush(){
 if(!voice)return;
 const t=audio.currentTime;
 voice.gain.gain.cancelScheduledValues(t);
 voice.gain.gain.setTargetAtTime(0,t,.016);
 voice.src.stop(t+.07);voice=null
}
function sound(duration=.48){
 hush();
 if(!audio||!noise||!pref.sound||!pref.volume)return;
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain(),t=audio.currentTime;
 src.buffer=noise;src.loop=true;filter.type='bandpass';
 const freq=[1150,2450,4350,720][pref.style];
 filter.frequency.setValueAtTime(freq*.72,t);filter.frequency.linearRampToValueAtTime(freq*1.25,t+duration);
 const v=pref.volume/100*.22;
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(v,t+.035);
 gain.gain.linearRampToValueAtTime(v*.65,t+duration*.76);gain.gain.linearRampToValueAtTime(0,t+duration);
 src.connect(filter).connect(gain).connect(audio.destination);
 src.start(t,Math.random());src.stop(t+duration+.02);voice={src,gain}
}
function measure(d){
 const p=document.createElementNS('http://www.w3.org/2000/svg','path');
 p.setAttribute('d',d);
 const len=p.getTotalLength(),n=Math.ceil(len*3),points=[];
 for(let j=0;j<=n;j++){
 const t=j/n,q=p.getPointAtLength(len*t);
 const press=.43+.57*Math.min(1,t*len/4)+.14*Math.sin(t*6.28+.5);
 points.push({x:q.x,y:q.y,t,press,grain:Math.sin(j*87.31)*.14})
 }
 const end=points[n],prev=points[Math.max(0,n-10)];
 const flick=end.x<prev.x-.8||end.y<prev.y-1;
 return {points,len,flick}
}
// Estimate local ink density once per character from the full stroke order.
function fitInk(lines){
 const total=lines.reduce((sum,m)=>sum+m.len,0);
 const complexity=Math.min(1,Math.max(0,(total-340)/380,(lines.length-9)/20));
 if(!complexity)return lines;
 const samples=[];
 for(const m of lines){
  const step=m.len/m.points.length;
  for(let j=0;j<m.points.length;j+=5){
   const count=Math.min(5,m.points.length-j);
   const p=m.points[j+(count>>1)];
   samples.push({x:p.x,y:p.y,weight:step*count});
  }
 }
 for(const m of lines){
  let prev=0;
  for(let j=0;j<m.points.length;j=Math.min(j+6,m.points.length-1)){
   const p=m.points[j];
   let density=0;
   for(const q of samples){
    const d2=(p.x-q.x)**2+(p.y-q.y)**2;
    if(d2<196)density+=q.weight*(1-d2/196)**2;
   }
   const crowd=Math.min(1,Math.max(0,(density-19)/27));
   p.room=1-.31*complexity-.29*crowd*Math.min(1,complexity*2.5);
   for(let n=prev+1;n<j;n++){
    const a=m.points[prev].room;
    m.points[n].room=a+(p.room-a)*(n-prev)/(j-prev);
   }
   prev=j;
   if(j===m.points.length-1)break;
  }
 }
 return lines;
}
function trace(c,m,start,end,style,color){
 const pts=m.points,n=pts.length-1;
 c.fillStyle=color;
 for(let j=start;j<=Math.min(n,end);j++){
 const {x,y,t,press,grain,room=1}=pts[j];
 const adjustment=[1,.58,.17,1][style]*[.81,.94,1][pref.weight];
 const k=scale[pref.weight]*(1-(1-room)*adjustment);
 let w=1.43,h=w,angle=0;
 if(style===0){
 const tail=Math.min(1,(1-t)*m.len/(m.flick?10:4));
 const pressure=press*(m.flick ? .08+.92*tail:1+.16*(1-tail));
 w=2.65*pressure;h=1.67*pressure;angle=-.82;
 }else if(style===2){w=.89+grain;h=.91-grain}
 else if(style===3){w=3.25;h=1.38;angle=-1.06}
 c.beginPath();c.ellipse(x,y,w*k,h*k,angle,0,7);c.fill()
 }
}
function prepare(c){
 const r=c.canvas.width/109;c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,109,109)
}
let drawn;
function redraw(){
 prepare(ctx);
 if(pref.ghost)for(let j=paths.length-1;j>=i;j--)trace(ctx,metrics[j],0,Infinity,pref.style,'#eeebe4');
 for(let j=0;j<i;j++)trace(ctx,metrics[j],0,Infinity,pref.style,'#24272c');
 drawn=-1;paint()
}
function paint(){
 const m=metrics[i],t=Math.min(1,f);
 const progress=pref.style===0?t-.065*Math.sin(t*6.283185):t;
 const end=t===0?-1:Math.floor(progress*(m.points.length-1));
 trace(ctx,m,drawn+1,end,pref.style,colors[pref.color]);drawn=end
}
function sync(){
 $('#grid').style.display=pref.grid?'':'none';$('#guide').checked=pref.grid;
 document.querySelectorAll('[role=switch]').forEach(el=>el.checked=pref[el.dataset.key]);
 document.querySelectorAll('.segments,#styles,#speed').forEach(group=>{
 Array.from(group.children).forEach((b,j)=>{
 const active=pref[group.dataset.key]===j;
 b.setAttribute('aria-pressed',active);b.classList.toggle('active',active)
 })
 });
 $('#vol').value=pref.volume;$('#vol').style.setProperty('--v',pref.volume+'%');
 $('output').value=pref.volume+'%';
 $('#test').disabled=!pref.sound||!pref.volume;
}
const sample=strokes['永'].map(measure);
function previews(){
 document.querySelectorAll('#styles canvas').forEach((el,j)=>{
 const c=el.getContext('2d');prepare(c);
 sample.forEach(m=>trace(c,m,0,Infinity,j,'#20232a'))
 })
}
function tint(){
 Array.from(list.children).forEach(b=>b.querySelector('path:last-child').setAttribute('stroke',colors[pref.color]))
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(pref))}catch{}
 sync()
}
function change(k,v){
 pref[k]=v;save();
 if(k==='weight')previews();
 if(k==='color')tint();
 if(['weight','style','color','ghost'].includes(k))redraw();
 if(k==='sound'){if(v){unlock();sound()}else hush()}
}
;['毛筆','ペン','鉛筆','マーカー'].forEach(name=>{
 const b=document.createElement('button');b.innerHTML='<canvas width="218" height="218"></canvas>'+name;$('#styles').append(b)
});
$('#speed').dataset.key='rate';
document.querySelectorAll('.segments,#styles,#speed').forEach(group=>{
 Array.from(group.children).forEach((b,j)=>b.onclick=()=>change(group.dataset.key,j))
});
document.querySelectorAll('[role=switch]').forEach(el=>el.onchange=()=>change(el.dataset.key,el.checked));
$('#guide').onchange=e=>change('grid',e.target.checked);
$('#vol').oninput=e=>{pref.volume=+e.target.value;hush();save()};
$('#vol').onchange=$('#test').onclick=()=>{unlock();sound()};
$('#reset').onclick=()=>{hush();Object.assign(pref,defaults);save();previews();tint();redraw()};
let wasRunning=false;
$('#gear').onclick=()=>{wasRunning=running;stop();dialog.showModal();dialog.scrollTop=0;previews()};
$('#done').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
dialog.onclose=()=>{hush();if(wasRunning)run(i,single,true)};
function duration(){return (360+metrics[i].len*10)/[.55,1,1.8][pref.rate]}
function ink(a,k,ghost=false){
 return '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${Math.max(2,3.5-Math.max(0,a.length-10)*.08)}">'+a.map((d,j)=>j>k&&!ghost?'':`<path d="${d}" stroke="${j===k?colors[pref.color]:j<k?'#1f3043':'#eeece5'}"/>`).join('')+'</g>'
}
function stop(){hush();cancelAnimationFrame(frame);running=false;play.textContent=f>=1?'▶ 再生':'▶ 続ける'}
function show(n,progress){
 i=n;f=progress;
 redraw();
 if(running&&f<1)sound(duration()*(1-f)/1000);
 $('#count').textContent=(i+1)+'画目';$('#prev').disabled=i===0;$('#next').disabled=i===paths.length-1;
 Array.from(list.children).forEach((b,j)=>b.classList.toggle('on',i===j))
}
function tick(t){
 f+=Math.max(0,Math.min(80,t-last))/duration();last=t;paint();
 if(f>=1.35){
 if(single||(!pref.loop&&i===paths.length-1)){stop();return}
 show((i+1)%paths.length,0)
 }
 frame=requestAnimationFrame(tick)
}
function run(n,one=false,resume=false){
 unlock();stop();single=one;running=true;show(n,resume?f:0);play.textContent='Ⅱ 一時停止';last=performance.now();frame=requestAnimationFrame(tick)
}
function choose(c,auto){
 stop();paths=strokes[c];metrics=fitInk(paths.map(measure));$('#title').textContent='「'+c+'」の書き順';$('#total').textContent='/ 全'+paths.length+'画';
 Array.from(nav.children).forEach(b=>b.classList.toggle('on',b.textContent===c));
 list.replaceChildren();
 paths.forEach((_,k)=>{
 let b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 109 109">'+ink(paths,k)+'</svg>'+(k+1);b.ariaLabel=(k+1)+'画目を再生';b.onclick=()=>run(k,true);list.append(b)
 });
 if(auto)run(0);else{show(paths.length-1,1);stop()}
}
function search(s,auto=pref.auto,example=false){
 const chars=[...new Set(s)].filter(c=>strokes[c]),missing=[...new Set(s)].filter(c=>/\p{Unified_Ideograph}/u.test(c)&&!strokes[c]);
 $('#msg').textContent=missing.length?'未収録の漢字：'+missing.join(' '):chars.length?'':'漢字を入力してください。';
 if(!chars.length)return;
 nav.textContent=example?'試してみる':'入力した漢字';
 for(const c of chars){let b=document.createElement('button');b.textContent=c;b.onclick=()=>choose(c,pref.auto);nav.append(b)}
 choose(chars[0],auto)
}
$('form').onsubmit=e=>{e.preventDefault();$('#query').blur();search($('#query').value)};
$('#again').onclick=()=>run(0);
play.onclick=()=>running?stop():f<1?run(i,single,true):run(i===paths.length-1?0:i+1);
$('#prev').onclick=()=>run(i-1,true);$('#next').onclick=()=>run(i+1,true);
sync();search('春永漢飛愛鬱',false,true)
