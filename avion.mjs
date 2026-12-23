// Papier volant — the flight path is shared. Each camera renders its own bank,
// wing trails and fireworks. All collision checks use world coordinates.
const INK = '#201636', INK2 = '#392351', CREAM = '#fff9e9', GOLD = '#ffdb35';
const PINK = '#ff5197', BLUE = '#59d5ff', RED = '#ff384c';
const TAU = Math.PI * 2, LANE = 3.8, NOSE = 12, ROLL = .43, DURATION = 45;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const distance = t => t * (17 + t * .095);


function route(random) {
  const gates = [];
  let lane = 0;
  for (let t = 2; t < DURATION - .25; t += 1.6 - t * .017 + random() * .11) {
    const n = gates.length;
    const previous = lane;
    if (n === 1) lane = -1;
    else if (n === 2) lane = 0;
    else if (n > 2) {
      // As the gates get closer, keep most consecutive targets one lane apart.
      if (previous === 0) lane = random() < .5 ? -1 : 1;
      else lane = n > 6 && random() < .26 ? -previous : 0;
    }
    const blocked = n < 2 ? [] : n >= 9 && random() < .4
      ? [-1, 0, 1].filter(l => l !== lane) : [previous];
    gates.push({ at: t, z: distance(t), lane, blocked });
  }
  return gates;
}

function pilot() {
  return { lane: 0, x: 0, held: 0, repeat: 0, spin: false, spunAt: -2,
    bank: 0, streak: 0, next: 0, feedback: null };
}

function fly(p, dt, [left, roll, right], t, sound) {
  const dir = Number(!!right) - Number(!!left);
  p.repeat -= dt;
  if (dir && (dir !== p.held || p.repeat <= 0)) {
    p.lane = clamp(p.lane + dir, -1, 1);
    p.repeat = .39;
  }
  p.held = dir;
  const delta = p.lane * LANE - p.x;
  p.bank += (clamp(delta * .33, -.67, .67) - p.bank) * (1 - Math.exp(-dt * 13));
  p.x += delta * (1 - Math.exp(-dt * 11));
  if (roll && !p.spin && t - p.spunAt >= .78) {
    p.spunAt = t;
    sound('jump');
  }
  p.spin = !!roll;
}

export function create({duo, sound = () => {}, random = Math.random}) {
  const gates = route(random);
  const pilots = Array.from({length:duo ? 2 : 1}, pilot);
  let t = 0;
  const game = {
    scores: [0, 0], done: false, remaining: DURATION,
    step(dt, inputs) {
      if (game.done) return;
      t = Math.min(t + dt, DURATION);
      game.done = t >= DURATION - 1e-8;
      game.remaining = game.done ? 0 : DURATION - t;
      pilots.forEach((p, i) => {
        fly(p, dt, inputs[i], t, sound);
        const gate = gates[p.next];
        if (!gate || t + 1e-8 < gate.at) return;
        p.next++;
        const rolling = t - p.spunAt <= ROLL;
        const through = lane => Math.abs(p.x - lane * LANE) < 1.53;
        if (through(gate.lane)) {
          const points = (50 + 10 * Math.min(p.streak, 5)) * (rolling ? 2 : 1);
          game.scores[i] += points;
          p.streak++;
          p.feedback = {time:t, text:'+' + points, color:rolling ? GOLD : CREAM, points};
          sound(rolling ? 'bonus' : 'good');
        } else if (gate.blocked.some(through) && !rolling) {
          p.streak = 0;
          game.scores[i] = Math.max(0, game.scores[i] - 25);
          p.feedback = {time:t, text:'AÏE !', color:RED};
          sound('bad');
        } else {
          const dodged = gate.blocked.some(through);
          if (!dodged) p.streak = 0;
          p.feedback = {time:t, text:dodged ? 'OLÉ !' : 'RATÉ', color:CREAM};
          if (dodged) sound('hit');
        }
      });
    },
    draw(ctx, w, h, player = 0) {
      render(ctx, w, h, player, pilots[player], gates, t);
    }
  };
  return game;
}

function poly(c, color, pts, stroke = 0) {
  c.beginPath();
  for (let i=0; i<pts.length; i++) c.lineTo(...pts[i]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = INK;
    c.lineWidth = stroke;
    c.stroke();
  }
}

function line(c, color, a, b, weight) {
  c.strokeStyle = color;
  c.lineWidth = weight;
  c.beginPath();
  c.moveTo(...a); c.lineTo(...b);
  c.stroke();
}

