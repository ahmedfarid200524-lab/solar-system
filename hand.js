// Hand control: camera -> MediaPipe Hands -> gestures -> the SOLAR hooks in the page
(()=>{
const $=id=>document.getElementById(id), S=()=>window.SOLAR;
const button=$('hand'), panel=$('cam'), video=$('video'), bones=$('bones'), cursor=$('cursor'), status=$('gesture');
let stream=null, model=null, on=false, busy=false;

const say=t=>{if(status.textContent!==t)status.textContent=t};
const dist=(a,b)=>Math.hypot((a.x-b.x)*4/3,a.y-b.y);

// pinch | open | point | fist | other
function classify(l,wasPinch){
 const size=dist(l[0],l[9])||1e-3;
 const ext=[[8,6],[12,10],[16,14],[20,18]].map(([tip,pip])=>dist(l[tip],l[0])>dist(l[pip],l[0])*1.12);
 const n=ext.filter(Boolean).length;
 const reaching=dist(l[8],l[0])>dist(l[5],l[0])*1.1;          // a fist also brings thumb and index together
 if(reaching&&dist(l[4],l[8])/size<(wasPinch?.55:.34))return'pinch';
 if(n>=4)return'open';
 if(ext[0]&&n===1)return'point';
 if(n===0)return'fist';
 return'other';
}

let pose='none', candidate='none', seen=0, x=0, y=0, palm=null, spread=0, grab=null, target=null, since=0, fired=false, lost=0;
function release(){
 if(grab&&grab.name&&grab.travel<18&&grab.name!==S().current())S().go(grab.name);
 grab=null;cursor.classList.remove('grab');
}
function dwellReset(){target=null;fired=false;cursor.style.setProperty('--p',0)}

// what is under the cursor: a button, or a planet in the sky
function under(px,py){
 const r=$('app').getBoundingClientRect(), e=document.elementFromPoint(r.left+px,r.top+py);
 const b=e&&e.closest('button');
 if(b)return{key:b,use:()=>b.click()};
 if(e&&e.closest('aside,#cam'))return null;
 const name=S().pick(px,py);
 return name&&name!==S().current()?{key:name,name,use:()=>S().go(name)}:null;
}

function handle(hands,now){
 if(!hands.length){
  if(++lost>5){release();dwellReset();pose=candidate='none';palm=null;spread=0;cursor.hidden=true;say('Show your hand to the camera')}
  return;
 }
 lost=0;
 const kinds=hands.map((h,i)=>classify(h,i===0&&pose==='pinch'));

 // two hands: zoom
 if(hands.length===2&&kinds.every(k=>k==='open'||k==='pinch')){
  release();dwellReset();cursor.hidden=true;palm=null;pose=candidate='two';
  const d=dist(hands[0][9],hands[1][9]);
  if(spread&&d>.05){const f=spread/d;if(Math.abs(1-f)>.008)S().zoom(Math.min(1.12,Math.max(.89,f)))}
  spread=d;say('Zooming');return;
 }
 spread=0;

 const l=hands[0], k=kinds[0];
 // a new pose has to last a few frames before it counts
 if(k!==candidate){candidate=k;seen=1}else seen++;
 if(seen>=3&&k!==pose){if(pose==='pinch')release();pose=k;palm=null;dwellReset()}

 // mirrored position; the middle 70% of the picture covers the whole screen
 const map=v=>Math.min(1,Math.max(0,(v-.15)/.7));
 const app=$('app'), tx=map(1-(l[4].x+l[8].x)/2)*app.clientWidth, ty=map((l[4].y+l[8].y)/2)*app.clientHeight;
 const jump=cursor.hidden;
 x=jump?tx:x+(tx-x)*.45; y=jump?ty:y+(ty-y)*.45;
 cursor.hidden=pose==='open'||pose==='fist';
 cursor.style.transform=`translate(${x}px,${y}px)`;

 if(pose==='open'){
  const c={x:1-l[9].x,y:l[9].y};
  if(palm){const dx=c.x-palm.x,dy=c.y-palm.y;if(Math.hypot(dx,dy)>.004)S().rotate(dx,dy)}
  palm=c;say('Rotating');
 }else if(pose==='pinch'){
  if(!grab){
   const hit=under(x,y);
   if(hit&&!hit.name){hit.use();grab={name:null,travel:0}}        // pinch a button to press it
   else grab={name:(hit&&hit.name)||S().pick(x,y)||S().current(),x,y,travel:0};
   cursor.classList.add('grab');
  }else if(grab.name){
   const dx=x-grab.x,dy=y-grab.y;grab.travel+=Math.hypot(dx,dy);grab.x=x;grab.y=y;
   if(grab.travel>=18)S().move(grab.name,dx,dy);
  }
  say(grab.name?(grab.travel>=18?'Moving ':'Holding ')+grab.name:'Pinch');
 }else if(pose==='point'){
  const hit=under(x,y), key=hit&&hit.key;
  if(key!==target){target=key;since=now;fired=false}
  const p=hit&&!fired?Math.min(1,(now-since)/1000):0;
  cursor.style.setProperty('--p',p);
  if(p>=1){fired=true;cursor.style.setProperty('--p',0);hit.use()}
  say(hit?'Hold to choose':'Pointing');
 }else say(pose==='fist'?'Resting':'Hand seen');
}

function draw(hands){
 const g=bones.getContext('2d');g.clearRect(0,0,320,240);
 const links=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
 for(const h of hands){
  g.strokeStyle='#ffb23e';g.lineWidth=3;
  for(const f of links){g.beginPath();f.forEach((i,n)=>g[n?'lineTo':'moveTo'](h[i].x*320,h[i].y*240));g.stroke()}
  g.fillStyle='#fff';for(const p of h){g.beginPath();g.arc(p.x*320,p.y*240,3,0,7);g.fill()}
 }
}
const results=r=>{if(!on)return;const h=r.multiHandLandmarks||[];draw(h);handle(h,performance.now())};

const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('load'));document.head.append(s)});
async function loadModel(){
 if(!window.Hands)await script('vendor/hands.js');
 const m=new window.Hands({locateFile:f=>'vendor/'+f});
 m.setOptions({maxNumHands:2,modelComplexity:0,minDetectionConfidence:.6,minTrackingConfidence:.5});
 m.onResults(results);
 await m.initialize();
 return m;
}

