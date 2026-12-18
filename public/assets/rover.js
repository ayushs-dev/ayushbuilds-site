import {
  WebGLRenderer, Scene, Fog, PerspectiveCamera, HemisphereLight, DirectionalLight,
  GridHelper, Mesh, Group, Vector3, Vector2, Raycaster,
  CylinderGeometry, RingGeometry, TorusGeometry, OctahedronGeometry, SphereGeometry,
  BoxGeometry, CircleGeometry, BufferGeometry, BufferAttribute,
  Line, LineDashedMaterial, MeshStandardMaterial, MeshBasicMaterial,
  Points, PointsMaterial, AdditiveBlending, DoubleSide
} from './vendor/three-lite.min.js';

/* A simulated navigation view of the AAQR rover: it plans a path around obstacles,
   maps the room with a lidar sweep and pauses 5 seconds at each project waypoint.
   Visitors can drop obstacles to make it replan, or send it to any open spot. */

var stage = document.getElementById('stage');
var canvas = document.getElementById('rover-canvas');
var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

var AMBER = (function () { var v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : 0xd9825b; })(), SAGE = 0x7fb08a, STEEL = 0x8fa6c4, ROSE = 0xc98a8a, WALL = 0x3a434c;
var SAMPLE_S = 5;
var NODES = [
  { color: AMBER, pos: new Vector3(-3.4, 0, -1.2) },
  { color: SAGE, pos: new Vector3(3.2, 0, -2.0) },
  { color: STEEL, pos: new Vector3(0.3, 0, 2.9) },
  { color: ROSE, pos: new Vector3(-3.9, 0, 2.9) }
];

// Room walls and obstacles on the floor plane: centre x, centre z, width, depth
var BOXES = [
  [0, -4.3, 11.6, 0.16], [0, 4.3, 11.6, 0.16], [-5.8, 0, 0.16, 8.76], [5.8, 0, 0.16, 8.76],
  [-0.2, -1.2, 0.3, 2.6], [-2.8, 1.4, 1.8, 0.3], [2.6, 0.7, 2.0, 0.3], [2.7, 2.8, 0.7, 0.7]
];

/* ---------- A* over a coarse grid, with obstacles inflated by the rover's radius ---------- */
var CELL = 0.25, COLS = 47, ROWS = 35, X0 = -5.75, Z0 = -4.25, CLEAR = 0.55;

function blocked(x, z, pad) {
  return BOXES.some(function (b) {
    return Math.abs(x - b[0]) < b[2] / 2 + pad && Math.abs(z - b[1]) < b[3] / 2 + pad;
  });
}

function clearLine(a, b) {
  var n = Math.ceil(a.distanceTo(b) / 0.1);
  for (var i = 1; i < n; i++) {
    if (blocked(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, CLEAR)) return false;
  }
  return true;
}

function plan(from, to) {
  function cell(v) {
    var c = Math.min(COLS - 1, Math.max(0, Math.round((v.x - X0) / CELL)));
    var r = Math.min(ROWS - 1, Math.max(0, Math.round((v.z - Z0) / CELL)));
    return r * COLS + c;
  }
  function point(i) { return new Vector3(X0 + (i % COLS) * CELL, 0, Z0 + Math.floor(i / COLS) * CELL); }
  var start = cell(from), goal = cell(to), gp = point(goal);
  var open = [start], came = {}, cost = {};
  cost[start] = 0;
  while (open.length) {
    var best = 0, bestF = Infinity;
    for (var k = 0; k < open.length; k++) {
      var f = cost[open[k]] + point(open[k]).distanceTo(gp);
      if (f < bestF) { bestF = f; best = k; }
    }
    var cur = open.splice(best, 1)[0];
    if (cur === goal) break;
    var c = cur % COLS, r = Math.floor(cur / COLS);
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        var nc = c + dc, nr = r + dr;
        if ((!dr && !dc) || nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
        var next = nr * COLS + nc, p = point(next);
        if (next !== goal && blocked(p.x, p.z, CLEAR)) continue;
        var g = cost[cur] + Math.hypot(dc, dr) * CELL;
        if (cost[next] !== undefined && cost[next] <= g) continue;
        cost[next] = g;
        came[next] = cur;
        open.push(next);
      }
    }
  }
  if (goal !== start && came[goal] === undefined) return null;
  var cells = [to.clone()];
  for (var i = came[goal]; i !== undefined && i !== start; i = came[i]) cells.unshift(point(i));
  // Skip intermediate cells that can be reached in a straight line
  var path = [], at = from, n = 0;
  while (n < cells.length) {
    var far = cells.length - 1;
    while (far > n && !clearLine(at, cells[far])) far--;
    at = cells[far];
    path.push(at);
    n = far + 1;
  }
  return path;
}

