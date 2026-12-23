// Colle sauvage — each player works through the same roll of posters at their own pace.
const ink = '#161514', paper = '#fff9e9', pink = '#ff4394', blue = '#639dff', yellow = '#ffda32';
const colors = [pink, blue, yellow];
const headlines = [
  'DU BRUIT !', 'PAS SAGES', 'À VOIX HAUTE', 'LA RUE À NOUS', 'ENCORE !',
  'DANS LA RUE', 'TOUS EN SCÈNE', 'ON DÉBORDE', 'DU PANACHE !', 'ON REMET ÇA'
];

const mirror = p => (p.poster+1)%6===0;

function nextPoster(number, previous, random) {
  const pattern = [];
  const count = Math.min(6, 3 + Math.floor(number / 4));
  for (let i = 0; i < count; i++) {
    let sign = Math.floor(random() * 3);
    if (i > 1 && pattern[i - 1] === sign && pattern[i - 2] === sign) sign = (sign + 1) % 3;
    pattern.push(sign);
  }
  if (previous?.join('') === pattern.join('')) {
    pattern[0] = (pattern[0] + 1) % 3;
    if (pattern[0] === pattern[1]) pattern[0] = (pattern[0] + 1) % 3;
  }
  return pattern;
}

export function create({ duo, sprites, prints=[], sound, random = Math.random }) {
  const roll = [nextPoster(0, null, random)];
  const players = Array.from({ length: duo ? 2 : 1 }, () => ({
    held: [false, false, false], poster: 0, index: 0, combo: 1, clean: true,
    error: 0, beat: 0, change: 0, gained: 0
  }));
  const game = {
    scores: [0, 0],
    remaining: 45,
    done: false,
    step(dt, inputs) {
      if (game.done) return;
      players.forEach((p, id) => {
        p.error = Math.max(0, p.error - dt);
        p.beat = Math.max(0, p.beat - dt);
        p.change = Math.max(0, p.change - dt);
        // Rollover is allowed, but pressing all the keys together is never a match.
        let press = -1;
        for (let k = 0; k < 3; k++) {
          const down = !!inputs[id][k];
          if (down && !p.held[k]) press = press === -1 ? k : -2;
          p.held[k] = down;
        }
        if (press === -1) return;
        const pattern = roll[p.poster];
        if (press !== pattern[p.index]) {
          p.clean = false;
          p.combo = 1;
          p.error = 0.26;
          sound('bad');
          return;
        }
        p.error = 0;
        p.beat = 0.14;
        p.index++;
        if (p.index < pattern.length) {
          sound('hit');
          return;
        }
        // Every fifth print is a gold edition, worth twice as much.
        p.poster++;
        const gold = p.poster % 5 === 0;
        p.gained = pattern.length * 10 * p.combo * (gold ? 2 : 1);
        game.scores[id] += p.gained;
        if (p.clean) p.combo = Math.min(4, p.combo + 1);
        p.index = 0;
        p.clean = true;
        p.change = 0.65;
        if (!roll[p.poster]) roll.push(nextPoster(p.poster, pattern, random));
        sound(gold ? 'bonus' : 'good');
      });
      game.remaining -= dt;
      if (game.remaining < 1e-8) {
        game.remaining = 0;
        game.done = true;
      }
    },
    draw(ctx, w, h, player = 0) {
      const p = players[player];
      drawPoster(ctx, w, h, p, player, roll[p.poster], sprites, prints[p.poster % prints.length]);
    }
  };
  return game;
}

