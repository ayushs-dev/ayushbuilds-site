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
    ['Home', '/'], ['Experience', '/experience'], ['All projects', '/projects/'], ['AAQR rover', '/projects/aaqr'], ['NetSentinel', '/projects/log-anomaly-detector'],
    ['Repo Analyzer', '/projects/repo-analyzer'], ['MoodSick', '/projects/moodsick'],
    ['Gomoku AI', '/projects/gomoku-ai'], ['How this site runs', '/meta'], ['Request resume', 'mailto:Ayushs.developer@gmail.com?subject=Resume%20request'], ['GitHub', 'https://github.com/ayushs-dev'],
    ['LinkedIn', 'https://www.linkedin.com/in/ayush-saxena-18b159b2/'],
    ['Book a chat', 'https://calendly.com/ayushsaxenalp/30min'], ['Email me', 'mailto:Ayushs.developer@gmail.com']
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
      var pick = shown[at][1];
      if (pick.indexOf('mailto:') === 0) { var l = document.createElement('a'); l.href = pick; document.body.appendChild(l); l.click(); l.remove(); }
      else window.location.href = pick;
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

/* ---------- Faint embers: a few large soft glows rising slowly from the bottom ---------- */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cv = document.createElement('canvas');
  cv.className = 'embers';
  cv.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(cv, document.body.firstChild);
  var ctx = cv.getContext('2d'), W, H, ps = [], MAX = window.innerWidth < 700 ? 5 : 9;
  function rgb() {
    var v = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
    return v ? v.replace(/\s/g, '') : '217,130,91';
  }
  function size() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; }
  function spawn(first) {
    ps.push({
      x: Math.random() * W,
      y: first ? Math.random() * H : H + 120,
      r: 110 + Math.random() * 130,
      vy: 0.12 + Math.random() * 0.18,
      vx: (Math.random() - 0.5) * 0.12,
      a: 0.035 + Math.random() * 0.03,
      t: 0,
      life: 900 + Math.random() * 700
    });
  }
  size();
  window.addEventListener('resize', size);
  for (var i = 0; i < MAX; i++) spawn(true);
  function frame() {
    ctx.clearRect(0, 0, W, H);
    var c = rgb();
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.t++; p.y -= p.vy; p.x += p.vx + Math.sin(p.t / 140) * 0.1;
      var k = p.t / p.life, fade = Math.sin(Math.min(k, 1) * Math.PI);
      if (k >= 1 || p.y < -p.r) { ps.splice(i, 1); spawn(false); continue; }
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, 'rgba(' + c + ',' + (p.a * fade).toFixed(4) + ')');
      g.addColorStop(1, 'rgba(' + c + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    requestAnimationFrame(frame);
  }
  frame();
})();

/* ---------- Contact: pick a mail service; resume requests get a short form ---------- */
(function () {
  if (!window.HTMLDialogElement) return; // plain mailto links keep working
  var TO = 'Ayushs.developer@gmail.com';
  // Formspree emails each request; leave empty to fall back to the visitor's mail service.
  var FORM_ENDPOINT = 'https://formspree.io/f/mkjbqlnp';
  var enc = encodeURIComponent;

  function dialog(label, html) {
    var d = document.createElement('dialog');
    d.className = 'contact-box';
    d.setAttribute('aria-label', label);
    d.innerHTML = '<button type="button" class="x" aria-label="Close">×</button>' + html;
    d.querySelector('.x').addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d);
    d.showModal();
    return d;
  }

  function choose(subject, body) {
    var q = 'su=' + enc(subject) + (body ? '&body=' + enc(body) : '');
    var opts = [
      ['Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(TO) + '&' + q, true],
      ['Outlook', 'https://outlook.live.com/mail/0/deeplink/compose?to=' + enc(TO) + '&subject=' + enc(subject) + (body ? '&body=' + enc(body) : ''), true],
      ['Apple Mail or default app', 'mailto:' + TO + '?subject=' + enc(subject) + (body ? '&body=' + enc(body) : ''), false]
    ];
    var d = dialog('Choose how to email', '<h2>Open with</h2><div class="opts"></div>');
    var wrap = d.querySelector('.opts');
    opts.forEach(function (o) {
      var a = document.createElement('a');
      a.className = 'link-btn secondary';
      a.textContent = o[0];
      a.href = o[1];
      a.dataset.direct = '1';
      if (o[2]) { a.target = '_blank'; a.rel = 'noopener'; }
      a.addEventListener('click', function () { setTimeout(function () { d.close(); }, 0); });
      wrap.appendChild(a);
    });
    var copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'link-btn secondary';
    copy.textContent = 'Copy address';
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(TO).then(function () { copy.textContent = 'Copied'; }, function () { copy.textContent = TO; });
    });
    wrap.appendChild(copy);
  }

  function resume() {
    var d = dialog('Request my resume',
      '<h2>Request my resume</h2>' +
      '<form>' +
      '<label>Name<input name="name" required autocomplete="name"></label>' +
      '<label>Email<input name="email" type="email" required autocomplete="email"></label>' +
      '<label>What is it for?<textarea name="purpose" rows="3" required></textarea></label>' +
      '<input name="_gotcha" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">' +
      '<p class="fine">Sent through Formspree and used only to reply to your request.</p>' +
      '<button type="submit" class="link-btn primary">' + (FORM_ENDPOINT ? 'Send request' : 'Continue to email') + '</button>' +
      '<p class="fine" role="status"></p>' +
      '</form>');
    var form = d.querySelector('form'), note = form.querySelector('[role="status"]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(form);
      var subject = 'Resume request from ' + f.get('name');
      var body = 'Name: ' + f.get('name') + '\nEmail: ' + f.get('email') + '\nPurpose: ' + f.get('purpose');
      if (!FORM_ENDPOINT) { d.close(); choose(subject, body); return; }
      f.append('_subject', subject);
      note.textContent = 'Sending…';
      fetch(FORM_ENDPOINT, { method: 'POST', body: f, headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          form.innerHTML = '<p>Thanks. Your request is sent and I will reply by email.</p>';
        })
        .catch(function () { note.textContent = 'That did not send. Please email ' + TO + ' instead.'; });
    });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || a.dataset.direct) return;
    e.preventDefault();
    if (/Resume/.test(a.getAttribute('href'))) resume();
    else choose('Hello from ayushbuilds.dev');
  });
})();
