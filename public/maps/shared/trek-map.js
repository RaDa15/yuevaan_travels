/* Trek map engine, shared by every page in public/maps/.
   A page picks its trek with <html data-trek="druk">. The explorer page uses data-trek="all"
   and reads ?trek=id. Add ?tools=1 to any page to preview a GPX track (staff only). */
(function () {
'use strict';

var CONFIG = {
  library: 'https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js',
  // Both tile sources work without a key. Move to a keyed provider before heavy traffic.
  imagery: {
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    maxzoom: 17, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics'
  },
  terrain: {
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium', maxzoom: 14, attribution: 'Terrain: Mapzen / AWS Terrain Tiles'
  },
  trails: 'Trails and places &copy; OpenStreetMap contributors, routed with BRouter',
  exaggeration: 1,   // keep at 1: MapLibre 5.x misplaces HTML markers on exaggerated terrain
  playSeconds: 45
};
var INK = '#0F172A', IVORY = '#FAF8F5', AZURE = '#0067B1';

/* ================= PAGE ================= */
var svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
var ICON = {
  pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  list: svg('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500"/><path d="M4 4v4.500h4.500"/>'),
  peak: svg('<path d="M3 19L12 5l9 14z"/>'),
  lake: svg('<path d="M12 4s6 6.500 6 10.500a6 6 0 0 1-12 0C6 10.500 12 4 12 4z"/>'),
  temple: svg('<path d="M4 10l8-5 8 5M6 10v9M18 10v9M4 19h16M10 19v-5h4v5"/>'),
  pass: svg('<path d="M3 7c5 0 5 9 9 9s4-9 9-9"/>'),
  view: svg('<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.500"/>'),
  place: svg('<circle cx="12" cy="12" r="4"/>')
};

document.body.insertAdjacentHTML('afterbegin',
  '<div id="map" role="application" aria-label="3D map of the trekking route"></div>' +
  '<aside id="panel" class="card" aria-label="Route details">' +
    '<div class="panel-head">' +
      '<div class="panel-top"><p class="eyebrow" id="kind"></p><button class="icon-btn" id="close" aria-label="Hide route details">' + ICON.close + '</button></div>' +
      '<label class="sr" for="trekPick">Choose a route</label><select id="trekPick" hidden></select>' +
      '<h1 id="title"></h1>' +
      '<p class="where">' + ICON.pin + '<span id="region"></span></p>' +
      '<dl class="stats" id="stats"></dl>' +
      '<div class="tabs" role="tablist" aria-label="Route details">' +
        '<button role="tab" id="t-stages" aria-controls="p-stages" aria-selected="true">Stages</button>' +
        '<button role="tab" id="t-location" aria-controls="p-location" aria-selected="false" tabindex="-1">Location</button>' +
        '<button role="tab" id="t-know" aria-controls="p-know" aria-selected="false" tabindex="-1">Good to know</button>' +
      '</div>' +
    '</div>' +
    '<div class="panel-body" id="body">' +
      '<div role="tabpanel" id="p-stages" aria-labelledby="t-stages"><ol id="stops"></ol></div>' +
      '<div role="tabpanel" id="p-location" aria-labelledby="t-location" hidden>' +
        '<div id="locBig"></div><button class="link" data-away></button>' +
        '<dl class="places" id="places"></dl>' +
        '<div id="sightsWrap"><h2>Landmarks near the trail</h2><ul id="sights"></ul></div>' +
      '</div>' +
      '<div role="tabpanel" id="p-know" aria-labelledby="t-know" hidden>' +
        '<dl class="facts" id="facts"></dl><ul id="notes"></ul><p id="source"></p>' +
      '</div>' +
    '</div>' +
  '</aside>' +
  '<button id="open" class="card" aria-controls="panel">' + ICON.list + '<span id="openName"></span></button>' +
  '<button id="inset" class="card"><div id="locSmall"></div><span data-away-text></span></button>' +
  '<section id="dock" class="card" aria-label="Route playback and elevation profile">' +
    '<div class="dock-row">' +
      '<button id="play" aria-label="Play the route"><svg viewBox="0 0 24 24" aria-hidden="true"><path id="playIcon"/></svg></button>' +
      '<div class="readout"><p id="now"></p><p id="nums"></p></div>' +
      '<button class="toggle" id="follow" aria-pressed="true">Follow</button>' +
    '</div>' +
    '<div id="profile"><svg id="prof" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"></svg><div id="ticks" aria-hidden="true"></div><div id="cursor"></div>' +
      '<input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Position along the route"></div>' +
  '</section>' +
  '<div id="msg" class="card" role="status" hidden></div>');

/* ================= HELPERS ================= */
var RAD = Math.PI / 180;
var $ = function (id) { return document.getElementById(id); };
var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var narrow = function () { return window.innerWidth <= 820; };
var ms = function (n) { return reduceMotion ? 0 : n; };

function hav(a, b) {
  var dLat = (b[1] - a[1]) * RAD, dLon = (b[0] - a[0]) * RAD;
  var s = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.pow(Math.sin(dLon / 2), 2);
  return 6371000 * 2 * Math.asin(Math.sqrt(s));
}
function bearing(a, b) {
  var y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD);
  var x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
function lerpAngle(a, b, t) { var d = ((b - a + 540) % 360) - 180; return (a + d * t + 360) % 360; }
function fmtM(m) { return Math.round(m).toLocaleString('en-US') + ' m'; }
function fmtKm(m) { return (m / 1000).toFixed(1) + ' km'; }
function fmtMin(h) {
  var m = Math.max(5, Math.round(h * 60 / 5) * 5);
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}
function hikeHours(km, up, down) { return km / 4 + up / 450 + down / 1500; }  // walking pace + climb, tuned for altitude
function half(x) { return Math.round(x * 2) / 2; }
function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
function showMsg(text, time) {
  $('msg').textContent = text; $('msg').hidden = false; clearTimeout(showMsg.t);
  if (time) showMsg.t = setTimeout(hideMsg, time);
}
function hideMsg() { $('msg').hidden = true; }

/* Turn a trek definition into everything the UI needs. */
function build(trek) {
  var c = typeof trek.route === 'string' ? trek.route.split(';').map(function (s) { return s.split(',').map(Number); }) : trek.route;
  var cum = [0], up = 0, down = 0, lo = Infinity, hi = -Infinity, climbed = [0], ref = c[0][2];
  c.forEach(function (p, i) {
    if (i) {
      cum.push(cum[i - 1] + hav(c[i - 1], p));
      var dh = p[2] - ref;   // 3 m hysteresis: ignore small elevation noise
      if (dh > 3) { up += dh; ref = p[2]; } else if (dh < -3) { down -= dh; ref = p[2]; }
      climbed.push(up);
    }
    lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]);
  });
  var total = cum[cum.length - 1];
  var m = {trek: trek, c: c, cum: cum, climbed: climbed, total: total, up: up, down: down, lo: lo, hi: hi};
  m.stops = (trek.waypoints || [{km: 0, name: 'Start'}, {km: 999, name: 'Finish'}]).map(function (w) {
    var d = Math.min(total, w.km * 1000), p = at(m, d);
    return {name: w.name, key: w.key, d: d, lon: p.lon, lat: p.lat, ele: p.ele, up: p.up};
  });
  m.legs = m.stops.slice(1).map(function (b, k) {
    var a = m.stops[k], sUp = Math.max(0, b.up - a.up), sDown = Math.max(0, sUp - (b.ele - a.ele));
    return {from: a.d, to: b.d, up: sUp, down: sDown, hours: hikeHours((b.d - a.d) / 1000, sUp, sDown)};
  });
  m.hours = hikeHours(total / 1000, up, down);
  return m;
}
/* Point at distance d (metres) along the route. */
function at(m, d) {
  d = Math.max(0, Math.min(m.total, d));
  var lo = 0, hi = m.cum.length - 1;
  while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (m.cum[mid] <= d) lo = mid; else hi = mid; }
  var a = m.c[lo], b = m.c[hi], t = (d - m.cum[lo]) / (m.cum[hi] - m.cum[lo] || 1);
  return {lon: a[0] + (b[0] - a[0]) * t, lat: a[1] + (b[1] - a[1]) * t, ele: a[2] + (b[2] - a[2]) * t,
          up: m.climbed[lo] + (m.climbed[hi] - m.climbed[lo]) * t};
}
function slice(m, d0, d1) {
  var p0 = at(m, d0), p1 = at(m, d1), out = [[p0.lon, p0.lat]];
  for (var i = 0; i < m.c.length; i++) if (m.cum[i] > d0 && m.cum[i] < d1) out.push([m.c[i][0], m.c[i][1]]);
  out.push([p1.lon, p1.lat]);
  return out;
}

