// Sur le fil — distances between obstacles are counted in seconds, so changing
// orientation or playing on half a screen never changes the collision windows.
const DURATION = 45;
const H = 360, WIRE = 287, GRAVITY = 1160;
const INK = '#161514', PAPER = '#fff9e9', PINK = '#ff4394', YELLOW = '#ffda32', BLUE = '#639dff';
const hitWindow = .105;

function course(random) {
  const events = [];
  let time = 1.65, last = '', streak = 0;
  while (time < DURATION - .25) {
    const n = events.length;
    const type = n === 0 ? 'chimney' : n === 1 ? 'wash'
      : streak >= 2 ? (last === 'wash' ? 'chimney' : 'wash')
      : random() < .6 ? 'chimney' : 'wash';
    streak = type === last ? streak + 1 : 1;
    last = type;
    const high = type === 'chimney' && n >= 3 && random() < .42;
    events.push({time, type, high, star: type === 'wash' ? 21 : high ? 206 : 139});
    time += n < 3 ? 1.84 : 1.51 - .013 * time + random() * .24;
  }
  return events;
}

function runner() {
  return {
    height: 0, speed: 0, jumps: 0, duck: false, duckTime: 0, jumpBuffer: 0,
    upHeld: false, downHeld: false, chain: 0, landed: 0, hitAt: -1,
    next: 0, streak: 0, shield: false, stars: new Set(), hits: new Set(), effects: []
  };
}

function move(p, dt, keys, sound) {
  const [down, , up] = keys;
  if (up && !p.upHeld) p.jumpBuffer = .11;
  if (down && !p.downHeld && p.height > 0) p.speed = -790;
  p.upHeld = up;
  p.downHeld = down;
  if (p.jumpBuffer > 0 && p.jumps < 2) {
    p.jumpBuffer = 0;
    p.speed = p.jumps === 0 ? 500 : 428;
    p.jumps++;
    sound('jump');
    p.effects.push({at: p.height, age: 0, color: p.jumps === 1 ? PAPER : YELLOW});
  }
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  if (p.jumps) {
    p.height += p.speed * dt - .5 * GRAVITY * dt * dt;
    p.speed -= GRAVITY * dt;
    if (p.height <= 0) {
      p.height = p.speed = p.jumps = 0;
      p.landed = .13;
    }
  }
  p.landed = Math.max(0, p.landed - dt);
  p.duck = down && !p.jumps;
  p.duckTime = p.duck ? p.duckTime + dt : 0;
}

const multiplier = chain => Math.min(4, 1 + Math.floor(chain / 4));

