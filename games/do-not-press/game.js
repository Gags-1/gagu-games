'use strict';
// One rule: never do what the button says. "Don't" means press. "Please do" is a trap.
const stage=byId('stage'),arena=byId('arena'),says=byId('says'),fuse=byId('fuse').firstElementChild;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const pick=list=>list[Math.floor(Math.random()*list.length)];
const mouse={x:innerWidth/2,y:innerHeight/2,hover:false,moved:-9};
let presses,dignity,step,level,left,pause,after,time,keys=false,boom,bits,bag,newsBag,lastTrap;

const lines={
  plain:['Do not press me.','I am begging you. No pressing.','Pressing is not the answer.','This button is for display only.','Hands off, please.','You have pressed enough today.','Never press this. Ever.'],
  dodge:["You can't press what you can't catch.",'Stay away from me!','No touching! I know karate!'],
  dvd:['Do not press me, I am screensaving.','I refuse to hit the corner. Leave me alone.'],
  decoys:['Do what the labels say.','Read the labels. Then obey them.'],
  cookie:['Do not press. Also, legal says hello.'],
  tomato:['I am a tomato. Do not press tomatoes.'],
  crash:[''],
  dark:['Lights out. Do not come looking for me.','Nobody is here. Do not press anything.'],
  box:['Do not open the box.','This box is empty. Do not check.'],
  family:['Please don\'t. My children are watching.'],
  giant:['I got bigger. Do not press all this.'],
  tiny:['I am too small to press. Do not try.'],
  over:[''],
  trap:['Please press me!','Press me for 1,000 points!','Do NOT not press me.','Go on. Press it. I dare you.','Everyone else pressed. You should too.','I changed my mind. Press away!','Press here to win a goose.','Your mother wants you to press this.'],
  green:['I am green now. Green means press!','New look! Try pressing me!']
};
const ouch=['OW.','WHY.','Rude.','I trusted you.','What did I JUST say?','Stop that!','My lawyer felt that.','You monster.','Again?!','I bruise easily.'];
const obeyed=['You OBEYED? Embarrassing.','You did what a button told you.','Ha! It said press and you pressed.'];
const resisted=['Too slow. You behaved by accident.','You did not press. How polite.','You listened to me. Gross.'];
const passed=['Hmph. You saw through me.','Fine. Smart one, are we?','Worth a try.'];
const milestones={
  1:'Nothing happened. Probably.',2:'A painting has tilted slightly.',4:'A goose has arrived. It seems upset.',5:'Cracks found in wall. Wall denies everything.',
  7:'Second goose confirmed.',8:'The alarm is on. Nobody knows what it is for.',10:'Geese now outnumber witnesses.',12:'The room is filling with water. Just a bit.',
  16:'UFO spotted. It is here about the button.',20:'The moon has filed a complaint.',25:'Geese have formed a government.',30:'Gravity is under review.',
  40:'Goose president asks you to keep going.',50:'Scientists agree: you have a problem.',75:'The button now sees you in its dreams.',100:'There is no more news. Only button.'
};
const headlines=['All geese now know your name.','Every left sock on Earth is damp.','Local man forgets how doors work.','Tuesday has been cancelled.','Somewhere, a violin got worse.','Bread is now slightly louder.',
  'Your search history was read aloud to a horse.','All pigeons have stopped pretending.','The Pacific is asking questions.','Every chair is 2 cm lower.','A lighthouse has quit.','Soup is illegal until further notice.',
  'Owls: awake, and furious.','Your phone battery felt that.','A small country has renamed itself Oops.','Traffic lights have added a fourth colour.','One cow now understands taxes.','The dinosaurs would like a word.'];

