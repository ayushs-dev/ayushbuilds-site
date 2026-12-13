/* Board for playing against the Python AI. The thinking happens in gomoku-worker.js. */
(function () {
  var board = document.getElementById('board');
  var note = document.getElementById('game-note');
  var start = document.getElementById('game-start');
  var version = document.getElementById('game-version');
  var worker = null, game = 0, turn = false, cells = [], last = null;

  for (var i = 0; i < 225; i++) {
    var b = document.createElement('button');
    b.type = 'button';
    b.disabled = true;
    b.setAttribute('aria-label', 'row ' + (Math.floor(i / 15) + 1) + ', column ' + (i % 15 + 1) + ', empty');
    b.addEventListener('click', play.bind(null, i));
    board.appendChild(b);
    cells.push(b);
  }

  function place(i, who) {
    if (last) last.classList.remove('last');
    last = cells[i];
    last.classList.add(who, 'last');
    last.disabled = true;
    last.setAttribute('aria-label', last.getAttribute('aria-label').replace('empty', who === 'you' ? 'your stone' : 'AI stone'));
  }

  function lock(on) {
    turn = !on;
    cells.forEach(function (c) { c.disabled = on || c.classList.contains('you') || c.classList.contains('ai'); });
  }

  function play(i) {
    if (!turn) return;
    place(i, 'you');
    lock(true);
    note.textContent = 'The AI is thinking…';
    worker.postMessage({ type: 'play', r: Math.floor(i / 15), c: i % 15, game: game });
  }

  function end(status) {
    lock(true);
    note.textContent = status === 'you' ? 'You win.' : status === 'ai' ? 'The AI wins.' : 'Draw.';
  }

  function fail() {
    lock(true);
    note.textContent = 'Could not run Python in this browser. Check your connection and try again.';
    if (worker) worker.terminate();
    worker = null;
  }

  function receive(e) {
    var m = e.data;
    if (m.game !== game) return;
    if (m.type === 'error') return fail();
    if (m.type === 'ready') {
      note.textContent = 'Your move. You are white; get five in a row.';
      lock(false);
    } else if (m.type === 'over') {
      end(m.status);
    } else if (m.type === 'move') {
      place(m.r * 15 + m.c, 'ai');
      if (m.status !== 'playing') return end(m.status);
      note.textContent = 'Your move. The AI took ' + m.secs.toFixed(1) + ' s.';
      lock(false);
    }
  }

  start.addEventListener('click', function () {
    game++;
    last = null;
    cells.forEach(function (c) {
      c.classList.remove('you', 'ai', 'last');
      c.setAttribute('aria-label', c.getAttribute('aria-label').replace(/(your|AI) stone/, 'empty'));
    });
    lock(true);
    // A game abandoned mid-think would keep the worker busy, so start a fresh one then
    if (worker && note.textContent === 'The AI is thinking…') { worker.terminate(); worker = null; }
    note.textContent = worker ? 'Setting up…' : 'Loading Python in your browser. The first time takes a while…';
    if (!worker) {
      worker = new Worker('/assets/gomoku-worker.js');
      worker.onmessage = receive;
      worker.onerror = fail;
    }
    worker.postMessage({ type: 'new', version: version.value, game: game });
    start.textContent = 'New game';
  });
})();
