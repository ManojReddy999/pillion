/* Pillion's website: the live dash, and the ride up to the turn.
   No libraries, no trackers. Everything on a dash here follows what the app sends: the distance in tens of metres
   down to 0, the turn after this one in words, a message strip of sixteen characters. */
(function () {
  'use strict';

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NNBSP = ' ';

  /* ---------------------------------------------------------------- the dash */
  function build(el) {
    el.innerHTML =
      '<div class="dash-main">' +
        '<svg class="dash-arrow" aria-hidden="true"><use href="#arrow-left"/></svg>' +
        '<div class="dash-text">' +
          '<div class="dash-road"></div>' +
          '<div class="dash-dist"></div>' +
          '<div class="dash-next"><span></span></div>' +
          '<div class="dash-eta"><svg aria-hidden="true"><use href="#flag"/></svg><span></span></div>' +
        '</div>' +
      '</div>' +
      '<div class="dash-strip" hidden></div>';
    el._p = {
      arrow: el.querySelector('.dash-arrow'), use: el.querySelector('.dash-arrow use'), road: el.querySelector('.dash-road'),
      dist: el.querySelector('.dash-dist'), next: el.querySelector('.dash-next span'), eta: el.querySelector('.dash-eta span'),
      strip: el.querySelector('.dash-strip'), was: null
    };
  }

  function metres(m) {
    if (m >= 1000) return (Math.round(m / 100) / 10).toFixed(1) + NNBSP + 'km';
    return Math.round(m / 10) * 10 + NNBSP + 'm';
  }

  function paint(el, s) {
    var p = el._p;
    if (p.was !== s.arrow) {
      p.use.setAttribute('href', '#arrow-' + s.arrow);
      if (p.was && !calm) {
        [p.arrow, p.dist, p.road].forEach(function (n) { n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap'); });
      }
      p.was = s.arrow;
    }
    p.road.textContent = s.road;
    p.dist.textContent = metres(s.dist);
    p.next.textContent = s.next || '';
    p.eta.textContent = s.eta;
    el.classList.toggle('blink', !!s.blink);
    el.classList.toggle('stale', !!s.stale);
    if ('strip' in s) strip(el, s.strip);
  }

  function strip(el, text) {
    var n = el._p.strip;
    if (text == null) { n.hidden = true; return; }
    n.hidden = false;
    n.textContent = text;
  }

  /* A long message goes by sixteen characters at a time: it rests, slides to its end, rests, and starts over. */
  function ticker(text, tick) {
    var slide = Math.max(0, text.length - 16);
    var at = Math.max(0, Math.min(slide, tick - 3));
    return text.substr(at, 16);
  }

  /* ---------------------------------------------------------------- rides that play by themselves */
  function leg(arrow, road, from, to, next, eta, extra) {
    var out = [];
    for (var d = from; d >= to; d -= 10) {
      var f = { arrow: arrow, road: road, dist: d, next: next, eta: eta, blink: false };
      if (extra) for (var k in extra) f[k] = extra[k];
      out.push(f);
    }
    return out;
  }
  function hold(frames, n) { var last = frames[frames.length - 1]; for (var i = 0; i < n; i++) frames.push(last); return frames; }

  var MESSAGE = 'Anna: Save me a spot at the top';
  var RIDES = {
    ride: function () {
      var a = hold(leg('left', 'Silver Oak Rd', 120, 0, 'Right in 40m', '14 min', { strip: null }), 2);
      var b = hold(leg('right', 'Old Estate Rd', 40, 0, 'Left in 300m', '13 min', { strip: null }), 2);
      var c = leg('left', 'Ridge View Rd', 300, 150, 'Arrive in 1.2KM', '13 min');
      c.forEach(function (f, i) { f.strip = ticker(MESSAGE, i * 2); });
      return a.concat(b, c);
    },
    next: function () {
      var a = hold(leg('left', 'Silver Oak Rd', 40, 0, 'Right in 40m', '14 min'), 2);
      var b = hold(leg('right', 'Old Estate Rd', 40, 0, 'Left in 300m', '13 min'), 3);
      return a.concat(b);
    }
  };
  var STILLS = {
    message: { arrow: 'right', road: 'Lake View Rd', dist: 640, next: 'Left in 200m', eta: '9 min' },
    pause: { arrow: 'left', road: 'Mill Rd', dist: 900, next: 'Right in 1.1KM', eta: '21 min', strip: 'Time for a break' },
    blink: { arrow: 'right', road: 'Old Estate Rd', dist: 30, next: 'Left in 300m', eta: '6 min', blink: true },
    rest: { arrow: 'left', road: 'Silver Oak Rd', dist: 0, next: 'Right in 40m', eta: '14 min' }
  };

  function play(el, kind) {
    build(el);
    if (STILLS[kind]) {
      paint(el, STILLS[kind]);
      if (kind === 'message') {
        var t = 0;
        strip(el, ticker(MESSAGE, 0));
        if (!calm) watch(el, function () { strip(el, ticker(MESSAGE, t % 26)); t++; }, 320);
      }
      return;
    }
    var frames = RIDES[kind]();
    if (calm) { paint(el, STILLS.rest); return; }
    var i = 0;
    paint(el, frames[0]);
    watch(el, function () { i = (i + 1) % frames.length; paint(el, frames[i]); }, 720);
  }

  /* Run `step` on a beat, but only while the thing is on screen. */
  function watch(el, step, ms) {
    var id = null;
    function go(on) {
      if (on && id === null) id = setInterval(step, ms);
      if (!on && id !== null) { clearInterval(id); id = null; }
    }
    if (!('IntersectionObserver' in window)) { go(true); return; }
    new IntersectionObserver(function (seen) { go(seen[0].isIntersecting); }, { threshold: 0.15 }).observe(el);
  }

  document.querySelectorAll('[data-dash]').forEach(function (el) { play(el, el.getAttribute('data-dash')); });

  /* ---------------------------------------------------------------- 50 or 0: ride up to the turn */
  var scrub = document.querySelector('[data-scrub]');
  if (scrub) {
    var copied = scrub.querySelector('[data-dash-static="copied"]');
    var ours = scrub.querySelector('[data-dash-static="ours"]');
    var range = scrub.querySelector('input[type="range"]');
    var out = scrub.querySelector('[data-scrub-out]');
    build(copied); build(ours);
    var FAR = 120;
    var show = function () {
      var d = FAR - Number(range.value);
      var tens = Math.round(d / 10) * 10;
      paint(ours, { arrow: 'left', road: 'Silver Oak Rd', dist: tens, next: 'Right in 40m', eta: '14 min' });
      paint(copied, { arrow: 'left', road: 'Silver Oak Rd', dist: Math.max(50, tens), next: '', eta: '14 min', stale: tens < 50 });
      var words = d <= 0 ? 'At the turn' : Math.round(d) + ' m to go';
      out.textContent = words;
      range.setAttribute('aria-valuetext', d <= 0 ? 'At the turn' : Math.round(d) + ' metres to the turn');
      range.style.setProperty('--p', (Number(range.value) / FAR * 100) + '%');
    };
    range.addEventListener('input', show);
    show();

    /* Ride it once by itself when it first comes into view; any touch takes over. */
    var riding = null;
    var stop = function () { if (riding) { cancelAnimationFrame(riding); riding = null; } };
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { range.addEventListener(e, stop, { passive: true }); });
    if (!calm && 'IntersectionObserver' in window) {
      var once = new IntersectionObserver(function (seen) {
        if (!seen[0].isIntersecting) return;
        once.disconnect();
        var t0 = null;
        var frame = function (t) {
          if (t0 === null) t0 = t + 500;
          var k = Math.max(0, Math.min(1, (t - t0) / 6500));
          range.value = String(Math.round(k * FAR));
          show();
          riding = k < 1 ? requestAnimationFrame(frame) : null;
        };
        riding = requestAnimationFrame(frame);
      }, { threshold: 0.6 });
      once.observe(scrub.querySelector('.pair'));
    }
  }
})();