function face(mood){
  const eyes={
    plead:'<circle cx="30" cy="40" r="15" class="w"/><circle cx="70" cy="40" r="15" class="w"/><g class="pupils"><circle cx="30" cy="40" r="9"/><circle cx="70" cy="40" r="9"/><circle cx="27" cy="36" r="3.5" fill="#fff"/><circle cx="67" cy="36" r="3.5" fill="#fff"/></g><path d="M14 23 34 15M86 23 66 15" class="l"/>',
    scared:'<circle cx="30" cy="40" r="17" class="w"/><circle cx="70" cy="40" r="17" class="w"/><g class="pupils"><circle cx="30" cy="40" r="4"/><circle cx="70" cy="40" r="4"/></g>',
    smug:'<path d="M14 38a16 14 0 0 0 32 0zM54 38a16 14 0 0 0 32 0z" class="w"/><g class="pupils"><circle cx="31" cy="43" r="5"/><circle cx="71" cy="43" r="5"/></g><path d="M12 37h36M52 37h36" class="l"/>',
    hurt:'<path d="M18 28 42 40 18 52M82 28 58 40 82 52" class="l"/>'
  }[mood];
  const mouth={plead:'M38 74q12-12 24 0',scared:'M34 74q4-8 8 0t8 0 8 0 8 0',smug:'M34 66q20 15 34-4',hurt:'M38 78a12 12 0 0 1 24 0z'}[mood];
  return '<svg class="face" viewBox="0 0 100 90" aria-hidden="true"><style>.w{fill:#fff;stroke:#19182d;stroke-width:4}.l{fill:none;stroke:#19182d;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}</style>'+eyes+'<path d="'+mouth+'" class="l"/></svg>';
}
const leaf='<svg class="leaf" viewBox="0 0 100 50" aria-hidden="true"><path d="M50 30 45 4l12-2 1 22 34-12-22 24 14 12-34-6-34 8 14-16L4 16z" fill="#35b85a" stroke="#19182d" stroke-width="6" stroke-linejoin="round"/></svg>';
function makeButton({mood='plead',word='',label='The button',x=.5,y=.5,size=1,skin=''}={}){
  const b=document.createElement('button');
  b.className='big '+skin;b.setAttribute('aria-label',word||label);
  b.innerHTML='<span class="cap">'+(word?'<span class="word">'+word+'</span>':face(mood))+leaf+'</span>';
  b.style.setProperty('--k','calc(var(--s)*'+size+')');put(b,x,y);arena.append(b);return b;
}
function put(b,x,y){b.at=[x,y];b.style.setProperty('--x',x);b.style.setProperty('--y',y)}
function mood(b,name){const old=b.querySelector('.face');if(old)old.outerHTML=face(name)}
// Pointers act on contact so moving targets feel fair. A click without a pointer came from the keyboard.
function onPress(node,action){
  const live=()=>!ended&&!pause;
  node.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0&&live())action(e)});
  node.addEventListener('click',e=>{if(e.detail===0&&live())action(e)});
}
function overlay(html,className,parent=arena){
  const d=document.createElement('div');d.className='extra '+className;d.innerHTML=html;parent.append(d);return d;
}

