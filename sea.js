// The night watch: a lighthouse scene behind the page. Decorative; all content lives in index.html.
{
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const canvas = $('#sea');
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

  const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
  const FRAG = `
  precision highp float;
  uniform vec2 res, lamp, aim;
  uniform float t, night, on, hz;

  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){
    float v = 0., a = .5;
    for (int i = 0; i < 4; i++){ v += a * noise(p); p = p * 2.03 + 17.; a *= .5; }
    return v / .94;
  }
  // Blend sunset into night.
  vec3 tod(vec3 dusk, vec3 dark){ return mix(dusk, dark, night); }
  vec3 low(){ return tod(vec3(.99,.74,.78), vec3(.47,.56,.66)); }
  vec3 air(float h){
    vec3 mid = tod(vec3(.98,.90,.87), vec3(.27,.39,.51));
    vec3 top = tod(vec3(.64,.84,.88), vec3(.15,.22,.34));
    return mix(mix(low(), mid, smoothstep(0., .38, h)), top, smoothstep(.3, 1., h));
  }
  float ridge(float x, float s){ return smoothstep(.36, .60, fbm(vec2(x, s))) * .8 + noise(vec2(x * 7., s)) * .16; }

  void main(){
    vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res.y;
    float asp = res.x / res.y;
    vec2 sun = vec2(asp * .56, hz - .055);
    vec2 moon = vec2(asp * .60, hz * .34);
    float day = 1. - night;
    vec3 cream = vec3(.985, 1., .90);
    vec3 col;

    if (p.y < hz) {
      float h = (hz - p.y) / hz;
      col = air(h);
      float ds = length(p - sun);
      col = mix(col, vec3(1., .95, .84), day * .75 * exp(-ds * 5.5));
      col = mix(col, vec3(1., .985, .92), day * smoothstep(.047, .043, ds));
      float dm = length(p - moon);
      col += (1. - day) * vec3(.55, .6, .6) * exp(-dm * 11.) * .55;
      col = mix(col, cream, (1. - day) * smoothstep(.034, .031, dm));
      vec2 g = p * 62.; float s = hash(floor(g));
      float tw = .6 + .4 * sin(t * 1.4 + s * 90.);
      col += (1. - day) * step(.965, s) * smoothstep(.11, .02, length(fract(g) - .5)) * tw * h;
      vec2 q = vec2((p.x - asp * .5) * 1.5, 1.35) / (h + .34);
      q.x += t * .03;
      float c = fbm(q);
      float edge = c - fbm(q + vec2(.16, .1));
      vec3 cc = mix(tod(vec3(.98,.80,.83), vec3(.33,.43,.55)), tod(vec3(1.,.98,.93), vec3(.58,.66,.73)), smoothstep(-.09, .12, edge));
      col = mix(col, cc, smoothstep(.50, .74, c) * .85 * smoothstep(0., .18, h));
      vec3 hill = tod(vec3(.52,.68,.75), vec3(.20,.29,.40));
      float r1 = hz - .025 - .085 * ridge(p.x * 1.7 + 3., 2.);
      float r2 = hz - .008 - .055 * ridge(p.x * 2.6 + 9., 7.);
      col = mix(col, mix(low(), hill, .45), smoothstep(r1, r1 + .003, p.y));
      col = mix(col, mix(low(), hill, .80), smoothstep(r2, r2 + .003, p.y));
      col = mix(col, low(), .35 * smoothstep(.03, 0., hz - p.y));
    } else {
      float d = (p.y - hz) / (1. - hz);
      float z = 1. / (d + .045);
      vec2 w = vec2((p.x - asp * .5) * z * 2.1, z * 5.2);
      // Swells roll toward the viewer. They fade out near the horizon, where they would shimmer.
      float near = smoothstep(.05, .32, d);
      float bend = noise(w * vec2(.55, .3) + t * .12) * 3.2;
      float ph = w.y * 2.1 + bend + t * 1.5;
      float swell = (sin(ph) * .65 + sin(w.y * 3.4 + w.x * .8 + bend + t * 2.1) * .35) * near;
      float n = fbm(w + vec2(t * .16, t * .55 + swell * .22));
      float n2 = noise(w * vec2(2.2, 3.4) + vec2(-t * .35, t * .95 + swell * .5));
      float slope = (n * .7 + n2 * .3) - .5 - swell * .10;
      vec3 deep = tod(vec3(.29,.55,.63), vec3(.10,.19,.29));
      vec3 refl = air(clamp(d * .9 + slope * .7, 0., 1.));
      col = mix(refl, deep, clamp(.12 + d * .62 + slope * 1.1, 0., .92));
      float mx = mix(moon.x, sun.x, day);
      float path = exp(-abs(p.x - mx) / (.035 + d * .16));
      col = mix(col, vec3(1., .97, .88), path * smoothstep(.50, .66, n * .6 + n2 * .4) * mix(.55, .85, day));
      col += smoothstep(.66, .80, n) * .09;
      float crest = smoothstep(.45, .95, swell);
      float foam = crest * smoothstep(.50, .72, noise(w * vec2(5., 9.) + vec2(t * .3, t * 1.5)) * .55 + n * .5);
      col = mix(col, tod(vec3(1., .99, .97), vec3(.62, .72, .80)), foam * .55 + crest * .09);
      vec2 pool = (p - aim) / vec2(.20, .075);
      col = mix(col, cream, exp(-dot(pool, pool)) * on * (.38 + slope * .8) * step(hz, aim.y));
    }

    vec2 v = p - lamp, dir = normalize(aim - lamp + 1e-4);
    float along = dot(v, dir), off = abs(v.x * dir.y - v.y * dir.x);
    float wide = .010 + max(along, 0.) * .115;
    float beam = exp(-pow(off / wide, 2.) * 1.6) * smoothstep(0., .02, along) * exp(-along * .75);
    beam *= .85 + .3 * noise(p * 7. + t * .25);
    col = mix(col, cream, clamp(beam * on * mix(.62, .9, night), 0., .85));
    col = mix(col, cream, exp(-length(v) * 26.) * .9 * on);
    col += (hash(gl_FragCoord.xy + fract(t)) - .5) * .014;
    gl_FragColor = vec4(col, 1.);
  }`;

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  let loc;
  const setup = () => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = Object.fromEntries(['res', 'lamp', 'aim', 't', 'night', 'on', 'hz'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  };
  if (gl) setup();

  const life = window.seaLife?.($('#life'));
  let lifeAt = 0, lifeClock = calm.matches ? 25.7 : 20, pointer;
  let W, H, lamp, spots, nameBox, wordBoxes, studyBox, termBox, quality = 1;
  let night = 0, on = 1, inHero = true;
  let intro = root.classList.contains('intro'), introAt;
  let paused = calm.matches, clock = 20, last = 0, slow = 0;
  let aim, goal, touchedAt = -1e9;

  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  const measure = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1.1e6 / (W * H))) * quality;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    if (loc) gl.viewport(0, 0, canvas.width, canvas.height);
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
    if (!loc) return;
    gl.uniform2f(loc.res, canvas.width, canvas.height);
    gl.uniform2f(loc.lamp, lamp[0] / H, lamp[1] / H);
    gl.uniform2f(loc.aim, aim[0] / H, aim[1] / H);
    gl.uniform1f(loc.t, clock);
    gl.uniform1f(loc.night, night);
    gl.uniform1f(loc.on, on);
    gl.uniform1f(loc.hz, W < 700 ? .56 : .54);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); loc = undefined; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); measure(); });

  measure();
  setPaused(paused);
}
