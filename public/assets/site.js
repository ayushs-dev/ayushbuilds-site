(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.classList.add('js');

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- Hero terminal: typed commands ---------- */
  var term = document.getElementById('term');
  var script = [
    { cmd: 'whoami', out: ['<span class="hl">ayush</span> <span class="dim">· software engineer, DevOps in progress</span>'] },
    { cmd: 'docker compose up -d', out: [
      '<span class="ok">✔</span> db        <span class="dim">postgres:16</span>   <span class="ok">healthy</span>',
      '<span class="ok">✔</span> api       <span class="dim">fastapi</span>        <span class="ok">running</span>',
      '<span class="ok">✔</span> web       <span class="dim">react + vite</span>   <span class="ok">running</span>'
    ] },
    { cmd: 'git push origin main', out: [
      '<span class="ok">✔</span> html-validate <span class="dim">passed</span>',
      '<span class="ok">✔</span> deployed <span class="dim">→</span> <span class="hl">ayushbuilds.dev</span>'
    ] },
    { cmd: 'cat stack.txt', out: [
      '<span class="dim">docker · fastapi · postgres · ros2 · python · linux</span>'
    ] }
  ];

  function line(html) {
    var d = document.createElement('div');
    d.innerHTML = html;
    term.appendChild(d);
    return d;
  }

  function trim() {
    while (term.children.length > 9) term.removeChild(term.firstChild);
  }

  async function playTerminal() {
    var caret = '<span class="caret"></span>';
    while (true) {
      for (var i = 0; i < script.length; i++) {
        var step = script[i];
        var row = line('<span class="ps">$</span> ' + caret);
        for (var c = 1; c <= step.cmd.length; c++) {
          row.innerHTML = '<span class="ps">$</span> ' + step.cmd.slice(0, c) + caret;
          await sleep(38 + Math.random() * 45);
        }
        await sleep(350);
        row.innerHTML = '<span class="ps">$</span> ' + step.cmd;
        for (var o = 0; o < step.out.length; o++) {
          line(step.out[o]);
          await sleep(260);
        }
        trim();
        await sleep(1100);
      }
      await sleep(1500);
      term.textContent = '';
    }
  }

  if (term && reduce) {
    script.forEach(function (s) {
      line('<span class="ps">$</span> ' + s.cmd);
      s.out.forEach(line);
    });
  } else if (term) {
    playTerminal();
  }

  /* ---------- Scroll reveal ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Cursor spotlight on project cards ---------- */
  document.querySelectorAll('.project').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- Scroll progress bar ---------- */
  var bar = document.getElementById('progress');
  function onScroll() {
    var max = doc.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

/* ---------- Command palette: press / or Ctrl/Cmd+K to jump anywhere ---------- */
(function () {
  if (!window.HTMLDialogElement) return;
  var PAGES = [
    ['Home', '/'], ['Experience', '/experience'], ['All projects', '/projects/'], ['AAQR rover', '/projects/aaqr'],
    ['Repo Analyzer', '/projects/repo-analyzer'], ['MoodSick', '/projects/moodsick'],
    ['Gomoku AI', '/projects/gomoku-ai'], ['Request resume', 'mailto:Ayushs.developer@gmail.com?subject=Resume%20request'], ['GitHub', 'https://github.com/ayushs-dev'],
    ['LinkedIn', 'https://www.linkedin.com/in/ayush-saxena-18b159b2/'],
    ['Email me', 'mailto:Ayushs.developer@gmail.com']
  ];

  var open = document.createElement('button');
  open.type = 'button';
  open.className = 'palette-open';
  open.innerHTML = '<kbd>/</kbd> menu';

  var box = document.createElement('dialog');
  box.className = 'palette';
  box.setAttribute('aria-label', 'Jump to a page');
  var input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Jump to…';
  input.setAttribute('aria-label', 'Filter pages');
  var list = document.createElement('ul');
  box.appendChild(input);
  box.appendChild(list);
  document.body.appendChild(open);
  document.body.appendChild(box);

  var shown = [], at = 0;
  function render() {
    var q = input.value.trim().toLowerCase();
    shown = PAGES.filter(function (p) { return p[0].toLowerCase().indexOf(q) >= 0; });
    at = Math.min(at, Math.max(0, shown.length - 1));
    list.textContent = '';
    shown.forEach(function (p, i) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = p[1];
      a.textContent = p[0];
      if (i === at) a.className = 'on';
      a.addEventListener('click', function () { box.close(); });
      li.appendChild(a);
      list.appendChild(li);
    });
    if (!shown.length) list.innerHTML = '<li class="none">no match</li>';
  }
  function show() {
    if (box.open) return;
    input.value = '';
    at = 0;
    render();
    box.showModal();
    input.focus();
  }

  open.addEventListener('click', show);
  input.addEventListener('input', function () { at = 0; render(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      at = (at + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % (shown.length || 1);
      render();
    } else if (e.key === 'Enter' && shown[at]) {
      e.preventDefault();
      box.close();
      window.location.href = shown[at][1];
    }
  });
  // A click on the backdrop lands on the dialog itself
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) {
      e.preventDefault();
      show();
    }
  });
})();