/* ================= STATE ================= */
var TREKS = window.TREKS, GEO = window.BHUTAN;
var page = document.documentElement.dataset.trek, params = new URLSearchParams(window.location.search);
var isExplorer = page === 'all', tools = params.has('tools');
var M, map, mapReady = false, stopMarkers = [], sightMarkers = [], home, hiker;
var progress = 0, playing = false, follow = true, camBearing = 0, lastT = 0, activeLeg = -1, awayView = null, touched = false;

/* ================= PANEL ================= */
function loadTrek(i) {
  stop(); clearPins();
  M = build(TREKS[i]); activeLeg = -1; awayView = null;
  var t = M.trek, lowH = half(M.hours), highH = half(M.hours * 1.35);
  $('kind').textContent = t.kind || 'GPX preview';
  $('title').innerHTML = t.title;
  $('openName').textContent = $('title').textContent;
  $('region').textContent = t.dzongkhags ? andList(t.dzongkhags) + (t.dzongkhags.length > 1 ? ' dzongkhags' : ' dzongkhag') + ', Bhutan' : t.region;
  $('title').hidden = isExplorer && TREKS.length > 1;
  $('trekPick').value = i;
  $('stats').innerHTML = [
    ['Distance', fmtKm(M.total)],
    ['Time', t.duration || (lowH === highH ? lowH : lowH + ' – ' + highH) + ' hours'],
    ['Climb', '+' + fmtM(M.up)],
    ['Highest point', fmtM(M.hi)]
  ].map(function (s) { return '<div><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>'; }).join('');

  $('stops').innerHTML = M.stops.map(function (s, k) {
    var g = M.legs[k];
    return '<li><button class="stop" data-stop="' + k + '"><i class="num" style="font-style:normal">' + (k + 1) + '</i><span><b>' + s.name + '</b><span>' + fmtM(s.ele) + '</span></span></button>' +
      (g ? '<button class="leg" data-leg="' + k + '" aria-label="Show stage ' + (k + 1) + ' on the map">' + fmtKm(g.to - g.from) + ' · ' + fmtMin(g.hours) + '<br>' +
        Math.round(g.up) + ' m up, ' + Math.round(g.down) + ' m down</button>' : '') + '</li>';
  }).join('');

  $('facts').innerHTML = [['Difficulty', t.difficulty], ['Best season', t.season]].filter(function (f) { return f[1]; })
    .map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>'; }).join('');
  $('notes').innerHTML = (t.notes || []).map(function (n) { return '<li>' + n + '</li>'; }).join('');
  $('source').textContent = t.waypoints
    ? 'Trail and places from OpenStreetMap, heights from the SRTM terrain model. Walking times are estimates. For planning, not navigation.'
    : 'Route drawn from the loaded GPX track.';

  renderLocation(t);
  drawProfile();
  setProgress(0);
  if (mapReady) drawRoute();
}

