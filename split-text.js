/* 글자 나눠 나타내기 (React <SplitText /> 를 설치 없이 쓰도록 옮긴 버전)
   사용법: 글자를 움직이고 싶은 태그에 data-split 를 붙이면 됩니다.
     data-split="chars"        글자 단위 (기본)  / "words" 단어 단위
     data-effect="rise"        rise(아래에서 올라옴) · fade · blur · wave · pop · flip · skew
     data-trigger="view"       view(화면에 보일 때) · load(페이지 열릴 때)
     data-delay="50"           조각 사이 간격(ms)
     data-duration="1.25"      조각 하나가 움직이는 시간(초)
     data-hover="none"         none · lift(마우스 근처 글자가 살짝 떠오름) · wave(마우스를 올리면 물결)
     data-stagger-from="start" start · center · end
   글자 안의 강조(<span class="hl">)와 줄바꿈(<br>)은 그대로 유지됩니다. */
(function () {
  'use strict';
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-split]'));
  if (!els.length) return;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var STIFFNESS = 180, DAMPING = 19, KICK = 0.024;

  var EASE = {
    rise: 'cubic-bezier(.215,.61,.355,1)',      /* power3.out */
    fade: 'cubic-bezier(.45,0,.55,1)',          /* power2.inOut */
    blur: 'cubic-bezier(.25,.46,.45,.94)',      /* power2.out */
    flip: 'cubic-bezier(.215,.61,.355,1)',
    pop: 'cubic-bezier(.34,1.56,.64,1)',        /* back.out */
    skew: 'cubic-bezier(.19,1,.22,1)',          /* expo.out */
    wave: 'cubic-bezier(.3,1.4,.5,1)'
  };
  function fromStyle(effect, em) {
    switch (effect) {
      case 'fade': return { opacity: '0' };
      case 'blur': return { opacity: '0', filter: 'blur(' + Math.round(em * 1.4) / 10 + 'px)' };
      case 'flip': return { opacity: '0', transform: 'perspective(' + em * 6 + 'px) rotateX(-90deg)', transformOrigin: '50% 100%' };
      case 'pop': return { opacity: '0', transform: 'scale(0)' };
      case 'skew': return { opacity: '0', transform: 'translateX(' + (-em * 0.4) + 'px) skewX(-24deg)', transformOrigin: '50% 100%' };
      case 'wave': return { opacity: '0', transform: 'translateY(' + em * 0.45 + 'px)' };
      default: return { opacity: '0', transform: 'translateY(' + Math.min(40, em * 0.6) + 'px)' };
    }
  }

  /* 글자 나누기: 태그 구조는 그대로 두고 글자만 span으로 감쌈 */
  function split(el, type) {
    var pieces = [];
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var text = child.nodeValue;
          if (!text) return;
          var frag = document.createDocumentFragment();
          text.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var word = document.createElement('span');
            word.className = 'split-word';
            if (type === 'words') {
              word.textContent = part;
              pieces.push(word);
            } else {
              Array.from(part).forEach(function (ch) {
                var c = document.createElement('span');
                c.className = 'split-char';
                c.textContent = ch;
                word.appendChild(c);
                pieces.push(c);
              });
            }
            frag.appendChild(word);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    }
    walk(el);
    return pieces;
  }

  function order(n, from) {
    return function (i) {
      if (from === 'end') return n - 1 - i;
      if (from === 'center') return Math.abs(i - (n - 1) / 2);
      return i;
    };
  }

  function setup(el) {
    var type = el.getAttribute('data-split') === 'words' ? 'words' : 'chars';
    var effect = el.getAttribute('data-effect') || 'rise';
    var trigger = el.getAttribute('data-trigger') || 'view';
    var delay = parseFloat(el.getAttribute('data-delay')) || 50;
    var duration = parseFloat(el.getAttribute('data-duration')) || 1.25;
    var hover = el.getAttribute('data-hover') || 'none';
    var staggerFrom = el.getAttribute('data-stagger-from') || 'start';

    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    var pieces = split(el, type);
    pieces.forEach(function (p) { p.setAttribute('aria-hidden', 'true'); });
    el.classList.add('split-parent');
    if (reduceMotion) { el.classList.add('split-done'); return; }

    var em = parseFloat(getComputedStyle(el).fontSize) || 16;
    var from = fromStyle(effect, em);
    var ord = order(pieces.length, staggerFrom);

    pieces.forEach(function (p, i) {
      Object.keys(from).forEach(function (k) { p.style[k] = from[k]; });
      var e = EASE[effect] || EASE.rise;
      p.style.transition = 'opacity ' + duration + 's ' + e + ', transform ' + duration + 's ' + e + ', filter ' + duration + 's ' + e;
      p.style.transitionDelay = (ord(i) * delay / 1000).toFixed(3) + 's';
    });
    el.classList.add('split-ready');

    var revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      el.getBoundingClientRect(); /* 시작 위치를 먼저 그린 뒤 움직이기 */
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        pieces.forEach(function (p) { p.style.opacity = '1'; p.style.transform = 'none'; p.style.filter = 'none'; });
      }); });
      var total = (pieces.length * delay) / 1000 + duration;
      setTimeout(function () {
        pieces.forEach(function (p) { p.style.transition = ''; p.style.transitionDelay = ''; p.style.willChange = ''; });
        el.classList.add('split-done');
      }, total * 1000 + 50);
    }

    if (trigger === 'load') {
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(reveal, 80); });
    } else if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { reveal(); io.disconnect(); }
      }, { rootMargin: '0px 0px -100px 0px', threshold: 0.1 });
      io.observe(el);
    } else { reveal(); }

    /* 마우스 반응: lift(근처 글자가 떠오름) / wave(물결) — 스프링으로 부드럽게 */
    if (hover === 'none' || !canHover) return;
    var springs = pieces.map(function () { return { y: 0, v: 0 }; });
    var kicks = [], centers = null, raf = 0, last = 0;
    var pointer = { x: 0, y: 0, inside: false };
    var lift = em * 0.2, radius = em * 1.15;

    function measure() {
      var box = el.getBoundingClientRect();
      centers = pieces.map(function (n, i) {
        var r = n.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top - springs[i].y };
      });
    }
    function tick(now) {
      raf = 0;
      var dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      var spots = hover === 'lift' && pointer.inside && el.classList.contains('split-done') ? centers : null;
      var moving = false;
      for (var k = kicks.length - 1; k >= 0; k--) {
        if (now < kicks[k].at) continue;
        springs[kicks[k].index].v -= kicks[k].velocity;
        kicks.splice(k, 1);
      }
      pieces.forEach(function (node, i) {
        var s = springs[i], target = 0, spot = spots && spots[i];
        if (spot) {
          var dx = (spot.x - pointer.x) / radius, dy = (spot.y - pointer.y) / (radius * 1.4);
          target = -lift * Math.exp(-(dx * dx + dy * dy) * 0.5);
        }
        s.v += (STIFFNESS * (target - s.y) - DAMPING * s.v) * dt;
        s.y += s.v * dt;
        if (Math.abs(target - s.y) < 0.02 && Math.abs(s.v) < 0.05) { s.y = target; s.v = 0; } else { moving = true; }
        node.style.translate = Math.abs(s.y) > 0.01 ? '0 ' + s.y.toFixed(2) + 'px' : '';
      });
      if (moving || kicks.length) raf = requestAnimationFrame(tick);
    }
    function wake() { if (raf) return; last = performance.now(); raf = requestAnimationFrame(tick); }
    function locate(e) { var b = el.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; }

    el.addEventListener('pointerenter', function (e) {
      locate(e); pointer.inside = true;
      if (!el.classList.contains('split-done')) return;
      measure();
      if (hover === 'wave') {
        var now = performance.now(), speed = em * 9, velocity = (em * 0.16) / KICK;
        centers.forEach(function (c, index) { kicks.push({ index: index, velocity: velocity, at: now + (Math.abs(c.x - pointer.x) / speed) * 1000 }); });
      }
      wake();
    });
    el.addEventListener('pointermove', function (e) {
      locate(e); pointer.inside = true;
      if (hover !== 'lift') return;
      if (!centers) measure();
      wake();
    });
    el.addEventListener('pointerleave', function () { pointer.inside = false; wake(); });
    window.addEventListener('resize', function () { centers = null; });
  }

  els.forEach(setup);
})();