function burst(c, x, y, radius, peaks, inner, fill) {
  c.beginPath();
  for (let i = 0; i < peaks * 2; i++) {
    const a = i * Math.PI / peaks - Math.PI / 2;
    const r = i % 2 ? inner * radius : radius;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function label(c, text, x, y, size, width, color) {
  c.fillStyle = color;
  c.font = size + 'px Anton, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, width);
}

function sign(c, index, r) {
  c.beginPath();
  if (index === 0) c.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  if (index === 1) {
    c.moveTo(0, -r);
    c.lineTo(r, r * 0.77);
    c.lineTo(-r, r * 0.77);
    c.closePath();
  }
  if (index === 2) burst(c, 0, 0, r * 1.1, 5, 0.5, yellow);
  c.fillStyle = colors[index];
  c.fill();
  c.lineWidth = r * 0.12;
  c.strokeStyle = ink;
  c.stroke();
}

function stencil(c, pattern, p, h) {
  const size = Math.min(194, h * 0.35, 782 / pattern.length);
  const mid = h - size * 0.83;
  for (let i = 0; i < pattern.length; i++) {
    const active = i === p.index, printed = i < p.index;
    const x = 440 + (mirror(p)?-1:1) * (i - (pattern.length - 1) / 2) * size * 1.035;
    c.save();
    c.translate(x, mid);
    if (printed) {
      c.rotate(i % 2 ? -0.07 : 0.06);
      if (i === p.index - 1) c.scale(1 + p.beat, 1 + p.beat);
    }
    const s = size * 0.46;
    c.fillStyle = active ? ink : printed ? '#dedacb' : '#f1ead6';
    c.fillRect(-s, -s, s * 2, s * 2);
    if (active) {
      c.fillStyle = p.error ? '#ffb8ad' : paper;
      c.fillRect(-s * 0.84, -s * 0.84, s * 1.68, s * 1.68);
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(0, s * 1.03);
      c.lineTo(s * 0.34, s * 1.49);
      c.lineTo(-s * 0.34, s * 1.49);
      c.fill();
    }
    if (printed) c.globalAlpha = 0.25;
    sign(c, pattern[i], s * 0.67);
    if (printed) {
      c.globalAlpha = 1;
      c.lineWidth = s * 0.23;
      c.beginPath();
      c.moveTo(-s * 0.53, 0);
      c.lineTo(-s * 0.15, s * 0.38);
      c.lineTo(s * 0.64, -s * 0.46);
      c.stroke();
    }
    c.restore();
  }
  return mid - size * 0.5;
}

function drawPoster(c, w, h, p, id, pattern, sprites, print) {
  const accent = id ? blue : pink;
  const gold = (p.poster + 1) % 5 === 0;
  const height = Math.min(930, 870 * h / w);
  const band = Math.min(89, height * 0.182);
  c.save();
  c.fillStyle = accent;
  c.fillRect(0, 0, w, h);
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.translate(w / 2, h / 2);
  c.scale(w / 1000, w / 1000);
  c.lineJoin = 'round';
  // Cropped screen-print rays behind the paper.
  burst(c, 0, 0, 1020, 27, 0.28, ink);
  c.rotate(p.poster % 2 ? 0.014 : -0.014);
  const jolt = p.error * Math.sin(p.error * 67) * 55;
  c.translate(-440 + jolt, -height / 2);
  c.fillStyle = ink;
  c.fillRect(11, 12, 880, height);
  c.fillStyle = gold ? yellow : paper;
  c.fillRect(0, 0, 880, height);
  c.fillStyle = ink;
  c.fillRect(0, 0, 283, band);
  c.fillRect(597, 0, 283, band);
  label(c, 'AFFICHE ' + String(p.poster + 1).padStart(2, '0'), 141, band * 0.54, band * 0.72, 245, paper);
  label(c, 'COMBO ×' + p.combo, 738, band * 0.54, band * 0.72, 242, p.combo > 1 ? yellow : paper);
  const info = p.error ? 'OUPS !' : gold ? 'POINTS ×2' : p.change ? '+' + p.gained : 'P & P';
  label(c, info, 440, band * 0.54, band * 0.76, 254, ink);

  const edge = stencil(c, pattern, p, height);
  const space = edge - band;
  const center = band + space * 0.49;
  const radius = Math.min(147, space * 0.485);
  const width = 810 - radius * 2;
  c.save();
  c.translate(width / 2 + 34, center);
  c.rotate(-0.035);
  c.fillStyle = accent;
  const fontSize = Math.min(space * 0.69, 193);
  c.fillRect(-width * 0.48, fontSize * 0.17, width * 0.96, fontSize * 0.22);
  label(c, mirror(p)?'← MIROIR':headlines[p.poster % headlines.length], 0, 0, fontSize, width * 0.96, ink);
  c.restore();

  const mascotX = 855 - radius;
  burst(c, mascotX, center, radius, 14, 0.8, gold ? paper : yellow);
  if (print?.naturalWidth && !p.error) {
    c.save();
    c.beginPath();c.arc(mascotX,center,radius*.78,0,Math.PI*2);c.clip();
    c.drawImage(print,mascotX-radius*.78,center-radius*.78,radius*1.56,radius*1.56);
    c.restore();
  } else if (sprites) {
    const pose = p.error ? 1 : p.change > 0.24 ? 3 : p.beat ? 2 : 0;
    c.imageSmoothingEnabled = false;
    c.drawImage(sprites, pose * 128, id * 128, 128, 128,
      mascotX - radius, center - radius, radius * 2, radius * 2);
  }
  if (p.change > 0.15) {
    // Paper scraps fly out from the press, away from the next stencil.
    const age = (0.65 - p.change) * 2;
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? -1 : 1;
      c.save();
      c.translate(440 + side * (270 + age * (230 + i * 6)), band + i / 16 * space - age * 360 + age * age * 360);
      c.rotate(i + age * 7);
      c.fillStyle = colors[i % 3];
      c.fillRect(-6, -12, 12, 24);
      c.restore();
    }
  }
  c.restore();
}