/* ---------- Location tab and locator inset ---------- */
var LOC = {w: 300, x0: 88.72, y0: 28.38, k: 300 / (92.15 - 88.72)};
function locXY(p) { return [((p[0] - LOC.x0) * LOC.k).toFixed(1), ((LOC.y0 - p[1]) * LOC.k / Math.cos(27.5 * RAD)).toFixed(1)]; }
function locPath(line) { return 'M' + line.map(function (p) { return locXY(p).join(' '); }).join('L'); }
function locator(t, r) {
  var s = M.stops[0], p = locXY([s.lon, s.lat]);
  return '<svg class="locator" viewBox="0 0 300 173" role="img" aria-label="Map of Bhutan with this trek marked in ' + andList(t.dzongkhags || ['Bhutan']) + '">' +
    '<path class="land" d="' + locPath(GEO.outline) + 'Z"/>' +
    (t.dzongkhags || []).map(function (n) { return '<path class="here" d="' + locPath(GEO.dzongkhags[n]) + 'Z"/>'; }).join('') +
    '<path class="lines" d="' + GEO.borders.map(locPath).join('') + '"/>' +
    '<circle class="pin" cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/></svg>';
}
function renderLocation(t) {
  $('locBig').innerHTML = locator(t, 5); $('locSmall').innerHTML = locator(t, 9);
  var place = function (label, s, dz) {
    return '<div><dt>' + label + '</dt><dd>' + s.name + '<small>' + (dz ? dz + ' dzongkhag, ' : '') + fmtM(s.ele) + '</small><small>' + s.lat.toFixed(4) + '° N, ' + s.lon.toFixed(4) + '° E</small>' +
      '<a class="link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' + s.lat.toFixed(5) + ',' + s.lon.toFixed(5) + '">Open in Google Maps<span class="sr">, ' + s.name + '</span></a></dd></div>';
  };
  $('places').innerHTML = place('Start', M.stops[0], t.startIn) + place('Finish', M.stops[M.stops.length - 1], t.finishIn) +
    (t.airport ? '<div><dt>Nearest airport</dt><dd>' + GEO.airport.name + '<small>The start is about ' + t.airport.km + ' km ' + t.airport.dir + ' of the airport, in a straight line</small></dd></div>' : '');
  var sights = t.landmarks || [];
  $('sightsWrap').hidden = !sights.length;
  $('sights').innerHTML = sights.map(function (s, k) {
    return '<li><button data-sight="' + k + '">' + ICON[s.kind] + '<span>' + s.name + '</span><small>' + (s.ele ? fmtM(s.ele) : s.off < 0.1 ? 'on the trail' : s.off.toFixed(1) + ' km off') + '</small></button></li>';
  }).join('');
  setAway(false);
}
function setAway(on) {
  if (!on) awayView = null;
  each(document.querySelectorAll('[data-away]'), function (b) { b.textContent = on ? 'Back to the trail' : 'Show on the map of Bhutan'; });
  document.querySelector('[data-away-text]').textContent = on ? 'Back to the trail' : 'Where in Bhutan?';
}

function pickTab(btn, focus) {
  each(document.querySelectorAll('[role=tab]'), function (b) {
    var on = b === btn; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on;
  });
  $('body').scrollTop = 0;
  if (narrow()) $('panel').scrollTop = Math.min($('panel').scrollTop, $('body').offsetTop - 88);   // small screens scroll the whole panel
  if (focus) btn.focus();
}
function setPanel(open) {
  document.body.classList.toggle('panel-closed', !open); $('open').setAttribute('aria-expanded', open);
  measure();
}
/* Publish the free map area to CSS and to the camera. */
var PAD = {top: 0, bottom: 0, left: 0, right: 0};
function measure() {
  var open = !document.body.classList.contains('panel-closed'), dock = $('dock').getBoundingClientRect();
  var left = open && !narrow() ? $('panel').getBoundingClientRect().right : 0, bottom = window.innerHeight - dock.top;
  document.documentElement.style.setProperty('--inset-left', left + 'px');
  document.documentElement.style.setProperty('--inset-bottom', bottom + 'px');
  PAD = {top: 0, right: 0, bottom: bottom, left: left};
  if (map) { map.setPadding(PAD); queueLabels(); }
}

/* ================= ELEVATION PROFILE ================= */
var yLo, yHi;
var profY = function (e) { return 100 - (e - yLo) / (yHi - yLo) * 100; };
function drawProfile() {
  yLo = Math.floor((M.lo - 30) / 100) * 100; yHi = Math.ceil((M.hi + 30) / 100) * 100;
  var line = M.c.map(function (p, i) { return (i ? 'L' : 'M') + (M.cum[i] / M.total * 1000).toFixed(1) + ' ' + profY(p[2]).toFixed(1); }).join('');
  var area = line + 'L1000 100L0 100Z', grid = [yHi, (yHi + yLo) / 2];
  $('prof').innerHTML = '<defs><clipPath id="doneClip"><rect id="doneRect" width="0" height="100"/></clipPath></defs>' +
    grid.map(function (e) { return '<path d="M0 ' + profY(e) + 'H1000" stroke="' + INK + '" stroke-opacity=".12" vector-effect="non-scaling-stroke"/>'; }).join('') +
    M.stops.slice(1, -1).map(function (s) { return '<path d="M' + s.d / M.total * 1000 + ' 0V100" stroke="' + INK + '" stroke-opacity=".2" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>'; }).join('') +
    '<path d="' + area + '" fill="' + INK + '" fill-opacity=".09"/>' +
    '<path d="' + area + '" fill="' + AZURE + '" fill-opacity=".2" clip-path="url(#doneClip)"/>' +
    '<path d="' + line + '" fill="none" stroke="' + INK + '" stroke-width="1.5" vector-effect="non-scaling-stroke"/>' +
    '<path d="' + line + '" fill="none" stroke="' + AZURE + '" stroke-width="2.500" vector-effect="non-scaling-stroke" clip-path="url(#doneClip)"/>';
  var h = $('profile').clientHeight - 14, w = $('profile').clientWidth, last = -99;
  $('ticks').innerHTML = M.stops.map(function (s, k) {
    var end = k === 0 || k === M.stops.length - 1, x = Math.max(9, Math.min(w - 9, s.d / M.total * w));
    if (!end && (x - last < 18 || w - 9 - x < 18)) return '';   // no room for this number
    last = x;
    return '<i class="num" data-tick="' + k + '" style="font-style:normal;left:' + x + 'px">' + (k + 1) + '</i>';
  }).join('') + '<span class="axis" style="top:' + (14 + h * profY(grid[1]) / 100) + 'px">' + fmtM(grid[1]) + '</span>';
}

