/* 첫 화면 '빛줄기(Beams)' 배경
   React의 <Beams /> 설정값을 그대로 받아 WebGL로 그립니다. (설치 필요 없음)
   설정은 services.html 안의 <script id="beams-config">에서 바꾸면 됩니다. */
(function () {
  'use strict';
  var canvas = document.getElementById('beams');
  var cfgEl = document.getElementById('beams-config');
  if (!canvas || !cfgEl) return;

  var D = {
    color: '#ffffff', beamWidth: 140, rotation: 30, speed: 1, glow: 0.6, waveLength: 233, depth: 1,
    sharpness: 0.6, twist: 0, fillLight: 0.3, brightness: 1.6, grain: 0.35, variation: 0,
    mouseInteraction: true, mouseStrength: 1, fade: 0, opacity: 1, intro: true, lightMode: false,
    background: '#0a1630', lightBackground: '#fff5f0'
  };
  var cfg = {};
  try { cfg = JSON.parse(cfgEl.textContent) || {}; } catch (e) { cfg = {}; }
  Object.keys(D).forEach(function (k) { if (!(k in cfg)) cfg[k] = D[k]; });

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, alpha: true });
  if (!gl) { canvas.classList.add('beams-off'); return; } // WebGL이 안 되면 CSS 배경만 보임

  function hex(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  var VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  var FS = [
    'precision highp float;',
    'uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uMouseOn; uniform float uIntro; uniform float uDpr;',
    'uniform vec3 uColor; uniform vec3 uBg; uniform float uLight;',
    'uniform float uBeamWidth, uRotation, uSpeed, uGlow, uWave, uDepth, uSharp, uTwist, uFill, uBright, uGrain, uVar, uMouseStr, uFade, uOpacity;',
    'float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }',
    'float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main(){',
    '  vec2 c = (gl_FragCoord.xy - uRes * 0.5) / uDpr;',               /* CSS 픽셀 기준 */
    '  vec2 res = uRes / uDpr;',
    '  float a = radians(uRotation) + uTwist * (c.y / res.y);',
    '  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));',
    '  vec2 q = R * c;',
    '  vec2 m = (uMouse - uRes * 0.5) / uDpr;',
    '  float md = length(c - m);',
    '  float sig = res.y * 0.32;',
    '  float infl = uMouseOn * uMouseStr * exp(-(md * md) / (2.0 * sig * sig));',
    '  float t = uTime * uSpeed;',
    '  float x = q.x + sin(q.y / uWave + t) * uWave * 0.22 * uDepth + infl * 36.0;',
    '  float cell = x / uBeamWidth;',
    '  float id = floor(cell);',
    '  float f = abs(fract(cell) - 0.5) * 2.0;',                        /* 0 = 빛줄기 가운데, 1 = 경계 */
    '  float core = pow(max(0.0, 1.0 - f), mix(1.4, 7.0, uSharp));',
    '  float halo = exp(-f * 3.2) * uGlow * 0.55;',
    '  float flow = 0.62 + 0.38 * sin(q.y * 0.0045 - t * 0.9 + id * 1.7);',
    '  float layer = mix(1.0, 0.55 + 0.45 * sin(id * 2.3 + t * 0.3), clamp(uDepth, 0.0, 1.0) * 0.6);',
    '  float var1 = 1.0 - uVar * h1(id) * 0.85;',
    '  float I = (core + halo) * flow * layer * var1 * (1.0 + infl * 0.6);',
    '  float fill = uFill * 0.22;',
    '  vec3 col;',
    '  if (uLight > 0.5) { col = mix(uBg, uColor, clamp((I * 0.45 + fill) * uBright * 0.6, 0.0, 1.0)); }',
    '  else { col = uBg + uColor * (I * 0.42 + fill) * uBright * 0.55; }',
    '  col += (h2(gl_FragCoord.xy + fract(uTime) * 97.0) - 0.5) * uGrain * 0.12;',
    '  float vig = 1.0 - uFade * smoothstep(0.25, 0.85, length(c / res));',
    '  col = mix(uBg, col, vig * uIntro);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);',
    '}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { canvas.classList.add('beams-off'); return; }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var U = {};
  ['uRes', 'uTime', 'uMouse', 'uMouseOn', 'uIntro', 'uDpr', 'uColor', 'uBg', 'uLight', 'uBeamWidth', 'uRotation', 'uSpeed', 'uGlow', 'uWave',
   'uDepth', 'uSharp', 'uTwist', 'uFill', 'uBright', 'uGrain', 'uVar', 'uMouseStr', 'uFade', 'uOpacity'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  var light = !!cfg.lightMode;
  gl.uniform3fv(U.uColor, hex(cfg.color));
  gl.uniform3fv(U.uBg, hex(light ? cfg.lightBackground : cfg.background));
  gl.uniform1f(U.uLight, light ? 1 : 0);
  gl.uniform1f(U.uBeamWidth, Math.max(8, +cfg.beamWidth));
  gl.uniform1f(U.uRotation, +cfg.rotation);
  gl.uniform1f(U.uSpeed, +cfg.speed);
  gl.uniform1f(U.uGlow, +cfg.glow);
  gl.uniform1f(U.uWave, Math.max(1, +cfg.waveLength));
  gl.uniform1f(U.uDepth, +cfg.depth);
  gl.uniform1f(U.uSharp, +cfg.sharpness);
  gl.uniform1f(U.uTwist, +cfg.twist);
  gl.uniform1f(U.uFill, +cfg.fillLight);
  gl.uniform1f(U.uBright, +cfg.brightness);
  gl.uniform1f(U.uGrain, +cfg.grain);
  gl.uniform1f(U.uVar, +cfg.variation);
  gl.uniform1f(U.uMouseStr, +cfg.mouseStrength);
  gl.uniform1f(U.uFade, +cfg.fade);
  gl.uniform1f(U.uOpacity, +cfg.opacity);

  var dpr = 1, W = 0, H = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uDpr, dpr);
  }

  /* 마우스 반응 (마우스가 있는 기기에서만) */
  var mouse = [0, 0], mouseOn = 0, mouseTarget = 0;
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (cfg.mouseInteraction && canHover) {
    var host = canvas.closest('section') || canvas.parentElement;
    host.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse = [(e.clientX - r.left) * dpr, (r.bottom - e.clientY) * dpr];
      mouseTarget = 1;
    });
    host.addEventListener('pointerleave', function () { mouseTarget = 0; });
  }

  var start = performance.now(), visible = true, raf = 0;
  var introDur = cfg.intro ? 1600 : 0;
  function frame(now) {
    var t = (now - start) / 1000;
    var intro = introDur ? Math.min(1, (now - start) / introDur) : 1;
    intro = 1 - Math.pow(1 - intro, 3);
    mouseOn += (mouseTarget - mouseOn) * 0.06;
    gl.uniform1f(U.uTime, t);
    gl.uniform1f(U.uIntro, intro);
    gl.uniform2f(U.uMouse, mouse[0], mouse[1]);
    gl.uniform1f(U.uMouseOn, mouseOn);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (visible && !reduceMotion) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', function () { resize(); if (reduceMotion) frame(start + 2000); });

  if (reduceMotion) { frame(start + 2000); return; } // 움직임 줄이기: 멈춘 한 장면만 보여줌

  /* 화면에서 안 보이거나 다른 탭으로 가면 멈춰서 배터리 아끼기 */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () {
    cancelAnimationFrame(raf);
    if (!document.hidden && visible) raf = requestAnimationFrame(frame);
  });
  raf = requestAnimationFrame(frame);
})();
