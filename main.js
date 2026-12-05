(function () {
  'use strict';

  var root = document.documentElement;

  /* ------------------------------------------------------------------------
     Theme toggle
     ------------------------------------------------------------------------ */

  var toggle = document.querySelector('.theme-toggle');
  var label = document.querySelector('.theme-label');
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  function currentTheme() {
    return root.dataset.theme || (systemDark.matches ? 'dark' : 'light');
  }

  function syncThemeUI() {
    var theme = currentTheme();
    if (label) label.textContent = theme === 'dark' ? 'Dark' : 'Light';
    if (toggle) toggle.setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' theme');
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncThemeUI();
    });
  }

  systemDark.addEventListener('change', syncThemeUI);
  syncThemeUI();

  /* ------------------------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------------------------ */

  var revealables = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    revealables.forEach(function (el) { observer.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ------------------------------------------------------------------------
     Link hover decorations: a link with data-hover="<id>" shows that element
     just under itself while hovered or keyboard-focused. Purely decorative;
     the link still navigates normally.
     ------------------------------------------------------------------------ */

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var activeDeco = null;

  function hideDeco() {
    if (activeDeco) activeDeco.hidden = true;
    activeDeco = null;
  }

  function showDeco(link) {
    var deco = document.getElementById(link.getAttribute('data-hover'));
    if (!deco) return;
    hideDeco();
    activeDeco = deco;
    deco.hidden = false;

    // Anchor to the line of text the pointer is on, in case the link wraps
    var rects = link.getClientRects();
    var rect = rects[rects.length - 1] || link.getBoundingClientRect();
    var width = deco.offsetWidth;
    var height = deco.offsetHeight;
    var left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    var top = rect.bottom + 2;
    if (top + height > window.innerHeight - 12) top = rect.top - height - 2;
    deco.style.left = left + 'px';
    deco.style.top = top + 'px';
  }

  document.querySelectorAll('[data-hover]').forEach(function (link) {
    link.addEventListener('pointerenter', function () {
      if (finePointer.matches) showDeco(link);
    });
    link.addEventListener('pointerleave', hideDeco);
    link.addEventListener('focus', function () {
      if (link.matches(':focus-visible')) showDeco(link);
    });
    link.addEventListener('blur', hideDeco);
    link.addEventListener('click', hideDeco);
  });

  window.addEventListener('scroll', hideDeco, { passive: true });
  window.addEventListener('resize', hideDeco);

  /* ------------------------------------------------------------------------
     Background pixel field: a grid of small squares that the cursor sweeps
     aside. Each pixel is pushed away from the pointer (and along its motion),
     then springs back home. The loop sleeps once everything has settled.
     Static grid on touch screens and with reduced motion.
     ------------------------------------------------------------------------ */

  var canvas = document.querySelector('.pixel-field');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  if (ctx) {
    var SPACING = 22;     // px between pixels
    var RADIUS = 97;      // how far the cursor reaches
    var PUSH = 1.5;       // radial push strength
    var DRAG = 0.06;      // how much cursor motion drags pixels along
    var SPRING = 0.072;   // pull back toward home
    var DAMPING = 0.813;  // velocity kept per frame

    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var dpr = 1, width = 0, height = 0;
    var dots = [];        // flat array: homeX, homeY, offX, offY, velX, velY
    var colors = { base: '#d2d2cf', accent: '#6b8f71' };
    var mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    var running = false;

    function readColors() {
      var styles = getComputedStyle(root);
      colors.base = styles.getPropertyValue('--border-strong').trim() || colors.base;
      colors.accent = styles.getPropertyValue('--accent').trim() || colors.accent;
    }

    function layout() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = [];
      var cols = Math.ceil(width / SPACING) + 1;
      var rows = Math.ceil(height / SPACING) + 1;
      var startX = (width - (cols - 1) * SPACING) / 2;
      var startY = (height - (rows - 1) * SPACING) / 2;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          dots.push(startX + c * SPACING, startY + r * SPACING, 0, 0, 0, 0);
        }
      }
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      var moving = [];

      // Resting pixels in one pass
      ctx.fillStyle = colors.base;
      for (var i = 0; i < dots.length; i += 6) {
        var ox = dots[i + 2], oy = dots[i + 3];
        if (Math.abs(ox) + Math.abs(oy) < 0.6) {
          ctx.fillRect(dots[i] - 1, dots[i + 1] - 1, 2, 2);
        } else {
          moving.push(i);
        }
      }

      // Displaced pixels pick up a faint tint of the accent color
      for (var j = 0; j < moving.length; j++) {
        var k = moving[j];
        var dist = Math.sqrt(dots[k + 2] * dots[k + 2] + dots[k + 3] * dots[k + 3]);
        var t = Math.min(1, dist / 16) * 0.63;
        var size = 2 + t * 0.8;
        var x = dots[k] + dots[k + 2] - size / 2;
        var y = dots[k + 1] + dots[k + 3] - size / 2;
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.base;
        ctx.fillRect(x, y, size, size);
        ctx.globalAlpha = t;
        ctx.fillStyle = colors.accent;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1;
    }

    function step() {
      var energy = 0;
      var r2 = RADIUS * RADIUS;

      for (var i = 0; i < dots.length; i += 6) {
        var px = dots[i] + dots[i + 2];
        var py = dots[i + 1] + dots[i + 3];
        var vx = dots[i + 4], vy = dots[i + 5];

        if (mouse.active) {
          var dx = px - mouse.x, dy = py - mouse.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            var d = Math.sqrt(d2) || 1;
            var falloff = 1 - d / RADIUS;
            var f = falloff * falloff * PUSH;
            vx += (dx / d) * f + mouse.vx * DRAG * falloff;
            vy += (dy / d) * f + mouse.vy * DRAG * falloff;
          }
        }

        vx = (vx - dots[i + 2] * SPRING) * DAMPING;
        vy = (vy - dots[i + 3] * SPRING) * DAMPING;
        dots[i + 2] += vx;
        dots[i + 3] += vy;
        dots[i + 4] = vx;
        dots[i + 5] = vy;
        energy += Math.abs(vx) + Math.abs(vy) + Math.abs(dots[i + 2]) * 0.1 + Math.abs(dots[i + 3]) * 0.1;
      }

      // Cursor motion only counts for the frame it happened in
      mouse.vx *= 0.5;
      mouse.vy *= 0.5;
      return energy;
    }

    function loop() {
      var energy = step();
      draw();
      if (energy > 0.5 || (mouse.active && (Math.abs(mouse.vx) + Math.abs(mouse.vy)) > 0.1)) {
        window.requestAnimationFrame(loop);
      } else {
        running = false;
      }
    }

    function wake() {
      if (running) return;
      running = true;
      window.requestAnimationFrame(loop);
    }

    var interactive = function () {
      return !reducedMotion.matches && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    };

    window.addEventListener('pointermove', function (e) {
      if (!interactive() || e.pointerType !== 'mouse') return;
      if (mouse.active) {
        mouse.vx = e.clientX - mouse.x;
        mouse.vy = e.clientY - mouse.y;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      wake();
    }, { passive: true });

    document.documentElement.addEventListener('pointerleave', function () {
      mouse.active = false;
      wake();
    });

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 120);
    });

    // Repaint in the new colors when the theme changes
    function onTheme() { readColors(); draw(); }
    new MutationObserver(onTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    systemDark.addEventListener('change', onTheme);

    readColors();
    layout();
  }

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */

  var year = document.querySelector('.year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