/* ================= PROGRESS / PLAYBACK ================= */
var line = function (coords) { return {type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: coords}}; };
function setProgress(p) {
  progress = Math.max(0, Math.min(1, p));
  var d = progress * M.total, pt = at(M, d), k = 0;
  while (k < M.legs.length - 1 && d >= M.legs[k].to - 1) k++;
  var done = function (i) { return M.stops[i].d <= d + 1 && (i > 0 || d > 0); };
  $('now').textContent = progress >= 1 ? M.stops[M.stops.length - 1].name : M.stops[k].name + ' to ' + M.stops[k + 1].name;
  $('nums').innerHTML = '<b>' + fmtKm(d) + '</b> of ' + fmtKm(M.total) + ' · <b>' + fmtM(pt.ele) + '</b><span class="roomy"> altitude · <b>' + fmtM(pt.up) + '</b> climbed</span>';
  $('scrub').value = Math.round(progress * 1000);
  $('scrub').setAttribute('aria-valuetext', fmtKm(d) + ', ' + fmtM(pt.ele));
  $('cursor').style.left = progress * 100 + '%';
  $('cursor').style.setProperty('--y', profY(pt.ele) + '%');
  $('doneRect').setAttribute('width', progress * 1000);
  each($('stops').children, function (li, i) {
    li.classList.toggle('is-done', done(i)); li.classList.toggle('is-current', i === k); li.classList.toggle('is-walked', i < k || progress >= 1);
  });
  each($('ticks').querySelectorAll('.num'), function (n) { n.classList.toggle('is-done', done(+n.dataset.tick)); });
  activeLeg = k;
  if (mapReady && hiker) {
    map.getSource('done').setData(line(slice(M, 0, d)));
    hiker.setLngLat([pt.lon, pt.lat]);
    stopMarkers.forEach(function (s, i) { s.el.classList.toggle('is-done', done(i)); });
  }
  return pt;
}
function setPlayIcon() {
  $('playIcon').setAttribute('d', playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z');
  $('play').setAttribute('aria-label', playing ? 'Pause' : progress >= 1 ? 'Replay the route' : 'Play the route');
}
function setFollow(on) { follow = on; $('follow').setAttribute('aria-pressed', on); }
function stop() { playing = false; setPlayIcon(); endGlide(); }
function headingAt(d) { var a = at(M, d), b = at(M, Math.min(M.total, d + 300)); return a.lon === b.lon && a.lat === b.lat ? camBearing : bearing([a.lon, a.lat], [b.lon, b.lat]); }
function chase(pt) {
  var ll = {lng: pt.lon, lat: pt.lat};
  var targetZoom = Math.min(13.6, M.trek.followZoom || 13.6);
  return {
    center: ll,
    elevation: groundAt([pt.lon, pt.lat]),
    bearing: camBearing,
    pitch: map.getTerrain() ? 54 : 0,
    zoom: targetZoom,
    padding: PAD
  };
}
function frame(t) {
  if (!playing) return;
  var dt = Math.min(250, t - lastT); lastT = t;
  var pt = setProgress(progress + dt / ((M.trek.playSeconds || CONFIG.playSeconds) * 1000));
  if (follow && mapReady) {
    camBearing = lerpAngle(camBearing, headingAt(progress * M.total), 0.03);
    map.setCenterClampedToGround(false);
    map.jumpTo(chase(pt));
  }
  if (progress >= 1) { stop(); return; }
  requestAnimationFrame(frame);
}
function play() {
  if (progress >= 1) setProgress(0);
  endGlide(); playing = true; touched = true; setPlayIcon(); setAway(false);
  if (narrow()) setPanel(false);
  var begin = function () { if (playing) { lastT = performance.now(); requestAnimationFrame(frame); } };
  if (!follow || !mapReady) return begin();
  camBearing = headingAt(progress * M.total);
  var from = {center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), elevation: map.getCenterElevation()};
  var to = chase(at(M, progress * M.total));
  glide(from, to, ms(1400));
  setTimeout(begin, ms(1450));
}

