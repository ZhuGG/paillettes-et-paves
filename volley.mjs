// The court is 1,000 units wide. Heights are measured up from the stage,
// independent of the canvas aspect ratio or orientation.
const INK = '#161514', PAPER = '#fff9e9', GOLD = '#ffda32', PINK = '#ff4394', BLUE = '#639dff';
const R = 26, POST = 202, HEAD = 112, REACH = 96, GRAVITY = 1290;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

function puppet(x) {
  return {x, y: 0, vx: 0, vy: 0, held: false, buffer: 0, cheer: 0};
}

export function create({duo, sprites, sound = () => {}}) {
  const scores = [0, 0];
  const players = [puppet(250), puppet(750)];
  const ball = {};
  const confetti = [], trail = [];
  let clock = 0, rally = 0, breakTime = 0, winner = -1, flash = 0;
  let aiTarget = 750, thinkTime = 0;
  let backdrop;
  const game = {scores, done: false, step, draw};

  function serve(receiver) {
    const pace = [380, 450, 305, 410, 355, 470, 318, 430, 374][scores[0] + scores[1]];
    Object.assign(ball, {x: 500, y: 355, vx: receiver ? pace : -pace,
      vy: 200, spin: 0, smash: false, superSmash: false, last: -1});
    players[0] = puppet(250);
    players[1] = puppet(750);
    rally = thinkTime = 0;
    aiTarget = 750;
    trail.length = 0;
  }

  // Zaza reads the parabola a few times a second and occasionally gambles
  // on a jump. Her aim deteriorates on long rallies and fast returns.
  function opponent(dt) {
    const zaza = players[1];
    thinkTime -= dt;
    const t = (ball.vy + Math.sqrt(Math.max(0,
      ball.vy ** 2 + 2 * GRAVITY * (ball.y - HEAD - REACH)))) / GRAVITY;
    if (thinkTime <= 0) {
      thinkTime = 0.145 + (ball.smash ? 0.11 : 0);
      let target = ball.x + ball.vx * Math.max(0, t);
      if (target > 1000 - R) target = 1000 - R - (target - 1000 + R) * 0.88;
      const error = Math.sin(2.1 * rally + 4.7 * (scores[0] + scores[1]))
        * Math.min(115, 32 + rally * 11 + (ball.smash ? 54 : 0));
      aiTarget = target > 485 ? clamp(target + error, 565, 940) : 750;
    }
    const jump = ball.x > 500 && ball.vy < 0 && t > 0.23 && t < 0.31
      && Math.abs(zaza.x - ball.x) < 150 && (rally + scores[1]) % 3 === 1;
    return [aiTarget < zaza.x - 12, jump, aiTarget > zaza.x + 12];
  }

  function move(p, side, dt, [left = false, jump = false, right = false] = []) {
    const speed = side && !duo ? 375 : 565;
    const target = (Number(right) - Number(left)) * speed;
    p.vx += clamp(target - p.vx, -6200 * dt, 6200 * dt);
    p.x = clamp(p.x + dt * p.vx, side * 500 + 58, side * 500 + 442);
    p.buffer = jump && !p.held ? 0.11 : p.buffer - dt;
    p.held = jump;
    if (!p.y && p.buffer > 0) {
      p.vy = 820;
      p.buffer = 0;
      sound('jump');
    }
    p.vy -= 2500 * dt;
    p.y = Math.max(0, p.y + dt * p.vy);
    if (!p.y) p.vy = 0;
    p.cheer -= dt;
  }

  function burst(count, color) {
    for (let i = 0; i < count; i++) {
      const angle = 2.4 * i;
      const size = 130 + (i * 43) % 310;
      confetti.push({x: ball.x, y: ball.y, vx: size * Math.cos(angle),
        vy: size * Math.sin(angle) + (count > 20 ? 370 : 70),
        life: count > 20 ? 0.95 : 0.4, color: [color, PAPER, GOLD, INK][i % 4]});
    }
  }

  function hit(p, side) {
    if (side ? ball.x < 500 : ball.x > 500) return;
    const dx = ball.x - p.x, dy = ball.y - (p.y + HEAD);
    if (dy < -12 || dx * dx + dy * dy > REACH * REACH || ball.vy > p.vy) return;
    if (ball.last === side && ball.vy >= 0) return;
    const dir = side === 0 ? 1 : -1;
    // Approach angle and running speed control the length of the return.
    const aim = clamp(dir * (dx / REACH + p.vx / 980), -1, 1);
    const smash = p.y > 55 && p.vy > -280;
    // A perfectly timed jump catches the brick at the top of the arc.
    ball.superSmash = smash && Math.abs(p.vy) < 126;
    ball.smash = smash;
    ball.last = side;
    ball.y = Math.max(ball.y, p.y + HEAD + 44);
    const pace = Math.min(135, rally * 25);
    ball.vx = dir * (smash ? 875 + aim * 185 : 410 + aim * 168 + pace);
    ball.vy = smash ? clamp(360 - (ball.y - 245) * 2.4, 105, 400)
      : Math.min(728, Math.sqrt(2 * GRAVITY * (471 - ball.y)));
    if (ball.superSmash) {
      ball.vx *= 1.16;
      ball.vy *= .79;
    }
    rally++;
    p.cheer = 0.22;
    flash = smash ? 0.38 : 0.12;
    burst(smash ? 18 : 8, side ? BLUE : PINK);
    sound(smash ? 'bonus' : 'hit');
  }

  function point(side) {
    scores[side]++;
    breakTime = 1.13;
    winner = side;
    burst(52, side ? BLUE : PINK);
    sound(duo || side === 0 ? 'good' : 'bad');
  }

  function step(dt, inputs = []) {
    if (game.done) return;
    clock += dt;
    flash = Math.max(0, flash - dt);
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += dt * c.vx;
      c.y += dt * c.vy;
      c.vy -= dt * 920;
      c.life -= dt;
      if (c.life < 0 || c.y < 0) confetti.splice(i, 1);
    }
    if (breakTime > 0) {
      breakTime = Math.max(0, breakTime - dt);
      if (!breakTime) {
        if (scores[winner] >= 5) {
          game.done = true;
        }
        else serve(1 - winner);
      }
      return;
    }
    move(players[0], 0, dt, inputs[0]);
    move(players[1], 1, dt, duo ? inputs[1] : opponent(dt));
    trail.unshift({x: ball.x, y: ball.y});
    if (trail.length > 18) trail.pop();
    ball.vy -= GRAVITY * dt;
    ball.y += ball.vy * dt;
    ball.x += ball.vx * dt;
    ball.spin += ball.vx * dt / 94;
    if (ball.x < R || ball.x > 1000 - R) {
      ball.x = clamp(ball.x, R, 1000 - R);
      ball.vx *= -0.88;
    }
    if (ball.y > 485) {
      ball.y = 485;
      ball.vy = -Math.abs(ball.vy) * 0.9;
    }
    // Shots grazing the mic can bounce either way. A direct hit on the
    // post stays on the same side of the stage.
    const dx = ball.x - 500, dy = Math.max(0, ball.y - POST);
    const dist = Math.hypot(dx, dy), radius = R + 12;
    if (dist < radius && dist > 0) {
      const nx = dx / dist, ny = dy / dist;
      ball.x += nx * (radius - dist);
      ball.y += ny * (radius - dist);
      const normal = Math.min(0, nx * ball.vx + ny * ball.vy);
      ball.vx -= 1.83 * normal * nx;
      ball.vy -= 1.83 * normal * ny;
      if (normal < -70) sound('hit');
    }
    hit(players[0], 0);
    hit(players[1], 1);
    if (ball.y <= R) point(ball.x < 500 ? 1 : 0);
  }

  function draw(ctx, w, h) {
    w = Math.round(w);
    h = Math.round(h);
    const sx = w / 1000, sy = h / 580;
    const unit = Math.min(sx * 1.16, sy * 1.15);
    const floor = 522 * sy;
    const elevation = y => floor - y * sy;
    if (!backdrop || backdrop.width !== w || backdrop.height !== h) {
      backdrop = typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(w, h) : document.createElement('canvas');
      backdrop.width = w;
      backdrop.height = h;
      const bg = backdrop.getContext('2d');
      bg.scale(sx, sy);
      stage(bg);
    }
    ctx.save();
    ctx.drawImage(backdrop, 0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    const celebratingPoint = breakTime > 0 || game.done;
    ctx.save();
    ctx.scale(sx,sy);
    audience(ctx,clock,celebratingPoint ? 1 : Math.min(.8,rally*.09+flash),ball.x);
    if (!celebratingPoint && ball.vy < 0 && ball.y > 105) {
      // Mark the point at which the ball reaches standing head height.
      const t = (ball.vy + Math.sqrt(Math.max(0, ball.vy**2 + 2*GRAVITY*(ball.y-HEAD-REACH))))/GRAVITY;
      let target = ball.x + ball.vx*t;
      if (target > 1000-R) target=1000-R-(target-1000+R)*.88;
      if (target < R) target=R-(target-R)*.88;
      if (Math.abs(target-500) > 40) {
        const y = 543 + Math.cos(clock*25)*5;
        poly(ctx, INK, [target-28,y+14, target,y-11, target+28,y+14]);
        poly(ctx, GOLD, [target-18,y+10, target,y-6, target+18,y+10]);
      }
    }
    ctx.restore();
    for (let side = 0; side < 2; side++) {
      const p = players[side];
      const celebrating = celebratingPoint && side === winner;
      const lift = celebratingPoint ? (celebrating ? 55 * Math.abs(Math.sin(breakTime * 8)) : 0) : p.y;
      const x = p.x * sx, y = elevation(lift);
      const size = Math.min(sx * 266, sy * 214);
      const pose = (celebrating || (!celebratingPoint && p.cheer > 0)) ? 3 :
        celebratingPoint || Math.abs(p.vx) < 70 ? 0 : p.vx < 0 ? 1 : 2;
      ctx.fillStyle = '#16151450';
      ctx.beginPath();
      ctx.ellipse(x, floor, unit * (70 - lift / 5), unit * 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (lift > 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(x - unit * 7, y - size * 0.3, unit * 14, floor - y + size * 0.3);
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.vx / 7100);
      ctx.drawImage(sprites, pose * 128, side * 128, 128, 128, -size / 2, -size, size, size);
      ctx.restore();
    }

    if (!celebratingPoint) {
      const x = ball.x * sx, y = elevation(ball.y);
      // A tiny moving spotlight is a useful depth cue on a phone.
      ctx.fillStyle = GOLD;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.ellipse(x, floor, unit * 30, unit * 5, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      for (let i = trail.length - 1; i >= 0; i--) {
        const node = trail[i];
        const radius = (20 - i) * unit;
        ctx.globalAlpha = (20 - i) / 22;
        ctx.fillStyle = ball.superSmash ? [PINK, BLUE, GOLD, PAPER][i % 4] : ball.smash ? [PINK, GOLD][i % 2] : PAPER;
        ctx.fillRect(node.x * sx - radius, elevation(node.y) - radius, radius * 2, radius * 2);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(unit, unit);
      if (flash > 0) star(ctx, 0, 0, 42 + flash * 45, 28, ball.smash ? PINK : PAPER);
      if (ball.superSmash) {
        ctx.rotate(-clock*5);
        star(ctx,0,0,58,33,INK);
        star(ctx,0,0,51,30,GOLD);
        ctx.rotate(clock*5);
      }
      ctx.rotate(ball.spin);
      brick(ctx);
      ctx.restore();
    }
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x * sx, elevation(c.y));
      ctx.rotate(c.life * 11 + c.vx);
      ctx.fillStyle = c.color;
      ctx.fillRect(-6 * unit, -3 * unit, 12 * unit, 6 * unit);
      ctx.restore();
    }

    if (celebratingPoint || ball.smash && flash > 0) {
      const label = celebratingPoint ? (winner ? 'ZAZA +1' : 'MARCEL +1') : ball.superSmash ? 'SUPER SMASH !' : 'SMASH !';
      ctx.translate(celebratingPoint ? w * 0.5 : w * (ball.last ? 0.75 : 0.25), h * 0.23);
      ctx.rotate(-0.075);
      ctx.scale(unit, unit);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = (celebratingPoint ? '62' : '41') + 'px Anton, sans-serif';
      const width = ctx.measureText(label).width + 48;
      const height = celebratingPoint ? 92 : 67;
      ctx.fillStyle = INK;
      ctx.fillRect(-width / 2 - 4, -height / 2 - 4, width + 15, height + 15);
      ctx.fillStyle = celebratingPoint ? (winner ? BLUE : PINK) : GOLD;
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.fillStyle = INK;
      ctx.fillText(label, 0, 4);
    }
    ctx.restore();
  }

  serve(0);
  return game;
}

function poly(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
  ctx.closePath();
  ctx.fill();
}

function star(ctx, x, y, radius, inner, color) {
  const points = [];
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10;
    const r = i % 2 ? inner : radius;
    points.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  poly(ctx, color, points);
}

function brick(ctx) {
  poly(ctx, INK, [-36,-18, -22,-30, 36,-30, 36,15, 20,30, -36,30]);
  poly(ctx, PAPER, [-27,-17, -19,-24, 26,-24, 18,-17]);
  poly(ctx, '#eb7847', [23,-12, 31,-19, 31,12, 23,20]);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-30, -12, 49, 36);
  // A glint and a dotted edge on the foam block.
  poly(ctx, INK, [-7,-9, -3,1, 8,5, -3,9, -7,20, -11,9, -22,5, -11,1]);
  ctx.fillStyle = INK;
  for (let i = 0; i < 3; i++) ctx.fillRect(11, 3 + i * 7, 4, 4);
}

