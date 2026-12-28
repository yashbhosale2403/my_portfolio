// Badges that peel and open, plus the hidden terminal. The page works without this file.
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const make = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const tap = () => document.dispatchEvent(new CustomEvent('tap'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Close a dialog when the visitor clicks the backdrop around it.
  const closeOutside = (d) => d.addEventListener('pointerdown', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });

  /* ---------- Badges ---------- */
  const badges = $$('.stickers a');
  const art = badges.map((a) => $('svg', a).cloneNode(true));
  const card = $('#card');

  // Peel: cut the sticker along a diagonal, then draw the cut piece mirrored back as white paper.
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const peeler = (a, i) => {
    const svg = $('svg', a);
    const shape = $('.cut', svg);
    const length = shape.getTotalLength();
    let edge = 0;
    for (let s = 0; s <= 80; s++) {
      const p = shape.getPointAtLength(length * s / 80);
      edge = Math.max(edge, p.x + p.y);
    }
    edge += 9;
    const keep = svgEl('polygon', {});
    const lift = svgEl('polygon', {});
    const defs = svgEl('defs', {});
    for (const [id, poly] of [[`keep${i}`, keep], [`lift${i}`, lift]]) {
      const clip = svgEl('clipPath', { id });
      clip.append(poly);
      defs.append(clip);
    }
    const body = svgEl('g', { 'clip-path': `url(#keep${i})` });
    const flap = svgEl('g', { 'clip-path': `url(#lift${i})`, class: 'flap' });
    flap.append(shape.cloneNode());
    body.append(...svg.childNodes);
    svg.append(defs, body, flap);

    let depth = 0, target = 0, running = false;
    const draw = () => {
      const c = depth < .5 ? 900 : edge - depth;
      keep.setAttribute('points', `-60,-60 ${c + 60},-60 -60,${c + 60}`);
      lift.setAttribute('points', `${c + 60},-60 960,-60 960,960 -60,960 -60,${c + 60}`);
      flap.setAttribute('transform', `matrix(0 -1 -1 0 ${c} ${c})`);
    };
    const tick = () => {
      depth += (target - depth) * .22;
      if (Math.abs(target - depth) < .4) depth = target;
      draw();
      running = depth !== target;
      if (running) requestAnimationFrame(tick);
    };
    draw();
    return (value) => {
      target = value;
      if (calm.matches) { depth = value; draw(); return; }
      if (!running) { running = true; requestAnimationFrame(tick); }
    };
  };

  let shown = 0;
  const openCard = (i) => {
    shown = (i + badges.length) % badges.length;
    const a = badges[shown];
    $('.art', card).replaceChildren(art[shown].cloneNode(true));
    $('h2', card).textContent = a.getAttribute('aria-label').replace('-3', '\u20113'); // keep AIORI-3 on one line
    $('.story', card).textContent = a.dataset.story;
    $('.more', card).href = a.getAttribute('href');
    if (!card.open) card.showModal();
    tap();
  };

  badges.forEach((a, i) => {
    const peel = peeler(a, i);
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') peel(40); });
    a.addEventListener('pointerleave', () => { peel(0); });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) peel(40); });
    a.addEventListener('blur', () => peel(0));

    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // let new-tab clicks through
      e.preventDefault();
      openCard(i);
    });
  });

  $('.next', card).addEventListener('click', () => openCard(shown + 1));
  $('.x', card).addEventListener('click', () => card.close());
  $('.more', card).addEventListener('click', () => card.close());
  closeOutside(card);

  /* ---------- Section titles decode once, when first seen ---------- */
  const decode = (h) => {
    const real = h.textContent;
    const GLYPHS = 'abcdefghknopqrstuvxyz0123456789#$%&';
    h.setAttribute('aria-label', real);
    h.style.height = `${h.offsetHeight}px`; // nothing below moves while letters change
    const began = performance.now();
    let shown = -1;
    const step = (now) => {
      const k = Math.min(1, (now - began) / 550);
      const tick = Math.floor(k * 11);
      if (tick !== shown) {
        shown = tick;
        const solved = Math.floor(real.length * k);
        h.textContent = real.slice(0, solved) + real.slice(solved).replace(/[^\s]/g, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
      }
      if (k < 1) { requestAnimationFrame(step); return; }
      h.textContent = real;
      h.style.height = '';
      h.removeAttribute('aria-label');
    };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    if (!document.documentElement.classList.contains('still')) decode(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('.band h2').forEach((h) => seen.observe(h));

  /* ---------- Terminal ---------- */
  const term = $('#term');
  const out = $('#term-out');
  const input = $('#term-in');
  const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const rows = (list) => list.map((el) => `${text($('h3, h4', el))}\n  ${text($('.plain', el))}`).join('\n');

  const places = Object.assign(Object.create(null), { achievements: 'journey', home: 'name' });
  for (const id of ['competitions', 'projects', 'story', 'experience', 'skills', 'contact', 'certifications',
    'leadership', 'education', 'arixa', 'tryhackme', 'sih', 'book', 'aura', 'tapeflicker']) places[id] = id;
  $$('.proj').forEach((p) => { places[p.id] = p.id; places[slug(text($('h4', p)))] = p.id; });

  const commands = {
    help: ['show this list', () => Object.entries(commands).filter(([, c]) => c[0]).map(([k, c]) => (innerWidth < 600 ? `${k}: ${c[0]}` : k.padEnd(14) + c[0])).join('\n')],
    whoami: ['who is Yash?', () => $$('.hero > h1, .hero > p').map(text).join('\n')],
    achievements: ['everything I have earned', () => badges.map((a) => `* ${a.getAttribute('aria-label')}`).join('\n')],
    projects: ['what I have built', () => `${rows([$('#arixa'), ...$$('.proj')])}\n\nType "open arixa" to jump to one.`],
    skills: ['tools and languages', () => $$('#skills .cols > div:first-child li').map((li) => `${text($('h3', li))}\n  ${text($('p', li))}`).join('\n')],
    contact: ['how to reach me', () => $$('#contact address a').filter((a) => !a.hasAttribute('download')).map((a) => a.href.replace(/^(mailto|tel):/, '')).join('\n')],
    open: ['jump to a section, e.g. open skills', (arg) => {
      const id = places[slug(arg)];
      if (!id) return `Try: open ${Object.keys(places).slice(0, 8).join(', ')}`;
      term.close();
      location.hash = id;
      document.getElementById(id).scrollIntoView();
    }],
    resume: ['download my resume', () => { $('.top .btn').click(); return 'Downloading the resume...'; }],
    music: ['turn music on or off', () => {
      const b = $('#music');
      b.click();
      return `Music ${b.getAttribute('aria-pressed') === 'true' ? 'on' : 'off'}.`;
    }],
    ls: ['list files', () => 'resume.pdf  book.txt  flag.txt'],
    cat: ['read a file, e.g. cat book.txt', (arg) => {
      const file = arg.toLowerCase();
      if (file === 'flag.txt') return 'You looked where most people do not.\nflag{always_check_the_files}';
      if (file === 'book.txt') return `${text($('#book h3'))}\n${text($('#book .plain'))}`;
      if (file === 'resume.pdf') return 'That one is a PDF. Type "resume" to download it.';
      return `cat: ${arg || '(no file)'}: No such file`;
    }],
    clear: ['clear the screen', () => { out.replaceChildren(); }],
    exit: ['close the terminal', () => { term.close(); }],
    sudo: ['', () => 'Nice try. This attempt has been logged. (Not really.)'],
  };

  const print = (value, className = '') => {
    out.append(make('pre', { textContent: value, className }));
    out.scrollTop = out.scrollHeight;
  };
  const past = [];
  let at = 0;
  const run = (line) => {
    print(`$ ${line}`, 'typed');
    if (!line) return;
    past.push(line);
    at = past.length;
    const [name, ...rest] = line.split(/\s+/);
    const key = name.toLowerCase();
    const reply = Object.hasOwn(commands, key) ? commands[key][1](rest.join(' ')) : `${name}: command not found. Type "help".`;
    if (reply) print(reply);
  };
  const openTerm = () => {
    if (card.open) card.close();
    if (!out.childElementCount) print(`Welcome to my terminal. Type a command and press Enter:\n\n${commands.help[1]()}`);
    term.showModal();
    input.focus();
    tap();
  };

  $('#term-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const line = input.value.trim();
    input.value = '';
    run(line);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    at = clamp(at + (e.key === 'ArrowUp' ? -1 : 1), 0, past.length);
    input.value = past[at] ?? '';
  });
  $('.x', term).addEventListener('click', () => term.close());
  closeOutside(term);
  $$('.term-open').forEach((b) => b.addEventListener('click', openTerm));
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.key !== '`' && e.key !== '~' && e.code !== 'Backquote') return;
    e.preventDefault();
    if (term.open) term.close(); else openTerm();
  });
}