/* Distance from (x, z) along a unit direction to the nearest box */
function cast(x, z, dx, dz, max) {
  var best = max;
  BOXES.forEach(function (b) {
    var tx1 = (b[0] - b[2] / 2 - x) / dx, tx2 = (b[0] + b[2] / 2 - x) / dx;
    var tz1 = (b[1] - b[3] / 2 - z) / dz, tz2 = (b[1] + b[3] / 2 - z) / dz;
    var near = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
    var far = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
    if (near > 0 && near <= far && near < best) best = near;
  });
  return best;
}
var labels = Array.prototype.slice.call(stage.querySelectorAll('.node-label'));
var subs = labels.map(function (l) { return l.querySelector('.sub'); });
var defaultSub = subs.map(function (s) { return s.textContent; });

function init() {
  var renderer;
  try {
    renderer = new WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (err) {
    stage.classList.add('nogl');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  var scene = new Scene();
  scene.fog = new Fog(0x0d1012, 24, 60);
  var camera = new PerspectiveCamera(38, 1, 0.1, 80);

  scene.add(new HemisphereLight(0xb8c4cc, 0x0a0c0e, 1.1));
  var key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(4, 8, 5);
  scene.add(key);
  var rim = new DirectionalLight(AMBER, 0.4);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  var grid = new GridHelper(30, 60, 0x2a3138, 0x1a1f24);
  [].concat(grid.material).forEach(function (m) { m.transparent = true; m.opacity = 0.55; });
  scene.add(grid);

  function glowMat(color, opacity) {
    return new MeshBasicMaterial({
      color: color, transparent: true, opacity: opacity, side: DoubleSide,
      blending: AdditiveBlending, depthWrite: false
    });
  }

  /* ---------- waypoint pads ---------- */
  var hitMeshes = [];
  var pads = NODES.map(function (n, i) {
    var g = new Group();
    g.position.copy(n.pos);

    var ring = new Mesh(new RingGeometry(0.5, 0.56, 48), glowMat(n.color, 0.8));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;

    var pulse = new Mesh(new RingGeometry(0.62, 0.65, 48), glowMat(n.color, 0));
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.y = 0.04;

    var dot = new Mesh(new CircleGeometry(0.1, 20), glowMat(n.color, 0.9));
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.04;

    // Invisible, generous click target
    var hit = new Mesh(
      new CylinderGeometry(0.8, 0.8, 0.6, 12),
      new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.3;
    hit.userData.index = i;
    hitMeshes.push(hit);

    g.add(ring, pulse, dot, hit);
    scene.add(g);
    return { ring: ring, pulse: pulse, glow: 0 };
  });

  /* ---------- obstacles ---------- */
  var wallMat = new MeshStandardMaterial({ color: WALL, metalness: 0.1, roughness: 0.9, transparent: true, opacity: 0.55 });
  BOXES.forEach(function (b) {
    var m = new Mesh(new BoxGeometry(b[2], 0.3, b[3]), wallMat);
    m.position.set(b[0], 0.15, b[1]);
    scene.add(m);
  });

  /* ---------- lidar sweep, the map it builds and the planned path ---------- */
  var RAYS = 72, RANGE = 4.5, MAP_MAX = 2400;
  var rayPos = new Float32Array(RAYS * 3 * 3);
  var rayGeo = new BufferGeometry();
  rayGeo.setAttribute('position', new BufferAttribute(rayPos, 3));
  var rays = new Line(rayGeo, new LineDashedMaterial({ color: AMBER, dashSize: 10, gapSize: 0, transparent: true, opacity: 0.1 }));
  rays.frustumCulled = false;
  scene.add(rays);

  var mapPos = new Float32Array(MAP_MAX * 3);
  var mapGeo = new BufferGeometry();
  mapGeo.setAttribute('position', new BufferAttribute(mapPos, 3));
  mapGeo.setDrawRange(0, 0);
  var cloud = new Points(mapGeo, new PointsMaterial({ color: 0xc9d2d8, size: 0.07 }));
  cloud.frustumCulled = false;
  scene.add(cloud);
  var mapped = {}, mapCount = 0, sweep = 0;

  function scan(x, z) {
    sweep += 0.013;
    for (var i = 0; i < RAYS; i++) {
      var a = sweep + i / RAYS * Math.PI * 2;
      var dx = Math.cos(a), dz = Math.sin(a);
      var d = cast(x, z, dx, dz, RANGE);
      var hx = x + dx * d, hz = z + dz * d;
      rayPos.set([x, 0.2, z, hx, 0.2, hz, x, 0.2, z], i * 9);
      var key = Math.round(hx * 9) + ':' + Math.round(hz * 9);
      if (d < RANGE && !mapped[key] && mapCount < MAP_MAX) {
        mapped[key] = true;
        mapPos.set([hx, 0.32, hz], mapCount * 3);
        mapCount++;
      }
    }
    rayGeo.attributes.position.needsUpdate = true;
    mapGeo.attributes.position.needsUpdate = true;
    mapGeo.setDrawRange(0, mapCount);
  }

  var pathLine = new Line(new BufferGeometry(), new LineDashedMaterial({ color: AMBER, dashSize: 0.2, gapSize: 0.12 }));
  pathLine.frustumCulled = false;
  scene.add(pathLine);
  var path = [];

  function drawPath() {
    var pts = [st.pos].concat(path).map(function (p) { return new Vector3(p.x, 0.06, p.z); });
    pathLine.geometry.dispose();
    pathLine.geometry = new BufferGeometry().setFromPoints(pts);
    pathLine.computeLineDistances();
  }

  /* ---------- the rover ---------- */
  var rover = new Group();
  var body = new Mesh(
    new CylinderGeometry(0.55, 0.58, 0.2, 32),
    new MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.6, roughness: 0.4 })
  );
  body.position.y = 0.16;
  var topRing = new Mesh(new TorusGeometry(0.42, 0.025, 8, 48), glowMat(AMBER, 0.95));
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.27;
  var bumper = new Mesh(
    new TorusGeometry(0.58, 0.04, 8, 24, Math.PI),
    new MeshStandardMaterial({ color: 0x2a2c33, metalness: 0.4, roughness: 0.5 })
  );
  bumper.rotation.x = Math.PI / 2;
  bumper.rotation.z = Math.PI;   // arc faces +Z, the rover's front
  bumper.position.y = 0.16;
  var puck = new Mesh(
    new CylinderGeometry(0.12, 0.12, 0.1, 20),
    new MeshStandardMaterial({ color: 0x2a2c33, metalness: 0.5, roughness: 0.4 })
  );
  puck.position.set(0, 0.32, -0.12);
  var lidar = new Mesh(new BoxGeometry(0.22, 0.03, 0.06), glowMat(AMBER, 0.95));
  lidar.position.set(0, 0.39, -0.12);
  var mast = new Mesh(
    new CylinderGeometry(0.015, 0.015, 0.4, 8),
    new MeshStandardMaterial({ color: 0x2a2c33 })
  );
  mast.position.set(0, 0.46, 0.3);
  var led = new Mesh(new SphereGeometry(0.04, 10, 10), glowMat(SAGE, 1));
  led.position.set(0, 0.68, 0.3);
  var under = new Mesh(new RingGeometry(0.62, 0.65, 40), glowMat(AMBER, 0.3));
  under.rotation.x = -Math.PI / 2;
  under.position.y = 0.04;
  var shadow = new Mesh(new CircleGeometry(0.75, 28), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  rover.add(body, topRing, bumper, puck, lidar, mast, led, under, shadow);
  rover.scale.setScalar(0.85);
  scene.add(rover);

  /* ---------- rover state machine ---------- */
  var st = {
    pos: new Vector3(0.4, 0, 0.8), heading: 0, target: 0, custom: null, state: 'drive', timer: 0
  };
  var hovered = -1;
  var pointer = new Vector2(0, 0);
  var look = new Vector3(0, 0, 0.3);
  var tmp = new Vector3();

  function wrap(a) {
    return ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  }

  function sendRover(i) {
    if (st.target === i && !st.custom && st.timer < SAMPLE_S && (st.state === 'drive' || st.state === 'sample')) return;
    st.target = i;
    st.custom = null;
    goalMark.visible = false;
    st.state = 'drive';
    path = plan(st.pos, NODES[i].pos) || [];
  }

  function goalPos() { return st.custom || NODES[st.target].pos; }

  /* ---------- visitor controls ---------- */
  var OB = 0.7, OB_MAX = 8;
  var added = [];
  var obMat = new MeshStandardMaterial({ color: AMBER, metalness: 0.1, roughness: 0.8, transparent: true, opacity: 0.6 });
  var goalMark = new Mesh(new RingGeometry(0.22, 0.28, 32), glowMat(AMBER, 0.95));
  goalMark.rotation.x = -Math.PI / 2;
  goalMark.visible = false;
  scene.add(goalMark);

  var mode = 'block';
  var bar = document.createElement('div');
  bar.className = 'tools';
  var note = document.createElement('p');
  note.className = 'tool-note';
  note.setAttribute('role', 'status');

  function button(text, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', onClick);
    bar.appendChild(b);
    return b;
  }
  function say(text) {
    note.textContent = text;
    clearTimeout(say.timer);
    say.timer = setTimeout(function () { note.textContent = ''; }, 2500);
  }
  function setMode(m) {
    mode = m;
    blockBtn.setAttribute('aria-pressed', m === 'block');
    sendBtn.setAttribute('aria-pressed', m === 'send');
  }
  var blockBtn = button('add obstacle', function () { setMode('block'); });
  var sendBtn = button('send rover', function () { setMode('send'); });
  button('reset', function () {
    while (added.length) removeObstacle(0);
    mapped = {}; mapCount = 0;
    replan();
  });
  setMode('block');
  if (!reduce) { stage.appendChild(bar); stage.appendChild(note); }

  function replan() {
    if (st.state === 'drive') path = plan(st.pos, goalPos()) || [];
  }

  function removeObstacle(i) {
    var o = added.splice(i, 1)[0];
    BOXES.splice(BOXES.indexOf(o.box), 1);
    scene.remove(o.mesh);
    o.mesh.geometry.dispose();
  }

  function near(p, x, z, r) { return Math.abs(p.x - x) < r && Math.abs(p.z - z) < r; }

  function toggleObstacle(x, z) {
    for (var i = 0; i < added.length; i++) {
      if (near(added[i].mesh.position, x, z, OB / 2 + 0.1)) {
        removeObstacle(i);
        mapped = {}; mapCount = 0;   // drop the stale outline
        replan();
        return;
      }
    }
    if (near(st.pos, x, z, OB / 2 + CLEAR + 0.1)) return say('too close to the rover');
    var taken = NODES.some(function (n) { return near(n.pos, x, z, OB / 2 + CLEAR + 0.1); });
    if (taken || (st.custom && near(st.custom, x, z, OB / 2 + CLEAR + 0.1))) return say('too close to a goal');

    var box = [x, z, OB, OB];
    BOXES.push(box);
    var stuck = NODES.map(function (n) { return n.pos; }).concat(st.custom || [])
      .some(function (p) { return !plan(st.pos, p); });
    if (stuck) { BOXES.pop(); return say('that would wall off a goal'); }

    var mesh = new Mesh(new BoxGeometry(OB, 0.3, OB), obMat);
    mesh.position.set(x, 0.15, z);
    scene.add(mesh);
    added.push({ box: box, mesh: mesh });
    if (added.length > OB_MAX) removeObstacle(0);
    replan();
  }

  function sendTo(x, z) {
    var p = new Vector3(x, 0, z);
    var route = blocked(x, z, CLEAR) ? null : plan(st.pos, p);
    if (!route) return say('the rover cannot reach that spot');
    st.custom = p;
    st.state = 'drive';
    path = route;
    goalMark.position.set(x, 0.05, z);
    goalMark.visible = true;
  }

  function step(dt, t) {
    if (st.state === 'drive') {
      var target = path[0] || goalPos();
      tmp.set(target.x - st.pos.x, 0, target.z - st.pos.z);
      var dist = tmp.length();
      var diff = wrap(Math.atan2(tmp.x, tmp.z) - st.heading);
      st.heading += diff * Math.min(1, dt * 7);
      var turn = Math.max(0.1, 1 - Math.abs(diff) / 0.9);
      var d = Math.min(1.7 * turn * dt, dist);
      if (dist > 0.0001) st.pos.addScaledVector(tmp.normalize(), d);
      if (dist - d < 0.06) {
        path.shift();
        if (!path.length) { st.state = 'sample'; st.timer = 0; }
      }
    } else {
      st.timer += dt;
      if (st.timer >= SAMPLE_S) {
        // Each full tour starts a fresh map
        if (!st.custom && st.target === NODES.length - 1) { mapped = {}; mapCount = 0; }
        // After a visitor's detour, resume the tour where it left off
        sendRover(st.custom ? st.target : (st.target + 1) % NODES.length);
      }
    }

    rover.position.copy(st.pos);
    rover.rotation.y = st.heading;
    lidar.rotation.y = t * 7;
    led.material.opacity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5));
    under.material.opacity = 0.22 + 0.12 * Math.sin(t * 3);
    scan(st.pos.x, st.pos.z);
    drawPath();

    // pads
    pads.forEach(function (p, i) {
      var active = !st.custom && st.target === i;
      var goal = (hovered === i ? 1 : 0) + (active ? 0.6 : 0);
      p.glow += (goal - p.glow) * Math.min(1, dt * 6);
      p.ring.material.opacity = 0.45 + 0.5 * Math.min(1, p.glow);
      var sampling = active && st.state === 'sample';
      p.pulse.material.opacity = sampling ? 0.8 * (1 - ((st.timer * 0.9) % 1)) : 0;
      var s = 1 + (sampling ? (st.timer * 0.9) % 1 : 0) * 0.9;
      p.pulse.scale.set(s, s, 1);
    });
  }

  /* ---------- camera ---------- */
  var size = { w: 1, h: 1 };
  function frameCamera(dt, instant) {
    var asp = size.w / size.h;
    // Pull back on narrow screens so the whole room stays in frame
    var k = Math.max(1, 6.3 / (0.344 * asp * 12.6));
    var wantX = pointer.x * 1.2;
    var wantY = 10.6 * k - pointer.y * 0.6;
    var wantZ = 6.8 * k;
    var a = instant ? 1 : Math.min(1, dt * 2);
    camera.position.x += (wantX - camera.position.x) * a;
    camera.position.y += (wantY - camera.position.y) * a;
    camera.position.z += (wantZ - camera.position.z) * a;
    camera.lookAt(look);
  }

  /* ---------- labels follow their pads ---------- */
  var lastText = [];
  function placeLabels() {
    labels.forEach(function (el, i) {
      tmp.copy(NODES[i].pos);
      tmp.y = 0.7;
      tmp.project(camera);
      var half = el.offsetWidth / 2 + 6;
      var x = Math.min(size.w - half, Math.max(half, (tmp.x * 0.5 + 0.5) * size.w));
      var y = (-tmp.y * 0.5 + 0.5) * size.h;
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
      el.style.opacity = tmp.z < 1 ? '1' : '0';

      var text = defaultSub[i];
      var heading = !st.custom && st.target === i;
      if (heading) {
        text = st.state === 'sample'
          ? 'sampling air · ' + Math.max(0, Math.ceil(SAMPLE_S - st.timer)) + 's'
          : 'rover en route';
      }
      if (lastText[i] !== text) { subs[i].textContent = text; lastText[i] = text; }
      el.classList.toggle('active', heading);
    });
  }

  var hud = ['state', 'pose', 'dist', 'map'].map(function (k) { return document.getElementById('hud-' + k); });
  function updateHud() {
    if (!hud[0]) return;
    var left = 0, at = st.pos;
    path.forEach(function (p) { left += at.distanceTo(p); at = p; });
    var deg = Math.round(wrap(st.heading) * 180 / Math.PI);
    hud[0].textContent = st.state === 'sample' ? 'sampling' : 'navigating';
    hud[1].textContent = 'x ' + st.pos.x.toFixed(2) + '  y ' + st.pos.z.toFixed(2) + '  θ ' + deg + '°';
    hud[2].textContent = left.toFixed(1) + ' m';
    hud[3].textContent = mapCount + ' pts';
  }

  /* ---------- sizing ---------- */
  function resize() {
    var r = stage.getBoundingClientRect();
    size.w = Math.max(1, Math.round(r.width));
    size.h = Math.max(1, Math.round(r.height));
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    frameCamera(0, true);
    if (reduce || !running) draw();
  }

  function draw() {
    placeLabels();
    updateHud();
    renderer.render(scene, camera);
  }

  /* ---------- pointer interaction ---------- */
  var ray = new Raycaster();
  function toNdc(e) {
    var r = canvas.getBoundingClientRect();
    return new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function pick(e) {
    ray.setFromCamera(toNdc(e), camera);
    var hit = ray.intersectObjects(hitMeshes, false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  // Where the pointer ray crosses the obstacle mid-height plane, if inside the room
  function floorPoint(e) {
    ray.setFromCamera(toNdc(e), camera);
    var o = ray.ray.origin, d = ray.ray.direction;
    if (d.y >= 0) return null;
    var k = (0.15 - o.y) / d.y;
    var x = o.x + d.x * k, z = o.z + d.z * k;
    return Math.abs(x) < 5.6 && Math.abs(z) < 4.1 ? { x: x, z: z } : null;
  }
  stage.addEventListener('pointermove', function (e) {
    var r = stage.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    hovered = pick(e);
    canvas.style.cursor = hovered >= 0 ? 'pointer' : (!reduce && floorPoint(e) ? 'crosshair' : 'default');
  });
  stage.addEventListener('pointerleave', function () { hovered = -1; pointer.set(0, 0); });
  canvas.addEventListener('click', function (e) {
    var i = pick(e);
    if (i >= 0) { sendRover(i); if (reduce) draw(); return; }
    var p = !reduce && floorPoint(e);
    if (!p) return;
    if (mode === 'block') toggleObstacle(p.x, p.z);
    else sendTo(p.x, p.z);
  });

  /* ---------- run loop, paused when off-screen or hidden ---------- */
  var running = false, raf = 0, last = 0, clock = 0;
  function tick(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    step(dt, clock);
    frameCamera(dt, false);
    draw();
    stage.dataset.state = st.state;
    raf = requestAnimationFrame(tick);
  }
  function setRunning(on) {
    if (on === running || reduce) return;
    running = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(tick); }
    else cancelAnimationFrame(raf);
  }

  path = plan(st.pos, NODES[0].pos) || [];
  new ResizeObserver(resize).observe(stage);
  resize();

  if (reduce) {
    // Static pose: rover parked on the first pad, no animation loop.
    st.pos.copy(NODES[0].pos);
    st.state = 'sample';
    path = [];
    step(0, 0);
    frameCamera(0, true);
    draw();
  } else if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { setRunning(es[0].isIntersecting); }).observe(stage);
  } else {
    setRunning(true);
  }

  stage.classList.add('ready');
}

init();
