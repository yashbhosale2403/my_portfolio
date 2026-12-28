// Draws the sea and sky with WebGL. sea.js runs this in a worker, so starting it never freezes the page;
// browsers without worker WebGL load it as a normal script instead.
self.createWater = (canvas) => {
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
  if (!gl) return null;
  let loc, last;
  const setup = () => {
    loc = undefined;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = Object.fromEntries(['res', 'lamp', 'aim', 't', 'night', 'on', 'hz'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  };
  const draw = (v) => {
    last = v;
    if (!loc) return;
    if (canvas.width !== v.res[0] || canvas.height !== v.res[1]) [canvas.width, canvas.height] = v.res;
    gl.viewport(0, 0, ...v.res);
    for (const n of ['res', 'lamp', 'aim']) gl.uniform2f(loc[n], ...v[n]);
    for (const n of ['t', 'night', 'on', 'hz']) gl.uniform1f(loc[n], v[n]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); loc = undefined; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); if (last) draw(last); });
  setup();
  return loc ? { draw } : null;
};

if (typeof document === 'undefined') {
  let water, next;
  const soon = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(f, 0);
  onmessage = ({ data }) => {
    if (data.canvas) {
      try { water = self.createWater(data.canvas); } catch { /* reported as failed below */ }
      postMessage(water ? 'ready' : 'failed');
      return;
    }
    // Keep only the newest frame, so a slow graphics card never builds up a queue.
    if (!next) soon(() => { const v = next; next = undefined; water.draw(v); postMessage('drawn'); });
    next = data;
  };
}