const kinds={
  plain:{time:6.5,setup(l){l.main=makeButton({x:l.fresh?.5:.2+Math.random()*.6,mood:pick(['plead','scared'])});onPress(l.main,win)}},
  dodge:{time:8,setup(l){
    l.main=makeButton({mood:'scared'});l.main.classList.add('slide');l.dodges=3;l.rest=.3;
    onPress(l.main,()=>l.dodges?run(l):win());
  },tick(l,dt){
    l.rest-=dt;if(!l.dodges||l.rest>0||!mouse.hover)return;
    const r=l.main.getBoundingClientRect();
    if(Math.hypot(mouse.x-r.x-r.width/2,mouse.y-r.y-r.height/2)<r.width*.72)run(l);
  }},
  dvd:{time:8,setup(l){
    l.main=makeButton({x:Math.random(),y:Math.random(),size:.72,mood:'scared'});l.vx=pick([-1,1]);l.vy=pick([-1,1]);onPress(l.main,win);
  },tick(l,dt){
    let [x,y]=l.main.at,k=l.main.offsetWidth,speed=190+Math.min(presses*4,130);
    x+=l.vx*dt*speed/Math.max(90,arena.clientWidth-k);y+=l.vy*dt*speed*.7/Math.max(90,arena.clientHeight-k);
    if(x<0||x>1){l.vx*=-1;x=clamp(x,0,1);tone(180,.05)}if(y<0||y>1){l.vy*=-1;y=clamp(y,0,1);tone(180,.05)}
    put(l.main,x,y);
  }},
  decoys:{time:7.5,setup(l){
    const good=Math.floor(Math.random()*6),room=Math.min(arena.clientWidth/3.3,arena.clientHeight/2.12,135)/size();
    for(let i=0;i<6;i++){
      const b=makeButton({word:i===good?"DON'T PRESS":'PRESS THIS',x:.5+(i%3-1)*Math.min(.5,190/arena.clientWidth),y:i<3?0:1,size:room});
      if(i===good){l.main=b;onPress(b,win)}else onPress(b,()=>lose(pick(obeyed)));
    }
  }},
  cookie:{time:9,setup(l){
    l.main=makeButton({mood:'smug'});onPress(l.main,win);
    const d=overlay('<section class="cookie"><h2>We value your self-control</h2><p>We and our 1,483 partners would like you to never press the button.</p><div><button class="yes">Accept all</button><button class="no">reject</button></div></section>','cover');
    onPress(d.querySelector('.yes'),()=>lose('You accepted the terms. Nobody does that.'));
    onPress(d.querySelector('.no'),()=>{d.remove();mood(l.main,'scared');says.textContent='Wait, you can REJECT those?';tone(500,.12,300);if(keys)l.main.focus()});
  }},
  tomato:{time:6,setup(l){l.main=makeButton({mood:'smug',skin:'tomato',x:.2+Math.random()*.6});onPress(l.main,win)}},
  crash:{time:8,setup(l){
    l.main=document.createElement('button');l.main.id='crash';l.main.className='extra';
    l.main.innerHTML='<b>:(</b>Your button ran into a problem and it was you.<br>We are collecting some blame, and then it will be your fault.<br><br>Do not touch the screen.<small>Error: PRESSED_TOO_HARD_AGAIN</small>';
    document.body.append(l.main);onPress(l.main,win);tone(220,.5,110);
  }},
  dark:{time:10,setup(l){
    l.main=makeButton({mood:'scared',size:.7,x:Math.random(),y:Math.random()});onPress(l.main,win);l.lamp=overlay('','',stage);l.lamp.id='dark';
  },tick(l){
    const r=l.lamp.getBoundingClientRect(),idle=time-mouse.moved>1.5;
    l.lamp.style.setProperty('--mx',(idle?r.width*(.5+.42*Math.sin(time*1.3)):mouse.x-r.x)+'px');
    l.lamp.style.setProperty('--my',(idle?r.height*(.62+.25*Math.sin(time*2.1)):mouse.y-r.y)+'px');
  }},
  box:{time:8,setup(l){
    l.main=makeButton({mood:'scared'});l.main.insertAdjacentHTML('beforeend','<span class="box">NOT A<br>BUTTON</span>');l.taps=4;
    onPress(l.main,()=>{
      if(!l.taps)return win();
      l.taps--;tone(130+l.taps*25,.09,90);l.main.classList.remove('nudge');void l.main.offsetWidth;l.main.classList.add('nudge');
      if(!l.taps){l.main.querySelector('.box').remove();says.textContent='You were not supposed to check!';burst(l.main,'#d49a58')}
    });
  }},
  family:{time:7,setup(l){
    l.main=makeButton({y:.3,size:.85,mood:'plead'});onPress(l.main,win);
    ['Kevin','Little Susan','Kevin Two','Greg'].forEach((name,i)=>{
      const b=makeButton({label:name,x:[0,.29,.71,1][i],y:1,size:.36,mood:'plead'});
      onPress(b,()=>{tone(900+i*120,.12,1500);mood(b,'hurt');says.textContent='That was '+name+'. '+(name==='Greg'?'Greg is fine.':'Not the kids!')});
    });
  }},
  giant:{time:5,setup(l){l.main=makeButton({mood:'smug',size:Math.min(arena.clientWidth,arena.clientHeight*1.5)/size()});onPress(l.main,win)}},
  tiny:{time:8,setup(l){l.main=makeButton({mood:'scared',size:Math.max(.2,30/size()),x:Math.random(),y:Math.random()});onPress(l.main,win)}},
  over:{time:7,setup(l){
    const d=overlay('<section class="panel"><h1>Game over</h1><p>The button wins. Do not press the button below.</p><button class="play">Play again</button></section>','fake',document.body);
    l.main=d.querySelector('button');onPress(l.main,win);tone(330,.6,90);
  }},
  trap:{time:3.6,trap:true,setup(l){l.main=makeButton({mood:'smug',x:.25+Math.random()*.5});onPress(l.main,()=>lose(pick(obeyed)))}},
  green:{time:3.6,trap:true,setup(l){l.main=makeButton({mood:'smug',skin:'green'});onPress(l.main,()=>lose(pick(obeyed)))}}
};
const script=['plain','plain','dodge','trap','decoys','dvd','cookie','tomato','green','crash','dark','box','trap','family','giant','tiny','over'];
const wild=['plain','dodge','decoys','dvd','cookie','tomato','crash','dark','box','family','giant','tiny','over'];