export function create({duo, sprites, sound = () => {}, random = Math.random}) {
  const path = course(random);
  const runners = Array.from({length: duo ? 2 : 1}, runner);
  let clock = 0;
  const game = {
    scores: [0, 0],
    remaining: DURATION,
    done: false,
    step(dt, inputs) {
      if (game.done) return;
      clock += dt;
      game.done = clock >= DURATION - 1e-8;
      game.remaining = game.done ? 0 : DURATION - clock;
      runners.forEach((p, index) => {
        for (const effect of p.effects) effect.age += dt;
        while (p.effects[0]?.age > .56) p.effects.shift();
        move(p, dt, inputs[index], sound);
        const obstacle = path[p.next];
        if (!obstacle) return;
        const t = clock - obstacle.time;
        if (t < -hitWindow) return;
        const low = obstacle.type === 'wash';
        const collided = low ? !p.duck : p.height < 43;
        if (t <= hitWindow && collided && !p.hits.has(obstacle)) {
          // Only the first contact counts, even when ducking late under a long shirt.
          p.hits.add(obstacle);
          if (p.shield) {
            p.shield = false;
            p.effects.push({age: 0, at: p.height + 45, color: YELLOW, text: 'PARÉ !'});
            sound('hit');
          } else {
            p.hitAt = clock;
            p.chain = 0;
            p.effects.push({age: 0, at: p.height + 38, color: PINK, text: 'AÏE !'});
            sound('bad');
          }
        }
        const center = p.height + (p.duck ? 17 : 38);
        if (!p.hits.has(obstacle) && !p.stars.has(obstacle)
          && Math.abs(t) < .08 && Math.abs(center - obstacle.star) < 32) {
          p.stars.add(obstacle);
          p.effects.push({age: 0, at: obstacle.star, color: YELLOW});
          sound('bonus');
        }
        if (t <= hitWindow) return;
        p.next++;
        const earnedStar = !p.hits.has(obstacle) && p.stars.has(obstacle);
        if (!p.shield) {
          p.streak = earnedStar ? p.streak + 1 : 0;
          if (p.streak === 3) {
            p.shield = true;
            p.streak = 0;
            p.effects.push({age: 0, at: p.height > 55 ? 44 : 112, color: YELLOW, text: 'PARADE !'});
          }
        }
        if (p.hits.has(obstacle)) return;
        p.chain++;
        // A late slide is worth more than holding the button all game.
        const lateSlide = low && p.duckTime < .47;
        const points = (10 + (p.stars.has(obstacle) ? obstacle.high ? 30 : 10 : 0)
          + (lateSlide ? 10 : 0)) * multiplier(p.chain);
        game.scores[index] += points;
        p.effects.push({age: 0, at: Math.max(70, p.height + 46), color: PAPER, text: '+' + points});
        sound('good');
      });
    },
    draw(ctx, width, height, index) {
      const w = width * H / height;
      const x = Math.max(53, w * .19);
      const pace = 123 + (w - x) * .49;
      const distance = t => pace * t * (1 + t * .004);
      const travel = distance(clock);
      const p = runners[index];
      ctx.save();
      ctx.scale(height / H, height / H);
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      skyline(ctx, w, travel, clock);
      rooftops(ctx, w, travel, clock, p);
      for (let i = Math.max(0, p.next - 1); i < path.length; i++) {
        const obs = path[i];
        const pos = x + distance(obs.time) - travel;
        if (pos > w + 62) break;
        if (pos < -62) continue;
        ctx.save();
        ctx.translate(pos, WIRE);
        if (p.hits.has(obs)) ctx.globalAlpha = .45;
        if (obs.type === 'wash') laundry(ctx, clock);
        else chimney(ctx);
        if (!p.stars.has(obs) && !p.hits.has(obs)) {
          star(ctx, 0, -obs.star, obs.high ? 20 : 15, clock * 1.8);
        }
        ctx.restore();
      }
      puppet(ctx, x, p, clock, index, sprites);
      for (const effect of p.effects) particles(ctx, x, effect);
      ctx.restore();
    }
  };
  return game;
}

function rect(c, fill, x, y, w, h) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

function polygon(c, fill, points, outline = 0) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (outline) {
    c.strokeStyle = INK;
    c.lineWidth = outline;
    c.stroke();
  }
}

function mix(a, b, t) {
  const values = [16,8,0].map(shift => {
    const from = (a >> shift) & 255;
    return Math.round(from + t * (((b >> shift) & 255) - from));
  });
  return 'rgb(' + values.join(',') + ')';
}

// Sky, horizon, hills, roof tiles, façades, windows from matinee to encore.
const palettes = [
  [0x73c6ff,0xffefd0,0x948dbb,0xbc6580,0xffc1ab,0xffcda2,0xae768e],
  [0xff8681,0xffdb72,0xaa607e,0x932755,0xf89062,0xffad6b,0x98445d],
  [0x613686,0xff91a3,0x633668,0x341e49,0x984971,0xb85e76,0x412c59],
  [0x141547,0x436fc0,0x2d305a,0x141531,0x624777,0x534273,0x2a2349]
];

