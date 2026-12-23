// Flip cabaret. One stage unit is independent of canvas size and screen rotation.
const W = 480, H = 600, R = 15, T = 45;
const pivots = [116, W - 116], pivotY = 480, length = 96, rubber = 12;
const ink = '#171126', paper = '#fff8db', pink = '#ff4295', mint = '#5cf2d5', gold = '#ffda32';
const targets = [[143,181,pink,'P'],[240,302,gold,'&'],[337,181,mint,'P']];
const rails = [
  [27,379,27,118], [27,118,84,54], [84,54,396,54], [396,54,453,118], [453,118,453,379],
  [27,379,116,480], [453,379,364,480]
];
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
function table() {
  return {
    x:58, y:135, vx:0, vy:50, delay:0, serves:0, stalled:0, chain:0, running:false,
    paddles:[0,0], glow:[0,0,0], lit:[false,false,false], effects:[], trail:[],
    message:'', banner:0, click:0, high:0
  };
}

function launch(p) {
  const x = [57,412,60,421,409,54,425,66][p.serves++ % 8];
  p.x=x; p.y=123; p.vx=x>240?-9:9; p.vy=55;
  p.stalled=0; p.running=false; p.chain=0;
}

// Capsule contact with a moving bat. Its normal speed depends on contact distance
// from the hinge. Holding a raised bat traps the ball but cannot launch it twice.
function bounce(p,x,y,X,Y,r,elasticity,spin=0) {
  const dx=X-x, dy=Y-y;
  const t=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy || 1),0,1);
  const ax=p.x-x-dx*t, ay=p.y-y-dy*t;
  const d=Math.hypot(ax,ay);
  if (d>=R+r || d<1e-8) return false;
  const nx=ax/d, ny=ay/d;
  p.x+=(R+r-d)*nx;
  p.y+=(R+r-d)*ny;
  const approach=p.vx*nx+p.vy*ny;
  const moving=(dx*ny-dy*nx)*t*spin;
  if (approach>=moving) return false;
  const impulse=(moving-approach)*(1+elasticity);
  p.vx+=impulse*nx; p.vy+=impulse*ny;
  return impulse>75;
}
function flip(p,side,key,dt,sound) {
  const dir=side?-1:1, x=pivots[side];
  const old=p.paddles[side];
  if (!old && key && (!side || !p.paddles[0])) sound('jump');
  const next=clamp(old+dt*(key?14:-9),0,1);
  p.paddles[side]=next;
  const a=.46-next;
  const touched=bounce(p,x,pivotY,x+dir*length*Math.cos(a),pivotY+length*Math.sin(a),
    rubber,.46,dir*(old-next)/dt);
  if (!touched || next<=old || p.y>pivotY+55) return;
  // A spring on the inner third gives even a near-hinge shot enough lift.
  p.vy=Math.min(-765,p.vy);
  p.vx+=dir*90;
  p.running=true;
  if (p.high > .1) return;
  p.high=.18;
  sound('hit');
}

function award(p,id,sound) {
  p.glow[id]=.24;
  if (!p.running) { sound('hit'); return 0; }
  p.chain=Math.min(5,p.chain+1);
  p.lit[id]=true;
  const jackpot=p.lit.every(Boolean);
  const score=50*p.chain+(jackpot?500:0);
  if (jackpot) {
    p.lit.fill(false);
    p.message='JACKPOT !'; p.banner=.9;
  }
  p.effects.push({x:p.x,y:p.y,color:targets[id][2],age:0,score});
  sound(jackpot?'bonus':'good');
  return score;
}