/* ================= MAP ================= */
function startMap() {
  try {
    map = new window.maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          sat: {type: 'raster', tiles: CONFIG.imagery.tiles, tileSize: 256, maxzoom: CONFIG.imagery.maxzoom, attribution: CONFIG.imagery.attribution},
          dem: {type: 'raster-dem', tiles: CONFIG.terrain.tiles, tileSize: 256, maxzoom: CONFIG.terrain.maxzoom, encoding: CONFIG.terrain.encoding, attribution: CONFIG.terrain.attribution},
          demShade: {type: 'raster-dem', tiles: CONFIG.terrain.tiles, tileSize: 256, maxzoom: CONFIG.terrain.maxzoom, encoding: CONFIG.terrain.encoding}
        },
        layers: [
          {id: 'bg', type: 'background', paint: {'background-color': '#5B6577'}},
          {id: 'sat', type: 'raster', source: 'sat', paint: {'raster-brightness-min': 0.06, 'raster-saturation': 0.05}},
          {id: 'shade', type: 'hillshade', source: 'demShade', paint: {'hillshade-exaggeration': 0.18, 'hillshade-shadow-color': INK, 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': INK}}
        ],
        terrain: {source: 'dem', exaggeration: CONFIG.exaggeration},
        sky: {'sky-color': '#9DBAD3', 'horizon-color': '#ECE7DD', 'fog-color': '#E7E1D8', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.25, 'fog-ground-blend': 0.15, 'atmosphere-blend': 0.25}
      },
      center: [M.stops[0].lon, M.stops[0].lat], zoom: 11, maxPitch: 80, attributionControl: false
    });
  } catch (err) {
    showMsg('This browser cannot show the 3D map. The route details and elevation profile still work.');
    return;
  }
  map.addControl(new window.maplibregl.NavigationControl({visualizePitch: true}), 'top-right');
  if (document.fullscreenEnabled) map.addControl(new window.maplibregl.FullscreenControl({container: document.body}), 'top-right');
  map.addControl(viewControl(), 'top-right');
  map.addControl(new window.maplibregl.AttributionControl({compact: true, customAttribution: CONFIG.trails}), 'bottom-left');
  map.addControl(new window.maplibregl.ScaleControl({maxWidth: 100}), 'bottom-left');

  showMsg('Loading satellite terrain…');
  var gotTile = false;
  map.on('sourcedata', function (e) { if (e.tile && !gotTile) { gotTile = true; hideMsg(); } });
  setTimeout(function () { if (!gotTile) showMsg('The satellite map could not load. Check your internet connection and reload.'); }, 12000);

  // Do not wait for 'load': it fires only after every tile, which can take a long time on a slow connection.
  map.once('style.load', function () {
    ['full', 'done', 'leg'].forEach(function (id) { map.addSource(id, {type: 'geojson', data: line([])}); });
    map.addSource('bhutan', {type: 'geojson', data: {type: 'FeatureCollection', features: [line(GEO.outline)].concat(GEO.borders.map(function (b) { var f = line(b); f.properties.inner = true; return f; }))}});
    var round = {'line-cap': 'round', 'line-join': 'round'}, isInner = ['==', ['get', 'inner'], true];
    map.addLayer({id: 'dz', type: 'line', source: 'bhutan', maxzoom: 10, filter: isInner, layout: round, paint: {'line-color': IVORY, 'line-width': 1, 'line-opacity': 0.7}});
    map.addLayer({id: 'bt', type: 'line', source: 'bhutan', maxzoom: 10, filter: ['!', isInner], layout: round, paint: {'line-color': IVORY, 'line-width': 2.5}});
    map.addLayer({id: 'leg', type: 'line', source: 'leg', layout: round, paint: {'line-color': IVORY, 'line-width': 15, 'line-opacity': 0.45}});
    map.addLayer({id: 'full-case', type: 'line', source: 'full', layout: round, paint: {'line-color': INK, 'line-width': 7, 'line-opacity': 0.7}});
    map.addLayer({id: 'full', type: 'line', source: 'full', layout: round, paint: {'line-color': IVORY, 'line-width': 3.5}});
    map.addLayer({id: 'done-case', type: 'line', source: 'done', layout: round, paint: {'line-color': '#ffffff', 'line-width': 8}});
    map.addLayer({id: 'done', type: 'line', source: 'done', layout: round, paint: {'line-color': AZURE, 'line-width': 5}});
    mapReady = true; measure(); drawRoute();
  });
  map.once('idle', function () {
    setTimeout(function () { var a = document.querySelector('.maplibregl-ctrl-attrib'); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); } }, 5000);
  });
  map.on('move', queueLabels); map.on('idle', seat);
  if (tools) window.trekMap = map;
  // Any hands-on map movement hands the camera back to the visitor.
  map.getContainer().addEventListener('pointerdown', endGlide, true); map.on('wheel', endGlide);
  ['dragstart', 'wheel', 'touchstart', 'mousedown'].forEach(function (ev) {
    map.on(ev, function (e) { touched = true; if (playing && follow && (ev === 'wheel' || ev === 'touchstart' || (ev === 'dragstart' && e.originalEvent))) setFollow(false); });
  });
}

/* 2D/3D switch and "whole route" button, in the same stack as the zoom buttons. */
function viewControl() {
  return {
    onAdd: function () {
      var box = document.createElement('div'); box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
      box.innerHTML = '<button type="button" id="b3d" aria-pressed="true" title="3D terrain" aria-label="3D terrain">3D</button><button type="button" id="reset" title="Show the whole route" aria-label="Show the whole route">' + ICON.reset + '</button>';
      box.querySelector('#b3d').onclick = function () {
        var on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', on);
        map.setTerrain(on ? {source: 'dem', exaggeration: CONFIG.exaggeration} : null);
        if (!playing) map.easeTo({pitch: on ? 55 : 0, duration: ms(800)});
      };
      box.querySelector('#reset').onclick = function () { stop(); setAway(false); clearLeg(); overview(true); };
      this.box = box; return box;
    },
    onRemove: function () { this.box.remove(); }
  };
}

/* Fit a line into the free map area. On wide screens the walk runs left to right, like the profile below it.
   Perspective and terrain shift the line on screen, so measure the result and correct it a few times. */
