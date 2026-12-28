// A small boat sails along the top bar as you read. It glides after the scroll, leans while it
// moves, and rocks back to level when the scroll stops.
{
  const bar = document.createElement('div');
  bar.className = 'voyage';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<i></i><b><svg viewBox="0 0 24 21"><path fill="#FCB7C7" d="M12 0v13H3z"/><path fill="#CA6180" d="M13.500 3v10H20z"/><path fill="#8E3552" d="M1 14.500h22L19.500 20h-15z"/></svg></b>';
  document.querySelector('.top').append(bar);
  const root = document.documentElement;
  const [line, spot] = bar.children, boat = spot.firstChild;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let goal = 0, at = 0, lean = 0, swing = 0, wide = 1, last = 0, frame = 0;

  const place = (dip) => {
    line.style.transform = `scaleX(${at.toFixed(5)})`;
    spot.style.transform = `translateX(${(at * wide).toFixed(2)}px)`;
    boat.style.transform = `translateY(${dip.toFixed(2)}px) rotate(${lean.toFixed(2)}deg)`;
  };
  const step = (now) => {
    const dt = clamp((now - last) / 1000, .001, .25); // real time, so slow screens glide just as fast
    last = now;
    const move = (goal - at) * (1 - Math.exp(-dt * 4.5));
    at += move;
    const speed = move * wide / dt; // px a second along the bar
    // The bow lifts with speed. A loose spring makes it rock a little as it settles.
    for (let left = dt; left > 0; left -= .016) {
      const d = Math.min(left, .016);
      swing += ((clamp(-speed * .12, -11, 11) - lean) * 70 - swing * 3.6) * d;
      lean += swing * d;
    }
    const busy = Math.min(1, Math.abs(speed) / 40);
    if (Math.abs(goal - at) * wide < .1 && Math.abs(lean) < .1 && Math.abs(swing) < .5) {
      at = goal; lean = swing = frame = 0;
      place(0);
      return;
    }
    place(Math.sin(now / 130) * 1.3 * busy);
    frame = requestAnimationFrame(step);
  };
  const sail = () => {
    goal = clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1);
    if (calm.matches) { at = goal; lean = 0; place(0); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  };
  const measure = () => { wide = bar.clientWidth; place(0); sail(); };
  addEventListener('scroll', sail, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  measure();
}