function simulate(p,dt,keys,sound) {
  let score=0;
  p.click-=dt; p.high-=dt; p.banner-=dt;
  for(let i=0;i<3;i++) p.glow[i]-=dt;
  for(const z of p.effects) z.age+=dt;
  while(p.effects[0]?.age>.5) p.effects.shift();
  if(p.delay>0) {
    p.delay-=dt;
    if(p.delay<=0) launch(p);
    return 0;
  }
  p.vy+=1120*dt;
  p.x+=p.vx*dt; p.y+=p.vy*dt;
  for (const [x,y,X,Y] of rails) {
    if(bounce(p,x,y,X,Y,9,.67) && p.click<=0){
      p.click=.13; sound('hit');
    }
  }
  flip(p,0,keys[0],dt,sound);
  flip(p,1,keys[2],dt,sound);
  for (let i=0;i<3;i++) {
    const [x,y]=targets[i];
    if (!bounce(p,x,y,x,y,39,.95)) continue;
    const kick=190+Math.max(0,460-Math.hypot(p.vx,p.vy));
    p.vx+=(p.x-x)*kick/(39+R);
    p.vy+=(p.y-y)*kick/(39+R);
    if(p.glow[i]<=.14) score+=award(p,i,sound);
  }
  const speed=Math.hypot(p.vx,p.vy);
  if(speed>1190) {p.vx*=1190/speed; p.vy*=1190/speed;}
  p.stalled=speed<25?p.stalled+dt:0;
  // A long cradle gets a small nudge back into play.
  if(p.stalled>2.2) { p.vx=p.x<240?170:-170; p.vy=-335; p.stalled=0; }
  if(p.y>H+R || p.y<-R || p.x<-R || p.x>W+R) {
    p.delay=.63; p.trail.length=0; p.lit.fill(false); p.chain=0;
    p.banner=.63; p.message='RAPPEL !';
    p.paddles.fill(0); sound('bad');
  }
  return score;
}

export function create({duo=false,sprites,sound=()=>{}}={}) {
  const players=Array.from({length:duo?2:1},table);
  players.forEach(launch);
  let clock=0, art;
  const game={
    scores:[0,0], remaining:T, done:false,
    step(dt,inputs){
      if(game.done) return;
      const n=Math.ceil(dt*240);
      for(let i=0;i<n;i++) {
        const d=Math.min(T-clock,dt/n);
        clock+=d;
        players.forEach((p,j)=>{
          game.scores[j]+=simulate(p,d,inputs[j],sound);
        });
      }
      players.forEach(p=>{
        if(p.delay<=0) p.trail.push({x:p.x,y:p.y});
        if(p.trail.length>11) p.trail.shift();
      });
      game.done=clock>T-1e-8;
      game.remaining=game.done?0:T-clock;
    },
    draw(ctx,w,h,player=0) {
      const p=players[player];
      ctx.save();
      const unit=Math.min(w/W,h/H);
      ctx.translate(w/2,h/2); ctx.scale(unit,unit); ctx.translate(-W/2,-H/2);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineCap='round';ctx.lineJoin='round';
      const margin=(w/unit-W)/2;
      ctx.fillStyle=ink; ctx.fillRect(-margin,-H,margin*2+W,H*3);
      if(margin>0) wings(ctx,margin,clock,player,p,sprites);
      if(!art) {
        art=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W*2,H*2):globalThis.document?.createElement('canvas');
        if(art) {
          art.width=W*2; art.height=H*2;
          const g=art.getContext('2d'); g.scale(2,2);
          g.lineCap='round'; g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
          paint(g);
        }
      }
      if(art) ctx.drawImage(art,0,0,W,H); else paint(ctx);
      action(ctx,p,clock);
      ctx.restore();
    }
  };
  return game;
}

function line(c,a,b,x,y,width,color) {
  c.beginPath(); c.moveTo(a,b); c.lineTo(x,y);
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function circle(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
function polygon(c,color,coords) {
  c.beginPath(); c.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1]);
  c.closePath(); c.fillStyle=color;c.fill();
}
function star(c,x,y,r,color,n=5,ratio=.46){
  const v=[];
  for(let i=0;i<2*n;i++) {
    const a=i*Math.PI/n-Math.PI/2, z=i%2?r*ratio:r;
    v.push(x+Math.cos(a)*z,y+Math.sin(a)*z);
  }
  polygon(c,color,v);
}
function label(c,txt,x,y,size,color,stroke=0) {
  c.font=size+'px Anton, sans-serif';
  if(stroke) { c.strokeStyle=ink;c.lineWidth=stroke;c.strokeText(txt,x,y); }
  c.fillStyle=color; c.fillText(txt,x,y);
}

