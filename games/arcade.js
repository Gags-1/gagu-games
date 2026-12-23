// Shared controls for the small arcade games. The parent saves each personal best.
'use strict';
const byId=id=>document.getElementById(id), TAU=Math.PI*2;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const ink='#19182d';
const glyphs={
  replay:'<path d="M4 4v6h6m-6 0a8 8 0 1 1 2 8"/>',
  on:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  off:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>'
};
function glyph(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">'+glyphs[name]+'</svg>'}
document.body.insertAdjacentHTML('beforeend',
  '<nav><div id="stats"></div><div id="settings"><button class="control" id="sound" aria-label="Toggle sound" aria-pressed="true">'+glyph('on')+
  '</button><button class="control" id="restart" aria-label="Restart">'+glyph('replay')+'</button></div></nav>'+
  '<div id="hint"></div><div id="sheet" hidden><section class="panel" role="dialog" aria-labelledby="result"><h1 id="result"></h1><p id="detail"></p><button class="play" id="again">Play again</button></section></div>');
let audio,muted=false,ended=false;
function score(value){
  if(parent!==window && location.protocol!=='file:')parent.postMessage({type:'gagu:score',score:value},location.origin);
}
function tone(hz,time=.14,end=hz){
  if(!audio||muted)return;
  const o=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,now+time);
  gain.gain.setValueAtTime(.1,now);gain.gain.exponentialRampToValueAtTime(.0001,now+time);
  o.connect(gain);gain.connect(audio.destination);o.start();o.stop(now+time);
}
function unlock(){
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
}
window.addEventListener('pointerdown',unlock,{capture:true});
window.addEventListener('keydown',event=>{
  unlock();
  if(event.key==='Escape' && parent!==window && location.protocol!=='file:')parent.postMessage({type:'gagu:exit'},location.origin);
});
byId('sound').onclick=()=>{
  muted=!muted;
  byId('sound').innerHTML=glyph(muted?'off':'on');
  byId('sound').setAttribute('aria-pressed',!muted);
  tone(800);
};
function hint(text){byId('hint').textContent=text;byId('hint').hidden=!text;}
function stats(...labels){
  byId('stats').replaceChildren(...labels.map(text=>{const s=document.createElement('span');s.textContent=text;return s}));
}
function finish(title,detail){
  ended=true;hint('');
  byId('result').textContent=title;byId('detail').textContent=detail;
  byId('sheet').hidden=false;byId('again').focus({preventScroll:true});
}
function mount(reset){
  function start(){
    ended=false;byId('sheet').hidden=true;document.activeElement?.blur();
    document.querySelector('canvas')?.focus({preventScroll:true});reset();
  }
  byId('restart').onclick=byId('again').onclick=start;
  start();
}

// Use the playfield's actual aspect ratio while keeping a common vertical scale.
const canvas=document.querySelector('canvas'), ctx=canvas?.getContext('2d');
let w,h=640;
function resizeField(){
  const density=Math.min(devicePixelRatio,2);
  w=innerWidth*h/Math.max(1,innerHeight);
  canvas.width=innerWidth*density;canvas.height=innerHeight*density;
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  ctx.lineJoin=ctx.lineCap='round';
}
if(canvas){resizeField();window.addEventListener('resize',resizeField)}
function point(e){return {x:e.clientX*w/innerWidth-w/2,y:e.clientY*h/innerHeight}}
function drawLoop(update,render){
  let last=0;
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(!ended&&!document.hidden)update(dt);
    ctx.save();ctx.translate(w/2,0);render();ctx.restore();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function backdrop(...stops){
  const grad=ctx.createLinearGradient(0,0,0,h);
  stops.forEach((color,i)=>grad.addColorStop(i/(stops.length-1),color));
  ctx.fillStyle=grad;ctx.fillRect(-w/2,0,w,h);
}
function paint(color,stroke){
  ctx.fillStyle=color;ctx.fill();
  if(stroke){ctx.strokeStyle=ink;ctx.lineWidth=stroke;ctx.stroke()}
}
function circle(x,y,r,color,stroke=0){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);paint(color,stroke);
}
function polygon(points,color,stroke=0){
  ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();paint(color,stroke);
}
function star(x,y,r){
  polygon(Array.from({length:10},(_,i)=>[x+Math.sin(i*TAU/10)*r*(i%2?.51:1),y-Math.cos(i*TAU/10)*r*(i%2?.51:1)]),'#ffda36',2);
}
function caption(text,y,size=34){
  ctx.font=size+'px Lilita, sans-serif';ctx.textAlign='center';ctx.lineWidth=7;ctx.strokeStyle=ink;ctx.strokeText(text,0,y);ctx.fillStyle='white';ctx.fillText(text,0,y);
}