function disc(c, color, x, y, radius) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, radius, 0, TAU); c.fill();
}

function label(c, text, x, y, size, color, width) {
  c.save();
  c.translate(x,y);
  c.scale(size/80,size/80);
  c.font = '80px Anton,sans-serif';
  c.fillStyle = color;
  c.textBaseline='alphabetic';
  c.fillText(text, 0, 34, width*80/size);
  c.restore();
}

// A radio mast, the four towers of Fourvière, clouds cut out of the sun.
function skyline(c, w, h, t, pan) {
  const sky = c.createLinearGradient(0,0,0,h*.36);
  sky.addColorStop(0, '#773b90');
  sky.addColorStop(.38, '#ff637a');
  sky.addColorStop(.8, '#ff9b4b');
  sky.addColorStop(1, '#ffcf7e');
  c.fillStyle = sky; c.fillRect(0,0,w,h);
  c.save();
  c.translate(w*.5 + pan,0); c.scale(h,h);
  disc(c,'#ffe898',.092,.194,.117);
  for (let i=0; i<5; i++) {
    c.fillStyle='#ff995d';
    c.fillRect(-.036, .196+i*.018, .26, .002+i*.0014);
  }
  for (let i=0;i<11;i++) {
    const x = ((i*.463 + t*.014) % 3.2) - 1.7, y = .03 + (i*7%11)*.02;
    poly(c,i%3 ? '#ffb971' : '#dd5985',[[x,y],[x+.09,y-.009],[x+.145,y-.007],[x+.18,y-.018],[x+.35,y]]);
  }
  poly(c,'#b95478',[[-2,.29],[-.44,.24],[-.22,.202],[-.085,.211],[.06,.283],[.32,.21],[2,.29],[2,.36],[-2,.36]]);
  c.fillStyle='#884673';
  c.fillRect(-.218,.172,.12,.064);
  for (const x of [-.224,-.192,-.138,-.106]) {
    c.fillStyle='#884673'; c.fillRect(x,.145,.016,.086);
    poly(c,'#884673',[[x-.005,.146],[x+.008,.108],[x+.021,.146]]);
    c.fillStyle='#ffbd73'; c.fillRect(x+.005,.155,.006,.014);
  }
  poly(c,'#884673',[[-.082,.235],[-.066,.165],[-.06,.068],[-.054,.165],[-.036,.235],[-.049,.235],[-.059,.19],[-.072,.235]]);
  c.fillStyle='#884673'; c.fillRect(-.075,.154,.03,.007);
  c.fillStyle='#673e79';
  for(let i=0;i<26;i++) c.fillRect(-.6+i*.049,.239+(i*7%13)*.005,.052,.11);
  c.restore();
}