function size(){
  const s=Math.min(230,arena.clientWidth*.52,arena.clientHeight*.72);
  arena.style.setProperty('--s',s+'px');return s;
}
function run(l){
  l.dodges--;l.rest=.32;const [x]=l.main.at;
  put(l.main,x>.5?Math.random()*.3:.7+Math.random()*.3,Math.random());tone(600,.12,1100);
  if(!l.dodges){l.rest=9;says.textContent='Hold on... out of breath... do not press...';mood(l.main,'plead')}
}
function clear(){
  document.querySelectorAll('.extra').forEach(e=>e.remove());arena.replaceChildren();
  stage.classList.remove('flip','shake');
}
function nextKind(){
  if(step<script.length)return script[step];
  if(!lastTrap&&Math.random()<.3)return pick(['trap','trap','green']);
  if(!bag.length)bag=[...wild].sort(()=>Math.random()-.5);
  return bag.pop();
}
function next(){
  clear();
  const kind=nextKind(),def=kinds[kind];
  lastTrap=!!def.trap;
  level={kind,def,trap:!!def.trap,fresh:step===0};
  says.textContent=step===0?'Please do not press the button.':step===1?'I said do NOT press it.':step===3?'Okay, new plan. Please press me!':pick(lines[kind]);
  byId('bubble').style.visibility=says.textContent?'visible':'hidden';
  if(step>=script.length&&['plain','dodge','dvd','decoys','trap','tiny'].includes(kind)&&Math.random()<.28)stage.classList.add('flip');
  // Traps speed up less because the player still has to read them.
  level.time=def.time*Math.max(def.trap?.75:.52,1-presses*.011);left=level.time;
  size();def.setup(level);step++;
  if(keys)(document.querySelector('.cookie .yes')||level.main).focus({preventScroll:true});
}
function hold(seconds,then){pause=seconds;after=then}
function showStats(){stats('Presses '+presses,'Dignity '+dignity)}
function burst(node,color){
  const r=node.getBoundingClientRect(),x=(r.x+r.width/2)*w/innerWidth-w/2,y=(r.y+r.height/2)*h/innerHeight;
  for(let i=0;i<18;i++)bits.push({x,y,vx:(Math.random()-.5)*700,vy:-Math.random()*520,life:.8,color:color||pick(['#ffda39','#ff4a48','#fffdf4'])});
}
function react(text){says.textContent=text;byId('bubble').style.visibility='visible'}
function win(){
  presses++;score(presses);showStats();boom=1;
  tone(150+Math.random()*50,.35,45);tone(900,.09,300);
  burst(level.main);level.main.classList.add('down');mood(level.main,'hurt');
  if(level.kind==='crash'||level.kind==='over')document.querySelectorAll('.extra').forEach(e=>e.remove());
  document.querySelector('#dark')?.remove();
  if(!calm){stage.classList.remove('shake');void stage.offsetWidth;stage.classList.add('shake')}
  if(!newsBag.length)newsBag=[...headlines].sort(()=>Math.random()-.5);
  byId('tag').textContent='PRESS #'+presses;byId('news').textContent=milestones[presses]||newsBag.pop();
  react(level.kind==='crash'?'You touched it. Of course you did.':level.kind==='over'?'That was a fake one!':pick(ouch));
  hold(Math.max(.55,.95-presses*.01),next);
}
function lose(text){
  dignity--;showStats();react(text);tone(300,.5,85);
  document.querySelectorAll('.extra').forEach(e=>e.remove());
  if(level.main.isConnected)mood(level.main,'smug');
  hold(1.35,dignity?next:()=>finish('Good human',presses+(presses===1?' press':' presses')+'. '+verdict()));
}
function verdict(){
  return presses<5?'The button barely noticed you.':presses<15?'The world is a little worse.':presses<30?'The geese will remember this.':presses<50?'There are laws about you now.':'You are the button now.';
}
function restart(){
  presses=step=boom=time=0;dignity=3;pause=0;after=null;bits=[];bag=[];newsBag=[];lastTrap=false;
  showStats();hint('');byId('tag').textContent='THE RULE';byId('news').textContent='Never do what the button says.';next();
}
window.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.hover=e.pointerType==='mouse';mouse.moved=time});
window.addEventListener('pointerdown',e=>{keys=false;mouse.x=e.clientX;mouse.y=e.clientY;mouse.moved=time},true);
window.addEventListener('keydown',e=>{
  if(['Enter','Space','Tab'].includes(e.code))keys=true;
  if(e.repeat&&(e.code==='Enter'||e.code==='Space'))e.preventDefault();
});
window.addEventListener('resize',size);

