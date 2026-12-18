/* Live demo for the Repo Analyzer page. Calls GitHub's public API straight from the browser. */
(function () {
  var form = document.getElementById('lookup');
  var input = document.getElementById('lookup-repo');
  var note = document.getElementById('lookup-note');
  var out = document.getElementById('lookup-out');
  var COLORS = ['#d9825b', '#7fb08a', '#8fa6c4', '#c98a8a', '#868f98'];

  function api(path) {
    return fetch('https://api.github.com/repos/' + path).then(function (r) {
      if (r.status === 404) throw new Error('No public repo with that name.');
      if (r.status === 403 || r.status === 429) throw new Error('GitHub’s hourly limit for your address is used up. Try again later.');
      if (!r.ok) throw new Error('GitHub returned an error (' + r.status + ').');
      return r.status === 204 ? [] : r.json();
    });
  }

  // All text goes in through textContent: repo data is written by strangers
  function el(tag, text, cls) {
    var n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }

  function show(repo, langs, people) {
    out.textContent = '';
    var stats = el('dl', undefined, 'stats');
    [['stars', repo.stargazers_count], ['forks', repo.forks_count], ['open issues + PRs', repo.open_issues_count], ['watchers', repo.subscribers_count]].forEach(function (s) {
      var box = el('div');
      box.appendChild(el('dt', s[0]));
      box.appendChild(el('dd', Number(s[1]).toLocaleString('en-US')));
      stats.appendChild(box);
    });
    out.appendChild(stats);

    var total = Object.keys(langs).reduce(function (t, k) { return t + langs[k]; }, 0);
    if (total) {
      var bar = el('div', undefined, 'langs');
      var names = [];
      Object.keys(langs).slice(0, 5).forEach(function (k, i) {
        var part = el('span');
        part.style.width = (langs[k] / total * 100) + '%';
        part.style.background = COLORS[i];
        bar.appendChild(part);
        names.push(k + ' ' + Math.round(langs[k] / total * 100) + '%');
      });
      out.appendChild(bar);
      out.appendChild(el('p', names.join(' · '), 'body'));
    }
    if (people.length) {
      out.appendChild(el('p', 'Top contributors: ' + people.map(function (p) { return p.login + ' (' + p.contributions + ')'; }).join(', '), 'body'));
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = input.value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
    if (!/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(name)) {
      note.textContent = 'Type it as owner/repo, like facebook/react.';
      return;
    }
    note.textContent = 'Looking up ' + name + '…';
    out.textContent = '';
    Promise.all([api(name), api(name + '/languages'), api(name + '/contributors?per_page=5')])
      .then(function (r) { note.textContent = ''; show(r[0], r[1], r[2]); })
      .catch(function (err) { note.textContent = err.message; });
  });
})();