// Front and side surfaces share the same vanishing point. Faces that pass
// behind the camera are clipped at a positive z before perspective division.
function street(c, project, dist, focal, t, w, h, horizon) {
  c.fillStyle='#71426e'; c.fillRect(0,horizon,w,h-horizon);
  const floor = (x,z) => project(x,-4.8,z);
  for (let i=-3;i<=3;i++) {
    const x=i*1.9;
    poly(c, i%2 ? '#f28f83' : '#ae527f',[floor(x,1),floor(x,104),floor(x+.12,104),floor(x+.12,1)]);
  }
  const block = Math.floor(dist / 9);
  for (let i=block+10; i>=block; i--) {
    const near=Math.max(.65,i*9-dist), far=i*9+9-dist;
    if (far <= near) continue;
    const alpha=clamp((90-near)/38,.1,1);
    c.globalAlpha = alpha;
    for (const side of [-1,1]) {
      const n = i*7 + side + 1;
      const x = side*(8.1+n%4*.7), roof = 2.3 + n*7%5;
      const point = (y,z) => project(x,y,z);
      const front=point(roof,near), rear=point(roof,far);
      const outside = side<0 ? -1 : w+1;
      if (side < 0 ? rear[0]<0 : rear[0]>w) continue;
      const faceColor = [INK2,'#633466','#944066','#513064'][n%4];
      poly(c,faceColor,[front,rear,point(-4.8,far),point(-4.8,near)]);
      poly(c,INK,[front,[outside,front[1]],[outside,h],point(-4.8,near)]);
      for (let j=0;j<3;j++) {
        const a=Math.max(near,far-7.9+j*2.7), b=far-6.65+j*2.7;
        if(a>=b) continue;
        for(let top=roof-.65; top>-3.5; top-=2.38) {
          const lit = (n+j+Math.floor(top)) % 3;
          poly(c,lit ? (side<0?'#ff8b76':'#ffce7e') : INK,[
            point(top,a),point(top,b),point(top-1.42,b),point(top-1.42,a)
          ]);
        }
      }
      line(c, '#f7877d',front,rear,Math.max(1,focal*.19/far));
      line(c, INK,point(-3.92,near),point(-3.92,far),Math.max(1,focal*.38/far));
      if (near>1 && near<47 && i%3 === (side<0 ? 1:0)) {
        const [sx,sy]=project(side*7.9,1.3,near);
        const scale=focal/near;
        c.save(); c.translate(sx,sy); c.scale(scale,scale);
        line(c,INK,[0,.15],[side*3,.15],.18);
        c.fillStyle=INK;c.fillRect(-1.5,-1.2,3,1.37);
        c.fillStyle=i%2 ? PINK : GOLD;c.fillRect(-1.45,-1.17,2.9,1.18);
        label(c,['BAL','P&P','ZAZA','LYON','BIS !'][i%5],0,-.55,.88,INK,2.65);
        c.restore();
      }
    }
    // Tramway rails and broken centre marks echo the three flying lanes.
    for(const lane of [-1,0,1]) {
      const z=far-2.7;
      if(z>near) poly(c,'#ffc794',[floor(lane*LANE-.16,z),floor(lane*LANE+.16,z),floor(lane*LANE+.16,far),floor(lane*LANE-.16,far)]);
    }
    if(i%4===0 && near>4 && near<62) {
      const top = 7+Math.sin(t)*.12;
      line(c,INK,project(-10,top,near),project(10,top,near),Math.max(1,focal*.055/near));
      for(let j=-5;j<=5;j++){
        const x=j*1.7;
        poly(c,[GOLD,PINK,CREAM][(j+5)%3],[project(x-.7,top,near),project(x+.7,top,near),project(x+.3,top-1.35,near)]);
      }
    }
  }
  c.globalAlpha=1;
}

function gate(c, g, z, project, focal, t, active) {
  const scale=focal/z;
  const [x,y]=project(g.lane*LANE,0,z);
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  c.rotate(t*1.65);
  c.beginPath(); c.arc(0,0,1.58,0,TAU);
  c.strokeStyle=INK;c.lineWidth=.5;c.stroke();
  c.strokeStyle=GOLD;c.lineWidth=.31;c.stroke();
  for(let i=0;i<8;i++){
    c.rotate(TAU/8);
    c.fillStyle=CREAM;
    c.fillRect(-.14,-1.73,.28,.3);
  }
  if(active) {
    for(let i=0;i<4;i++){
      c.rotate(TAU/4);
      poly(c,CREAM,[[-.09,-1.95],[0,-2.14],[.09,-1.95]]);
    }
  }
  c.restore();
  for(const l of g.blocked){
    c.save(); c.translate(...project(l*LANE,0,z));c.scale(scale,scale);
    c.rotate(Math.PI/4);
    c.fillStyle=INK;c.fillRect(-1.16,-1.16,2.32,2.32);
    c.fillStyle=RED;c.fillRect(-1,-1,2,2);
    c.fillStyle=CREAM;
    c.fillRect(-.78,-.18,1.56,.36);c.fillRect(-.18,-.78,.36,1.56);
    c.restore();
  }
}

function paperPlane(c, p, project, t, h, color) {
  const age=t-p.spunAt, rolling=age<ROLL;
  const angle=-p.bank + (rolling ? TAU*(age/ROLL) : 0);
  const a=Math.sin(angle), b=Math.cos(angle);
  const bob=.096*Math.sin(6*t);
  const pt=(x,y,z)=>project(p.x+x*b-y*a,bob+x*a+y*b,z);
  const tip=pt(0,.35,NOSE+1.5);
  const tail=pt(0,-.55,NOSE-1.42);
  const stroke=Math.max(1.2,h*.005);
  const nearWing=a>0?-1:1;
  for(const side of [-nearWing,nearWing]) {
    const wing=pt(side*1.78,.16,NOSE-1.57), fold=pt(side*.21,0,NOSE-1.12);
    const aft=pt(side*.5,.03,NOSE-1.22);
    // Wingtip streamers are sampled along the rolled wing, with perspective.
    for(let i=0;i<5;i++){
      const segment=j=>pt(side*(1.78+j*.027),.16+.05*Math.sin(32*t-j*.6),NOSE-1.57-j*.75);
      line(c,rolling?GOLD:color,segment(i),segment(i+1),stroke*(1.5-i*.25));
    }
    poly(c,color,[tip,tail,fold],stroke);
    poly(c,side===1 ? CREAM : '#ffcbac',[tip,wing,fold],stroke);
    poly(c,color,[tip,wing,pt(side*1.49,.14,NOSE-1.49)]);
    line(c,INK,tip,aft,stroke*.6);
  }
}

