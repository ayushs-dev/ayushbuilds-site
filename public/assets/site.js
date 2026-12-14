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

  /* ---------- Background: scrolling code, lit up near the cursor ---------- */
  var canvas = document.getElementById('net');
  var ctx = canvas.getContext('2d');
  var W, H, cols = [];
  var mouse = { x: -9999, y: -9999 };
  var FS = 13, LH = 19, CW = 7.8, GLOW = 220;

  var SNIPPETS = [
    ['FROM python:3.12-slim', 'WORKDIR /app', 'COPY requirements.txt .', 'RUN pip install --no-cache-dir -r requirements.txt', 'COPY . .', 'EXPOSE 8000', 'CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0"]'],
    ['services:', '  db:', '    image: postgres:16', '    healthcheck:', '      test: ["CMD", "pg_isready"]', '  api:', '    build: ./backend', '    depends_on:', '      db:', '        condition: service_healthy'],
    ['#!/usr/bin/env bash', 'set -euo pipefail', '# build, test, ship', 'docker compose build', 'docker compose up -d', 'curl -fsS localhost:8000/health', 'docker compose logs -f api'],
    ['@app.get("/repo/{owner}/{name}")', 'async def repo(owner: str, name: str):', '    cached = await cache.get(owner, name)', '    if cached:', '        return cached', '    data = await github.fetch(owner, name)', '    await cache.set(owner, name, data)', '    return data'],
    ['def navigate(waypoints):', '    for wp in waypoints:', '        nav.go_to_pose(wp)', '        while not nav.is_task_complete():', '            rclpy.spin_once(node)', '        sample = sensor.read()', '        post(sample)'],
    ['on:', '  pull_request:', 'jobs:', '  lint:', '    runs-on: ubuntu-latest', '    steps:', '      - uses: actions/checkout@v4', '      - run: npx html-validate "public/*.html"'],
    ['$ ssh pi@rover.local', '$ systemctl status sensor-node', '$ journalctl -u sensor-node -n 20', '$ ros2 topic echo /aqi', '$ git log --oneline -5', '$ docker ps --format "{{.Names}}"'],
    ['SELECT language, SUM(bytes)', 'FROM repo_languages', 'WHERE fetched_at > now() - interval \'1 hour\'', 'GROUP BY language', 'ORDER BY 2 DESC;']
  ];

  // One neutral ink; comments sit further back.
  function tone(t) {
    return t.trim().charAt(0) === '#' ? [92, 100, 108] : [150, 162, 172];
  }

  function buildColumn(x) {
    var lines = [];
    var n = 3 + Math.floor(Math.random() * 3);
    for (var k = 0; k < n; k++) {
      var sn = SNIPPETS[Math.floor(Math.random() * SNIPPETS.length)];
      for (var l = 0; l < sn.length; l++) lines.push({ t: sn[l], c: tone(sn[l]) });
      lines.push({ t: '', c: [150, 162, 172] });
    }
    return {
      x: x,
      lines: lines,
      off: Math.random() * lines.length * LH,
      speed: 0.12 + Math.random() * 0.35,
      dir: Math.random() < 0.25 ? -1 : 1,
      alpha: 0.04 + Math.random() * 0.04
    };
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FS + 'px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    cols = [];
    var colW = W < 700 ? 300 : 330;
    for (var x = 12; x < W; x += colW) cols.push(buildColumn(x));
  }

  window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; });
  window.addEventListener('resize', function () {
    resize();
    if (reduce) frame();
  });

  function frame() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < cols.length; i++) {
      var col = cols[i];
      var total = col.lines.length * LH;
      if (!reduce) col.off = (col.off + col.speed * col.dir + total) % total;
      var first = Math.floor(col.off / LH);
      var y0 = -(col.off % LH);
      for (var r = 0; y0 + r * LH < H; r++) {
        var ln = col.lines[(first + r) % col.lines.length];
        if (!ln.t) continue;
        var y = y0 + r * LH;
        var near = Math.hypot(col.x + ln.t.length * CW / 2 - mouse.x, y - mouse.y);
        var boost = near < GLOW ? 1 - near / GLOW : 0;
        var a = col.alpha + boost * 0.3;
        ctx.fillStyle = 'rgba(' + ln.c[0] + ',' + ln.c[1] + ',' + ln.c[2] + ',' + a + ')';
        ctx.fillText(ln.t, col.x, y);
      }
    }
    if (!reduce) requestAnimationFrame(frame);
  }

  resize();
  frame();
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
