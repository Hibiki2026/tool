const $=s=>document.querySelector(s),play=$('#play'),list=$('#list'),nav=$('nav');
let paths,i,f,running=false,single,speed=1,last,frame,length;
function ink(a,k,ghost=false){
 return '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5">'+a.map((d,j)=>j>k&&!ghost?'':`<path d="${d}" stroke="${j===k?'#cf432e':j<k?'#1f3043':'#eeece5'}"/>`).join('')+'</g>'
}
function stop(){cancelAnimationFrame(frame);running=false;play.textContent=f>=1?'▶ 再生':'▶ 続ける'}
function paint(){
 const p=$('#drawing g').children[i];
 p.style.strokeDasharray=length+' '+(length+2);p.style.strokeDashoffset=length*(1-Math.min(f,1));p.style.opacity=f===0?0:1;
}
function show(n,progress){
 i=n;f=progress;
 $('#drawing').innerHTML=ink(paths,i,true);
 length=$('#drawing g').children[i].getTotalLength();paint();
 $('#count').textContent=(i+1)+'画目';$('#prev').disabled=i===0;$('#next').disabled=i===paths.length-1;
 Array.from(list.children).forEach((b,j)=>b.classList.toggle('on',i===j))
}
function tick(t){
 f+=Math.min(60,t-last)*speed/(450+length*9);last=t;paint();
 if(f>=1.35){
 if(single||i===paths.length-1){stop();return}
 show(i+1,0)
 }
 frame=requestAnimationFrame(tick)
}
function run(n,one=false,resume=false){
 stop();single=one;show(n,resume?f:0);running=true;play.textContent='Ⅱ 一時停止';last=performance.now();frame=requestAnimationFrame(tick)
}
function choose(c,auto){
 stop();paths=strokes[c];$('#title').textContent='「'+c+'」の書き順';$('#total').textContent='/ 全'+paths.length+'画';
 Array.from(nav.children).forEach(b=>b.classList.toggle('on',b.textContent===c));
 list.replaceChildren();
 paths.forEach((_,k)=>{
 let b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 109 109">'+ink(paths,k)+'</svg>'+(k+1);b.ariaLabel=(k+1)+'画目を再生';b.onclick=()=>run(k,true);list.append(b)
 });
 if(auto)run(0);else{show(paths.length-1,1);stop()}
}
function search(s,auto=true){
 const chars=[...new Set(s)].filter(c=>strokes[c]),missing=[...new Set(s)].filter(c=>/\p{Unified_Ideograph}/u.test(c)&&!strokes[c]);
 $('#msg').textContent=missing.length?'未収録の漢字：'+missing.join(' '):chars.length?'':'漢字を入力してください。';
 if(!chars.length)return;
 nav.textContent=auto?'入力した漢字':'試してみる';
 for(const c of chars){let b=document.createElement('button');b.textContent=c;b.onclick=()=>choose(c,true);nav.append(b)}
 choose(chars[0],auto)
}
$('form').onsubmit=e=>{e.preventDefault();$('#query').blur();search($('#query').value)};
$('#again').onclick=()=>run(0);
play.onclick=()=>running?stop():f<1?run(i,single,true):run(i===paths.length-1?0:i+1);
$('#prev').onclick=()=>run(i-1,true);$('#next').onclick=()=>run(i+1,true);
$('#guide').onchange=e=>$('#grid').style.display=e.target.checked?'':'none';
Array.from($('#speed').children).forEach((b,j)=>b.onclick=()=>{speed=[.55,1,1.8][j];$('#speed .active').classList.remove('active');b.classList.add('active')});
search('春永漢飛愛鬱',false)