async function loop(){
 if(!on)return;
 if(!busy&&video.readyState>=2){
  busy=true;
  try{await model.send({image:video})}
  catch(e){console.error(e);stop('Hand tracking stopped working. Press Hand control to try again.');model=null}
  busy=false;
 }
 requestAnimationFrame(loop);
}

function stop(message){
 on=false;release();dwellReset();cursor.hidden=true;pose=candidate='none';
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
 video.srcObject=null;button.setAttribute('aria-pressed','false');
 if(message){panel.hidden=false;say(message)}else panel.hidden=true;
}

async function start(){
 panel.hidden=false;button.setAttribute('aria-pressed','true');say('Asking for the camera…');
 if(!navigator.mediaDevices?.getUserMedia){stop('This view cannot use a camera. Open the site in Chrome, Edge or Safari over https.');return}
 try{stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:'user'},audio:false})}
 catch(e){
  stop(e.name==='NotFoundError'?'No camera was found on this device.'
   :'The camera is blocked. If you just allowed it, press Hand control again. Otherwise allow it in your browser, or try the self-hosted copy.');
  return;
 }
 if(button.getAttribute('aria-pressed')!=='true'){stream.getTracks().forEach(t=>t.stop());stream=null;return}
 video.srcObject=stream;await video.play();
 say('Loading hand tracking (a few seconds)…');
 try{model=model||await loadModel()}
 catch(e){console.error(e);stop('Hand tracking did not load. Reload the page and try again.');return}
 if(!stream)return;
 on=true;say('Show your hand to the camera');loop();
}
button.onclick=()=>button.getAttribute('aria-pressed')==='true'?stop():start();
window.handTest={feed:(h,t)=>handle(h,t),classify};
})();