function skyline(c, w, travel, clock) {
  const scene = Math.min(3, Math.floor(clock / 11));
  const blend = Math.min(3, Math.max(0, (clock-6)/11));
  const palette = palettes[Math.floor(blend)];
  const [sky,haze,mauve,tiles,brick,stone,glass] = palette.map((value,i) =>
    mix(value, palettes[Math.ceil(blend)][i], blend % 1));
  const air = c.createLinearGradient(0,0,0,208);
  air.addColorStop(0,sky);
  air.addColorStop(1,haze);
  rect(c, air, 0, 0, w, H);

  c.save();
  // Sun sinks behind the hills. The moon rises on the other side.
  const night = Math.min(1, Math.max(0, (clock - 18)/12));
  c.globalAlpha = Math.max(0, 1-night*2);
  c.fillStyle = '#ffdb69';
  c.beginPath();
  c.arc(w*.72, 58+clock*5, 58, 0, Math.PI*2);
  c.fill();
  c.globalAlpha = Math.max(0, night*2-1);
  c.fillStyle = PAPER;
  c.beginPath();
  c.arc(w*.29, 173-114*night, 32, 0, Math.PI*2);
  c.fill();
  for (let i=0; i<40; i++) {
    const s = 2+Math.sin(clock*4+i);
    rect(c, PAPER, (w+71*i-travel*.016)%w, 8+(i*193)%124, s, s);
  }
  c.globalAlpha = .8-night*.65;
  for (let x = -(travel * .04 % 470); x < w; x += 470) {
    polygon(c, PAPER, [x,58, x+58,51, x+69,40, x+121,37, x+143,50, x+207,53]);
    polygon(c, PAPER, [x+243,107, x+290,98, x+329,99, x+357,84, x+399,85, x+419,97, x+457,99]);
  }
  c.restore();

  for (let x = -(travel * .057 % 680); x < w; x += 680) {
    c.save();
    c.translate(x, 0);
    polygon(c, mauve, [0,211, 96,182, 152,145, 245,139, 344,172, 419,211, 530,190, 680,211, 680,H, 0,H]);
    for (let i=0; i<12; i++) {
      const base = 125 + i*16;
      rect(c, mauve, base, 130 + Math.cos(i*3)*11, 16, 62);
    }
    c.restore();
  }

  // Landmarks are tied to the chapter, not to the size of the viewport.
  c.save();
  c.translate(w*(.92 - .43*(clock-scene*11)/11), 0);
  if (scene === 0) {
    polygon(c, mauve, [-20,201, -20,84, 0,51, 20,84, 20,201]);
    for (let y=84;y<193;y+=6) rect(c, haze, -19, y, 38, 1.5);
    rect(c, mauve, -63, 117, 41, 104);
    polygon(c, mauve, [38,198, 38,114, 76,100, 79,198]);
  } else if (scene === 1) {
    // Cour des Voraces, zigzag stairs in a courtyard.
    rect(c, mauve, -82, 88, 161, 133);
    rect(c, haze, -37, 91, 75, 110);
    for (let i=0;i<5;i++) {
      const y = 93+i*24;
      const d = (i%2 ? -1 : 1)*38;
      polygon(c, mauve, [-d,y, d,y+24, d,y+30, -d,y+6]);
      for(const x of [-72,-53,47,63]) rect(c, haze, x, y, 9, 14);
    }
  } else if (scene === 2) {
    // Saint-Jean and its rose window, seen from the Saône.
    rect(c,mauve,-46,117,92,102);
    for(const x of [-47,27]) {
      rect(c,mauve,x,83,20,54);
      for (const offset of [4,11]) rect(c, haze,x+offset,91,5,16);
    }
    polygon(c,mauve,[-31,123, 0,93, 31,123]);
    for (const [radius,fill] of [[14,haze],[10,mauve],[6,haze]]) {
      c.fillStyle=fill;
      c.beginPath();
      c.arc(0,132,radius,0,Math.PI*2);
      c.fill();
    }
  } else {
    // Fourvière, its metallic tower and the lights of the festival.
    for(let i=0;i<3;i++) {
      const f = (clock*.62+i/3)%1;
      c.globalAlpha = .8*(1-f);
      for(let j=0;j<20;j++) {
        const a = j*Math.PI/10;
        rect(c,[PAPER,PINK,YELLOW][i], (i-1)*112+Math.cos(a)*f*68,
          48+i*14+Math.sin(a)*f*68+40*f*f, 4, 6);
      }
    }
    c.globalAlpha=1;
    rect(c,mauve,-41,102,79,115);
    for (const base of [-44,-24,8,29]) {
      rect(c,mauve,base,87,12,56);
      polygon(c,mauve,[base-2,89, base+6,63, base+14,89]);
      rect(c,'#ffd893',base+4,94,4,8);
    }
    polygon(c,mauve,[64,201, 80,99, 84,44, 88,99, 104,201, 89,201, 84,115, 77,201]);
    rect(c,mauve,73,102,21,4);
    rect(c,mauve,79,71,10,4);
  }
  c.restore();
  for (let x = -(travel * .23 % 361); x < w; x += 361) {
    for (const [offset,y,width,fill] of [
      [0,220,91,brick], [91,188,74,stone],
      [165,211,109,brick], [274,232,87,stone]
    ]) {
      const l = x + offset;
      rect(c, fill, l, y, width+1, 100);
      polygon(c, tiles, [l-3,y, l+11,y-15, l+width-12,y-15, l+width+3,y]);
      rect(c, tiles, l+width-22, y-22, 6, 14);
      for (let j = 14; j < width-9; j += 23) {
        for (let k = y+9; k < WIRE; k += 26) {
          const lit = night > ((j+k)%7+1)/11;
          rect(c, lit ? '#ffd893' : glass, l+j, k, 9, 15);
          rect(c, fill, l+j+4, k, 1, 15);
        }
      }
    }
  }
}

