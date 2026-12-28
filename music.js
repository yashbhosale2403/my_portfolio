// Original music, made live in the browser: no audio files. On unless the visitor turns it off.
{
  const button = document.querySelector('#music');
  const CHORDS = [ // D major, one chord every 8 seconds (MIDI notes)
    [38, 57, 61, 66], // Dmaj7
    [35, 57, 62, 66], // Bm7
    [31, 59, 62, 66], // Gmaj7
    [33, 57, 59, 64], // Asus2
  ];
  const SCALE = [69, 71, 74, 76, 78, 81, 83, 86];
  const BAR = 8;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);

  let ctx, master, dry, wet, padTone, timer, nextBar, bar = 0, step = 3, on = false;

  // One soft note with its own fade in and out.
  const note = (midi, at, { type = 'sine', gain, attack, hold = 0, release, to, detune = 0 }) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(midi);
    osc.detune.value = detune;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + attack);
    env.gain.setValueAtTime(gain, at + attack + hold);
    env.gain.exponentialRampToValueAtTime(.0001, at + attack + hold + release);
    osc.connect(env).connect(to);
    osc.start(at);
    osc.stop(at + attack + hold + release + .1);
  };

  const bell = (midi, at, gain) => {
    for (const to of [dry, wet]) {
      note(midi, at, { gain, attack: .012, release: 2.6, to });
      note(midi + 12, at, { gain: gain * .22, attack: .008, release: 1.1, to });
    }
  };

  const noise = (seconds, shape) => {
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
    }
    return buffer;
  };

  // A short puff of filtered noise that drops in pitch.
  const burst = ({ seconds, from, to, gain, fall }) => {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    src.buffer = noise(seconds, (x) => (1 - x) ** fall);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + seconds);
    level.gain.value = gain;
    src.connect(filter).connect(level).connect(dry);
    src.start();
  };

  // Two slow swells that never line up, so the waves do not sound looped.
  const waves = () => {
    for (const [cutoff, level, rate] of [[420, .10, .09], [1100, .028, .13]]) {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const swell = ctx.createGain();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      src.buffer = noise(6, () => 1);
      src.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      swell.gain.value = level;
      lfo.frequency.value = rate;
      depth.gain.value = level * .7;
      lfo.connect(depth).connect(swell.gain);
      src.connect(filter).connect(swell).connect(master);
      src.start();
      lfo.start();
    }
  };

  const setup = () => {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);
    dry = ctx.createGain();
    dry.connect(master);
    wet = ctx.createConvolver();
    wet.buffer = noise(3.5, (x) => (1 - x) ** 3);
    const echo = ctx.createGain();
    echo.gain.value = .6;
    wet.connect(echo).connect(master);
    padTone = ctx.createBiquadFilter();
    padTone.type = 'lowpass';
    padTone.frequency.value = 900;
    padTone.connect(dry);
    padTone.connect(wet);
    waves();
    nextBar = ctx.currentTime + .1;
  };

  const compose = () => {
    if (ctx.currentTime + 2 < nextBar) return;
    if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + .1;
    // At night the pad darkens and the melody thins out.
    const night = Number(document.documentElement.dataset.night) || 0;
    padTone.frequency.setTargetAtTime(950 - 450 * night, ctx.currentTime, 2);
    const [bass, ...chord] = CHORDS[bar % CHORDS.length];
    note(bass + 12, nextBar, { gain: .10, attack: 1.5, hold: 4, release: 4, to: dry });
    chord.forEach((n) => [-5, 5].forEach((detune) => {
      note(n, nextBar, { type: 'triangle', gain: .035, attack: 2.5, hold: 3.5, release: 4.5, to: padTone, detune });
    }));
    for (let beat = 0; beat < 8; beat++) {
      if (Math.random() > (beat % 4 ? .42 : .8) - .2 * night) continue;
      step = Math.min(SCALE.length - 1, Math.max(0, step + Math.round(Math.random() * 4 - 2)));
      bell(SCALE[step] - (night > .5 ? 12 : 0), nextBar + beat + Math.random() * .03, .05 + Math.random() * .025);
    }
    bar += 1;
    nextBar += BAR;
  };

  const fade = (value) => {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(value, now, value ? .8 : .15);
  };

  const play = async () => {
    if (!ctx) setup();
    await ctx.resume();
    if (!on) return;
    compose();
    clearInterval(timer);
    timer = setInterval(compose, 500);
    fade(.9);
  };

  const stop = () => {
    clearInterval(timer);
    if (!ctx) return;
    fade(0);
    timer = setTimeout(() => ctx.suspend(), 900);
  };

  const setOn = (value) => {
    on = value;
    clearTimeout(timer);
    button.setAttribute('aria-pressed', String(on));
    if (!on) stop(); else if (!document.hidden) play();
  };

  // The visitor's own choice is remembered; private modes may refuse storage.
  const saved = (value) => {
    try { return value ? localStorage.setItem('music', value) : localStorage.getItem('music'); } catch { return null; }
  };

  button.addEventListener('click', () => {
    unwatch();
    setOn(!on);
    saved(on ? 'on' : 'off');
  });

  // On by default. Browsers block sound until the visitor clicks, taps or presses a key,
  // so try now and again on each of those until it is allowed.
  const GESTURES = ['pointerup', 'keydown'];
  const wake = (e) => { if (!button.contains(e.target)) ctx.resume(); };
  const begin = () => {
    if (ctx.state !== 'running') return;
    unwatch();
    setOn(true);
  };
  const unwatch = () => {
    GESTURES.forEach((g) => removeEventListener(g, wake, true));
    ctx?.removeEventListener('statechange', begin);
  };
  if (saved() !== 'off') {
    setup();
    ctx.addEventListener('statechange', begin);
    GESTURES.forEach((g) => addEventListener(g, wake, true));
  }

  // Never keep playing in a tab the visitor has left.
  document.addEventListener('visibilitychange', () => {
    if (!on) return;
    clearTimeout(timer);
    if (document.hidden) stop(); else play();
  });

  // sea.js announces each new find: a rising chime, and a longer one for the sixth.
  document.addEventListener('boatfound', (e) => {
    if (!on || !ctx) return;
    const { count, total } = e.detail;
    const tune = count === total ? [74, 78, 81, 86, 90] : [SCALE[count], SCALE[count] + 12];
    burst({ seconds: .7, from: 2200, to: 350, gain: .5, fall: 2 }); // splash
    note(64, ctx.currentTime, { gain: .16, attack: .006, release: .16, to: dry });
    tune.forEach((n, i) => bell(n, ctx.currentTime + .22 + i * .16, .10));
  });

  // extras.js announces badge and terminal taps: a soft click.
  document.addEventListener('tap', () => {
    if (!on || !ctx) return;
    burst({ seconds: .045, from: 2600, to: 1400, gain: .5, fall: 4 });
    note(79, ctx.currentTime, { gain: .05, attack: .003, release: .07, to: dry });
  });
}