/* ---------- Top navigation, shared by every page ---------- */
(function () {
  var here = window.location.pathname.replace(/\.html$/, '');
  var nav = document.createElement('nav');
  nav.className = 'topnav';
  nav.setAttribute('aria-label', 'Main');
  [['Home', '/'], ['Experience', '/experience'], ['Projects', '/projects/'], ['Contact', '/#contact']].forEach(function (l) {
    var a = document.createElement('a');
    a.href = l[1];
    a.textContent = l[0];
    var current = l[1] === '/' ? here === '/' || here === '/index' : l[1].charAt(1) !== '#' && here.indexOf(l[1].replace(/\/$/, '')) === 0;
    if (current) a.setAttribute('aria-current', 'page');
    nav.appendChild(a);
  });
  var cv = document.createElement('a');
  // No PDF on the site yet, so this asks for one by email
  cv.href = 'mailto:Ayushs.developer@gmail.com?subject=Resume%20request';
  cv.className = 'resume';
  cv.textContent = 'Resume';
  nav.appendChild(cv);
  document.body.insertBefore(nav, document.body.firstChild);
})();

/* ---------- Ambient light: a faint glow that eases toward the pointer ---------- */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover)').matches) return;
  var root = document.documentElement;
  var tx = window.innerWidth / 2, ty = window.innerHeight * 0.3, x = tx, y = ty, running = false;
  function step() {
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    root.style.setProperty('--px', x.toFixed(1) + 'px');
    root.style.setProperty('--py', y.toFixed(1) + 'px');
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) requestAnimationFrame(step);
    else running = false;
  }
  window.addEventListener('pointermove', function (e) {
    tx = e.clientX; ty = e.clientY;
    document.body.classList.add('has-pointer');
    if (!running) { running = true; requestAnimationFrame(step); }
  }, { passive: true });
  document.addEventListener('pointerleave', function () { document.body.classList.remove('has-pointer'); });
})();

/* ---------- Twinkling points of light in the background ---------- */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var wrap = document.createElement('div');
  wrap.className = 'ambient';
  wrap.setAttribute('aria-hidden', 'true');
  var N = window.innerWidth < 700 ? 18 : 36;
  function place(d) {
    d.style.left = (Math.random() * 100).toFixed(1) + '%';
    d.style.top = (Math.random() * 100).toFixed(1) + '%';
    d.style.animationDuration = (3 + Math.random() * 5).toFixed(1) + 's';
  }
  for (var i = 0; i < N; i++) {
    var d = document.createElement('span');
    d.className = 'twinkle' + (Math.random() < 0.25 ? ' warm' : '');
    place(d);
    d.style.animationDelay = (-Math.random() * 8).toFixed(1) + 's';
    d.addEventListener('animationiteration', function (e) { place(e.target); });
    wrap.appendChild(d);
  }
  document.body.insertBefore(wrap, document.body.firstChild);
})();