function rooftops(c, w, travel, clock, {chain, streak, shield}) {
  rect(c, INK, 0, WIRE-2, w, 5);
  rect(c, '#f77959', 0, WIRE+3, w, H-WIRE);
  for (let x = -(travel % 40); x < w+40; x += 40) {
    polygon(c, '#bd4654', [x, 290, x+7, 290, x-10, 322, x-24, 322]);
    polygon(c, '#ffbb7d', [x+7, 290, x+12, 290, x-5, 322, x-10, 322]);
  }
  rect(c, INK, 0, 319, w, 41);
  c.textAlign = 'left';
  c.fillStyle = PAPER;
  c.font = '20px Anton, sans-serif';
  c.fillText(['CROIX-ROUSSE', 'LES PENTES', 'VIEUX LYON', 'FOURVIÈRE'][Math.min(3, Math.floor(clock / 11))], 12, 340);
  const level = multiplier(chain);
  for (let i = 0; i < 3; i++) {
    const x = w - 166 + i * 22;
    if (shield || i < streak) star(c, x, 339, 11, shield ? clock * 3 : -.3);
    else {
      c.save();
      c.globalAlpha = .35;
      star(c, x, 339, 11, -.3);
      c.restore();
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = w - 98 + i * 10;
    polygon(c, (chain % 4 > i || level === 4) ? YELLOW : '#746a66',
      [x, 350, x+4, 330, x+11, 330, x+7, 350]);
  }
  c.fillStyle = YELLOW;
  c.font = '25px Anton, sans-serif';
  c.fillText('×' + level, w-45, 340);
  c.textAlign = 'center';
}

function star(c, x, y, size, angle) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? size * .5 : size;
    const a = i * Math.PI / 5 + angle;
    points.push(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  polygon(c, YELLOW, points, 2.8);
  rect(c, PAPER, x - 4, y - 5, 4, 4);
}

function arrow(c, y, dir) {
  c.save();
  c.translate(0, y);
  c.scale(1, dir);
  polygon(c, PAPER, [-6,-14, 6,-14, 6,-2, 15,-2, 0,15, -15,-2, -6,-2], 2.5);
  c.restore();
}

function chimney(c) {
  rect(c, INK, -20, -44, 40, 45);
  rect(c, PINK, -25, -49, 50, 11);
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.strokeRect(-25, -49, 50, 11);
  rect(c, '#ffacbf', -20, -46, 22, 3);
  arrow(c, -19, -1);
}

function laundry(c, clock) {
  const dx = Math.sin(clock * 5) * 5;
  for (const x of [-18, 18]) rect(c, INK, x, -WIRE, 3, WIRE-152);
  polygon(c, BLUE, [-22,-160, 23,-160, 39+dx,-143, 25+dx,-112, 19+dx,-121,
    25+dx,-52, -24+dx,-49, -19+dx,-118, -27+dx,-112, -38+dx,-144], 3.5);
  for (const x of [-18, 18]) {
    rect(c, INK, x-4, -171, 10, 23);
    rect(c, '#ffcda2', x-2, -169, 6, 18);
  }
  c.save();
  c.translate(dx, -105);
  c.rotate(-.07);
  rect(c, INK, -22, -31, 44, 30);
  c.fillStyle = PAPER;
  c.font = '21px Anton, sans-serif';
  c.fillText('P&P', 0, -16);
  arrow(c, 27, 1);
  c.restore();
}

function puppet(c, x, p, clock, index, sprites) {
  const hit = Math.max(0, 1 - (clock - p.hitAt) / .32);
  const stride = Math.sin(clock * 19);
  const bounce = p.jumps || p.duck ? 0 : 4 * Math.abs(stride);
  c.save();
  c.translate(x, WIRE - p.height - bounce);
  if (p.shield) {
    const y = p.duck ? -19 : -40;
    const r = (p.duck ? 33 : 45) + 2 * Math.sin(clock*10);
    c.beginPath();
    c.arc(0, y, r, 0, Math.PI*2);
    c.fillStyle = '#ffda3240';
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = YELLOW;
    c.stroke();
    star(c, Math.sin(clock*4)*r, y + Math.cos(clock*4)*r, 9, clock);
  }
  if (p.chain >= 4) {
    for (let n = 0; n < multiplier(p.chain); n++) {
      const t = (clock*4 + n*.23) % 1;
      rect(c, (n%2 ? YELLOW : PAPER), -28-t*64, -(p.duck ? 6 : 12)*(n+1), 23*(1-t), 3);
    }
  }
  c.rotate(-.47 * hit + (p.duck ? .18 : p.jumps ? -p.speed * .00035 : .085 + stride * .045));
  if (p.duck) {
    rect(c, PAPER, -46, -26, 22, 3);
    rect(c, PAPER, -40, -15, 20, 3);
  }
  const height = p.duck ? 39 : 82 - p.landed * 92;
  const pose = hit ? 1 : p.jumps === 2 ? 3 : p.jumps || p.duck ? 2 : 0;
  c.imageSmoothingEnabled = false;
  c.drawImage(sprites, pose * 128, index * 128, 128, 128, -45, -height + 2, 84, height);
  c.restore();
}

function particles(c, x, e) {
  const t = e.age / .56;
  c.save();
  c.globalAlpha = Math.min(1, (1 - t) * 3);
  c.translate(x, Math.max(86, WIRE - e.at));
  if (e.text) {
    c.rotate(-.09);
    c.translate(-9, -34 - t*40);
    c.font = '23px Anton, sans-serif';
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.strokeText(e.text, 0, 0);
    c.fillStyle = e.color;
    c.fillText(e.text, 0, 0);
  } else {
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const r = 10 + t * (45 + (i % 3) * 12);
      rect(c, e.color, Math.sin(a)*r - 110*t, Math.cos(a)*r + 36*t*t, 5, 5);
    }
  }
  c.restore();
}
