/* Live status badge and playground for the NetSentinel project page. */
(function () {
  var API = 'https://logs-api.ayushbuilds.dev';
  var MAX_LINES = 500, MAX_LENGTH = 2000;
  var SAMPLES = {
    novel: [
      'EXT4-fs error (device sda1): unable to read inode block',
      'Out of memory: Killed process 4121 (python3) total-vm:812344kB',
      'mmc0: timeout waiting for hardware interrupt',
      'segfault at 0 ip 0000007f8a error 4 in libc.so.6',
      'watchdog: BUG: soft lockup - CPU#2 stuck for 22s'
    ],
    ssh: [
      'Failed password for invalid user admin from 203.0.113.4 port 54321 ssh2',
      'Failed password for invalid user root from 203.0.113.4 port 54322 ssh2',
      'Failed password for invalid user test from 203.0.113.4 port 54323 ssh2',
      'Connection closed by authenticating user root 203.0.113.4 port 54324 [preauth]',
      'Failed password for invalid user ubuntu from 203.0.113.4 port 54325 ssh2'
    ]
  };

  function el(id) { return document.getElementById(id); }
  var badge = el('ns-badge'), refresh = el('ns-refresh'), form = el('ns-play');
  var input = el('ns-input'), result = el('ns-result'), list = el('ns-lines');
  var submit = form.querySelector('[type="submit"]');

  function request(path, options) {
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 10000);
    options = options || {};
    options.signal = stop.signal;
    return fetch(API + path, options).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    }).finally(function () { clearTimeout(timer); });
  }

  function show(state, text) {
    badge.dataset.state = state;
    badge.textContent = text;
  }

  function checkStatus() {
    refresh.disabled = true;
    show('checking', 'Checking the Pi…');
    request('/live-status').then(function (d) {
      var bad = d.status === 'ANOMALY';
      show(bad ? 'anomaly' : 'normal', 'Pi 5, last 5 minutes: ' + (bad ? 'anomaly' : 'normal') +
        ' · score ' + d.score + ' · ' + d.unknown_count + ' unseen of ' + d.total_logs);
    }).catch(function () {
      show('offline', 'The Pi is not reachable right now.');
    }).finally(function () { refresh.disabled = false; });
  }

  function fill(name) {
    input.value = SAMPLES[name].join('\n');
    result.textContent = '';
    list.textContent = '';
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    list.textContent = '';
    var logs = input.value.split('\n').filter(function (l) { return l.trim(); });
    if (!logs.length) { result.textContent = 'Add at least one line.'; return; }
    if (logs.length > MAX_LINES || logs.some(function (l) { return l.length > MAX_LENGTH; })) {
      result.textContent = 'Limit: ' + MAX_LINES + ' lines of ' + MAX_LENGTH + ' characters.';
      return;
    }
    submit.disabled = true;
    result.textContent = 'Analyzing…';
    request('/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ logs: logs })
    }).then(function (d) {
      result.textContent = (d.status === 'ANOMALY' ? 'Anomaly' : 'Normal') +
        ' · score ' + d.score + ' · ' + d.unknown_count + ' unseen of ' + d.total_logs;
      d.details.forEach(function (line) {
        var item = document.createElement('li');
        if (line.is_unknown) item.className = 'unseen';
        item.textContent = (line.is_unknown ? 'never seen: ' + line.log : 'matches: ' + line.template);
        list.appendChild(item);
      });
    }).catch(function () {
      result.textContent = 'Could not reach the Pi. Try again later.';
    }).finally(function () { submit.disabled = false; });
  });

  form.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () { fill(b.dataset.sample); });
  });
  refresh.addEventListener('click', checkStatus);
  fill('novel');
  checkStatus();
})();
