(function () {
  var sha = document.getElementById('m-sha');
  if (!sha) return;
  fetch('https://api.github.com/repos/ayushs-dev/ayushbuilds-site/commits/main', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (c) {
      sha.textContent = c.sha.slice(0, 7);
      document.getElementById('m-msg').textContent = c.commit.message.split('\n')[0];
      document.getElementById('m-date').textContent = new Date(c.commit.committer.date).toUTCString();
    })
    .catch(function () {
      ['m-sha', 'm-msg', 'm-date'].forEach(function (id) { document.getElementById(id).textContent = 'unavailable'; });
      document.getElementById('m-note').textContent = 'GitHub did not respond (possibly rate limited). Try again later.';
    });
})();
