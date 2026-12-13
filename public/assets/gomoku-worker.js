/* Runs the Python player from the Gomoku-AI repo with Pyodide, off the main thread. */
var PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
// Pinned to one commit, so the page only ever runs code that has been looked at
var CODE = 'https://raw.githubusercontent.com/ayushs-dev/Gomoku-AI/caa191a4a6dc12039156a67e7d837f0de7ad4f69/code/';
var FILES = ['gomoku.py', 'helper_functions.py', 'policies/submission.py', 'policies/submission_improved.py'];

var GLUE = [
  'import random',
  'import gomoku as gm',
  'from policies.submission import Submission',
  'from policies.submission_improved import SubmissionImproved',
  'state = None',
  'player = None',
  'def new_game(version):',
  '    global state, player',
  '    state = gm.GomokuState.blank(15, 5)',
  '    player = (Submission if version == "original" else SubmissionImproved)(15, 5)',
  'def status():',
  '    if not state.is_game_over(): return "playing"',
  '    score = state.current_score()',
  '    return "you" if score > 0 else "ai" if score < 0 else "draw"',
  'def human(r, c):',
  '    global state',
  '    state = state.perform((r, c))',
  '    return status()',
  'def reply():',
  '    global state',
  '    actions = state.valid_actions()',
  '    try:',
  '        move = player(state.copy())',
  '    except Exception:',
  '        move = None',
  '    if move not in actions:',
  '        move = random.choice(actions)',
  '    state = state.perform(move)',
  '    return [int(move[0]), int(move[1]), status()]'
].join('\n');

importScripts(PYODIDE + 'pyodide.js');

var ready = (async function () {
  var py = await loadPyodide({ indexURL: PYODIDE });
  await py.loadPackage('numpy');
  py.FS.mkdirTree('/app/policies');
  // The repo's own __init__ pulls in the minimax opponent, which this page does not need
  py.FS.writeFile('/app/policies/__init__.py', '');
  for (var i = 0; i < FILES.length; i++) {
    var r = await fetch(CODE + FILES[i]);
    if (!r.ok) throw new Error('could not fetch ' + FILES[i]);
    py.FS.writeFile('/app/' + FILES[i], await r.text());
  }
  py.runPython('import sys\nsys.path.insert(0, "/app")');
  py.runPython(GLUE);
  return py;
})();

function call(py, code) {
  var v = py.runPython(code);
  if (v && v.toJs) { var js = v.toJs(); v.destroy(); return js; }
  return v;
}

onmessage = async function (e) {
  var m = e.data;
  try {
    var py = await ready;
    if (m.type === 'new') {
      call(py, 'new_game(' + JSON.stringify(m.version) + ')');
      postMessage({ type: 'ready', game: m.game });
      return;
    }
    var after = call(py, 'human(' + (m.r | 0) + ',' + (m.c | 0) + ')');
    if (after !== 'playing') { postMessage({ type: 'over', status: after, game: m.game }); return; }
    var t = performance.now();
    var move = call(py, 'reply()');
    postMessage({ type: 'move', r: move[0], c: move[1], status: move[2], secs: (performance.now() - t) / 1000, game: m.game });
  } catch (err) {
    postMessage({ type: 'error', message: String(err.message || err), game: m.game });
  }
};
