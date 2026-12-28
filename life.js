// Everything that lives in the scene besides the water: gulls, whales, dolphins, fish, a passing ship,
// wind, chimney smoke and shooting stars. sea.js calls draw() on every frame.
window.seaLife = (canvas) => {
  const c = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mod = (a, b) => ((a % b) + b) % b;
  let W = 1, H = 1, hz = .54, chimney = [0, 0], unit = 1;

  // near: big gulls that wander. The rest fly as a loose V far away.
  const gulls = [
    { near: true, size: 25, speed: 46, from: .10, y: .30, sway: .050, beat: 1.05, seed: 1 },
    { near: true, size: 19, speed: 38, from: .55, y: .20, sway: .040, beat: 1.25, seed: 2 },
    { near: true, size: 16, speed: -33, from: .72, y: .38, sway: .030, beat: 1.35, seed: 3 },
    ...[[0, 0], [-26, -11], [-28, 12], [-54, -21], [-57, 24], [-83, -30]].map(([dx, dy], i) => (
      { size: 7.5, speed: 21, from: .34, y: .22, dx, dy, sway: .012, beat: 1.7, seed: 10 + i })),
  ].map((g) => ({ ...g, px: 0, py: 0, vx: 0, vy: 0 }));

  const resize = (w, h, horizon, tower) => {
    W = w; H = h; hz = horizon;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = tower.height / 640;
    chimney = [tower.left + 267 * unit, tower.top + 408 * unit];
  };

  // One tapered wing from the shoulder, through the elbow, to the tip.
  const wing = (sx, ex, ey, tx, ty, w) => {
    c.beginPath();
    c.moveTo(sx - w, 0);
    c.quadraticCurveTo(ex - w, ey, tx, ty);
    c.quadraticCurveTo(ex + w * 1.1, ey + w * .5, sx + w, w * .3);
    c.fill();
  };

  const gull = (g, t, day, dt, pointer) => {
    const span = W + 240;
    const s = g.size * (W < 700 ? .75 : 1);
    const travel = mod(g.from * span + t * g.speed + (g.dx ?? 0), span) - 120;
    const wave = t * .35 + (g.near ? g.seed * 2 : 0);
    let x = travel;
    const small = W < 700; // on phones, fly in the band between the words and the sea
    let y = (small ? .43 + g.y * .22 : g.y) * H + (g.dy ?? 0) + Math.sin(wave) * g.sway * H + Math.sin(wave * 2.3) * g.sway * H * .3;

    // Gulls shy away from the pointer, then drift back to their path.
    if (dt && pointer) {
      const dx = x + g.px - pointer[0], dy = y + g.py - pointer[1], d = Math.hypot(dx, dy) || 1;
      const push = Math.max(0, 1 - d / 130) * 900;
      g.vx += (dx / d * push - g.px * 2.2 - g.vx * 2.6) * dt;
      g.vy += (dy / d * push - g.py * 2.2 - g.vy * 2.6) * dt;
      g.px += g.vx * dt;
      g.py += g.vy * dt;
    }
    x += g.px;
    y += g.py;

    // Flap for a while, then glide.
    const cycle = t * g.beat * TAU + g.seed;
    const work = g.near ? Math.min(1, Math.max(0, Math.sin(t * .55 + g.seed * 1.9) * 2.5 + .9)) : .85;
    const flap = Math.sin(cycle) * work + .32 * (1 - work);
    const late = Math.sin(cycle - .7) * work + .20 * (1 - work);
    const tilt = Math.cos(wave) * g.sway * 1.6;

    c.save();
    c.translate(x, y - flap * s * .10);
    c.scale(Math.sign(g.speed), 1);
    c.rotate(tilt);
    // Fade out behind the small text on the left, so it stays easy to read.
    const clear = small ? 1 : Math.min(1, Math.max(0, (x - W * .36) / (W * .08), (H * .28 - y) / (H * .03)));
    c.globalAlpha = day * clear * (g.near ? 1 : .7);
    if (!g.near) {
      c.fillStyle = '#6B5C70';
      wing(0, -s * .55, -s * (.30 + .45 * flap), -s * 1.15, -s * (.05 + .75 * late), s * .12);
      wing(0, s * .50, -s * (.30 + .42 * flap), s * 1.02, -s * (.05 + .70 * late), s * .12);
      c.restore();
      return;
    }
    c.fillStyle = '#8093A6'; // far wing
    wing(s * .10, s * .22, -s * (.34 + .50 * flap), -s * .02, -s * (.30 + 1.05 * late), s * .17);
    c.fillStyle = '#FFFEFA'; // body, head and tail
    c.beginPath();
    c.moveTo(-s * .78, -s * .06);
    c.quadraticCurveTo(-s * .10, -s * .24, s * .46, -s * .15);
    c.quadraticCurveTo(s * .70, -s * .18, s * .74, -s * .02);
    c.quadraticCurveTo(s * .30, s * .26, -s * .30, s * .10);
    c.lineTo(-s * .80, s * .08);
    c.fill();
    c.fillStyle = '#E39A4E'; // beak
    c.beginPath();
    c.moveTo(s * .71, -s * .10); c.lineTo(s * .94, -s * .01); c.lineTo(s * .70, s * .02);
    c.fill();
    c.fillStyle = '#2A2229';
    c.beginPath(); c.arc(s * .59, -s * .07, s * .035, 0, TAU); c.fill();
    const tx = -s * .42, ty = -s * (.18 + 1.18 * late); // near wing, with a dark tip
    c.fillStyle = '#A3B4C2';
    wing(s * .06, -s * .06, -s * (.30 + .58 * flap), tx, ty, s * .20);
    c.fillStyle = '#4B4652';
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(tx + s * .20, ty * .72);
    c.lineTo(tx + s * .30, ty * .80);
    c.fill();
    c.restore();
  };

  const ring = (x, y, age, scale) => {
    if (age < 0 || age > 1.6) return;
    c.strokeStyle = '#fff';
    for (const lag of [0, .25]) {
      const a = age - lag;
      if (a < 0) continue;
      c.globalAlpha = .6 * Math.max(0, 1 - a / 1.35);
      c.lineWidth = 1.6 * scale;
      c.beginPath();
      c.ellipse(x, y, (6 + a * 34) * scale, (2 + a * 9) * scale, 0, 0, TAU);
      c.stroke();
    }
  };

  // Every few seconds a fish jumps somewhere in open water.
  const fish = (t) => {
    const every = 5.5, n = Math.floor(t / every), age = t - n * every, fly = 1.05;
    if (age > 3) return;
    const depth = .18 + rnd(n) * .5;
    const x = W * (.28 + rnd(n + 50) * .40), y = H * (hz + depth * (1 - hz));
    const scale = (.55 + depth) * (W < 700 ? .8 : 1.15), dir = rnd(n + 90) > .5 ? 1 : -1;
    const reach = 46 * scale * dir, up = 58 * scale;
    ring(x, y, age, scale);
    ring(x + reach, y, age - fly, scale);
    c.globalAlpha = 1;
    c.fillStyle = '#F4FBFA';
    for (const [start, sx] of [[0, x], [fly, x + reach]]) { // drops
      const a = age - start;
      if (a < 0 || a > .6) continue;
      for (let i = 0; i < 6; i++) {
        const vx = (rnd(n * 7 + i) - .5) * 70, vy = 60 + rnd(n * 9 + i) * 60;
        c.beginPath();
        c.arc(sx + vx * a * scale, y - (vy * a - 230 * a * a) * scale, 1.7 * scale, 0, TAU);
        c.fill();
      }
    }
    if (age > fly) return;
    const k = age / fly;
    c.save();
    c.beginPath(); c.rect(0, 0, W, y); c.clip(); // hide the part still under water
    c.translate(x + reach * k, y - up * 4 * k * (1 - k) + 5 * scale);
    c.rotate(Math.atan2(-up * 4 * (1 - 2 * k), reach));
    c.scale(scale, scale * dir);
    c.fillStyle = '#CA6180';
    c.beginPath(); c.moveTo(-9, 0); c.lineTo(-19, -7 + Math.sin(t * 30) * 3); c.lineTo(-18, 7 + Math.sin(t * 30) * 3); c.fill();
    c.beginPath(); c.ellipse(0, 0, 13, 5.6, 0, 0, TAU); c.fill();
    c.fillStyle = '#FCB7C7';
    c.beginPath(); c.ellipse(1, 2, 9, 2.6, 0, 0, TAU); c.fill();
    c.fillStyle = '#2A2229';
    c.beginPath(); c.arc(8, -1.2, 1.2, 0, TAU); c.fill();
    c.restore();
  };

  const ease = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

  // Water blown from the blowhole: drops fly up in a V, then fall back.
  const spout = (x, y, age, s, seed) => {
    if (age < 0 || age > 3) return;
    c.fillStyle = '#FBFFFE';
    for (let i = 0; i < 100; i++) {
      const a = age - rnd(seed + i) * 1.5;
      if (a < 0 || a > 1.5) continue;
      const side = i % 2 ? 1 : -1;
      const vx = side * (.12 + rnd(seed + i * 3) * .42), vy = 1.9 + rnd(seed + i * 5) * .75;
      c.globalAlpha = .9 * (1 - a / 1.5);
      c.beginPath();
      c.arc(x + vx * a * s, y - (vy * a - 1.55 * a * a) * s, (.028 + rnd(seed + i * 7) * .035 + a * .035) * s, 0, TAU);
      c.fill();
    }
  };

  // Comes up, swims and blows twice, then dives and shows its tail. age is in seconds.
  const whale = (x0, y, s, age, night, seed) => {
    if (age < 0 || age > 15) return;
    const up = ease(0, 2.4, age), down = ease(9.6, 11.8, age);
    const x = x0 + age * s * .085;
    const lift = (1 - up) * .75 * s + down * .95 * s + Math.sin(age * 1.5) * .035 * s;
    const skin = night > .5 ? '#34495F' : '#587B90', dark = night > .5 ? '#24364A' : '#45647A';
    c.save();
    c.beginPath(); c.rect(0, 0, W, y); c.clip(); // only the part above the water
    c.save();
    c.translate(x, y + lift);
    c.rotate((1 - up) * -.22 + down * .5);
    c.globalAlpha = 1;
    c.fillStyle = skin;
    c.beginPath();
    c.moveTo(-1.35 * s, .12 * s);
    c.bezierCurveTo(-.95 * s, -.12 * s, -.55 * s, -.56 * s, .20 * s, -.60 * s);
    c.bezierCurveTo(.80 * s, -.62 * s, 1.14 * s, -.36 * s, 1.12 * s, .02 * s);
    c.lineTo(1 * s, .5 * s); c.lineTo(-1 * s, .5 * s);
    c.fill();
    c.beginPath(); // small back fin
    c.moveTo(-.62 * s, -.34 * s); c.quadraticCurveTo(-.66 * s, -.52 * s, -.80 * s, -.55 * s); c.quadraticCurveTo(-.76 * s, -.36 * s, -.80 * s, -.22 * s);
    c.fill();
    c.fillStyle = night > .5 ? '#8FA3B5' : '#DCEBEC'; // pale throat
    c.beginPath(); c.moveTo(1.12 * s, -.06 * s); c.quadraticCurveTo(.70 * s, .02 * s, .30 * s, .5 * s); c.lineTo(1.1 * s, .5 * s); c.fill();
    c.strokeStyle = dark;
    c.lineWidth = Math.max(1, .03 * s);
    c.beginPath(); c.moveTo(1.12 * s, -.08 * s); c.quadraticCurveTo(.86 * s, -.02 * s, .66 * s, -.12 * s); c.stroke();
    c.fillStyle = '#1D2733';
    c.beginPath(); c.arc(.62 * s, -.20 * s, Math.max(1, .042 * s), 0, TAU); c.fill();
    c.restore();

    const t = Math.sin(Math.PI * Math.min(1, Math.max(0, (age - 11) / 3.4))); // tail
    if (t > 0) {
      c.save();
      c.translate(x - .55 * s, y + (1 - t) * 1.05 * s);
      c.rotate(-.16 + t * .16);
      c.globalAlpha = 1;
      c.fillStyle = dark;
      c.beginPath();
      c.moveTo(-.17 * s, .2 * s);
      c.quadraticCurveTo(-.10 * s, -.40 * s, -.06 * s, -.62 * s);
      c.quadraticCurveTo(-.40 * s, -.62 * s, -.66 * s, -.98 * s);
      c.quadraticCurveTo(-.22 * s, -1.02 * s, 0, -.80 * s);
      c.quadraticCurveTo(.22 * s, -1.02 * s, .66 * s, -.98 * s);
      c.quadraticCurveTo(.40 * s, -.62 * s, .06 * s, -.62 * s);
      c.quadraticCurveTo(.10 * s, -.40 * s, .17 * s, .2 * s);
      c.fill();
      c.restore();
    }
    for (const [i, at] of [2.6, 6.4].entries()) spout(x + .46 * s, y + lift - .60 * s, age - at, s, seed + i * 31);
    c.restore();

    // Foam where the body meets the water.
    const wide = Math.max(up * (1 - down), t * .4);
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    for (const [dy, k, a] of [[0, 1.12, .75], [.09, .86, .4]]) {
      c.globalAlpha = a * wide;
      c.lineWidth = Math.max(1, .055 * s);
      c.beginPath(); c.moveTo(x - k * s * wide, y + dy * s); c.quadraticCurveTo(x, y + (dy + .05) * s, x + k * s * wide, y + dy * s); c.stroke();
    }
    ring(x - .55 * s, y, age - 14, s / 34);
  };

  // One of three dolphins jumping in a line, twice each.
  const dolphin = (x0, y, s, age, night) => {
    if (age < 0 || age > 3.2) return;
    const hop = Math.floor(age / 1.6), a = age - hop * 1.6, k = a / 1.1;
    const from = x0 + hop * 2.6 * s, reach = 2.2 * s;
    ring(from, y, a, s / 30);
    ring(from + reach, y, a - 1.1, s / 30);
    if (k > 1) return;
    c.save();
    c.beginPath(); c.rect(0, 0, W, y); c.clip();
    c.translate(from + reach * k, y - 4.4 * s * k * (1 - k) + .15 * s);
    c.rotate(Math.atan2(-4.4 * (1 - 2 * k), 2.2) * .85);
    c.globalAlpha = 1;
    c.fillStyle = night > .5 ? '#3E556B' : '#6C8CA0';
    c.beginPath();
    c.moveTo(-.95 * s, .10 * s);
    c.quadraticCurveTo(-.20 * s, -.46 * s, .58 * s, -.12 * s);
    c.lineTo(.92 * s, .03 * s); c.lineTo(.60 * s, .10 * s);
    c.quadraticCurveTo(-.10 * s, .26 * s, -.95 * s, .10 * s);
    c.moveTo(-.16 * s, -.22 * s); c.quadraticCurveTo(-.22 * s, -.48 * s, -.40 * s, -.52 * s); c.lineTo(-.36 * s, -.16 * s); // fin
    c.moveTo(-.86 * s, .10 * s); c.lineTo(-1.26 * s, -.12 * s); c.lineTo(-1.12 * s, .12 * s); c.lineTo(-1.24 * s, .32 * s); // tail
    c.fill();
    c.fillStyle = night > .5 ? '#8FA3B5' : '#E8F2F2';
    c.beginPath(); c.moveTo(.62 * s, .09 * s); c.quadraticCurveTo(0, .24 * s, -.55 * s, .13 * s); c.quadraticCurveTo(0, .10 * s, .62 * s, .09 * s); c.fill();
    c.restore();
  };

  // Far out: a whale and her calf, then dolphins, every 26 seconds in a new place.
  const farAway = (t, night) => {
    const small = W < 700, every = 26, n = Math.floor((t - 22) / every), age = (t - 22) - n * every;
    const spots = small ? [.30, .56] : [.42, .22, .57];
    const x = W * spots[mod(n, spots.length)], y = H * (hz + (small ? .035 : .045)), s = small ? 19 : 32;
    whale(x - 2.0 * s, y - .12 * s, s * .5, age - 1.2, night, n * 200 + 100);
    whale(x, y, s, age, night, n * 200);
    const dx = W * spots[mod(n + 1, spots.length)];
    for (let i = 0; i < 3; i++) dolphin(dx - i * 1.5 * s * .5, y + i * 2, s * .5, age - 18 - i * .35, night);
  };

  // A small ship crosses the horizon in about four minutes, with a light at night.
  const ship = (t, night) => {
    const s = W < 700 ? 9 : 13;
    const x = mod(W * .22 + t * 6, W + 80) - 40, y = H * hz + 2 + Math.sin(t * 1.3) * .8;
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(t * .9) * .03);
    c.globalAlpha = .85;
    c.fillStyle = night > .5 ? '#1D2A3C' : '#7D6F86';
    c.beginPath(); c.moveTo(-s, -s * .3); c.lineTo(s * 1.15, -s * .3); c.lineTo(s * .75, s * .12); c.lineTo(-s * .8, s * .12); c.fill();
    c.fillStyle = night > .5 ? '#6E8095' : '#FFF8EE';
    c.beginPath(); c.moveTo(-s * .05, -s * .4); c.lineTo(-s * .05, -s * 2); c.lineTo(-s * .85, -s * .4); c.fill();
    c.beginPath(); c.moveTo(s * .1, -s * .4); c.lineTo(s * .1, -s * 1.75); c.quadraticCurveTo(s * .8, -s, s * .95, -s * .4); c.fill();
    c.globalAlpha = night;
    c.fillStyle = '#FFE9A8';
    c.beginPath(); c.arc(s * .02, -s * 2.05, 1.8, 0, TAU); c.fill();
    c.restore();
  };

  const smoke = (t, night) => {
    c.fillStyle = night > .5 ? '#8FA0B2' : '#FFFDF8';
    for (let i = 0; i < 9; i++) {
      const k = mod(t / 6 + i / 9, 1);
      c.globalAlpha = .55 * Math.min(1, k * 8) * (1 - k);
      c.beginPath();
      c.arc(chimney[0] + (k * k * 46 + Math.sin(k * 7 + i + t * .4) * 5 * k) * unit * 1.3, chimney[1] - k * 120 * unit, (3.5 + k * 15) * unit, 0, TAU);
      c.fill();
    }
  };

  // Air: soft lines blow across the sky from the left, each along its own gentle curve.
  const wind = (t, night) => {
    const small = W < 700;
    c.lineCap = 'round';
    for (let g = 0; g < 3; g++) {
      const every = 8.5 + g * 2.3, n = Math.floor((t + g * 3.7) / every), age = t + g * 3.7 - n * every;
      const seed = n * 17 + g * 101, last = small ? 4.6 : 6.4;
      if (age > last) continue;
      const long = W * (small ? .62 : .36), base = H * (small ? .20 + rnd(seed) * .32 : .13 + rnd(seed) * .36);
      const bend = H * (.022 + rnd(seed + 1) * .022), wave = (small ? 95 : 150) + rnd(seed + 2) * 70, turn = rnd(seed + 3) * TAU;
      for (let i = 0; i < 3; i++) {
        const size = long * [1, .62, .78][i];
        const head = age / last * (W + long * 1.5) - long * [0, .22, .40][i], tail = head - size;
        if (head < 0 || tail > W) continue;
        const paint = c.createLinearGradient(tail, 0, head, 0);
        paint.addColorStop(0, 'rgb(255 255 255 / 0)');
        paint.addColorStop(.35, 'rgb(255 255 255 / .8)');
        paint.addColorStop(.75, '#fff');
        paint.addColorStop(1, 'rgb(255 255 255 / 0)');
        c.strokeStyle = paint;
        c.globalAlpha = (night > .5 ? .34 : .95) * [1, .7, .8][i];
        c.lineWidth = [3.4, 2.1, 2.7][i];
        c.beginPath();
        for (let x = tail; x <= head; x += 12) {
          const y = base + (i - 1) * 13 + Math.sin(x / wave + turn + i * .22) * bend + Math.sin(x / wave * 2.3 + turn) * bend * .28;
          if (x === tail) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
    }
  };

  const shootingStar = (t, night) => {
    const every = 6, n = Math.floor(t / every), k = (t - n * every) / .9;
    if (k > 1 || night < .5) return;
    const x = W * (.15 + rnd(n + 7) * .6) + k * W * .20, y = H * (.05 + rnd(n + 8) * .16) + k * H * .13;
    const tail = c.createLinearGradient(x, y, x - W * .09, y - H * .058);
    tail.addColorStop(0, '#F7FFE0');
    tail.addColorStop(1, 'rgb(247 255 224 / 0)');
    c.globalAlpha = Math.sin(Math.PI * k) * night;
    c.strokeStyle = tail;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - W * .09, y - H * .058); c.stroke();
  };

  const draw = (t, dt, night, pointer) => {
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
    shootingStar(t, night);
    wind(t, night);
    ship(t, night);
    farAway(t, night);
    smoke(t, night);
    fish(t);
    const day = Math.max(0, 1 - night * 1.5); // gulls go home as it gets dark
    if (day > 0) gulls.forEach((g) => gull(g, t, day, dt, pointer));
    c.globalAlpha = 1;
  };

  return { resize, draw };
};
