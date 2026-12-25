'use strict';
/* PulseField board preview. All data on this page is simulated locally;
   there are no network calls, cookies, or storage writes. */
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;
  document.documentElement.classList.add('js');

  /* Reveal on scroll: transform/opacity only, once. */
  var revealEls = document.querySelectorAll('.reveal');
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = ((i % 3) * 0.07) + 's';
      io.observe(el);
    });
  }

  /* Heartbeat strip: one canvas, one rAF, paused offscreen or hidden.
     Pointer proximity raises the simulated rate; nothing else moves. */
  var canvas = document.getElementById('wave');
  var bpmEl = document.getElementById('bpm');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, phase = 0, energy = 0.32, target = 0.32;
    var visible = true, raf = null, last = 0;
    var dpr = Math.min(2, window.devicePixelRatio || 1);

    function ecg(t) {
      var p = t % 1; if (p < 0) p += 1;
      if (p < 0.12) return Math.sin(p / 0.12 * Math.PI) * 0.13;
      if (p < 0.18) return -0.16 * ((p - 0.12) / 0.06);
      if (p < 0.24) return -0.16 + 1.18 * ((p - 0.18) / 0.06);
      if (p < 0.30) return 1.02 - 1.24 * ((p - 0.24) / 0.06);
      if (p < 0.38) return -0.22 + 0.22 * ((p - 0.30) / 0.08);
      if (p < 0.58) return Math.sin((p - 0.38) / 0.20 * Math.PI) * 0.28;
      return 0;
    }
    function yAt(x, mid, amp, ph) { return mid - ecg(ph + x / (W * 0.44)) * amp; }

    function size() {
      var r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw(0);
    }
    function draw(now) {
      if (!W) return;
      var dt = last ? Math.min(50, now - last) : 16;
      last = now;
      ctx.clearRect(0, 0, W, H);
      /* quiet clinical grid */
      ctx.strokeStyle = 'rgba(180,35,24,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var gx = 0.5; gx < W; gx += 28) { ctx.moveTo(gx, 0); ctx.lineTo(gx, H); }
      for (var gy = 0.5; gy < H; gy += 28) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
      ctx.stroke();

      energy += (target - energy) * Math.min(1, dt * 0.004);
      target += (0.32 - target) * Math.min(1, dt * 0.0004);
      if (!reduced) phase += dt * 0.00042 * (0.55 + energy * 1.15);
      var mid = H * 0.58, amp = H * 0.33 * (0.55 + energy * 0.8);

      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      for (var x = 0; x <= W; x += 3) {
        var y = yAt(x, mid, amp, phase);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(180,35,24,0.14)'; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#b42318'; ctx.lineWidth = 2.5; ctx.stroke();

      var hx = (phase * W * 0.44) % W;
      var hy = yAt(hx, mid, amp, phase);
      ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#b42318'; ctx.fill();
      ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(180,35,24,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

      var bpm = Math.round(58 + energy * 62);
      if (bpmEl && bpmEl.textContent !== String(bpm)) bpmEl.textContent = bpm;
    }
    function loop(now) {
      raf = null;
      if (reduced || !visible || document.hidden) return;
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf && !reduced && visible && !document.hidden) raf = requestAnimationFrame(loop); }

    size();
    window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting; last = 0; kick();
      }, { threshold: 0.05 }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { last = 0; kick(); });
    if (fine && !reduced) {
      canvas.parentElement.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        var prox = 1 - Math.min(1, Math.hypot(px - 0.5, (py - 0.5) * 1.6) * 1.7);
        target = Math.min(1, 0.3 + prox * 0.65);
      }, { passive: true });
      canvas.parentElement.addEventListener('pointerleave', function () { target = 0.32; });
    }
    kick();
  }

  /* Waiting timers tick up once a minute (simulated). */
  if (!reduced) {
    setInterval(function () {
      document.querySelectorAll('[data-wait]').forEach(function (el) {
        var m = Number(el.getAttribute('data-wait')) + 1;
        el.setAttribute('data-wait', m);
        el.textContent = 'Waiting ' + m + 'm';
      });
    }, 60000);
  }

  /* Simulated vitals with small sparklines. */
  var vitals = {
    hr: { el: document.getElementById('vHr'), base: 82, amp: 7, val: 82, hist: [] },
    spo2: { el: document.getElementById('vSpo2'), base: 97, amp: 1.6, val: 97, hist: [] },
    rr: { el: document.getElementById('vRr'), base: 16, amp: 2.4, val: 16, hist: [] }
  };
  Object.keys(vitals).forEach(function (k) {
    for (var i = 0; i < 36; i++) vitals[k].hist.push(vitals[k].base + Math.sin(i * 0.5) * vitals[k].amp * 0.5);
  });
  function spark(key) {
    var c = document.querySelector('[data-spark="' + key + '"]');
    if (!c) return;
    var r = c.getBoundingClientRect();
    if (r.width < 4) return;
    var d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * d); c.height = Math.round(32 * d);
    var g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    var h = vitals[key].hist;
    var min = Math.min.apply(null, h), max = Math.max.apply(null, h), span = (max - min) || 1;
    g.beginPath();
    h.forEach(function (v, i) {
      var x = i / (h.length - 1) * (r.width - 4);
      var y = 28 - ((v - min) / span) * 24;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.strokeStyle = '#b42318'; g.lineWidth = 1.8; g.lineJoin = 'round'; g.stroke();
    var ly = 28 - ((h[h.length - 1] - min) / span) * 24;
    g.beginPath(); g.arc(r.width - 4, ly, 2.6, 0, Math.PI * 2);
    g.fillStyle = '#b42318'; g.fill();
  }
  function tickVitals() {
    Object.keys(vitals).forEach(function (k) {
      var v = vitals[k];
      v.val += (v.base - v.val) * 0.12 + (Math.random() - 0.5) * v.amp * 0.55;
      v.hist.push(v.val);
      if (v.hist.length > 36) v.hist.shift();
      if (v.el) v.el.textContent = Math.round(v.val);
      spark(k);
    });
  }
  tickVitals();
  if (!reduced) {
    setInterval(function () { if (!document.hidden) tickVitals(); }, 1800);
    window.addEventListener('resize', function () { Object.keys(vitals).forEach(spark); });
  }

  /* Simulated sync queue. */
  var queue = document.getElementById('queue');
  var fill = document.getElementById('syncFill');
  var note = document.getElementById('syncNote');
  var syncBtn = document.getElementById('syncBtn');
  var resetBtn = document.getElementById('resetBtn');
  var queuedEl = document.getElementById('queuedCount');
  if (queue && fill && note && syncBtn && resetBtn) {
    var initialQueue = queue.innerHTML;
    var syncing = false;
    function refreshSync() {
      var total = queue.children.length;
      var done = queue.querySelectorAll('.st-done').length;
      var pct = Math.round(done / total * 100);
      fill.style.transform = 'scaleX(' + (done / total) + ')';
      note.textContent = pct + "% of today's simulated changes synced (" + done + ' of ' + total + '); the rest wait safely on-device.';
      if (queuedEl && queuedEl.textContent !== String(total - done)) {
        queuedEl.textContent = total - done;
        if (!reduced) {
          queuedEl.classList.remove('pop');
          void queuedEl.offsetWidth;
          queuedEl.classList.add('pop');
        }
      }
    }
    refreshSync();
    syncBtn.addEventListener('click', function () {
      if (syncing) return;
      var pending = Array.prototype.slice.call(queue.querySelectorAll('[data-pending]'));
      if (!pending.length) {
        note.textContent = 'Queue already clear — every simulated change is synced.';
        return;
      }
      syncing = true; syncBtn.disabled = true; syncBtn.textContent = 'Syncing…';
      pending.forEach(function (li, i) {
        setTimeout(function () {
          var st = li.querySelector('.st');
          st.className = 'st st-done'; st.textContent = 'Synced';
          li.removeAttribute('data-pending');
          li.classList.add('flash');
          setTimeout(function () { li.classList.remove('flash'); }, 650);
          refreshSync();
          if (i === pending.length - 1) {
            syncing = false; syncBtn.disabled = false;
            syncBtn.textContent = 'Simulate network return';
          }
        }, reduced ? 60 : 600 * (i + 1));
      });
    });
    resetBtn.addEventListener('click', function () {
      if (syncing) return;
      queue.innerHTML = initialQueue;
      refreshSync();
    });
  }

  /* Motion polish: scroll progress, count-ups, nav active state, light
     card tilt. Transform/opacity only; tilt is one lerped rAF per card,
     fine-pointer desktop only. The heartbeat canvas above is untouched. */
  var progress = document.getElementById('scroll-progress');
  if (progress && !reduced) {
    var ticking = false;
    var updateProgress = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      progress.style.transform = 'scaleX(' + ratio + ')';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
    }, { passive: true });
    updateProgress();
  }

  function countUp(node) {
    var first = node.firstChild;
    if (!first || first.nodeType !== 3) return;
    var match = /^(\d+)(\/\d+)?$/.exec(first.textContent.trim());
    if (!match) return;
    var target = Number(match[1]);
    if (target === 0 || reduced) return;
    var suffix = match[2] || '';
    var start = null;
    function tick(now) {
      if (!start) start = now;
      var t = Math.min(1, (now - start) / 1150);
      var eased = 1 - Math.pow(1 - t, 4);
      first.textContent = Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  var countEls = document.querySelectorAll(
    '.hero-stats strong, .big-stats .num:not(#queuedCount), .eval-num, .col-head .count'
  );
  if ('IntersectionObserver' in window && !reduced) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { countUp(en.target); countIO.unobserve(en.target); }
      });
    }, { threshold: 0.4 });
    countEls.forEach(function (el) { countIO.observe(el); });
  }

  var navLinks = document.querySelectorAll('nav a[href^="#"]');
  if ('IntersectionObserver' in window && navLinks.length) {
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove('is-active'); });
        if (byId[en.target.id]) byId[en.target.id].classList.add('is-active');
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) {
      var target = document.getElementById(id);
      if (target) navIO.observe(target);
    });
  }

  if (!reduced && fine) {
    var attachTilt = function (node, maxDeg, lift) {
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = null, hovering = false;
      function frame() {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        node.style.transform =
          'perspective(900px) rotateY(' + (cx * maxDeg).toFixed(2) + 'deg) ' +
          'rotateX(' + (-cy * maxDeg).toFixed(2) + 'deg) translateY(' +
          (hovering ? -lift : 0) + 'px)';
        if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) {
          raf = requestAnimationFrame(frame);
        } else {
          raf = null;
          if (!hovering) {
            node.style.transform = '';
            node.classList.remove('is-tilting');
          }
        }
      }
      function kick() { if (!raf) raf = requestAnimationFrame(frame); }
      node.addEventListener('pointermove', function (e) {
        if (window.innerWidth <= 760) return;
        var r = node.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        hovering = true;
        node.classList.add('is-tilting');
        kick();
      }, { passive: true });
      node.addEventListener('pointerleave', function () {
        tx = 0; ty = 0; hovering = false;
        kick();
      });
    };
    document.querySelectorAll('.case').forEach(function (el) { attachTilt(el, 3, 3); });
    document.querySelectorAll('.stat').forEach(function (el) { attachTilt(el, 2.4, 3); });
    var pulseCard = document.querySelector('.pulse-card');
    if (pulseCard) attachTilt(pulseCard, 1.8, 0);
  }
})();