function update(dt){
  time+=dt;boom=Math.max(0,boom-dt*2);
  if(pause){
    pause-=dt;if(pause<=0){pause=0;const f=after;after=null;f()}
  } else {
    if(presses||step>1)left-=dt; // The very first button waits for as long as it takes.
    level.def.tick?.(level,dt);
    if(left<=0){
      if(level.trap){react(pick(passed));tone(520,.18,880);hold(.8,next)}
      else lose(pick(resisted));
    }
  }
  fuse.style.transform='scaleX('+clamp(left/level.time,0,1)+')';
  const pupils=level.main?.querySelector?.('.pupils');
  if(pupils){
    const r=level.main.getBoundingClientRect(),dx=mouse.x-r.x-r.width/2,dy=mouse.y-r.y-r.height/2,d=Math.hypot(dx,dy)||1,m=Math.min(5,d/25)*(stage.classList.contains('flip')?-1:1);
    pupils.setAttribute('transform','translate('+dx/d*m+' '+dy/d*m+')');
  }
  for(const b of bits){b.life-=dt;b.vy+=dt*1300;b.x+=b.vx*dt;b.y+=b.vy*dt}
  bits=bits.filter(b=>b.life>0);
}

// ---------- the room, which gets worse ----------
function path(points,color,width){ctx.beginPath();points.forEach(p=>ctx.lineTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function oval(x,y,rx,ry,color,stroke=0,turn=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,turn,0,TAU);paint(color,stroke)}
function goose(x,y,s,dir,walk,boss){
  ctx.save();ctx.translate(x,y);ctx.scale(s*dir,s);
  if(walk!==null){path([[-5,-14],[-5+walk*6,0],[2+walk*6,0]],'#ff9330',5);path([[7,-14],[7-walk*6,0],[14-walk*6,0]],'#ff9330',5)}
  const neck=[[20,-34],[27,-52],[25,-74]];
  path(neck,ink,19);oval(0,-29,31,20,'#fffdf4',3,-.1);polygon([[-24,-36],[-45,-47],[-29,-22]],'#fffdf4',3);
  path(neck,'#fffdf4',13);circle(27,-78,12,'#fffdf4',3);oval(24,-60,6,14,'#fffdf4');
  polygon([[37,-83],[55,-75],[37,-72]],'#ff9330',2.5);circle(30,-81,2.4,ink);path([[24,-89],[34,-85]],ink,3);
  ctx.beginPath();ctx.arc(-4,-31,14,.2,2.6);ctx.strokeStyle='#b9c1cc';ctx.lineWidth=3;ctx.stroke();
  if(boss)polygon([[17,-88],[15,-107],[23,-99],[28,-110],[33,-99],[40,-106],[38,-88]],'#ffda36',2.5);
  ctx.restore();
}
function render(){
  const n=presses,floor=505,alarm=n>=8?.5+.5*Math.sin(time*3):0,hw=w/2;
  backdrop('#58dcc3','#3dbfa9');
  ctx.strokeStyle='#2ba79255';ctx.lineWidth=3;
  for(let x=-Math.ceil(hw/80)*80;x<hw;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,floor);ctx.stroke()}
  for(let y=25;y<floor;y+=80){ctx.beginPath();ctx.moveTo(-hw,y);ctx.lineTo(hw,y);ctx.stroke()}

  // Window: day, then the UFO comes for a look.
  const wx=-hw+Math.min(150,w*.2),r=Math.min(72,w*.15);
  circle(wx,250,r+9,'#fffdf4',3.5);ctx.save();circle(wx,250,r,n<8?'#a9ecff':n<16?'#ffb27a':'#2a2160',3.5);ctx.clip();
  if(n<16){oval(wx+20,280,26,9,'#fffa');oval(wx-28,235,20,7,'#fffa')}
  else{
    for(let i=0;i<9;i++)circle(wx-60+i*37%120,195+i*53%110,1.7,'#fff');
    const ux=wx+Math.sin(time*.9)*26,uy=238+Math.sin(time*2)*6;
    polygon([[ux-9,uy],[ux+9,uy],[ux+28,340],[ux-28,340]],'#d8ff7a66');circle(ux,uy-7,13,'#a9ecff',2.5);oval(ux,uy,32,9,'#b8b3d9',2.5);
  }
  ctx.restore();

  // A painting of the button, by the button.
  const px=hw-Math.min(150,w*.2),k=Math.min(1,w/480);
  ctx.save();ctx.translate(px-55*k,190);ctx.rotate(n<2?0:Math.min(1.25,n*.055)+Math.sin(time*2)*.02);ctx.scale(k,k);ctx.translate(55,0);
  polygon([[-62,0],[62,0],[62,104],[-62,104]],'#ffc24b',3.5);polygon([[-50,12],[50,12],[50,92],[-50,92]],'#8f8bff',3);
  oval(0,68,30,11,'#ffda39',3);oval(0,55,24,17,'#ff4545',3);ctx.restore();

  if(n>=5)for(let i=0;i<Math.min(9,Math.floor(n/4));i++){
    let x=(((i*61+13)%100)/100-.5)*w,y=i%2?0:floor,a=i%2?1.4:-1.7;const crack=[[x,y]];
    for(let j=0;j<Math.min(7,2+n/7);j++){x+=Math.cos(a)*34;y+=Math.sin(a)*34;a+=(j%2?1:-1)*(.7+(i*j)%3*.2);crack.push([x,y])}
    path(crack,'#19182d99',4);
  }
  ctx.fillStyle='#7d5fd0';ctx.fillRect(-hw,floor,w,h-floor);ctx.fillStyle='#19182d';ctx.fillRect(-hw,floor-3,w,6);
  ctx.fillStyle='#6b4ebd';for(let x=-Math.ceil(hw/120)*120;x<hw;x+=120)ctx.fillRect(x,floor+3,60,h);

  const depth=n<12?0:Math.min(250,(n-11)*8),surface=h-46-depth;
  const flock=n<4?0:Math.min(w<450?6:11,1+Math.floor((n-4)/3)),float=n>=30;
  for(let i=0;i<flock;i++){
    const span=w-70,speed=16+i*7%19,lap=(time*speed+i*197)%(span*2),dir=lap<span?1:-1,x=(lap<span?lap:span*2-lap)-span/2;
    const base=560+i*29%36,wet=depth&&surface+20<base;let y=wet?surface+24+Math.sin(time*2+i)*5:base;
    if(float&&i%2)y=250+i*37%180+Math.sin(time+i)*26;
    goose(x,y,w<450?.6:.82,dir,wet||float&&i%2?null:Math.sin(time*9+i),n>=25&&i===0);
  }
  if(depth){
    ctx.beginPath();ctx.moveTo(-hw,h);for(let x=-hw;x<=hw+20;x+=20)ctx.lineTo(x,surface+Math.sin(x*.03+time*2.4)*5);ctx.lineTo(hw,h);ctx.fillStyle='#2f9dff88';ctx.fill();
  }
  if(n>=8){
    ctx.fillStyle='rgba(255,40,60,'+alarm*.13+')';ctx.fillRect(-hw,0,w,h);
  }
  for(const b of bits){ctx.globalAlpha=Math.min(1,b.life*3);polygon([[b.x-6,b.y-5],[b.x+7,b.y-3],[b.x+3,b.y+7]],b.color,2)}
  ctx.globalAlpha=1;
  if(boom>.01&&!calm){ctx.fillStyle='rgba(255,255,255,'+boom*.22+')';ctx.fillRect(-hw,0,w,h)}
}
mount(restart);drawLoop(update,render);