function render(c,w,h,index,p,gates,t) {
  c.save();
  c.lineJoin='round';
  c.textAlign='center'; c.textBaseline='middle';
  const focal=Math.min(w*.85,h*1.19), horizon=h*.31;
  const camX=p.x*.51, camY=h*.435*NOSE/focal;
  const project=(x,y,z)=>[w*.5+(x-camX)*focal/z,horizon+(camY-y)*focal/z];
  const dist=distance(t)-NOSE;
  const color=index ? BLUE : PINK;
  skyline(c,w,h,t,-camX*focal/75);
  street(c,project,dist,focal,t,w,h,horizon);
  for(let i=p.next+2;i>=p.next;i--){
    const g=gates[i];
    if(!g) continue;
    const z=g.z-dist;
    c.globalAlpha=i===p.next ? 1 : clamp((90-z)/90,.18,.55);
    gate(c,g,z,project,focal,t,i===p.next);
  }
  c.globalAlpha=1;
  // Thin paper streaks around the edge emphasize speed in a roll.
  const rollStrength=clamp(1-(t-p.spunAt)/ROLL,0,1);
  const count=4+Math.floor(t/12+rollStrength*14);
  c.globalAlpha=.4+rollStrength*.6;
  for(let i=0;i<count;i++){
    const a=TAU*(i*.382+.09);
    const dx=Math.cos(a)*w*.73,dy=Math.sin(a)*h*.92;
    const d=.47+((i*.327+t*(.81+t*.012))%1)*.84;
    const tail=d-.044-.18*rollStrength;
    const cx=w*.5,cy=h*.40;
    line(c,i%2 ? CREAM : GOLD,[cx+dx*d,cy+dy*d],[cx+dx*tail,cy+dy*tail],h*.0045);
  }
  c.globalAlpha=1;
  paperPlane(c,p,project,t,h,color);
  if(p.feedback){
    const age=(t-p.feedback.time)/.59;
    if(age<1) {
      const fx=p.feedback;
      const [x,y]=project(p.x,0,NOSE);
      c.save();
      c.globalAlpha=clamp(2-age*2,0,1);
      c.translate(x,y);
      if(fx.points) for(let j=0;j<20;j++){
        const angle=j*TAU/20;
        const radius=h*(.12+age*(.13+j%3*.045));
        c.save(); c.translate(Math.cos(angle)*radius,Math.sin(angle)*radius);
        c.rotate(age*4+angle);
        c.fillStyle=[color,GOLD,CREAM][j%3];
        c.fillRect(-h*.009,-h*.006,h*.026,h*.013);
        c.restore();
      }
      c.translate(0,-h*(.18+age*.11));c.rotate(-.08);
      c.fillStyle=INK;c.fillRect(-.114*h,-.05*h,.228*h,h*.10);
      label(c,fx.text,0,0,h*.074,fx.color,h*.2);
      c.restore();
    }
  }
  const u=Math.min(w,h);
  c.save();c.scale(u,u);
  const boxWidth=.27;
  c.fillStyle=INK;c.fillRect(.024,.024,boxWidth,.084);
  label(c,'SÉRIE '+p.streak,.024+boxWidth/2,.067,.057,GOLD,boxWidth*.88);
  c.translate(w/u-boxWidth-.024,.024);
  c.fillStyle=INK;c.fillRect(0,0,boxWidth,.084);
  const ready=clamp((t-p.spunAt)/.78,0,1);
  c.fillStyle=color;c.fillRect(0,.071,boxWidth*ready,.013);
  label(c,'VRILLE',boxWidth/2,.038,.053,ready===1?CREAM:'#c194bf',boxWidth*.85);
  c.restore();
  c.restore();
}
