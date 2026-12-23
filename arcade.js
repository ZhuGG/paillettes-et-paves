import { upcomingEvents, safeEventUrl, eventDate } from './agenda.mjs';
import { create as micro } from './micro.mjs';
import { create as volley } from './volley.mjs';
import { create as affiche } from './affiche.mjs';
import { create as fil } from './fil.mjs';

const games = [
  { create:micro, name:'Micro panique', tag:'Rythme', color:'#ff5794', tilt:-1.6,
    labels:['Pif','Paf','Boum'], rules:'Tape chaque son quand il arrive sur la ligne blanche. Vise le centre pour un « pile ! » et enchaîne les notes pour faire monter le combo.' },
  { create:volley, name:'Pavé volley', tag:'Sport', color:'#ffcf2d', tilt:1,
    labels:['←','Saut','→'], rules:'Renvoie le pavé en mousse avec la tête. Saute au contact pour smasher et avance vers le micro pour viser loin. Au sol, le point va au camp adverse. Premier à 5 !' },
  { create:affiche, name:'Colle sauvage', tag:'Réflexes', color:'#87a7ff', tilt:-1.2,
    labels:['●','▲','★'], rules:'Imprime les signes de gauche à droite. En cas d’erreur, reprends au signe marqué. Chaque affiche sans faute augmente le combo jusqu’à ×4. Les dorées valent double !' },
  { create:fil, name:'Sur le fil', tag:'Course', color:'#49e3b2', tilt:1.55,
    labels:['Baisser',null,'Sauter'], rules:'Saute les cheminées et maintiens « Baisser » pour glisser sous le linge. Saute deux fois pour les étoiles hautes ou baisse-toi en vol pour piquer vers le fil.' }
];
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const escape = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const get = key => { try { return localStorage.getItem('pp2.'+key); } catch { return null; } };
const save = (key,n) => { try { localStorage.setItem('pp2.'+key,n); } catch {} };
const sheet = $('#sheet'), paper = $('#paper'), stage = $('#stage');
const bots = ['Marcel','Zaza'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let duo = false, current, data, state = 'home', game;
let enabled = get('sound') === '1', audio;

function sound(kind) {
  if (!enabled || !audio) return;
  const [hz,end,len,volume,wave] = {
    hit:[260,110,.085,.08,'triangle'],jump:[280,630,.13,.06,'square'],
    bonus:[660,1320,.21,.08,'triangle'],bad:[130,52,.16,.065,'sawtooth'],
    good:[480,650,.1,.07,'sine'],kick:[140,42,.16,.19,'sine'],
    clap:[620,180,.055,.033,'square'],hat:[2400,1600,.032,.018,'square'],
    pif:[392,392,.16,.1,'triangle'],paf:[494,494,.16,.1,'triangle'],boum:[587,587,.18,.1,'triangle']
  }[kind] || [420,800,.15,.1,'triangle'];
  const t = audio.currentTime, osc = audio.createOscillator(), amp = audio.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+len);
  amp.gain.setValueAtTime(volume,t);
  amp.gain.exponentialRampToValueAtTime(.0001,t+len);
  osc.connect(amp).connect(audio.destination);
  osc.start(); osc.stop(t+len);
}
function wake() {
  if (!enabled) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(()=>{});
  } catch { enabled = false; updateAudio(); }
}
function updateAudio() {
  for (const b of all('.audio')) {
    b.innerHTML = icon(enabled?'on':'off');
    b.setAttribute('aria-pressed',String(enabled));
    b.title = enabled?'Couper le son':'Activer le son';
    b.setAttribute('aria-label',b.title);
  }
}
updateAudio();
for (const b of all('.audio')) b.onclick = () => {
  enabled = !enabled;
  wake(); updateAudio(); save('sound',Number(enabled)); sound('good');
};

