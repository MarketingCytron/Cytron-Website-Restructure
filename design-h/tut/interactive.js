/* Design H · Interactive tutorial (mockup)
   Talks to the reader while they read and collects quick feedback:
   - 3 short pop-up questions, each tied to a point in the tutorial (half way, after testing, at the end)
   - "Was this step clear?" buttons under key steps
   - reading progress and a "Your feedback" list in the side panel
   Rules: one question at a time, not in the first 15 seconds, not while the reader is scrolling fast,
   "Not now" skips that question for this visit, "Don't ask me again" turns questions off for this tutorial,
   answered questions never come back. Answers stay in this browser only (localStorage); nothing is sent. */
(function () {
  var root = document.querySelector('[data-ti]'); if (!root) return;
  var SLUG = root.getAttribute('data-ti');
  var KEY = 'cy_tut_feedback_' + SLUG;
  var MIN_WAIT = 15000;                 // no question in the first 15 s
  var t0 = Date.now();
  var st = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { a: {}, off: false }; } catch (e) { return { a: {}, off: false }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} renderLog(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s, el) { return (el || document).querySelector(s); }
  function record(id, label, value) { st.a[id] = { q: label, v: value, t: Date.now() }; save(); }

  /* ---------- reading progress + section ticks ---------- */
  var bar = $('.ti-progress i'), pct = $('[data-ti-pct]');
  var heads = [].slice.call(document.querySelectorAll('.ia-prose h2[id]'));
  var tocLinks = {}; [].forEach.call(document.querySelectorAll('.ti-toc a'), function (a) { tocLinks[a.getAttribute('href').slice(1)] = a; });
  var prose = $('.ia-prose');
  function progress() {
    var r = prose.getBoundingClientRect(), vh = innerHeight;
    var p = Math.max(0, Math.min(1, (vh * 0.6 - r.top) / r.height));
    if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
    if (pct) pct.textContent = Math.round(p * 100) + '% read';
    heads.forEach(function (h, i) {
      var next = heads[i + 1], done = next ? next.getBoundingClientRect().top < vh * 0.6 : p > 0.98;
      var cur = h.getBoundingClientRect().top < vh * 0.6 && !done;
      var a = tocLinks[h.id]; if (a) { a.classList.toggle('is-done', done); a.classList.toggle('is-cur', cur); }
    });
  }

  /* ---------- the questions ---------- */
  var ORDER = ['check', 'result', 'end'];
  var Q = {
    check: { trigger: '#s-software-setup', label: 'Quick check', render: renderCheck },
    result: { trigger: '#s-demo-results', label: 'Your build', render: renderResult },
    end: { trigger: '#s-conclusion', label: 'Your feedback', render: renderEnd }
  };
  var pop = $('.ti-pop'), popBody = $('[data-pop-body]'), popLbl = $('[data-pop-label]'), popStep = $('[data-pop-step]');
  var current = null, queue = [], skipped = {}, lastScroll = 0, lastY = scrollY, fast = false;

  // Never on top of another dialog (the Design H personalisation popup on a first visit)
  function blocked() { return document.body.classList.contains('wel-open'); }
  function eligible(id) { return !st.off && !st.a['q-' + id] && !skipped[id] && current !== id && queue.indexOf(id) < 0; }
  function ask(id, force) {
    if (!force && !eligible(id)) return;
    if (force) { skipped[id] = false; }
    if (current) { if (queue.indexOf(id) < 0 && current !== id) queue.push(id); return; }
    var wait = force ? 0 : Math.max(0, MIN_WAIT - (Date.now() - t0));
    if (wait || (!force && (fast || blocked()))) { if (queue.indexOf(id) < 0) queue.push(id); setTimeout(flush, Math.max(wait, 1200)); return; }
    open(id);
  }
  function flush() {
    if (current || !queue.length) return;
    if (fast || blocked() || Date.now() - t0 < MIN_WAIT) { setTimeout(flush, 1200); return; }
    var id = queue.shift(); if (eligible(id)) open(id); else flush();
  }
  function open(id) {
    current = id;
    popLbl.textContent = Q[id].label;
    popStep.textContent = 'Question ' + (ORDER.indexOf(id) + 1) + ' of 3';
    popBody.innerHTML = ''; Q[id].render(popBody);
    pop.hidden = false; requestAnimationFrame(function () { pop.classList.add('is-in'); });
  }
  function close(thanks) {
    pop.classList.remove('is-in');
    setTimeout(function () { pop.hidden = true; current = null; if (thanks) toast(thanks); setTimeout(flush, 1500); }, 250);
  }
  $('[data-pop-x]').addEventListener('click', function () { skipped[current] = true; close(); });
  $('[data-pop-later]').addEventListener('click', function () { skipped[current] = true; close('No problem. We won’t ask that again on this visit.'); });
  $('[data-pop-never]').addEventListener('click', function () { st.off = true; save(); close('Questions are off for this tutorial. You can still use “Was this step clear?”.'); syncSwitch(); });

  // UI helpers inside the card
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function choices(box, title, opts, cb, cls) {
    var w = el('<div class="ti-q"><p class="ti-q__t">' + title + '</p><div class="ti-opts ' + (cls || '') + '"></div></div>');
    opts.forEach(function (o) {
      var b = el('<button type="button" class="ti-opt">' + esc(o.label || o) + '</button>');
      b.addEventListener('click', function () { [].forEach.call(w.querySelectorAll('.ti-opt'), function (x) { x.disabled = true; }); b.classList.add('is-picked'); cb(o, b); });
      w.lastChild.appendChild(b);
    });
    box.appendChild(w); return w;
  }
  function note(box, html, kind) { var n = el('<div class="ti-note ' + (kind || '') + '">' + html + '</div>'); box.appendChild(n); return n; }
  function textBox(box, label, ph, cb, btn) {
    var f = el('<form class="ti-q ti-text"><label><span class="ti-q__t">' + label + '</span><textarea rows="2" maxlength="300" placeholder="' + esc(ph) + '"></textarea></label><div class="ti-row"><button type="submit" class="btn btn--primary">' + (btn || 'Send') + '</button><button type="button" class="ti-link" data-skip>Skip</button></div></form>');
    f.addEventListener('submit', function (e) { e.preventDefault(); cb(f.querySelector('textarea').value.trim()); });
    f.querySelector('[data-skip]').addEventListener('click', function () { cb(''); });
    box.appendChild(f); setTimeout(function () { f.querySelector('textarea').focus(); }, 50); return f;
  }
  function jump(sel) { var t = $(sel); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  // 1 · half way: one knowledge check, then "is it clear so far?"
  function renderCheck(box) {
    choices(box, 'Where should the sensor’s <b>yellow signal wire</b> connect?', [
      { label: 'Straight to GPIO14 on the Maker ESP32', ok: false },
      { label: 'HV1 on the logic level shifter', ok: true },
      { label: 'The 3V3 pin', ok: false }
    ], function (o) {
      record('q-check', 'Quick check: yellow signal wire', o.label + (o.ok ? ' (correct)' : ' (not correct)'));
      note(box, o.ok ? '<b>Right.</b> The level shifter steps the 5V pulse down to 3.3V, then LV1 goes to GPIO14.'
                     : '<b>Not quite.</b> It goes to <b>HV1</b> on the level shifter. The sensor’s signal is 5V, and Maker ESP32 pins are 3.3V. <button type="button" class="ti-link" data-go>See the wiring table</button>', o.ok ? 'is-ok' : 'is-bad');
      var go = box.querySelector('[data-go]'); if (go) go.addEventListener('click', function () { jump('#s-system-diagram-wiring'); });
      choices(box, 'So far, is this tutorial easy to follow?', ['Clear', 'Mostly', 'Confusing'], function (v) {
        record('q-check-clear', 'Easy to follow so far?', v);
        if (v === 'Clear') { close('Thanks! Enjoy the rest of the build.'); return; }
        textBox(box, 'What could we explain better?', 'e.g. Why do I need a level shifter?', function (t) {
          if (t) record('q-check-idea', 'What to explain better', t);
          close('Thanks, the author will see this.');
        });
      }, 'ti-opts--row');
    });
  }

  // 2 · after testing: did it work? if not, give the fix right away
  var FIX = {
    'Flow rate stays at 0 L/min': 'Check the water flows in the direction of the arrow on the sensor, and the signal path: yellow wire → HV1, LV1 → GPIO14. HV goes to VIN (5V), LV to 3V3.',
    'Random characters on the Serial Monitor': 'Set the Serial Monitor to <b>115200</b> baud, the same as <code>Serial.begin(115200)</code>.',
    'Total is higher or lower than real': 'Run exactly 1 litre into a measuring jug and adjust <code>calibrationFactor</code>. A higher value gives a lower reading.',
    'Code won’t upload': 'Check <b>Tools &gt; Board</b> is <b>ESP32 Dev Module</b> and the right COM port is selected. New to the board? Follow Getting Started with Maker ESP32 first.'
  };
  function renderResult(box) {
    choices(box, 'Did you get readings on the <b>Serial Monitor</b>?', ['Yes, it works', 'Not yet', 'I’m just reading'], function (v) {
      record('q-result', 'Got readings on the Serial Monitor?', v);
      if (v === 'Yes, it works') {
        note(box, '<b>Nice work!</b> Show your build in the <a href="https://t.me/ESPmakersMY" target="_blank" rel="noopener">ESP Makers Malaysia</a> Telegram group.', 'is-ok');
        setTimeout(function () { close(); }, 2600); return;
      }
      if (v === 'I’m just reading') { close('Thanks! The parts list is in the side panel when you’re ready to build.'); return; }
      choices(box, 'What happened?', Object.keys(FIX), function (p) {
        record('q-result-problem', 'What went wrong?', p);
        note(box, FIX[p] + ' <button type="button" class="ti-link" data-go>All troubleshooting tips</button>', 'is-tip');
        box.querySelector('[data-go]').addEventListener('click', function () { jump('#s-troubleshooting-extra-tips'); });
        choices(box, 'Did that help?', ['Yes, fixed', 'Still stuck'], function (h) {
          record('q-result-help', 'Did the tip help?', h);
          if (h === 'Yes, fixed') { close('Great, happy building!'); return; }
          note(box, 'Ask in the <a href="https://t.me/ESPmakersMY" target="_blank" rel="noopener">ESP Makers Malaysia</a> Telegram group, or tell us below and we’ll improve this step.');
          textBox(box, 'Tell us what you tried', 'e.g. Arrow is correct but still 0 L/min', function (t) { if (t) record('q-result-detail', 'Still stuck: details', t); close('Thanks, we’ll look into it.'); });
        }, 'ti-opts--row');
      });
    });
  }

  // 3 · end: rating + ideas for the next tutorial
  var IDEAS = ['Phone alert on Telegram', 'Show readings on an OLED', 'IoT dashboard on my phone', 'Leak alarm with auto shut-off valve'];
  function renderEnd(box) {
    var w = el('<div class="ti-q"><p class="ti-q__t">How useful was this tutorial?</p><div class="ti-scale" role="group" aria-label="Rate from 1 to 5"></div><div class="ti-scale__ends"><span>Not useful</span><span>Very useful</span></div></div>');
    for (var i = 1; i <= 5; i++) (function (n) {
      var b = el('<button type="button" class="ti-num" aria-label="' + n + ' of 5">' + n + '</button>');
      b.addEventListener('click', function () {
        [].forEach.call(w.querySelectorAll('.ti-num'), function (x, k) { x.classList.toggle('is-on', k < n); x.disabled = true; });
        record('q-end', 'How useful (1–5)', n + ' / 5'); ideas();
      });
      w.querySelector('.ti-scale').appendChild(b);
    })(i);
    box.appendChild(w);
    function ideas() {
      var f = el('<form class="ti-q"><p class="ti-q__t">What would you build next with this sensor? <small>Pick any</small></p><div class="ti-opts ti-opts--chips"></div><label class="ti-text"><span class="ti-q__t ti-q__t--sm">Or your own idea</span><textarea rows="2" maxlength="300" placeholder="e.g. Measure water for my aquaponics tank"></textarea></label><div class="ti-row"><button type="submit" class="btn btn--primary">Send</button><button type="button" class="ti-link" data-skip>Skip</button></div></form>');
      IDEAS.forEach(function (x) { var c = el('<label class="ti-chip"><input type="checkbox" value="' + esc(x) + '"><span>' + esc(x) + '</span></label>'); f.querySelector('.ti-opts').appendChild(c); });
      function done(sent) {
        if (sent) {
          var picks = [].map.call(f.querySelectorAll('input:checked'), function (c) { return c.value; }), own = f.querySelector('textarea').value.trim();
          if (picks.length || own) record('q-end-ideas', 'Build next', picks.concat(own ? ['“' + own + '”'] : []).join(', '));
        }
        box.innerHTML = '';
        note(box, '<b>Thank you!</b> Your ideas help us choose the next tutorials.', 'is-ok');
        box.appendChild(el('<a class="ti-next" href="design-h-tutorial.html?slug=control-esp32-outputs-with-telegram"><img src="https://static.cytron.io/image/cache/tutorial/control-esp32-outputs-with-telegram/esp32-control-outputs-with-telegram-320x180.png" alt="" width="320" height="180"><span><small>Read next</small><b>ESP32 Control Outputs with Telegram</b></span></a>'));
        setTimeout(function () { if (current === 'end') close(); }, 6000);
      }
      f.addEventListener('submit', function (e) { e.preventDefault(); done(true); });
      f.querySelector('[data-skip]').addEventListener('click', function () { done(false); });
      box.appendChild(f);
    }
  }

  /* ---------- triggers: the reader reaches a point in the tutorial ---------- */
  ORDER.forEach(function (id) {
    var t = $(Q[id].trigger); if (!t) return;
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) ask(id); }); }, { rootMargin: '0px 0px -40% 0px' }).observe(t);
  });
  addEventListener('scroll', function () {
    var now = Date.now(), dy = Math.abs(scrollY - lastY), dt = now - lastScroll || 16;
    fast = dy / dt > 3;               // > 3 px per ms: skimming, hold the question
    lastY = scrollY; lastScroll = now;
    clearTimeout(window.__tiFast); window.__tiFast = setTimeout(function () { fast = false; }, 900);
    progress();
  }, { passive: true });
  addEventListener('resize', progress);

  /* ---------- "Was this step clear?" ---------- */
  [].forEach.call(document.querySelectorAll('[data-ti-react]'), function (box) {
    var k = box.getAttribute('data-ti-react'), q = box.querySelector('.ti-react__q b').textContent;
    var more = box.querySelector('.ti-react__more'), done = box.querySelector('.ti-react__done');
    var prev = st.a['step-' + k]; if (prev) mark(prev.v.indexOf('Yes') === 0 ? 'yes' : 'no', true);
    function mark(v, silent) {
      [].forEach.call(box.querySelectorAll('[data-v]'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-v') === v); });
      if (!silent) {
        if (v === 'yes') { record('step-' + k, 'Step clear: ' + q, 'Yes'); more.hidden = true; done.hidden = false; }
        else { record('step-' + k, 'Step clear: ' + q, 'Not really'); more.hidden = false; done.hidden = true; more.querySelector('textarea').focus(); }
      } else done.hidden = false;
    }
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) mark(b.getAttribute('data-v')); });
    more.addEventListener('submit', function (e) {
      e.preventDefault(); var t = more.querySelector('textarea').value.trim();
      record('step-' + k, 'Step clear: ' + q, 'Not really' + (t ? ': “' + t + '”' : '')); more.hidden = true; done.hidden = false; done.textContent = 'Thanks, the author will see this.';
    });
  });

  /* ---------- side panel: your feedback ---------- */
  var log = $('[data-ti-log]');
  function renderLog() {
    if (!log) return;
    var ks = Object.keys(st.a).sort(function (x, y) { return st.a[x].t - st.a[y].t; });
    log.innerHTML = ks.length ? ks.map(function (k) { return '<li><small>' + esc(st.a[k].q) + '</small><span>' + esc(st.a[k].v) + '</span></li>'; }).join('')
      : '<li class="ti-log__empty">Nothing yet. Answer a quick question or tap “Was this step clear?”.</li>';
  }
  var sw = $('[data-ti-switch]');
  function syncSwitch() { if (sw) { sw.checked = !st.off; } }
  if (sw) sw.addEventListener('change', function () { st.off = !sw.checked; save(); toast(st.off ? 'Quick questions are off for this tutorial.' : 'Quick questions are on.'); });

  /* ---------- copy code ---------- */
  [].forEach.call(document.querySelectorAll('[data-ti-copy]'), function (b) {
    b.addEventListener('click', function () {
      var txt = document.getElementById(b.getAttribute('data-ti-copy')).textContent;
      var ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy code'; }, 1500); };
      try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (e) { ok(); }
    });
  });

  /* ---------- toast ---------- */
  var tEl = $('.ti-toast'), tTm;
  function toast(m) { tEl.textContent = m; tEl.hidden = false; tEl.classList.add('is-in'); clearTimeout(tTm); tTm = setTimeout(function () { tEl.classList.remove('is-in'); setTimeout(function () { tEl.hidden = true; }, 250); }, 3000); }

  /* ---------- mockup controls (for the team, not for readers) ---------- */
  var demo = $('.ti-demo');
  if (demo) {
    $('[data-demo-toggle]').addEventListener('click', function () { demo.classList.toggle('is-open'); });
    [].forEach.call(demo.querySelectorAll('[data-demo-ask]'), function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-demo-ask'); demo.classList.remove('is-open'); if (current) { pop.hidden = true; pop.classList.remove('is-in'); current = null; } delete st.a['q-' + id]; open(id); });
    });
    $('[data-demo-reset]').addEventListener('click', function () { st = { a: {}, off: false }; skipped = {}; queue = []; save(); syncSwitch(); t0 = Date.now() - MIN_WAIT;
      [].forEach.call(document.querySelectorAll('[data-ti-react]'), function (b) { [].forEach.call(b.querySelectorAll('[data-v]'), function (x) { x.classList.remove('is-on'); }); b.querySelector('.ti-react__more').hidden = true; b.querySelector('.ti-react__done').hidden = true; });
      toast('Feedback cleared. Scroll down to see the questions again.'); });
  }

  syncSwitch(); renderLog(); progress();
})();