function fit(coords, opts) {
  endGlide();
  var Merc = window.maplibregl.MercatorCoordinate, small = narrow();
  var free = {l: PAD.left + (small ? 30 : 60), r: window.innerWidth - (small ? 84 : 90), t: small ? 76 : 60, b: window.innerHeight - PAD.bottom - (small ? 68 : 50)};
  var pitch = map.getTerrain() ? (opts.pitch || 52) : 0, limit = opts.maxZoom || 15;
  var turn = (bearing(coords[0], coords[coords.length - 1]) + (free.r - free.l > (free.b - free.t) * 1.1 ? 270 : 0)) % 360, r = turn * RAD;
  var before = {center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), elevation: map.getCenterElevation()};
  var xs = coords.map(function (p) { return p[0]; }), ys = coords.map(function (p) { return p[1]; });
  var middle = Merc.fromLngLat([(Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2, (Math.min.apply(0, ys) + Math.max.apply(0, ys)) / 2]);
  var solve = function (f) {
    var W = Math.max(80, f.r - f.l), H = Math.max(60, f.b - f.t), c = middle, zoom = 11, pts;
    var look = function () {
      var ll = c.toLngLat(), to = {center: ll, zoom: zoom, bearing: turn, pitch: pitch, padding: PAD, elevation: groundAt(ll)};
      map.jumpTo(to); pts = coords.map(function (p) { return map.project(p); });
      return to;
    };
    for (var n = 0; n < 6; n++) {
      look();
      var x = pts.map(function (p) { return p.x; }), y = pts.map(function (p) { return p.y; });
      var x0 = Math.min.apply(0, x), x1 = Math.max.apply(0, x), y0 = Math.min.apply(0, y), y1 = Math.max.apply(0, y);
      var size = 512 * Math.pow(2, zoom), dx = ((x0 + x1) - (f.l + f.r)) / 2 / size, dy = ((y0 + y1) - (f.t + f.b)) / 2 / size / Math.cos(pitch * RAD);
      c = new Merc(c.x + dx * Math.cos(r) - dy * Math.sin(r), c.y + dx * Math.sin(r) + dy * Math.cos(r));
      zoom = Math.min(limit, Math.max(8, zoom + Math.log2(Math.min(W / (x1 - x0 || 1), H / (y1 - y0 || 1)))));
    }
    return {to: look(), pts: pts};
  };
  var best = solve(free), box = $('inset').getBoundingClientRect();
  // If the small Bhutan map would cover the route, fit beside it or above it, whichever keeps the route larger.
  if (box.width && best.pts.some(function (p) { return p.x > box.left - 18 && p.y > box.top - 18; })) {
    var beside = solve({l: free.l, r: box.left - 26, t: free.t, b: free.b}), above = solve({l: free.l, r: free.r, t: free.t, b: box.top - 26});
    best = beside.to.zoom > above.to.zoom ? beside : above;
  }
  if (opts.duration && !reduceMotion) glide(before, best.to, opts.duration); else map.jumpTo(best.to);
}
/* easeTo re-reads the ground height on the way and ends beside the measured view, so this move is stepped here. */
var glideId = 0;
function endGlide() { glideId++; if (map) map.setCenterClampedToGround(true); }
function normCenter(c) {
  if (Array.isArray(c)) return {lng: c[0], lat: c[1]};
  return {lng: c.lng, lat: c.lat};
}
function glide(from, to, duration) {
  endGlide(); map.setCenterClampedToGround(false);
  var id = glideId, t0 = performance.now(), a = normCenter(from.center), b = normCenter(to.center), mix = function (x, y, k) { return x + (y - x) * k; };
  if (!isFinite(a.lng) || !isFinite(a.lat) || !isFinite(b.lng) || !isFinite(b.lat)) { endGlide(); return; }
  var fromElev = isFinite(from.elevation) ? from.elevation : 0;
  var toElev = isFinite(to.elevation) ? to.elevation : fromElev;
  var step = function (now) {
    if (id !== glideId) return;
    var k = Math.max(0, Math.min(1, (now - t0) / duration)), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
    if (k === 1) { map.jumpTo(Object.assign({}, to, {center: [b.lng, b.lat], elevation: toElev})); endGlide(); return; }
    map.jumpTo({center: [mix(a.lng, b.lng, e), mix(a.lat, b.lat, e)], zoom: mix(from.zoom, to.zoom, e), bearing: lerpAngle(from.bearing, to.bearing, e), pitch: mix(from.pitch, to.pitch, e), elevation: mix(fromElev, toElev, e), padding: PAD});
    requestAnimationFrame(step);
  };
  step(t0);
}
function overview(animate) { fit(M.c.map(function (p) { return [p[0], p[1]]; }), {duration: animate ? 1800 : 0}); }
function clearLeg() { if (mapReady) map.getSource('leg').setData(line([])); }

function allPins() { return stopMarkers.concat(sightMarkers, home || []); }
function allMarkers() { return allPins().map(function (s) { return s.marker; }).concat(hiker || []); }
function addMarker(html, cls, lonLat, rank, side, onTop) {
  var el = document.createElement('div'); el.className = 'mk ' + cls; el.innerHTML = html; if (onTop) el.style.zIndex = 1;
  var marker = new window.maplibregl.Marker({element: el, anchor: 'center', opacityWhenCovered: onTop ? '1' : '0.25'}).setLngLat(lonLat).addTo(map);
  var tag = el.querySelector('.tag');
  return {el: el, tag: tag, marker: marker, rank: rank, gap: side, w: tag.offsetWidth, h: tag.offsetHeight, pos: -1};
}
/* The map settles on the ground height of its centre after a move, so pins are placed again once it has drawn. */
function seat() { allMarkers().forEach(function (mk) { mk.setLngLat(mk.getLngLat()); }); queueLabels(); }
function groundAt(c) {
  if (!map || !map.getTerrain()) return 0;
  var elev = map.queryTerrainElevation(c);
  if (typeof elev === 'number' && isFinite(elev) && elev > 0) return elev;
  return (M && typeof progress === 'number') ? (at(M, progress * M.total).ele || 0) : 0;
}
/* Ground heights arrive tile by tile. Until they are all in, keep the pins on the trail and the route in frame. */
var settling = 0;
function settle() {
  settling = 0;
  if (!touched && progress === 0) overview(false);
  map.once('render', seat); map.triggerRepaint();
}
function onHeights(e) { if (e.sourceId === 'dem' && e.tile && !settling) settling = setTimeout(settle, 400); }
function onIdle() { map.off('sourcedata', onHeights); clearTimeout(settling); settle(); }
function watchHeights() { map.off('sourcedata', onHeights); map.off('idle', onIdle); map.on('sourcedata', onHeights); map.once('idle', onIdle); }
function clearPins() { allMarkers().forEach(function (mk) { mk.remove(); }); stopMarkers = []; sightMarkers = []; home = hiker = null; }
function drawRoute() {
  clearPins();
  clearLeg();
  map.getSource('full').setData(line(M.c.map(function (p) { return [p[0], p[1]]; })));
  var top = M.stops.reduce(function (hi, s, k) { return s.ele > M.stops[hi].ele ? k : hi; }, 0), last = M.stops.length - 1;
  stopMarkers = M.stops.map(function (s, k) {
    return addMarker('<i class="num" style="font-style:normal">' + (k + 1) + '</i><span class="tag">' + s.name + '<small>' + fmtM(s.ele) + '</small></span>', 'stop-mk', [s.lon, s.lat], k === 0 || k === last || s.key ? 0 : k === top ? 1 : 2, 17, s.key);
  });
  // Zoomed out to the whole country, one label with the trek's name replaces the stops.
  home = addMarker('<span class="tag">' + M.trek.title + '</span>', 'stop-mk', [M.stops[0].lon, M.stops[0].lat], 0, 17, true);
  var big = {peak: 1, pass: 1};
  sightMarkers = (M.trek.landmarks || []).map(function (s) {
    return addMarker('<i class="dot">' + ICON[s.kind] + '</i><span class="tag">' + s.name + (s.ele ? '<small>' + fmtM(s.ele) + '</small>' : '') + '</span>', 'sight', [s.lon, s.lat], big[s.kind] ? 4 : 5, 11);
  }).concat(GEO.towns.map(function (s) {
    return addMarker('<i class="dot">' + ICON.place + '</i><span class="tag">' + s.name + '</span>', 'sight town', [s.lon, s.lat], 3, 11);
  }));
  var h = document.createElement('div'); h.className = 'hiker';
  hiker = new window.maplibregl.Marker({element: h, opacityWhenCovered: '0.6'}).setLngLat([M.c[0][0], M.c[0][1]]).addTo(map);
  setProgress(progress); overview(false); watchHeights();
}