function curtain(c,x,w) {
  c.save();
  c.translate(x,0);
  c.fillStyle='#830f42';c.fillRect(0,0,w,H);
  for(let i=0;i<w;i+=44) {
    c.fillStyle='#db1b56';c.fillRect(i,0,20,H);
    c.fillStyle='#ab134d';c.fillRect(i,0,6,H);
    c.fillStyle='#521038';c.fillRect(i+24,0,13,H);
    polygon(c,'#f73b6c',[i+14,0,i+18,0,i+9,390]);
  }
  c.restore();
}
function wings(c,margin,t,id,p,sprites) {
  for(let side=0;side<2;side++) {
    c.save();
    c.translate(side?W:-margin,0);
    curtain(c,0,margin);
    const mid=margin/2;
    if(margin>115){
      const size=Math.min(250,margin*.94);
      const accent=side?mint:pink;
      star(c,mid,H/2,size*.48,ink,18,.77);
      star(c,mid,H/2,size*.45,accent,18,.78);
      if(sprites) {
        const pose=p.high>0?3:p.paddles[side]>.4?(side?1:2):0;
        c.imageSmoothingEnabled=false;
        c.drawImage(sprites,pose*128,(id^side)*128,128,128,
          mid-size/2,H/2-size*.52+5*Math.sin(t*5+side),size,size);
      }
      for(let i=0;i<4;i++) {
        const y=[62,132,468,538][i], r=11+4*Math.sin(5*t+i);
        star(c,mid,y,r,gold,4,.27);
      }
    }
    for(let i=0;i<16;i++){
      const x=side?margin-12:12;
      circle(c,x,20+i*37,9,ink);
      circle(c,x,20+i*37,6,(i+Math.floor(t*5))%3?gold:paper);
    }
    c.restore();
  }
}

function paint(c) {
  curtain(c,0,W);
  // Screen-printed radial pattern on the wooden playfield.
  c.save();
  c.beginPath();
  c.moveTo(27,378);c.lineTo(27,118); c.lineTo(84,54); c.lineTo(396,54);
  c.lineTo(453,118); c.lineTo(453,379); c.lineTo(302,558);
  c.lineTo(178,558);c.closePath();c.clip();
  c.fillStyle='#271839';c.fillRect(0,0,W,H);
  for(let i=0;i<32;i++) {
    const a=i*Math.PI/16;
    polygon(c,'#3b1b50',[240,233,240+Math.cos(a)*410,233+Math.sin(a)*410,
      240+Math.cos(a+.097)*410,233+Math.sin(a+.097)*410]);
  }
  for(let x=28;x<W;x+=11) for(let y=55;y<525;y+=11)
    circle(c,x,y,1.4,'#532254');
  for(const [x,y,a] of [[74,269,.86],[381,279,.9],[173,90,.5],[310,96,.44],[122,394,.72],[354,394,.62]]) {
    c.save();c.translate(x,y); c.scale(a,a);
    polygon(c,'#8e4787',[0,0,26,0,11,26,28,21,-4,71,7,37,-9,41]);c.restore();
  }
  for(let i=0;i<21;i++){
    const a=i*1.71;
    star(c,240+Math.sin(a)*165,249+Math.cos(a)*163,i%2?7:4,'#b563a2',4,.24);
  }
  // Twin rails inside the field lead to illuminated P & P targets.
  for(const [x,y,col] of targets) {
    circle(c,x,y,57,ink);circle(c,x,y,54,col);circle(c,x,y,51,ink);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;
      circle(c,x+Math.cos(a)*46,y+Math.sin(a)*46,2.4,paper);
    }
  }
  c.restore();
  for(const [x,y,X,Y] of rails) {
    line(c,x,y,X,Y,24,ink);line(c,x,y,X,Y,16,'#bb4270');
    line(c,x,y-3,X,Y-3,8,pink);line(c,x,y-5,X,Y-5,3,paper);
  }
  for(const x of [13,467]) for(let y=114;y<393;y+=28) {
    circle(c,x,y,8,ink);circle(c,x,y,5,gold);
  }
  for(const x of [60,420]){
    circle(c,x,524,35,ink);
    star(c,x,524,27,gold);
    star(c,x,524,18,'#af375b');
  }
  polygon(c,ink,[54,26,78,2,402,2,426,26,403,71,77,71]);
  polygon(c,gold,[63,26,80,7,400,7,417,26,397,65,84,65]);
  polygon(c,ink,[73,26,90,13,390,13,407,26,390,60,90,60]);
  for(const x of [104,376]) star(c,x,36,13,pink);
  for(let i=0;i<20;i++) circle(c,97+i*15,67,2.5,paper);
  for(let i=0;i<24;i++) {
    const x=i*21;
    circle(c,x,579,17,'#410d33');
    circle(c,x,585,17,ink);
  }
  c.fillStyle=ink;c.fillRect(0,582,W,18);
}

