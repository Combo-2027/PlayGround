(() => {
  const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),$=id=>document.getElementById(id);
  const pods=[
    {name:'ION',type:'VECTOR / MK-IV',color:'#d9ff59',dark:'#546d20',speed:1.04,turn:1.03,code:'04'},
    {name:'NOVA',type:'PHANTOM / S-9',color:'#ff765e',dark:'#873b36',speed:1,turn:1.18,code:'09'},
    {name:'KRAIT',type:'VIPER / X-2',color:'#55d6e8',dark:'#206577',speed:1.1,turn:.91,code:'02'},
    {name:'WRAITH',type:'SPECTRE / 11',color:'#bf91ff',dark:'#5a3c8c',speed:.97,turn:1.08,code:'11'}
  ];
  const rivals=[
    {name:'VEX',color:'#f2a153',pod:'NOVA',lane:-.44,pace:426},
    {name:'SABLE',color:'#64d8d1',pod:'KRAIT',lane:.52,pace:444},
    {name:'ROOK',color:'#ff526c',pod:'WRAITH',lane:-.05,pace:409},
    {name:'MICA',color:'#a6a9ff',pod:'ION',lane:.17,pace:435}
  ];
  const trackLength=7200,lapsTotal=3,raceDistance=trackLength*lapsTotal,viewDistance=3100,segment=100;
  let width=innerWidth,height=innerHeight,dpr=1,lastTime=0,sceneryTime=0,mode='select',selected=0,player=null,competitors=[],held=new Set(),touchHeld=new Set();
  let countdown=0,raceClock=0,bestSpeed=0,toastTimer=0,audioEnabled=false,audioCtx=null,previousBoost=false;
  const stars=Array.from({length:150},()=>({x:Math.random(),y:Math.random()*.48,r:Math.random()*1.4+.25,a:Math.random()*.55+.15,phase:Math.random()*7}));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mod=(n,m)=>((n%m)+m)%m;
  function resize(){width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener('resize',resize);resize();
  function curveAt(pos){const a=pos/trackLength*Math.PI*2;return 235*Math.sin(a*2+.2)+110*Math.sin(a*5-1.1)+48*Math.sin(a*9+.7)}
  function metrics(progress,distance){const q=clamp(1-distance/viewDistance,0,1),horizon=height*.29;return{q,y:horizon+Math.pow(q,1.52)*height*.78,center:width*.5+(curveAt(progress)-curveAt(player?.progress||0))*q*.46,width:width*(.045+q*.48)}}
  function rgba(hex,a){const n=parseInt(hex.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
  function poly(points,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();ctx.fill()}
  function drawSky(time){
    const sky=ctx.createLinearGradient(0,0,0,height*.62);sky.addColorStop(0,'#101a2b');sky.addColorStop(.55,'#46515a');sky.addColorStop(1,'#a66a45');ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
    const sx=width*.72,sy=height*.235,sr=Math.min(width,height)*.073,glow=ctx.createRadialGradient(sx,sy,2,sx,sy,sr*2.8);glow.addColorStop(0,'rgba(255,205,133,.44)');glow.addColorStop(1,'rgba(255,157,87,0)');ctx.fillStyle=glow;ctx.fillRect(sx-sr*3,sy-sr*3,sr*6,sr*6);
    ctx.fillStyle='#f1bd82';ctx.beginPath();ctx.arc(sx,sy,sr,0,Math.PI*2);ctx.fill();ctx.save();ctx.globalAlpha=.52;ctx.fillStyle='#bb7854';for(let i=0;i<5;i++)ctx.fillRect(sx-sr,sy-sr*.58+i*sr*.31,sr*2,sr*.07);ctx.restore();
    stars.forEach(s=>{ctx.globalAlpha=s.a*(.7+.3*Math.sin(time*1.2+s.phase));ctx.fillStyle='#e9e8d8';ctx.fillRect(s.x*width,s.y*height,s.r,s.r)});ctx.globalAlpha=1;
    ctx.fillStyle='#4d4848';ctx.beginPath();ctx.moveTo(0,height*.43);for(let x=0;x<=width+80;x+=80)ctx.lineTo(x,height*(.39+Math.sin(x*.008+1)*.025+Math.sin(x*.021)*.012));ctx.lineTo(width,height*.59);ctx.lineTo(0,height*.59);ctx.fill();
    ctx.fillStyle='#282f33';ctx.beginPath();ctx.moveTo(0,height*.49);for(let x=0;x<=width+55;x+=55)ctx.lineTo(x,height*(.44+Math.sin(x*.011+2)*.035+Math.cos(x*.025)*.018));ctx.lineTo(width,height*.62);ctx.lineTo(0,height*.62);ctx.fill();ctx.fillStyle='#151f24';ctx.fillRect(0,height*.55,width,height*.45);
    for(let i=0;i<11;i++){const x=mod(i*width/8-sceneryTime*9,width+100)-50,h=height*(.10+(i*37%7)*.018);ctx.fillStyle=i%2?'#343838':'#40403c';ctx.beginPath();ctx.moveTo(x-38,height*.54);ctx.lineTo(x-8,height*.54-h);ctx.lineTo(x+11,height*.54-h*.8);ctx.lineTo(x+49,height*.54);ctx.fill()}
    const haze=ctx.createLinearGradient(0,height*.43,0,height*.65);haze.addColorStop(0,'rgba(238,157,93,.1)');haze.addColorStop(1,'rgba(238,157,93,0)');ctx.fillStyle=haze;ctx.fillRect(0,height*.4,width,height*.25);
  }
  function beacon(x,y,q,alt){const h=height*(.015+q*.07),w=Math.max(1,q*7);ctx.fillStyle=alt?'#dd9867':'#b9735c';ctx.fillRect(x-w/2,y-h,w,h);ctx.fillStyle='#ffcf88';ctx.globalAlpha=.25+q*.65;ctx.fillRect(x-w*.7,y-h,w*1.4,Math.max(2,q*4));ctx.globalAlpha=1}
  function drawRoad(progress){const horizon=height*.29;ctx.fillStyle='#20292c';ctx.fillRect(0,horizon,width,height-horizon);
    for(let d=viewDistance;d>=0;d-=segment){const a=metrics(mod(progress+d,trackLength),d),b=metrics(mod(progress+d+segment,trackLength),d+segment);if(a.q<=0&&b.q<=0)continue;const stripe=Math.floor((progress+d)/segment)%2===0;
      poly([[0,a.y],[width,a.y],[width,b.y],[0,b.y]],stripe?'rgba(128,96,69,.33)':'rgba(112,83,62,.22)');const ra=Math.max(5,a.width*.08),rb=Math.max(5,b.width*.08);
      poly([[a.center-a.width/2-ra,a.y],[a.center-a.width/2,a.y],[b.center-b.width/2,b.y],[b.center-b.width/2-rb,b.y]],stripe?'#edc778':'#9c594d');poly([[a.center+a.width/2,a.y],[a.center+a.width/2+ra,a.y],[b.center+b.width/2+rb,b.y],[b.center+b.width/2,b.y]],stripe?'#edc778':'#9c594d');
      poly([[a.center-a.width/2,a.y],[a.center+a.width/2,a.y],[b.center+b.width/2,b.y],[b.center-b.width/2,b.y]],stripe?'#323638':'#2c3032');
      if(Math.floor((progress+d)/segment)%3!==0&&a.q>.06){ctx.strokeStyle=`rgba(214,214,190,${.10+a.q*.35})`;ctx.lineWidth=Math.max(1,a.q*3);ctx.beginPath();ctx.moveTo(a.center,a.y);ctx.lineTo(b.center,b.y);ctx.stroke();ctx.strokeStyle=`rgba(216,221,197,${a.q*.19})`;ctx.lineWidth=Math.max(1,a.q*1.5);for(const l of[-.33,.33]){ctx.beginPath();ctx.moveTo(a.center+a.width*l,a.y);ctx.lineTo(b.center+b.width*l,b.y);ctx.stroke()}}
      if(Math.floor((progress+d)/segment)%7===0&&a.q>.08){beacon(a.center-a.width*.57,a.y,a.q,stripe);beacon(a.center+a.width*.57,a.y,a.q,stripe)}
    }
  }
  function drawPod(x,y,scale,color,number,isPlayer=false,tilt=0){ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(scale,scale);const glow=ctx.createRadialGradient(0,5,1,0,5,36);glow.addColorStop(0,rgba(color,.48));glow.addColorStop(1,rgba(color,0));ctx.fillStyle=glow;ctx.fillRect(-45,-20,90,52);
    const exhaust=isPlayer&&player?.boosting?30:18;for(const side of[-1,1]){const ex=side*25;ctx.fillStyle=rgba(color,.72);ctx.beginPath();ctx.moveTo(ex-side*5,-2);ctx.lineTo(ex-side*12,5);ctx.lineTo(ex-side*11,16);ctx.lineTo(ex+side*7,16);ctx.lineTo(ex+side*13,5);ctx.closePath();ctx.fill();ctx.fillStyle='#171d20';ctx.beginPath();ctx.ellipse(ex,14,5,3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(ex-2,16);ctx.lineTo(ex+2,16);ctx.lineTo(ex,exhaust);ctx.closePath();ctx.fill()}
    ctx.fillStyle='#242a2d';ctx.beginPath();ctx.moveTo(-20,6);ctx.lineTo(-14,-1);ctx.lineTo(-5,-5);ctx.lineTo(0,-13);ctx.lineTo(5,-5);ctx.lineTo(14,-1);ctx.lineTo(20,6);ctx.lineTo(13,11);ctx.lineTo(-13,11);ctx.closePath();ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-17,5);ctx.lineTo(-12,0);ctx.lineTo(-5,-3);ctx.lineTo(0,-10);ctx.lineTo(5,-3);ctx.lineTo(12,0);ctx.lineTo(17,5);ctx.lineTo(11,8);ctx.lineTo(-11,8);ctx.closePath();ctx.fill();ctx.fillStyle='#a9c2c3';ctx.beginPath();ctx.ellipse(0,-2,3.4,5.4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f6f0d9';ctx.font='700 5px monospace';ctx.textAlign='center';ctx.fillText(number,0,6);
    if(isPlayer){ctx.strokeStyle='#efffc1';ctx.globalAlpha=.42;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,3,31,17,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}
  function drawRacers(){let actors=[];if(mode==='race'||mode==='result'){for(const r of competitors){let d=r.progress-player.progress;if(d<0)d+=raceDistance;if(d>0&&d<viewDistance)actors.push({r,d})}}else for(let i=0;i<4;i++)actors.push({r:{...rivals[i],progress:mod(sceneryTime*155+i*460+700,trackLength)},d:1850-i*330});
    actors.sort((a,b)=>b.d-a.d).forEach(({r,d})=>{const m=metrics(mod((mode==='select'?sceneryTime*155:player.progress)+d,trackLength),d);drawPod(m.center+r.lane*m.width*.37,m.y-7*m.q,Math.max(.26,.36+m.q*.75),r.color,r.name.slice(0,2))});
    if(mode==='race'||mode==='result')drawPod(width*.5+player.lane*width*.48,height*.82,clamp(width/900,.8,1.5),pods[selected].color,pods[selected].code,true,player.steer*.15)
  }
  function render(time){ctx.clearRect(0,0,width,height);drawSky(time);const progress=(mode==='race'||mode==='result')?player.progress:sceneryTime*125;const old=player;if(!player)player={progress,lane:0,speed:0,boosting:false};else if(mode==='select')player.progress=progress;drawRoad(progress);drawRacers();if(mode==='select')player=old;if(mode==='select'){const g=ctx.createRadialGradient(width*.5,height*.84,0,width*.5,height*.84,height*.5);g.addColorStop(0,'rgba(217,255,89,.07)');g.addColorStop(1,'rgba(217,255,89,0)');ctx.fillStyle=g;ctx.fillRect(0,height*.45,width,height*.55)}}
  const $all=(selector)=>Array.from(document.querySelectorAll(selector));
  const el={select:$('select-screen'),race:$('race-screen'),result:$('result-screen'),grid:$('pod-grid'),start:$('start-button'),replay:$('replay-button'),countdown:$('countdown'),lap:$('lap-value'),lapProgress:$('lap-progress'),position:$('position-value'),speed:$('speed-value'),speedMeter:$('speed-meter'),boost:$('boost-value'),boostMeter:$('boost-meter'),message:$('race-message'),resultPlace:$('result-place'),resultTitle:$('result-title'),resultCopy:$('result-copy'),finalTime:$('final-time'),topSpeed:$('top-speed'),resultPod:$('result-pod'),toast:$('toast'),sound:$('sound-toggle')};
  function podArt(pod){return `<svg class="pod-art" viewBox="0 0 150 90" aria-hidden="true"><defs><linearGradient id="g${pod.code}" x2="0" y2="1"><stop stop-color="${pod.color}"/><stop offset="1" stop-color="${pod.dark}"/></linearGradient></defs><ellipse cx="75" cy="72" rx="48" ry="8" fill="${pod.color}" opacity=".2"/><path d="M34 39 13 22 4 25 24 51 35 57M116 39l21-17 9 3-20 26-11 6" fill="url(#g${pod.code})" stroke="${pod.color}"/><path d="m58 43 17-24 17 24 13 13-13 8H58l-13-8z" fill="#252c30" stroke="${pod.color}" stroke-width="2"/><path d="m75 25 10 19H65z" fill="${pod.color}"/><ellipse cx="75" cy="46" rx="5" ry="8" fill="#b9d3d0"/><path d="M13 22 5 12l-2 13m134-3 8-10 2 13" fill="${pod.color}" opacity=".85"/><text x="75" y="60" fill="#f6f0d9" text-anchor="middle" font-size="7" font-family="monospace">${pod.code}</text></svg>`}
  function buildPodCards(){el.grid.innerHTML=pods.map((pod,i)=>`<button class="pod-card${i===selected?' selected':''}" type="button" data-pod="${i}" aria-pressed="${i===selected}"><span class="pod-index">${pod.code} <i>//</i> POD</span><strong>${pod.name}</strong><small>${pod.type}</small>${podArt(pod)}<span class="pod-stats"><i style="--stat:${Math.round(pod.speed*88)}%"></i></span></button>`).join('');$all('.pod-card').forEach(card=>card.addEventListener('click',()=>selectPod(Number(card.dataset.pod))))}
  function selectPod(index){selected=clamp(index,0,pods.length-1);$all('.pod-card').forEach((card,i)=>{card.classList.toggle('selected',i===selected);card.setAttribute('aria-pressed',String(i===selected))});const count=document.querySelector('.fleet-count');if(count)count.innerHTML=`${String(selected+1).padStart(2,'0')} <b>/</b> 04`}
  function showToast(text){el.toast.textContent=text;el.toast.classList.add('show');toastTimer=2.1}
  function startRace(){
    selected=clamp(selected,0,pods.length-1);player={progress:0,lane:0,speed:0,boosting:false,boost:100,steer:0};
    competitors=rivals.map((r,i)=>({...r,progress:-((i+1)*210),lane:r.lane,pace:r.pace}));
    mode='race';raceClock=0;bestSpeed=0;countdown=3.6;previousBoost=false;held.clear();touchHeld.clear();
    el.select.classList.add('hidden');el.result.classList.add('hidden');el.race.classList.remove('hidden');el.countdown.classList.remove('hidden');el.countdown.textContent='3';
    el.message.innerHTML='<span>HOLD YOUR LINE</span><small>STAY IN THE SLIPSTREAM</small>';updateHud();
  }
  function finishRace(){mode='result';player.speed=0;player.boosting=false;el.race.classList.add('hidden');el.result.classList.remove('hidden');el.countdown.classList.add('hidden');
    const rank=1+competitors.filter(r=>r.progress>player.progress).length,ord=rank===1?'ST':rank===2?'ND':rank===3?'RD':'TH';
    el.resultPlace.innerHTML=`${String(rank).padStart(2,'0')}<span>${ord}</span>`;el.resultTitle.innerHTML=rank===1?'THE CIRCUIT<br><em>IS YOURS.</em>':'THE DUSTLINE<br><em>REMAINS.</em>';
    el.resultCopy.textContent=rank===1?'A clean run through the Dustline. The circuit is yours.':`You crossed the line in ${rank}${ord.toLowerCase()} place. Tune your line and take another run.`;
    const mins=Math.floor(raceClock/60),secs=(raceClock%60).toFixed(2).padStart(5,'0');el.finalTime.textContent=`${String(mins).padStart(2,'0')}:${secs}`;el.topSpeed.innerHTML=`${String(Math.round(bestSpeed)).padStart(3,'0')} <i>KM/H</i>`;el.resultPod.textContent=`${pods[selected].name} / ${pods[selected].code}`;
  }
  function active(control){return held.has(control)||touchHeld.has(control)}
  function rankPosition(){return 1+competitors.filter(r=>r.progress>player.progress).length}
  function updateHud(){if(!player)return;const lap=Math.min(lapsTotal,Math.floor(player.progress/trackLength)+1),lapFraction=(player.progress%trackLength)/trackLength;el.lap.innerHTML=`${String(lap).padStart(2,'0')}<span> / 03</span>`;el.lapProgress.style.width=`${lapFraction*100}%`;const rank=rankPosition(),suffix=rank===1?'ST':rank===2?'ND':rank===3?'RD':'TH';el.position.innerHTML=`${String(rank).padStart(2,'0')}<span>${suffix}</span>`;el.speed.textContent=String(Math.round(player.speed)).padStart(3,'0');el.speedMeter.style.width=`${clamp(player.speed/570*100,0,100)}%`;el.boost.textContent=`${Math.round(player.boost)}%`;el.boostMeter.style.width=`${player.boost}%`}
  function update(dt){sceneryTime+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)el.toast.classList.remove('show')}
    if(mode!=='race'||!player)return;
    if(countdown>0){countdown-=dt;const show=countdown>2.6?'3':countdown>1.6?'2':countdown>.6?'1':'GO';el.countdown.textContent=show;if(countdown<=0){countdown=0;el.countdown.classList.add('hidden');showToast('LIGHTS OUT — HOLD THE LINE')}return}
    raceClock+=dt;const steer=(active('right')?1:0)-(active('left')?1:0),throttle=active('up');player.steer+=(steer-player.steer)*Math.min(1,dt*8);player.lane=clamp(player.lane+steer*dt*.78*pods[selected].turn,-.94,.94);
    const boosting=active('boost')&&player.boost>0;player.boosting=boosting;const base=throttle?430:265,target=(base+(boosting?145:0))*pods[selected].speed;player.speed+=(target-player.speed)*Math.min(1,dt*(throttle?2.4:1.4));
    if(boosting)player.boost=Math.max(0,player.boost-dt*28);else player.boost=Math.min(100,player.boost+dt*7.5);
    player.progress+=player.speed*dt;competitors.forEach(r=>{r.progress+=r.pace*dt});bestSpeed=Math.max(bestSpeed,player.speed);
    if(player.progress>=raceDistance){player.progress=raceDistance;finishRace()}else updateHud();
  }
  function keyDown(event){const key=event.key.toLowerCase();const map={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'up',w:'up',' ':'boost'};const action=map[key];if(action){event.preventDefault();held.add(action)}if(key==='enter'&&mode==='select')startRace()}
  function keyUp(event){const key=event.key.toLowerCase(),map={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'up',w:'up',' ':'boost'};if(map[key]){event.preventDefault();held.delete(map[key])}}
  buildPodCards();el.start.addEventListener('click',startRace);el.replay.addEventListener('click',startRace);addEventListener('keydown',keyDown);addEventListener('keyup',keyUp);addEventListener('blur',()=>{held.clear();touchHeld.clear()});
  $all('[data-control]').forEach(button=>{const action=button.dataset.control==='left'?'left':button.dataset.control==='right'?'right':'boost';const release=event=>{event.preventDefault();touchHeld.delete(action);button.classList.remove('pressed')};button.addEventListener('pointerdown',event=>{event.preventDefault();touchHeld.add(action);button.classList.add('pressed');button.setPointerCapture?.(event.pointerId)});button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release)});
  el.sound.addEventListener('click',()=>{audioEnabled=!audioEnabled;el.sound.classList.toggle('active',audioEnabled);showToast(audioEnabled?'AUDIO FEED ENABLED':'AUDIO FEED MUTED')});
  mode='select';function frame(now){const dt=Math.min(.05,(now-lastTime)/1000||0);lastTime=now;update(dt);render(now/1000);requestAnimationFrame(frame)}requestAnimationFrame(frame);
})();
