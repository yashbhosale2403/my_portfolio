// The night watch: a lighthouse scene behind the page. Decorative; all content lives in index.html.
{
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  let canvas = $('#sea');
  const tower = $('#tower');
  const lampEl = $('#lamp');
  const log = $('#log');
  const pauseBtn = $('#pause');
  const title = $('.hero h1');
  // The lead's words float one by one, so each gets its own span (spaces stay between them).
  const lead = $('.hero .lead');
  lead.innerHTML = lead.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(' ');
  const words = [...lead.children];
  const study = $('.hero .study');
  const termBtn = $('.hero .term-open');
  const boats = [...document.querySelectorAll('.boat')];
  const flags = [...document.querySelectorAll('#flags path')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');

  // The sea is drawn by water.js in a worker. `sent` is when the last unfinished frame was asked for.
  let water, sent = 0;
  const useWater = (drawWater) => { water = drawWater; draw(); canvas.classList.add('on'); };
  const waterHere = () => {
    const script = document.createElement('script');
    script.src = 'water.js';
    script.onload = () => { const w = window.createWater(canvas); if (w) useWater(w.draw); };
    document.head.append(script);
  };
  const startWater = () => {
    if (!canvas.transferControlToOffscreen || !window.Worker) return waterHere();
    const worker = new Worker('water.js');
    const fallBack = () => {
      worker.terminate();
      water = undefined; sent = 0;
      const fresh = canvas.cloneNode();
      canvas.replaceWith(fresh);
      canvas = fresh;
      waterHere();
    };
    worker.onerror = fallBack;
    worker.onmessage = ({ data }) => {
      if (data === 'ready') useWater((v) => { sent = performance.now(); worker.postMessage(v); });
      else if (data === 'drawn') sent = 0;
      else fallBack();
    };
    const off = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: off }, [off]);
  };
  const life = window.seaLife?.($('#life'));
  let lifeAt = 0, lifeClock = calm.matches ? 25.7 : 20, pointer;
  let W, H, res, lamp, spots, nameBox, wordBoxes, studyBox, termBox, quality = 1;
  let night = 0, on = 1, inHero = true;
  let intro = root.classList.contains('intro'), introAt;
  let paused = calm.matches, clock = 20, last = 0, slow = 0;
  let aim, goal, touchedAt = -1e9;

  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  const measure = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1.1e6 / (W * H))) * quality;
    res = [Math.round(W * scale), Math.round(H * scale)];
    const r = lampEl.getBoundingClientRect();
    lamp = [r.left + r.width / 2, r.top + r.height / 2];
    life?.resize(W, H, W < 700 ? .56 : .54, tower.getBoundingClientRect());
    spots = boats.map((b) => [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight * .6]);
    const range = document.createRange();
    range.selectNodeContents(title);
    const n = range.getBoundingClientRect();
    nameBox = { x: n.left, y: n.top + n.height / 2 + scrollY, w: n.width };
    // Offsets, not rects: the words may be mid-float when this runs.
    const hero = title.offsetParent.getBoundingClientRect();
    const box = (el) => ({ x: hero.left + el.offsetLeft, y: hero.top + scrollY + el.offsetTop + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight });
    wordBoxes = words.map(box);
    studyBox = box(study);
    termBox = box(termBtn);
    aim ??= [W * .45, H * .78];
    goal ??= [...aim];
    onScroll();
  };

  const shade = (n) => { tower.style.filter = `brightness(${1 - .42 * n - (1 - on) * .3})`; };

  // Opening: the lamp flickers on and finds the name, then the sky eases back to sunset.
  // styles.css fades the words in; its clock is reused here so the two stay together.
  const opening = (now) => {
    introAt ??= now - (document.querySelector('.hero h1').getAnimations()[0]?.currentTime ?? 9999);
    const s = (now - introAt) / 1000;
    if (s > 2.4) { endIntro(); return; }
    on = s < .45 ? 0 : s < .55 ? .7 : s < .66 ? .1 : 1;
    night = 1 - smooth(1.3, 2.3, s);
    aim = [W * .3, H * .24];
    shade(night);
  };
  const endIntro = () => {
    if (!intro) return;
    intro = false;
    on = 1;
    root.classList.remove('intro');
    onScroll();
  };

  const onScroll = () => {
    const y = scrollY;
    const p = (y - H * .45) / Math.max(1, root.scrollHeight - innerHeight - H * .45);
    // Sunset at the top of the page, full night by the contact section.
    night = smooth(0, .9, p);
    root.dataset.night = night.toFixed(2);
    inHero = y < H * .45;
    root.classList.toggle('below', !inHero);
    boats.forEach((b) => { b.inert = !inHero; });
    if (!inHero) log.hidden = true;
    shade(night);
    if (paused) { draw(); life?.draw(lifeClock, 0, night); }
  };

  // The name warms up where the beam crosses it.
  const lightName = () => {
    const y = nameBox.y - scrollY;
    const reach = (y - lamp[1]) / (aim[1] - lamp[1]);
    const x = lamp[0] + (aim[0] - lamp[0]) * reach - nameBox.x;
    const off = Math.max(0, -x, x - nameBox.w);
    const lit = intro || !inHero || !(reach > .5 && reach < 2) ? 0 : 1 - smooth(0, 90, off);
    title.classList.toggle('glow', lit > .02);
    if (lit <= .02) return;
    title.style.setProperty('--gx', `${x.toFixed(1)}px`);
    title.style.setProperty('--g', lit.toFixed(2));
  };

  // How brightly the beam lights a box (g, 0 to 1) and where along it (x, in px).
  const beamOn = (b) => {
    const ax = aim[0] - lamp[0], ay = aim[1] - lamp[1], len = Math.hypot(ax, ay) || 1;
    const y = b.y - scrollY - lamp[1];
    let g = 0, sum = 0, at = 0;
    for (let i = 0; i <= 12; i++) {
      const px = b.w * i / 12, x = b.x + px - lamp[0];
      if (x * ax + y * ay <= 0) continue; // behind the lamp
      const off = Math.abs(x * ay - y * ax) / len - b.h / 2;
      const near = (1 - smooth(4, 44, off)) * (1 - smooth(120, 420, Math.abs(b.x + px - aim[0])));
      g = Math.max(g, near); sum += near; at += near * px;
    }
    return { g, x: sum ? at / sum : 0 };
  };
  const setLight = (el, { g, x }) => {
    const show = g > .02;
    if (show || el.classList.contains('beam')) el.classList.toggle('beam', show);
    if (!show) return;
    el.style.setProperty('--g', g.toFixed(2));
    el.style.setProperty('--gx', `${x.toFixed(1)}px`);
  };
  // Lead: words float up. Study line: a wave rolls under it. Button: it switches on.
  const lightRest = () => {
    const off = { g: 0, x: 0 }, dark = intro || !inHero;
    words.forEach((w, i) => setLight(w, dark ? off : beamOn(wordBoxes[i])));
    setLight(study, dark ? off : beamOn(studyBox));
    setLight(termBtn, dark ? off : beamOn(termBox));
  };

  const draw = () => {
    lightName();
    lightRest();
    const dir = Math.atan2(aim[1] - lamp[1], aim[0] - lamp[0]);
    boats.forEach((b, i) => {
      const a = Math.atan2(spots[i][1] - lamp[1], spots[i][0] - lamp[0]);
      b.classList.toggle('lit', Math.abs(a - dir) < .1);
    });
    water?.({ res, lamp: lamp.map((n) => n / H), aim: aim.map((n) => n / H), t: clock, night, on, hz: W < 700 ? .56 : .54 });
  };

  const frame = (now) => {
    if (paused) return;
    requestAnimationFrame(frame);
    // The birds move on every frame; the water, which costs more, on every second one.
    const step = Math.min(now - lifeAt, 100) / 1000;
    lifeAt = now;
    lifeClock += step;
    life?.draw(lifeClock, step, night, pointer);
    const gap = now - last;
    if (gap < (inHero ? 30 : 48)) return;
    if (sent && now - sent < 1000) return; // the last frame is still being drawn
    last = now;
    const dt = Math.min(gap, 100) / 1000;
    clock += dt;
    if (intro) { opening(now); draw(); return; }
    // On machines that cannot keep up, drop resolution twice, then stop moving on its own.
    slow = gap > 70 && gap < 900 ? slow + dt : Math.max(0, slow - dt);
    if (slow > 1.5) {
      slow = 0;
      if (quality < .5) return setPaused(true);
      quality *= .65;
      measure();
    }
    // With no visitor input, the keeper sweeps the water.
    // Now and then the light also crosses the name, then comes down over the words below it.
    const visit = clock % 28 - 16;
    const down = smooth(5, 11, visit);
    if (now - touchedAt > 6000) goal = visit > 0 && inHero ? [nameBox.x + nameBox.w * Math.max(.3, 1.1 - visit / 6), nameBox.y + (termBox.y - nameBox.y) * down - scrollY] : [W * (.42 + .34 * Math.sin(clock * .32)), H * (.76 + .08 * Math.sin(clock * .21))];
    const k = 1 - Math.exp(-dt * 5);
    aim[0] += (goal[0] - aim[0]) * k;
    aim[1] += (goal[1] - aim[1]) * k;
    draw();
  };

  const look = (x, y) => {
    goal = [x, y];
    touchedAt = performance.now();
    if (paused) { aim = [x, y]; draw(); }
  };

  const setPaused = (value) => {
    paused = value;
    if (value) endIntro();
    root.classList.toggle('still', value);
    pauseBtn.textContent = value ? 'Play motion' : 'Pause motion';
    if (value) draw(); else requestAnimationFrame(frame);
  };

  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const found = new Set();
  let opener;

  const open = (boat) => {
    const i = boats.indexOf(boat);
    opener = boat;
    look(...spots[i]);
    if (!found.has(i)) {
      found.add(i);
      boat.classList.add('found');
      flags[found.size - 1].classList.add('up');
      document.dispatchEvent(new CustomEvent('boatfound', { detail: { count: found.size, total: boats.length } }));
    }
    const n = found.size;
    $('#found').textContent = `${n} of ${boats.length} found`;
    const link = make('a', boat.dataset.link);
    link.href = boat.dataset.to;
    const parts = [make('h2', boat.dataset.name), make('p', boat.dataset.note), link];
    if (n === boats.length) {
      const win = make('p', 'All six found, and every signal flag is up. You just played a tiny CTF: ');
      win.className = 'winner';
      win.append(make('code', 'flag{you_keep_good_watch}'));
      parts.push(win);
    }
    $('#log-body').replaceChildren(...parts);
    log.hidden = false;
  };

  const close = () => { log.hidden = true; opener?.focus({ preventScroll: true }); };

  boats.forEach((b, i) => {
    b.addEventListener('click', () => open(b));
    b.addEventListener('focus', () => look(...spots[i]));
  });
  $('#log-close').addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !log.hidden) close(); });
  addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; look(...pointer); }, { passive: true });
  addEventListener('pointerdown', (e) => look(e.clientX, e.clientY), { passive: true });
  addEventListener('scroll', onScroll, { passive: true });
  for (const type of ['pointerdown', 'keydown', 'wheel', 'scroll']) addEventListener(type, endIntro, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  pauseBtn.addEventListener('click', () => setPaused(!paused));

  measure();
  setPaused(paused);
  startWater();
}