/* ---------- Label placement: try each side of the pin; drop a label rather than let it overlap ---------- */
var labelTimer = 0;
function queueLabels() { if (!labelTimer) labelTimer = setTimeout(function () { labelTimer = 0; placeLabels(); }, 90); }
function placeLabels() {
  if (!mapReady) return;
  var W = window.innerWidth, H = window.innerHeight, taken = [], zoom = map.getZoom(), far = zoom < 9;
  var hits = function (r) { return r[0] < 2 || r[1] < 2 || r[2] > W - 2 || r[3] > H - 2 || taken.some(function (t) { return r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]; }); };
  each(document.querySelectorAll('#panel, #dock, #inset, #open, #msg, .maplibregl-ctrl'), function (el) {
    var r = el.getBoundingClientRect(); if (r.width) taken.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  });
  var spots = allPins().map(function (s) {
    var ll = s.marker.getLngLat(), p = map.project(ll), shown = s === home ? far : !far || s.rank > 2;
    s.el.classList.toggle('gone', !shown);
    return {s: s, x: p.x, y: p.y, on: shown && p.x > 0 && p.x < W && p.y > 0 && p.y < H && parseFloat(s.el.style.opacity || 1) > 0.5};
  });
  spots.forEach(function (q) { if (q.on && q.s.rank < 3) taken.push([q.x - 13, q.y - 13, q.x + 13, q.y + 13]); });
  spots.sort(function (a, b) { return a.s.rank - b.s.rank; }).forEach(function (q) {
    var s = q.s, g = s.gap, found = null;
    if (q.on && !(s.rank > 3 && zoom < 9.5)) {
      var own = s.rank < 3 ? [] : [q.x - 9, q.y - 9, q.x + 9, q.y + 9];
      if (!own.length || !hits(own)) {
        var up = -g - s.h, side = 12 - s.w, slide = Math.max(5 - q.x, Math.min(W - 5 - s.w - q.x, -s.w / 2));   // slide: as centred as the screen edge allows
        var opts = [[g, -s.h / 2], [-g - s.w, -s.h / 2], [-s.w / 2, up], [-s.w / 2, g], [-12, up], [side, up], [-12, g], [side, g], [slide, g], [slide, up]].map(function (o, i) { return {i: i, dx: o[0], dy: o[1]}; });
        if (s.pos > 0) opts.unshift(opts.splice(s.pos, 1)[0]);   // keep last side, so labels do not jump
        found = opts.find(function (o) { return !hits([q.x + o.dx - 2, q.y + o.dy - 2, q.x + o.dx + s.w + 2, q.y + o.dy + s.h + 2]); });
        if (found) { taken.push([q.x + found.dx - 2, q.y + found.dy - 2, q.x + found.dx + s.w + 2, q.y + found.dy + s.h + 2]); if (own.length) taken.push(own); }
      }
    }
    s.tag.classList.toggle('on', !!found); s.el.classList.toggle('show', !!found);
    if (found) { s.pos = found.i; s.tag.style.left = found.dx + 'px'; s.tag.style.top = found.dy + 'px'; }
  });
}

/* ================= CONTROLS ================= */
function flyToPoint(lon, lat) {
  stop(); touched = true; setAway(false); if (narrow()) setPanel(false);
  if (mapReady) map.flyTo({center: [lon, lat], zoom: Math.max(13.8, Math.min(15, map.getZoom())), pitch: map.getTerrain() ? 58 : 0, padding: PAD, duration: ms(1600)});
}
function toggleAway() {
  if (!mapReady) return;
  stop(); touched = true; if (narrow()) setPanel(false);
  if (awayView) { var back = awayView; setAway(false); map.flyTo(Object.assign(back, {padding: PAD, duration: ms(2200)})); return; }
  awayView = {center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing()};
  setAway(true);
  var W = window.innerWidth - PAD.left, H = window.innerHeight - PAD.bottom;
  map.flyTo({center: [90.43, 27.5], zoom: Math.min(Math.log2((W - 40) / (3.45 / 360 * 512)), Math.log2((H - 30) / (1.9 / 360 * 512))), pitch: 0, bearing: 0, padding: PAD, duration: ms(2200)});
}
$('play').onclick = function () { if (playing) stop(); else play(); };
$('scrub').oninput = function () { stop(); touched = true; setProgress(this.value / 1000); };
$('follow').onclick = function () { setFollow(!follow); };
$('close').onclick = function () { setPanel(false); if (mapReady && !touched) overview(false); $('open').focus(); };
$('open').onclick = function () { setPanel(true); if (mapReady && !touched) overview(false); $('close').focus(); };
$('inset').onclick = toggleAway;
document.querySelector('[data-away]').onclick = toggleAway;
$('stops').onclick = function (e) {
  var s = e.target.closest('[data-stop]'), g = e.target.closest('[data-leg]');
  if (s) { s = M.stops[+s.dataset.stop]; setProgress(s.d / M.total); clearLeg(); flyToPoint(s.lon, s.lat); }
  if (g) {
    g = M.legs[+g.dataset.leg]; stop(); touched = true; setAway(false); setProgress(g.from / M.total);
    if (narrow()) setPanel(false);
    if (mapReady) { var coords = slice(M, g.from, g.to); map.getSource('leg').setData(line(coords)); fit(coords, {duration: 1600, pitch: 58, maxZoom: 15.5}); }
  }
};
$('sights').onclick = function (e) { var b = e.target.closest('[data-sight]'); if (b) { b = M.trek.landmarks[+b.dataset.sight]; flyToPoint(b.lon, b.lat); } };
each(document.querySelectorAll('[role=tab]'), function (b, i, all) {
  b.onclick = function () { pickTab(b); };
  b.onkeydown = function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pickTab(all[(i + d + all.length) % all.length], true); } };
});
$('trekPick').onchange = function () {
  touched = false; loadTrek(+this.value);
  if (isExplorer && M.trek.file) { params.set('trek', M.trek.id); window.history.replaceState(null, '', '?' + params); }
};
window.addEventListener('keydown', function (e) {
  if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); $('play').click(); }
  if (e.key === 'Escape' && narrow() && !document.body.classList.contains('panel-closed')) $('close').click();
});
var resizeTimer;
window.addEventListener('resize', function () {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () { measure(); drawProfile(); setProgress(progress); if (mapReady && !touched) overview(false); }, 120);
});