// The audience follows the brick and throws its arms up on big returns.
function audience(c, clock, excitement, ballX) {
  for (let side=0;side<2;side++) {
    const lamp = side ? 810 : 190;
    const target = 500 + (side ? 1 : -1)*Math.sin(clock*1.7)*230 + (ballX-500)*.23;
    poly(c, '#fff9e966', [lamp-13,37, lamp+13,37, target+131,514, target-131,514]);
    poly(c, '#fff9e966', [lamp-7,37, lamp+7,37, target+78,514, target-78,514]);
  }
  for (let i=0;i<24;i++) {
    const x=45+i*39;
    if (Math.abs(x-500)<34) continue;
    const wave=Math.sin(clock*8+i*12.7);
    const y=504 - Math.sin(i*2.7)*9 - (12+wave*11)*excitement;
    const color=i%3===0 ? '#59314f' : i%2 ? '#74415d' : '#834366';
    if (i%3===1 || excitement>.55) {
      const handY=y-14-excitement*(23+wave*16);
      const handX=x+(i%2 ? -1 : 1)*(32+wave*8);
      poly(c,color,[x-9,y+8, handX-5,handY, handX+5,handY, x+9,y+8]);
      c.fillStyle=color;
      c.beginPath();
      c.arc(handX,handY,8,0,Math.PI*2);
      c.fill();
    }
    c.fillStyle=color;
    c.fillRect(x-19,y,38,519-y);
    c.beginPath();
    c.arc(x,y,23+i%4,Math.PI,Math.PI*2);
    c.fill();
    const look = Math.sign(ballX-x)*5;
    c.fillStyle='#ffae95';
    c.fillRect(x+look-9,y-12,4,6);
    c.fillRect(x+look+5,y-12,4,6);
  }
  // Footlights chase the ball faster as the rally grows.
  c.fillStyle=INK;
  c.fillRect(0,564,1000,16);
  for (let i=0;i<25;i++) {
    const x=i*40+20;
    c.fillStyle=Math.abs(x-ballX)<88 || (i+Math.floor(clock*8))%4===0 ? GOLD : '#784c45';
    c.fillRect(x-10,568,20,7);
  }
  // The net is a microphone stand in the very middle of the stage.
  c.fillStyle = INK;
  c.fillRect(488, 320, 24, 208);
  poly(c, INK, [451,525, 472,502, 528,502, 549,525]);
  c.fillRect(479, 305, 42, 44);
  c.fillStyle = PAPER;
  c.fillRect(495, 350, 4, 150);
  c.fillStyle = GOLD;
  for (let i = 0; i < 4; i++) c.fillRect(485, 311 + i * 9, 30, 4);
}