function selectMode(value) {
  duo = value;
  all('[data-duo]').forEach(b=>b.setAttribute('aria-pressed',String(duo===!!+b.dataset.duo)));
}
all('[data-duo]').forEach(b=>b.onclick = () => { selectMode(!!+b.dataset.duo); sound('hit'); });
$('#games').innerHTML = games.map((g,i)=>`
  <button class="poster" style="--color:${g.color};--tilt:${g.tilt}deg">
    <span class="print"><img src="./assets/jeu-${i}.webp" width="550" height="550" style="height:auto" alt="" draggable="false"></span>
    <span class="caption"><span><span class="game-name">${g.name}</span>
      <span class="meta">${g.tag}<i></i>${i===1?'5 points':'45 s'}</span></span>
      <span class="go">${icon('play')}</span></span>
  </button>`).join('');
all('.poster').forEach((el,i) => {
  el.onpointermove = e => {
    if (reduced.matches || e.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--rx',(0.5-(e.clientY-rect.y)/rect.height)*9+'deg');
    el.style.setProperty('--ry',((e.clientX-rect.x)/rect.width-.5)*12+'deg');
  };
  el.onclick = () => { current = i; briefing(); };
});

function show(label, title, body, color = 'var(--pink)') {
  sheet.style.setProperty('--accent',color);
  paper.innerHTML = `<small>${label}</small><h2 id="heading">${title}</h2>${body}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  (paper.querySelector('.cta') || $('#dismiss')).focus({preventScroll:true});
}
function close() {
  if (state === 'paused') return resume();
  if (state === 'result') return home();
  sheet.close();
}
$('#dismiss').onclick = close;
sheet.oncancel = e => { e.preventDefault(); close(); };
sheet.onclick = e => {
  const box = sheet.getBoundingClientRect();
  if(e.target===sheet && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) close();
};

function preview() {
  const next = upcomingEvents(data)[0];
  if (next) {
    const [,month,day] = next.date.split('-');
    const short = ['Janv.','Févr.','Mars','Avril','Mai','Juin','Juil.','Août','Sept.','Oct.','Nov.','Déc.'];
    $('#date-block').innerHTML = day+'<span>'+short[+month-1]+'</span>';
    $('#venue').textContent = next.venue;
    $('#event').textContent = [next.city, next.title.split(' · ')[0],next.time,next.access].filter(Boolean).join(' · ');
  } else {
    $('#date-block').textContent = 'P&P';
    $('#venue').textContent = 'Les dates se préparent';
    $('#event').textContent = 'Voir les rendez-vous';
  }
  const first = data.articles[0];
  if (first) {
    $('#article').textContent = first.title;
    $('#category').textContent = first.category;
    if (photo(first)) $('#live img').src = photo(first);
  }
}
function photo(a) {
  return /^\/images\/[\w-]+\.webp$/.test(a.image) ? a.image.replace('/images/','./assets/') : '';
}
async function load() {
  const r = await fetch('./agenda.json',{cache:'no-cache'});
  if(!r.ok) throw Error();
  data = await r.json();
  data.articles = data.articles.filter(a=>a.published===true && !a.draft).sort((a,b)=>a.order-b.order);
  preview();
}
load().catch(()=>{ $('#event').textContent = 'Toucher pour réessayer'; });
setInterval(()=>{ if(data && state==='home') preview(); },60000);
function link(url,label) {
  return safeEventUrl(url) ? `<a class="out" target="_blank" rel="noopener noreferrer" href="${escape(safeEventUrl(url))}">${escape(label)} ${icon('arrow')}</a>` : '';
}
async function panel(key) {
  if (key === 'records') {
    show('Sur cet appareil','Records',games.map((g,i)=>
      `<div class="row"><strong>${g.name}</strong><b>${escape(get('best'+i)??'—')}${i===1?' victoire(s)':' pts'}</b></div>`).join('')+
      '<p>Meilleurs scores en solo et nombre de victoires contre Zaza au volley.</p>','var(--gold)');
    return;
  }
  if (!data) try { await load(); } catch {
    show('Cabaret','Hors ligne','<p>Impossible de charger le programme. Réessaie avec une connexion.</p>'); return;
  }
  if (key === 'dates') {
    const pending = data.pending;
    show('Paillettes & Pavés','Agenda',
      (upcomingEvents(data).map(e=>`<article><small>${eventDate(e)} ${escape(e.time)}</small>
        <h3>${escape(e.venue)} · ${escape(e.city)}</h3>
        <p>${escape(e.title)}<br>${escape(e.access)}</p>${link(e.url,'Infos pratiques')}</article>`).join('')||'<p>Les prochains rendez-vous se préparent.</p>')+
      (pending?.visible && !pending.draft ? `<article><small>Date à confirmer</small><h3>${escape(pending.title)}</h3><p>${escape(pending.venue)} · ${escape(pending.city)}</p></article>`:'')+
      link(data.project.helloasso.url,data.project.helloasso.label),'var(--gold)');
  } else {
    show('Le journal du cabaret','Actus',data.articles.map((a,i)=>`
      <article><small>${escape(a.category)}</small><h3>${escape(a.title)}</h3>
      ${photo(a)?`<img src="${photo(a)}" loading="lazy" alt="${escape(a.alt)}">`:''}
      <p>${escape(a.excerpt)}</p><details ${i?'':'open'}><summary>Lire l’article</summary>
      ${a.body.split('\n\n').map(p=>p.startsWith('## ')?'<h4>'+escape(p.slice(3))+'</h4>':'<p>'+escape(p)+'</p>').join('')}</details></article>`).join('')||'<p>Le prochain article se prépare.</p>');
  }
}
all('[data-panel]').forEach(b=>b.onclick=()=>panel(b.dataset.panel));

const sprites = new Image();
sprites.src = './assets/sprites-v3.webp';
const keys = [['Q','S','D'],['←','↓','→']];
const keyboard = [['KeyA','KeyS','KeyD'],['ArrowLeft','ArrowDown','ArrowRight']];
let faces = true;
function briefing() {
  const g = games[current], split = duo && current!==1;
  wake(); sound('hit');
  const controls = keys.slice(0,duo?2:1).map((row,p)=>`
    <div class="guide"><b>${bots[p]}</b>${g.labels.map((label,j)=>label?
      `<span><kbd>${row[j]}</kbd> ${label}</span>`:'').join('')}</div>`).join('');
  show(duo?'Duo local · '+(split?'Écran partagé':'Terrain commun'):'Solo · '+(current===1?'Contre Zaza':'45 secondes'),g.name,
    `<p>${g.rules}</p>
    <div class="keys">${controls}</div>
    <p class="hint">Touche les boutons à l’écran ou utilise les touches indiquées.${duo?' Marcel joue à gauche ou en bas.':''}</p>
    ${split?`<label class="face"><input type="checkbox" ${faces?'checked':''}> Face à face en mode portrait</label>`:''}
    <button class="cta" id="start">${icon('play')} Jouer</button>
    <button class="plain" id="switch">Passer ${duo?'en solo':'en duo local'}</button>`,g.color);
  if(split) $('.face input').onchange = e=>faces=e.target.checked;
  $('#switch').onclick = () => { selectMode(!duo); briefing(); };
  const startButton = $('#start');
  startButton.onclick = start;
  if (!sprites.complete || !sprites.naturalWidth) {
    startButton.disabled = true;
    startButton.textContent = 'Chargement…';
    sprites.decode().then(()=>{
      startButton.disabled = false;
      startButton.textContent = 'Jouer';
    }).catch(()=>{
      startButton.disabled = false;
      startButton.textContent = 'Réessayer';
      startButton.onclick = () => { sprites.src = './assets/sprites-v3.webp'; briefing(); };
    });
  }
}

// Pointer capture allows several fingers and the keyboard to play independently.
// Buffer short taps until a simulation step sees them, even on a slow frame.
const contacts = new Map(), taps = new Set(), input = [[false,false,false],[false,false,false]];
let buttons = [], views = [], anim, last, delay, balance, lastCount;
function press(id,n) {
  if (state !== 'running' || contacts.has(id)) return;
  contacts.set(id,n);
  taps.add(n);
  buttons[n]?.classList.add('down');
}
function release(id) {
  const n = contacts.get(id);
  contacts.delete(id);
  if(![...contacts.values()].includes(n)) buttons[n]?.classList.remove('down');
}
function reset() {
  contacts.clear(); taps.clear();
  buttons.forEach(b=>b.classList.remove('down'));
  input.forEach(row=>row.fill(false));
}
function frameInput() {
  input.forEach(row=>row.fill(false));
  for (const n of contacts.values()) input[Math.floor(n/3)][n%3]=true;
  for (const n of taps) input[Math.floor(n/3)][n%3]=true;
  taps.clear();
}
document.addEventListener('keydown', e=>{
  if (state !== 'running' && state !== 'count') return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (['Escape','KeyP'].includes(e.code)) {
    e.preventDefault(); if (!e.repeat) pause(); return;
  }
  let n = keyboard.flat().indexOf(e.code);
  if(e.code==='KeyQ') n=0;
  if(e.code==='ArrowUp') n=current===3?5:4;
  if(e.code==='ArrowDown' && current===3) n=3;
  if(!duo && n>=3) n-=3;
  if(e.code==='Space') n=current===3?2:1;
  if(n<0 || !buttons[n]) return;
  e.preventDefault();
  if (!e.repeat) press(e.code,n);
});
document.addEventListener('keyup',e=>release(e.code));
function controls(p) {
  const div = document.createElement('div');
  div.className = 'controls p'+p;
  games[current].labels.forEach((label,j)=>{
    if(!label) return;
    const b = document.createElement('button'), n=p*3+j;
    b.innerHTML = `<kbd>${keys[p][j]}</kbd><span>${label}</span>`;
    b.setAttribute('aria-label',bots[p]+' '+label);
    b.onpointerdown = e=>{
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(e.pointerId,n);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = e=>release(e.pointerId);
    b.oncontextmenu = e=>e.preventDefault();
    buttons[n] = b;
    div.append(b);
  });
  return div;
}
function setup() {
  const root = $('#boards'), court = current===1;
  stage.className = (duo?'duo ':'')+(court?'court ':'')+(faces?'faces ':'')+'game'+current;
  stage.style.setProperty('--accent',games[current].color);
  $('#hud-title').textContent = games[current].name;
  root.replaceChildren();
  buttons=[]; views=[];
  for (let p=0; p<(duo&&!court?2:1); p++) {
    const board=document.createElement('div'), canvas=document.createElement('canvas');
    board.className='board p'+p;
    const score = i=>`<span class="score p${i}">${bots[i]} <b id="score${i}">0</b></span>`;
    board.innerHTML = '<div class="scores">'+score(p)+(court?score(1):'')+'</div>';
    board.append(canvas,controls(p));
    if(court && duo) board.append(controls(1));
    root.append(board);
    views.push({canvas,ctx:canvas.getContext('2d',{alpha:false})});
  }
  resize();
}
function resize() {
  const root = $('#boards');
  const split = duo && current!==1, tall = root.clientWidth < root.clientHeight;
  const vertical = split && tall, paired = split && !vertical;
  stage.classList.toggle('stack',vertical);
  stage.classList.toggle('narrow',tall);
  const maxW = (root.clientWidth-(paired?12:0))/(paired?2:1);
  const maxH = (root.clientHeight-(vertical?10:0))/(vertical?2:1);
  for (const {canvas,ctx} of views) {
    const board = canvas.parentElement;
    const rows = current===1 && duo && tall ? 2 : 1;
    const space = maxH - board.querySelector('.scores').offsetHeight - rows*board.querySelector('.controls').offsetHeight;
    const h = Math.max(1,Math.floor(Math.min(space,maxW/(current===1?1.08:.87))));
    const w = Math.floor(Math.min(maxW,h*(current===1?2.36:2.55)));
    const dpr = Math.min(2,devicePixelRatio||1,1280/w);
    board.style.width = w+'px';
    canvas.style.width = w+'px'; canvas.style.height = h+'px';
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  }
  draw();
}
function draw() {
  views.forEach(({canvas,ctx},i)=>{
    ctx.save(); game.draw(ctx,canvas.clientWidth,canvas.clientHeight,i); ctx.restore();
  });
  game.scores.forEach((n,i)=>{
    const el = $('#score'+i);
    if(el && el.textContent!==String(n)) el.textContent=n;
  });
  const timer = current===1?'5 pts':Math.ceil(game.remaining)+' s';
  if($('#timer').textContent!==timer) $('#timer').textContent=timer;
}
function start() {
  wake(); reset();
  game = games[current].create({duo,sprites,sound});
  sheet.close(); $('#home').hidden = true; stage.hidden = false;
  setup(); countdown(3);
}
function countdown(seconds) {
  state='count'; last=performance.now(); delay=seconds; balance=0; lastCount=0;
  $('#count').hidden=false;
  anim=requestAnimationFrame(loop);
}
function loop(t) {
  const dt=Math.max(0,Math.min(.1,(t-last)/1000));
  last=t;
  if(state==='count') {
    delay-=dt;
    if(delay<=0) {
      $('#count').hidden=true; state='running'; sound('bonus');
    } else if (Math.ceil(delay)!==lastCount) {
      lastCount=Math.ceil(delay);
      $('#count').innerHTML='<b>'+lastCount+'</b>'; sound('hit');
    }
  } else if(state==='running') {
    balance+=dt;
    while(balance>=1/120 && !game.done) {
      frameInput(); game.step(1/120,input); balance-=1/120;
    }
    draw();
    if(game.done) return finish();
  }
  anim=requestAnimationFrame(loop);
}
function home() {
  cancelAnimationFrame(anim); reset();
  sheet.close(); stage.hidden=true; $('#home').hidden=false;
  state='home'; views=[]; $('#boards').replaceChildren(); game=null;
  all('.poster')[current].focus({preventScroll:true});
}
function resume() {
  sheet.close(); wake(); countdown(2);
}
function pause() {
  if(!['count','running'].includes(state)) return;
  state='paused'; cancelAnimationFrame(anim); reset(); $('#count').hidden=true;
  show(games[current].name,'En pause',
    '<button class="cta" id="resume">Reprendre</button><button class="plain" id="again">Recommencer</button><button class="plain" id="back">Retour aux jeux</button>',games[current].color);
  $('#resume').onclick=resume; $('#again').onclick=start; $('#back').onclick=home;
}
$('#pause-game').onclick = pause;
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
new ResizeObserver(()=>{ if(!stage.hidden && game) resize(); }).observe($('#boards'));

function finish() {
  state='result'; reset();
  const [a,b]=game.scores, versus=duo||current===1;
  const best=Number(get('best'+current)||0);
  const score = current===1 ? best+Number(a>b) : Math.max(a,best);
  if(!duo) save('best'+current,score);
  const headline=versus?(a===b?'Égalité !':(a>b?'Marcel':'Zaza')+' gagne !'):(a>best?'Record !':'Rideau !');
  sound(versus && b>a && !duo?'bad':'bonus');
  show(games[current].name,headline,`
    <div class="totals">${versus?'Marcel '+a+' · '+b+' Zaza':a+' pts'}</div>
    ${duo?'':'<p>'+(current===1?'Victoires en solo · '+score:'Record solo · '+score+' pts')+'</p>'}
    <button class="cta" id="again">Rejouer</button><button class="plain" id="back">Retour aux jeux</button>
    <button class="plain" id="after">Voir les dates du cabaret ↗</button>`,games[current].color);
  $('#again').onclick=start; $('#back').onclick=home; $('#after').onclick=()=>{home();panel('dates');};
}
