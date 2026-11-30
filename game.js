/* Rules and level generation. This block does not touch the page. */
var FewestLines = (function () {
  var HINT_UNTIL = 3, N = 9, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
  function moves(b,x,y){var out=[];dirs.forEach(function(d){var cx=x+d[0],cy=y+d[1];while(cx>=0&&cy>=0&&cx<N&&cy<N&&!b[cy*N+cx]){out.push([cx,cy]);cx+=d[0];cy+=d[1]}});return out}
  function solve(b,s,g){var dist={};dist[s]=0;var q=[s];while(q.length){var c=q.shift();if(c===g)return dist[c];var x=c%N,y=(c/N)|0;moves(b,x,y).forEach(function(m){var k=m[1]*N+m[0];if(dist[k]===undefined){dist[k]=dist[c]+1;q.push(k)}})}return -1}
  function gen(L){
    var target, dens, attempts, best=null;
    if (L <= 12) {
      target = Math.min(2 + Math.ceil(L / 2), 7);
      dens = Math.min(0.22 + L * 0.012, 0.4);
      attempts = 500;
    } else {
      target = Math.min(7 + Math.floor((L - 12) / 4), 11);
      dens = Math.min(0.34 + (L - 12) * 0.0015, 0.38);
      attempts = 3000;
    }
    for (var a = 0; a < attempts; a++) {
      var r = rng(L * 1013 + a * 7 + 1), b = new Array(N * N).fill(0);
      var s = (0 | r() * N) * N + (0 | r() * 2), g = (0 | r() * N) * N + (N - 1 - (0 | r() * 2));
      for (var i = 0; i < N * N; i++) { if (i !== s && i !== g && r() < dens) b[i] = 1; }
      var par = solve(b, s, g);
      if (par < 0) continue;
      if (!best || par > best.par) best = { b: b, s: s, g: g, par: par };
      if (par >= target) break;
    }
    if (!best) {
      var b0 = new Array(N * N).fill(0);
      best = { b: b0, s: 0, g: N * N - 1, par: solve(b0, 0, N * N - 1) };
    }
    return best;
  }
  /* Daily levels: the date is only the RNG seed. Difficulty is fixed and separate from the campaign. */
  function genDaily(seed){
    var target = 6, maxPar = 7, dens = 0.30, best = null;
    for (var a = 0; a < 500; a++) {
      var r = rng(seed * 1013 + a * 7 + 1), b = new Array(N * N).fill(0);
      var s = (0 | r() * N) * N + (0 | r() * 2), g = (0 | r() * N) * N + (N - 1 - (0 | r() * 2));
      for (var i = 0; i < N * N; i++) { if (i !== s && i !== g && r() < dens) b[i] = 1; }
      var par = solve(b, s, g);
      if (par < 0 || par > maxPar) continue;
      if (!best || par > best.par) best = { b: b, s: s, g: g, par: par };
      if (par >= target) break;
    }
    if (!best) { /* practically never: open board so the game can never crash */
      var b0 = new Array(N * N).fill(0);
      best = { b: b0, s: 0, g: N * N - 1, par: solve(b0, 0, N * N - 1) };
    }
    return best;
  }
  function limitFor(L, par, daily){
    return par + (daily ? 1 : (L <= 5 ? 2 : L <= 12 ? 1 : 0));
  }
  function dailyNumber(now){
    var d = now || new Date();
    return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  }
  function formatDaily(n){
    var s = String(n);
    return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8);
  }
  function parseStartParam(param){
    var c = /^c(\d+)-(\d+)$/.exec(param || "");
    if (c && +c[1] >= 1 && +c[1] <= 500) return { daily: false, L: +c[1], lines: +c[2] };
    var day = /^d(\d{8})-(\d+)$/.exec(param || "");
    if (day) {
      var n = +day[1], y = (n / 10000) | 0, m = ((n / 100) | 0) % 100, dd = n % 100;
      if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && dd >= 1 && dd <= 31) return { daily: true, L: n, lines: +day[2] };
    }
    return null;
  }
  return {
    HINT_UNTIL: HINT_UNTIL, N: N, rng: rng, moves: moves, solve: solve, gen: gen,
    dailyNumber: dailyNumber, formatDaily: formatDaily, parseStartParam: parseStartParam,
    genDaily: genDaily, limitFor: limitFor
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = FewestLines;

if (typeof document === "undefined") {
  /* Node can load the rules without a page. */
} else {
  boot();
}

function boot(){
  var HINT_UNTIL = FewestLines.HINT_UNTIL, N = FewestLines.N, S = 48, P = 24;
  var moves = FewestLines.moves, gen = FewestLines.gen;
  var L = 1, lvl, pos, path, won, failed = false, solvedMax = 0, chal = null;
  var dailyMode = false, campaignL = 1, animateLast = false;
  var audioCtx = null;

  function tg(){ return window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null; }

  function applyTheme(app){
    var tp = app.themeParams || {};
    var root = document.documentElement;
    root.setAttribute("data-tg", "1");
    root.setAttribute("data-theme", app.colorScheme || "");
    function set(name, value){ if (value) root.style.setProperty(name, value); }
    set("--bg", tp.bg_color);
    set("--ink", tp.text_color);
    set("--line", tp.text_color);
    set("--grid", tp.hint_color);
    set("--accent", tp.link_color || tp.button_color);
    set("--btn", tp.button_color);
    set("--btn-ink", tp.button_text_color);
    try {
      if (app.setHeaderColor) app.setHeaderColor("bg_color");
      if (app.setBackgroundColor) app.setBackgroundColor("bg_color");
    } catch (err) {}
  }

  function showName(app){
    var user = app.initDataUnsafe && app.initDataUnsafe.user;
    if (!user) return;
    var name = user.first_name || user.username || "";
    if (user.first_name && user.last_name) name = user.first_name + " " + user.last_name;
    if (!name) return;
    var hello = document.getElementById("hello");
    hello.hidden = false;
    hello.textContent = "Hi, " + name;
  }

  function readStartParam(app){
    var fromSdk = app && app.initDataUnsafe && app.initDataUnsafe.start_param;
    if (fromSdk) return String(fromSdk);
    var q = new URLSearchParams(location.search);
    return q.get("tgWebAppStartParam") || q.get("startapp") || "";
  }

  function botUsername(){
    var meta = document.querySelector('meta[name="telegram-bot"]');
    return meta && meta.content ? meta.content.trim().replace(/^@/, "") : "";
  }

  function canChallenge(){
    if (botUsername()) return true;
    var app = tg();
    return !(app && app.initData);
  }

  function challengeUrl(param){
    var bot = botUsername();
    if (bot) return "https://t.me/" + bot + "?startapp=" + param;
    var u = new URL(location.href);
    u.hash = "";
    u.search = "?startapp=" + param;
    return u.toString();
  }

  function openShare(url, text){
    var share = "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text);
    var app = tg();
    if (app && app.openTelegramLink) { app.openTelegramLink(share); return; }
    window.open(share, "_blank", "noopener");
  }

  function audio(){
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function tone(freq, dur, delay, type){
    var ctx = audio();
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function playMove(){ tone(660, 0.07, 0, "sine"); }
  function playNope(){ tone(196, 0.08, 0, "square"); }
  function playFail(){ tone(146, 0.22, 0, "sawtooth"); }
  function playWin(){ tone(523, 0.1, 0, "sine"); tone(659, 0.1, 0.1, "sine"); tone(784, 0.18, 0.2, "sine"); }

  function px(k){ return [(k % N) * S + P, ((k / N) | 0) * S + P]; }

  function startLevel(n){
    L = n;
    lvl = dailyMode ? FewestLines.genDaily(L) : gen(L);
    lvl.lim = FewestLines.limitFor(L, lvl.par, dailyMode);
    pos = lvl.s; path = [lvl.s]; won = false; failed = false; animateLast = false;
    document.getElementById("lvlabel").textContent = dailyMode ? "Daily" : "Level";
    document.getElementById("lv").textContent = dailyMode ? FewestLines.formatDaily(L) : L;
    document.getElementById("par").textContent = lvl.par;
    document.getElementById("lim").textContent = lvl.lim;
    var chb = document.getElementById("ch");
    if (chal && chal.L === L && chal.daily === dailyMode) {
      chb.hidden = false;
      chb.textContent = dailyMode
        ? "Friend's challenge: daily " + FewestLines.formatDaily(L) + " solved in " + chal.lines + " lines. Match or beat it."
        : "Friend's challenge: level " + L + " solved in " + chal.lines + " lines. Match or beat it.";
    } else chb.hidden = true;
    draw();
  }
  function load(n){
    dailyMode = false;
    L = Math.max(1, n);
    campaignL = L;
    startLevel(L);
  }
  function loadDaily(n){
    dailyMode = true;
    startLevel(n);
  }

  function draw(){
    var fresh = animateLast;
    animateLast = false;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var h = '<defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="var(--grid)" stroke-width="2"/></pattern>' +
      '<linearGradient id="seggrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="432" y2="432"><stop offset="0" class="segstop1"/><stop offset="1" class="segstop2"/></linearGradient>' +
      '<radialGradient id="meg" cx="0.35" cy="0.3" r="1"><stop offset="0" class="mestop1"/><stop offset="1" class="mestop2"/></radialGradient></defs>';
    var reach = {};
    if (!won && !failed) moves(lvl.b, pos % N, (pos / N) | 0).forEach(function (m) { reach[m[1] * N + m[0]] = 1; });
    for (var k = 0; k < N * N; k++) {
      var p = px(k);
      if (lvl.b[k]) { h += '<rect class="wall" x="' + (p[0] - 15) + '" y="' + (p[1] - 15) + '" width="30" height="30" rx="6"/>'; continue; }
      h += '<rect class="cell" x="' + (p[0] - 24) + '" y="' + (p[1] - 24) + '" width="48" height="48" rx="10"/>';
      h += '<circle class="dot" cx="' + p[0] + '" cy="' + p[1] + '" r="3"/>';
      if (reach[k] && !dailyMode && L <= HINT_UNTIL) h += '<circle class="opt" cx="' + p[0] + '" cy="' + p[1] + '" r="8"/>';
    }
    for (var i = 1; i < path.length; i++) {
      var a = px(path[i - 1]), c = px(path[i]);
      var newest = fresh && !reduce && i === path.length - 1;
      var len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      h += '<line class="seg' + (newest ? " fresh" : "") + '"' +
        (newest ? ' stroke-dasharray="' + len + '" stroke-dashoffset="' + len + '"' : "") +
        ' x1="' + a[0] + '" y1="' + a[1] + '" x2="' + c[0] + '" y2="' + c[1] + '"/>';
      var np = px(path[i]);
      h += '<circle class="node" cx="' + np[0] + '" cy="' + np[1] + '" r="3.2"/>';
    }
    var g = px(lvl.g); h += '<circle class="goal" cx="' + g[0] + '" cy="' + g[1] + '" r="14"/><circle class="goal2" cx="' + g[0] + '" cy="' + g[1] + '" r="5"/>';
    var m = px(pos); h += '<circle class="me" cx="' + m[0] + '" cy="' + m[1] + '" r="8"/>';
    for (var k2 = 0; k2 < N * N; k2++) {
      if (!lvl.b[k2] && !won && !failed && k2 !== pos) {
        var q = px(k2); h += '<circle class="hit" data-k="' + k2 + '" cx="' + q[0] + '" cy="' + q[1] + '" r="20"/>';
      }
    }
    document.getElementById("board").innerHTML = h;
    var used = path.length - 1;
    document.getElementById("used").textContent = used;
    var left = Math.max(0, lvl.lim - used);
    document.getElementById("progfill").style.width = Math.round(left / lvl.lim * 100) + "%";
    document.getElementById("left").textContent = left;
    document.getElementById("undo").disabled = used === 0;
    document.getElementById("next").disabled = dailyMode ? true : !(won || L <= solvedMax);
    var msg = document.getElementById("msg"), sh = document.getElementById("share");
    msg.className = won ? "ok" : failed ? "bad" : "";
    if (won) {
      msg.textContent = used <= lvl.par ? "Perfect: " + used + " lines, par is " + lvl.par + "." : "Solved in " + used + ". Par is " + lvl.par + ", try again?";
      sh.hidden = false; document.getElementById("chal").hidden = !canChallenge();
      if (chal && chal.L === L && chal.daily === dailyMode) msg.textContent += used < chal.lines ? " You beat your friend!" : used === chal.lines ? " Tie with your friend." : " Your friend did it in " + chal.lines + ".";
    } else if (failed) {
      msg.textContent = "Out of lines (limit " + lvl.lim + "). Undo or reset.";
      sh.hidden = true; document.getElementById("chal").hidden = true;
    } else {
      msg.textContent = (path.length === 1 && !dailyMode && L === HINT_UNTIL + 1) ? "From here on, possible moves are hidden. Think ahead." : "";
      sh.hidden = true; document.getElementById("chal").hidden = true;
    }
  }

  document.getElementById("board").addEventListener("click", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-k");
    if (k === null || won) return;
    k = Number(k);
    var ok = moves(lvl.b, pos % N, (pos / N) | 0).some(function (m) { return m[1] * N + m[0] === k; });
    if (!ok) {
      draw();
      var mEl = document.getElementById("msg");
      mEl.className = "bad";
      mEl.textContent = "No clear straight line to that point. It doesn't count.";
      var wrap = document.querySelector(".board-wrap");
      wrap.classList.remove("shake"); void wrap.offsetWidth; wrap.classList.add("shake");
      playNope(); return;
    }
    pos = k; path.push(pos); animateLast = true;
    if (pos === lvl.g) {
      won = true;
      document.body.classList.add("has-solved");
      if (!dailyMode && L > solvedMax) { solvedMax = L; try { localStorage.setItem("fl_solved", String(solvedMax)); } catch (err) {} }
      playWin();
    } else if (path.length - 1 >= lvl.lim) { failed = true; playFail(); }
    else playMove();
    draw();
  });
  document.getElementById("undo").onclick = function () { if (path.length > 1) { path.pop(); pos = path[path.length - 1]; won = false; failed = false; draw(); } };
  document.getElementById("reset").onclick = function () { if (dailyMode) loadDaily(L); else load(L); };
  document.getElementById("next").onclick = function () { if (!dailyMode) load(L + 1); };
  document.getElementById("prev").onclick = function () { if (dailyMode) load(campaignL); else load(L - 1); };
  document.getElementById("daily").onclick = function () { chal = null; loadDaily(FewestLines.dailyNumber(new Date())); };
  document.getElementById("chal").onclick = function () {
    var used = path.length - 1;
    var param = (dailyMode ? "d" : "c") + L + "-" + used;
    var label = dailyMode ? "daily " + FewestLines.formatDaily(L) : "#" + L;
    var text = "Can you beat me? Fewest Lines " + label + ": solved in " + used + " lines.";
    openShare(challengeUrl(param), text);
    document.getElementById("msg").textContent = "Share dialog opened.";
  };
  document.getElementById("share").onclick = function () {
    var t = "Fewest Lines " + (dailyMode ? "daily " + FewestLines.formatDaily(L) : "#" + L) + ": " + (path.length - 1) + " lines (par " + lvl.par + ")";
    var m = document.getElementById("msg");
    try { navigator.clipboard.writeText(t).then(function () { m.textContent = "Copied: " + t; }, function () { m.textContent = t; }); } catch (err) { m.textContent = t; }
  };

  try { solvedMax = Number(localStorage.getItem("fl_solved")) || 0; } catch (err) {}
  if (solvedMax > 0) document.body.classList.add("has-solved");
  campaignL = Math.max(1, solvedMax + 1);

  var app = tg();
  if (app) {
    applyTheme(app);
    showName(app);
    if (app.onEvent) app.onEvent("themeChanged", function () { applyTheme(app); });
    app.expand();
  }
  var started = FewestLines.parseStartParam(readStartParam(app));
  if (started && started.daily) { chal = started; loadDaily(started.L); }
  else if (started) { chal = started; load(started.L); }
  else load(solvedMax + 1);
  if (app && app.ready) app.ready();
}