function stage(c) {
  c.fillStyle = '#fbe5ca';
  c.fillRect(0, 0, 1000, 580);
  // A screen-printed backdrop, lights over the Croix-Rousse skyline.
  for (let y = 0; y < 470; y += 12) {
    for (let x = y % 24 ? 0 : 6; x < 1000; x += 12) {
      const d = 2 + 3 * y / 470;
      c.fillStyle = '#de92845c';
      c.fillRect(x, y, d, d);
    }
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) { c.translate(1000, 0); c.scale(-1, 1); }
    // Crooked tiled roofs and chimneys.
    for (let i = 0; i < 8; i++) {
      const x = i * 66;
      const y = 360 + Math.sin(i * 5.3 + side * 1.9) * 55 + i * 9;
      c.fillStyle = '#dc9695';
      c.fillRect(x, y, 65, 530-y);
      c.fillRect(x + 35, y-35, 10, 34);
      poly(c, '#cd8084', [x-2,y+5, x+10,y-21, x+56,y-21, x+67,y+5]);
      for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) {
        c.fillStyle = (j + i + k) % 4 === 1 ? '#f5bc95' : '#bd7784';
        c.fillRect(x+8+k*19, y+15+j*32, 10, 18);
      }
    }
    // A pleated velvet wing, with a matching gold tie and spotlight.
    poly(c, INK, [0,0, 134,0, 93,115, 36,243, 57,525, 0,525]);
    poly(c, '#a22151', [0,0, 126,0, 89,111, 29,243, 49,525, 0,525]);
    poly(c, PINK, [0,0, 75,0, 20,236, 27,481, 0,488]);
    poly(c, '#a22151', [0,11, 44,0, 4,197]);
    poly(c, PINK, [102,0, 117,0, 33,211]);
    poly(c, INK, [0,215, 54,230, 46,260, 0,252]);
    poly(c, GOLD, [0,221, 46,234, 42,252, 0,246]);
    poly(c, INK, [115,0, 210,0, 211,29, 162,61]);
    poly(c, GOLD, [169,49, 205,24, 205,33, 176,53]);
    c.restore();
  }

  for (const [x,y,size] of [[288,128,20],[800,250,15],[600,88,11],[398,255,13],[95,226,11]]) {
    poly(c, PAPER, [x,y-size, x+4,y-4, x+size,y, x+4,y+4, x,y+size, x-4,y+4, x-size,y, x-4,y-4]);
  }

  c.fillStyle = INK;
  c.fillRect(0, 519, 1000, 61);
  for (let side = 0; side < 2; side++) {
    c.fillStyle = side ? BLUE : PINK;
    c.fillRect(side * 500, 525, 500, 45);
    for (let i = 0; i < 10; i++) {
      const x = side * 500 + i * 50;
      poly(c, '#16151433', [x,568, x+25,530, x+42,530, x+17,568]);
    }
  }
}