function action(c,p,time) {
  c.save();
  c.beginPath();c.rect(0,0,W,H);c.clip();
  label(c,p.banner>0?p.message:'COMBO ×'+Math.max(1,p.chain),240,37,35,p.banner>0?gold:paper);
  for(let i=0;i<3;i++) {
    const [x,y,col,letter]=targets[i];
    const hit=Math.max(0,p.glow[i]/.24);
    const lit=p.lit[i];
    c.save(); c.translate(x,y);
    if(hit>0) star(c,0,0,55+hit*21,col,15,.53);
    c.scale(1+hit*.17,1+hit*.17);
    circle(c,0,3,41,ink);
    circle(c,0,-1,38,lit?paper:col);
    circle(c,0,-2,32,ink);
    circle(c,0,-2,29,lit?col:'#3a1c4f');
    c.rotate((i-1)*.11+.045*Math.sin(time*4+i));
    label(c,letter,0,0,46,lit?ink:paper);
    c.restore();
  }
  for(let side=0;side<2;side++) {
    const a=.46-p.paddles[side], x=pivots[side], y=pivotY;
    const X=x+(side?-1:1)*length*Math.cos(a),Y=y+length*Math.sin(a);
    const col=side?mint:pink;
    line(c,x,y+5,X,Y+5,32,ink);
    line(c,x,y,X,Y,27,ink);
    line(c,x,y,X,Y,23,col);
    line(c,x,y-3,X,Y-3,10,paper);
    circle(c,x,y,17,ink);circle(c,x,y,13,col);circle(c,x,y,7,ink);
    line(c,x-3,y,x+3,y,3,paper);
  }
  for(let i=0;i<5;i++){
    const color=p.chain>i?gold:'#544169', x=174+i*33;
    star(c,x,582,13,color);
  }
  for(const e of p.effects) {
    const age=e.age*2;
    c.globalAlpha=1-age;
    for(let i=0;i<8;i++) {
      const a=i*.785+age, d=28+age*62;
      star(c,e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,12-7*age,i%2?paper:e.color,4,.32);
    }
    label(c,'+'+e.score,e.x,e.y-27-45*age,31,paper,6);
    c.globalAlpha=1;
  }
  if(p.delay<=0){
    p.trail.forEach((v,i)=>{
      c.globalAlpha=i/22;circle(c,v.x,v.y,4+i,p.chain===0?mint:gold);
    });
    c.globalAlpha=1;
    const x=p.x,y=p.y;
    circle(c,x+3,y+5,R+3,ink);
    circle(c,x,y,R+2,ink);circle(c,x,y,R,paper);
    circle(c,x,y+1,R-1,'#82b2fe');circle(c,x+1,y+1,R-3,'#485095');
    circle(c,x-1,y-2,R-4,'#deeaff');circle(c,x-4,y-5,R-6,'#a4d5fd');
    circle(c,x-5,y-6,6,'#fff');circle(c,x+6,y+5,3,paper);
  }
  c.restore();
}