function refreshPicker() {
  $('trekPick').hidden = !(isExplorer || tools) || TREKS.length < 2;
  $('trekPick').innerHTML = TREKS.map(function (t, i) { return '<option value="' + i + '">' + t.title.replace(/<[^>]+>/g, '') + '</option>'; }).join('');
}

/* ================= GPX PREVIEW (staff, ?tools=1) ================= */
if (tools) {
  $('p-know').insertAdjacentHTML('beforeend', '<button class="link" id="gpx">Load a GPX track</button><input type="file" id="gpxFile" accept=".gpx,application/gpx+xml" hidden>');
  $('gpx').onclick = function () { $('gpxFile').click(); };
  $('gpxFile').onchange = function () { if (this.files[0]) readGpx(this.files[0]); this.value = ''; };
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files[0]) readGpx(e.dataTransfer.files[0]); });
}
function readGpx(file) {
  file.text().then(function (text) {
    var doc = new DOMParser().parseFromString(text, 'application/xml'), pts = [];
    each(doc.querySelectorAll('trkpt, rtept'), function (n) {
      var e = n.querySelector('ele'), p = [parseFloat(n.getAttribute('lon')), parseFloat(n.getAttribute('lat')), e ? parseFloat(e.textContent) : NaN];
      if (isFinite(p[0]) && isFinite(p[1])) pts.push(p);
    });
    if (pts.length < 2) { showMsg('No track points found in that file. Export the trek as a GPX track and try again.', 6000); return; }
    var step = Math.ceil(pts.length / 2000);
    if (step > 1) pts = pts.filter(function (_, i) { return i % step === 0 || i === pts.length - 1; });
    var nameEl = doc.querySelector('trk > name, metadata > name, rte > name'), safe = document.createElement('div');
    safe.textContent = (nameEl && nameEl.textContent.trim()) || file.name.replace(/\.gpx$/i, '');
    var finish = function () {
      // light smoothing so GPS jitter does not inflate the climb total
      var sm = pts.map(function (p, i) { var near = pts.slice(Math.max(0, i - 2), i + 3); return [p[0], p[1], near.reduce(function (s, q) { return s + q[2]; }, 0) / near.length]; });
      TREKS.push({id: 'gpx-' + Date.now(), title: safe.innerHTML, region: 'Loaded from ' + file.name, route: sm});
      refreshPicker(); touched = false; loadTrek(TREKS.length - 1);
    };
    if (pts.every(function (p) { return isFinite(p[2]); })) return finish();
    showMsg('This track has no heights. Reading them from the terrain model…', 4000);
    sampleDem(pts).then(finish, function () { pts.forEach(function (p) { p[2] = 0; }); finish(); });
  });
}
/* Read heights from the same terrain tiles the map uses (Terrarium encoding). */
function sampleDem(pts) {
  var z = 12, n = Math.pow(2, z), cache = {};
  var tile = function (x, y) {
    var key = x + '/' + y;
    if (!cache[key]) cache[key] = fetch(CONFIG.terrain.tiles[0].replace('{z}', z).replace('{x}', x).replace('{y}', y))
      .then(function (r) { return r.blob(); }).then(createImageBitmap).then(function (bmp) {
        var c = document.createElement('canvas'); c.width = c.height = 256;
        var g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(bmp, 0, 0, 256, 256);
        return g.getImageData(0, 0, 256, 256).data;
      });
    return cache[key];
  };
  return Promise.all(pts.map(function (p) {
    var xf = (p[0] + 180) / 360 * n, yf = (1 - Math.asinh(Math.tan(p[1] * RAD)) / Math.PI) / 2 * n, x = Math.floor(xf), y = Math.floor(yf);
    return tile(x, y).then(function (d) {
      var i = (Math.min(255, Math.floor((yf - y) * 256)) * 256 + Math.min(255, Math.floor((xf - x) * 256))) * 4;
      p[2] = d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
    });
  }));
}

/* ================= START ================= */
var wanted = (isExplorer ? params.get('trek') || '' : page).toLowerCase();
var first = Math.max(0, TREKS.findIndex(function (t) { return t.id === wanted; }));
refreshPicker();
setPanel(!narrow());
loadTrek(first);      // route details first, so they never wait for the map
measure();
var lib = document.createElement('script');
lib.src = CONFIG.library;
lib.onload = startMap;
lib.onerror = function () { showMsg('The map library could not load. Check your internet connection and reload.'); };
document.head.appendChild(lib);
if (document.fonts) document.fonts.ready.then(function () {   // label sizes change when the web font arrives
  allPins().forEach(function (s) { s.w = s.tag.offsetWidth; s.h = s.tag.offsetHeight; }); measure();
});
})();
