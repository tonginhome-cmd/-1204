(function () {
  'use strict';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 사진이 없으면 같은 자리에 빈 자리 틀 보여주기 ---------- */
  var CAMERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  function placeholder(img) {
    var name = img.getAttribute('data-ph') || img.getAttribute('src').split('/').pop();
    var box = document.createElement('div');
    box.className = 'ph-box';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', img.alt || '사진 자리');
    box.innerHTML = CAMERA + '<span>사진 자리 · ' + name + '</span>';
    img.replaceWith(box);
  }
  document.querySelectorAll('img[data-ph]').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) placeholder(img);
    else img.addEventListener('error', function () { placeholder(img); }, { once: true });
  });

  /* ---------- 첫 화면 사진이 불러와지면 표시 ---------- */
  var hero = document.getElementById('hero-bg');
  var heroImg = hero && hero.querySelector('.hero-media img');
  if (heroImg) {
    var markMedia = function () { if (heroImg.naturalWidth) hero.classList.add('hero--media'); };
    if (heroImg.complete) markMedia(); else heroImg.addEventListener('load', markMedia, { once: true });
  }

  /* ---------- 상단 메뉴: 스크롤하면 유리 배경 ---------- */
  var header = document.getElementById('siteHeader');
  function onScroll() { if (header) header.classList.toggle('scrolled', window.scrollY > 12); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- 스크롤하면 부드럽게 나타나기 (같은 묶음은 0.08초 간격) ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        e.target.style.transitionDelay = (i * 0.08) + 's';
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 체크리스트 (이 기기의 브라우저에만 저장) ---------- */
  var KEY = 'tongin-moving-checklist-v1';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.checks input[type="checkbox"]'));
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  boxes.forEach(function (b) { b.checked = !!saved[b.id]; });

  function updateProgress() {
    var done = boxes.filter(function (b) { return b.checked; }).length;
    document.getElementById('clDone').textContent = done;
    document.getElementById('clTotal').textContent = boxes.length;
    document.getElementById('clBar').style.width = (boxes.length ? (done / boxes.length) * 100 : 0) + '%';
  }
  function save() {
    var data = {};
    boxes.forEach(function (b) { if (b.checked) data[b.id] = 1; });
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 저장이 막힌 브라우저에서는 화면에서만 체크됩니다 */ }
  }
  if (boxes.length) {
    boxes.forEach(function (b) { b.addEventListener('change', function () { save(); updateProgress(); }); });
    updateProgress();
    document.getElementById('clReset').addEventListener('click', function () {
      boxes.forEach(function (b) { b.checked = false; });
      save(); updateProgress();
    });
    document.getElementById('clPrint').addEventListener('click', function () { window.print(); });
  }

  /* ---------- 큰 사진 밴드: 스크롤에 따라 천천히 움직이기 ---------- */
  var band = document.querySelector('.band-photo');
  var bandImg = band && band.querySelector('img');
  if (bandImg && !reduceMotion && window.matchMedia('(min-width: 761px)').matches) {
    var ticking = false;
    var move = function () {
      var r = band.getBoundingClientRect();
      var vh = window.innerHeight;
      if (r.bottom > 0 && r.top < vh) {
        var p = (vh - r.top) / (vh + r.height); // 0 → 1
        bandImg.style.transform = 'translate3d(0,' + (-p * 16) + '%,0)';
      }
      ticking = false;
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
    move();
  }

  /* ---------- 강렬한 이미지 섹션: 스크롤하면 사진이 천천히 다르게 움직이기 ---------- */
  var pxs = Array.prototype.slice.call(document.querySelectorAll('.px'));
  if (pxs.length && !reduceMotion) {
    var pxTick = false;
    var pxMove = function () {
      var vh = window.innerHeight;
      pxs.forEach(function (el) {
        var box = el.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > vh) return;
        var p = (box.top + box.height / 2 - vh / 2) / (vh / 2 + box.height / 2); // -1 → 1
        var speed = parseFloat(el.getAttribute('data-speed')) || 10;
        el.style.transform = 'translate3d(0,' + (p * speed * -0.5).toFixed(2) + '%,0)';
      });
      pxTick = false;
    };
    window.addEventListener('scroll', function () { if (!pxTick) { pxTick = true; requestAnimationFrame(pxMove); } }, { passive: true });
    window.addEventListener('resize', pxMove);
    pxMove();
  }

  /* ---------- 작업 사진 크게 보기 ---------- */
  var lb = document.getElementById('lightbox');
  if (!lb) return;
  var lbImg = document.getElementById('lbImg');
  var items = Array.prototype.slice.call(document.querySelectorAll('#gallery button'));
  var cur = 0, lastFocus = null;
  function show(i) {
    var imgs = items.map(function (b) { return b.querySelector('img'); }).filter(Boolean);
    if (!imgs.length) return;
    cur = (i + imgs.length) % imgs.length;
    lbImg.src = imgs[cur].currentSrc || imgs[cur].src;
    lbImg.alt = imgs[cur].alt;
    var cnt = document.getElementById('lbCount');
    if (cnt) cnt.textContent = (cur + 1) + ' / ' + imgs.length;
  }
  function open(i) { lastFocus = document.activeElement; show(i); lb.hidden = false; document.body.style.overflow = 'hidden'; document.getElementById('lbClose').focus(); }
  function close() { lb.hidden = true; document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); }
  items.forEach(function (b, i) { b.addEventListener('click', function () { if (b.querySelector('img')) open(i); }); });
  document.getElementById('lbClose').addEventListener('click', close);
  document.getElementById('lbPrev').addEventListener('click', function () { show(cur - 1); });
  document.getElementById('lbNext').addEventListener('click', function () { show(cur + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  var sx = null;
  lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });
})();


/* ---------- '개인정보 수집·이용 안내' 링크를 누르면 펼친 상태로 보여주기 ---------- */
(function () {
  var box = document.getElementById('privacy-details');
  if (!box) return;
  function openIfTarget() { if (location.hash === '#privacy') box.open = true; }
  document.querySelectorAll('a[href="#privacy"]').forEach(function (a) {
    a.addEventListener('click', function () { box.open = true; });
  });
  window.addEventListener('hashchange', openIfTarget);
  openIfTarget();
})();

/* ---------- 휴대폰 메뉴 열기/닫기 ---------- */
(function () {
  var btn = document.getElementById('navToggle');
  var header = document.getElementById('siteHeader');
  var nav = document.getElementById('siteNav');
  if (!btn || !header || !nav) return;
  function set(open) {
    header.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  btn.addEventListener('click', function () { set(!header.classList.contains('nav-open')); });
  nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && header.classList.contains('nav-open')) { set(false); btn.focus(); } });
  document.addEventListener('click', function (e) { if (header.classList.contains('nav-open') && !header.contains(e.target)) set(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1024) set(false); });
})();
