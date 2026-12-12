/* ============================================
   Gedichte deuten – Lernlandkarte (Begriffskarte)
   Läuft komplett im Browser. Gespeichert wird nur im
   localStorage dieses Geräts, nichts wird übertragen.
   ============================================ */

(function () {
  "use strict";

  var root = document.querySelector("[data-lernlandkarte]");
  if (!root) return;

  var KEY = "gi:" + root.getAttribute("data-lernlandkarte");
  var W = 1600, H = 1000;
  var KINDS = {
    center: "Thema",
    cat: "Oberbegriff",
    term: "Begriff",
    sign: "Erkennungszeichen im Gedicht"
  };
  var KIND_ORDER = ["cat", "term", "sign"];

  var START = {
    nodes: [
      { id: "n1", x: 720, y: 460, text: "Barock", kind: "center" },
      { id: "n2", x: 690, y: 170, text: "Geschichte", kind: "cat" },
      { id: "n3", x: 1110, y: 330, text: "Weltbild", kind: "cat" },
      { id: "n4", x: 1050, y: 720, text: "Motive", kind: "cat" },
      { id: "n5", x: 380, y: 720, text: "Form", kind: "cat" },
      { id: "n6", x: 300, y: 330, text: "Gryphius", kind: "cat" }
    ],
    edges: []
  };

  var SUGGESTIONS = [
    "Dreißigjähriger Krieg (1618–1648)", "Pest und Hunger", "Absolutismus", "Pracht der Höfe",
    "Diesseits", "Jenseits / Gott", "Vergänglichkeit", "Vanitas", "Memento mori", "Carpe diem",
    "Antithese", "Sonett", "Alexandriner", "Zäsur", "Regelpoetik (Opitz)",
    "„Es ist alles eitel“", "„Abend“"
  ];

  /* ---------- Zustand ---------- */
  var state = load();
  var scale = 1;
  var selected = null;      // {type:'node'|'edge', id}
  var connectFrom = null;   // id, wenn Verbinden aktiv
  var connecting = false;

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.nodes) && Array.isArray(s.edges)) return s;
      }
    } catch (e) { /* ignorieren */ }
    return JSON.parse(JSON.stringify(START));
  }
  var saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignorieren */ }
    }, 250);
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function node(id) { for (var i = 0; i < state.nodes.length; i++) if (state.nodes[i].id === id) return state.nodes[i]; return null; }
  function edge(id) { for (var i = 0; i < state.edges.length; i++) if (state.edges[i].id === id) return state.edges[i]; return null; }

  /* ---------- Aufbau der Oberfläche ---------- */
  root.innerHTML =
    '<div class="lk-toolbar" role="toolbar" aria-label="Werkzeuge der Lernlandkarte">' +
      '<button type="button" class="btn-primary" data-act="add">+ Karte</button>' +
      '<button type="button" data-act="connect" aria-pressed="false">Verbinden</button>' +
      '<span class="lk-sep" aria-hidden="true"></span>' +
      '<button type="button" data-act="edit" disabled>Text ändern</button>' +
      '<button type="button" data-act="kind" disabled>Farbe</button>' +
      '<button type="button" data-act="delete" disabled>Löschen</button>' +
      '<span class="lk-sep" aria-hidden="true"></span>' +
      '<button type="button" data-act="zoomout" aria-label="Verkleinern">−</button>' +
      '<button type="button" data-act="zoomin" aria-label="Vergrößern">+</button>' +
      '<span class="lk-sep" aria-hidden="true"></span>' +
      '<button type="button" data-act="png">Als Bild speichern</button>' +
      '<button type="button" data-act="reset">Neu beginnen</button>' +
    '</div>' +
    '<p class="lk-status" aria-live="polite"></p>' +
    '<div class="lk-scroll"><div class="lk-sizer"><div class="lk-board">' +
      '<svg class="lk-edges" width="' + W + '" height="' + H + '" aria-hidden="true">' +
        '<defs><marker id="lk-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">' +
        '<path d="M0,0 L10,5 L0,10 z" class="lk-arrowhead"></path></marker></defs>' +
        '<g class="lk-lines"></g></svg>' +
      '<div class="lk-labels"></div><div class="lk-nodes"></div>' +
    '</div></div></div>' +
    '<div class="lk-legend">' +
      '<span><i class="lk-dot center"></i>Thema</span>' +
      '<span><i class="lk-dot cat"></i>Oberbegriff</span>' +
      '<span><i class="lk-dot term"></i>Begriff</span>' +
      '<span><i class="lk-dot sign"></i>Erkennungszeichen im Gedicht</span>' +
    '</div>' +
    '<div class="lk-bank"><p class="lk-bank-title">Begriffsspeicher: antippen, um eine Karte hinzuzufügen</p><div class="lk-chips"></div></div>' +
    '<div class="lk-modal" hidden><div class="lk-dialog" role="dialog" aria-modal="true" aria-labelledby="lk-dlg-title">' +
      '<p id="lk-dlg-title" class="lk-dlg-title"></p>' +
      '<textarea class="lk-dlg-input" rows="3"></textarea>' +
      '<div class="lk-dlg-kinds" hidden></div>' +
      '<div class="lk-dlg-actions"><button type="button" data-dlg="cancel">Abbrechen</button><button type="button" class="btn-primary" data-dlg="ok">OK</button></div>' +
    '</div></div>';

  var scroll = root.querySelector(".lk-scroll");
  var sizer = root.querySelector(".lk-sizer");
  var board = root.querySelector(".lk-board");
  var linesG = root.querySelector(".lk-lines");
  var labelsBox = root.querySelector(".lk-labels");
  var nodesBox = root.querySelector(".lk-nodes");
  var statusEl = root.querySelector(".lk-status");
  var btn = function (a) { return root.querySelector('[data-act="' + a + '"]'); };

  function status(t) { statusEl.textContent = t || ""; }

  /* ---------- Dialog ---------- */
  var modal = root.querySelector(".lk-modal");
  var dlgTitle = root.querySelector(".lk-dlg-title");
  var dlgInput = root.querySelector(".lk-dlg-input");
  var dlgKinds = root.querySelector(".lk-dlg-kinds");
  var dlgDone = null;
  function ask(title, value, withKind, kind) {
    return new Promise(function (resolve) {
      dlgTitle.textContent = title;
      dlgInput.value = value || "";
      dlgKinds.hidden = !withKind;
      if (withKind) {
        dlgKinds.innerHTML = KIND_ORDER.map(function (k) {
          return '<label><input type="radio" name="lk-kind" value="' + k + '"' + (k === (kind || "term") ? " checked" : "") +
            '> <i class="lk-dot ' + k + '"></i>' + KINDS[k] + '</label>';
        }).join("");
      }
      modal.hidden = false;
      setTimeout(function () { dlgInput.focus(); dlgInput.select(); }, 30);
      dlgDone = function (ok) {
        modal.hidden = true;
        var k = withKind ? (dlgKinds.querySelector("input:checked") || {}).value : null;
        dlgDone = null;
        resolve(ok ? { text: dlgInput.value.trim(), kind: k } : null);
      };
    });
  }
  root.querySelector('[data-dlg="ok"]').addEventListener("click", function () { if (dlgDone) dlgDone(true); });
  root.querySelector('[data-dlg="cancel"]').addEventListener("click", function () { if (dlgDone) dlgDone(false); });
  dlgInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (dlgDone) dlgDone(true); }
    if (e.key === "Escape") { if (dlgDone) dlgDone(false); }
  });

  /* ---------- Zeichnen ---------- */
  function render() {
    nodesBox.innerHTML = "";
    state.nodes.forEach(function (n) {
      var el = document.createElement("div");
      el.className = "lk-node " + n.kind + (selected && selected.type === "node" && selected.id === n.id ? " selected" : "") +
        (connectFrom === n.id ? " source" : "");
      el.style.left = n.x + "px";
      el.style.top = n.y + "px";
      el.textContent = n.text;
      el.setAttribute("data-id", n.id);
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", KINDS[n.kind] + ": " + n.text);
      nodesBox.appendChild(el);
    });
    renderEdges();
    updateButtons();
  }

  function rectOf(id) {
    var el = nodesBox.querySelector('[data-id="' + id + '"]');
    if (!el) return null;
    return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  }
  function borderPoint(r, tx, ty) {
    var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    var dx = tx - cx, dy = ty - cy;
    if (dx === 0 && dy === 0) return { x: cx, y: cy };
    var sx = (r.w / 2 + 6) / Math.abs(dx || 1e-9), sy = (r.h / 2 + 6) / Math.abs(dy || 1e-9);
    var s = Math.min(sx, sy);
    return { x: cx + dx * s, y: cy + dy * s };
  }
  function edgeGeom(e) {
    var a = rectOf(e.from), b = rectOf(e.to);
    if (!a || !b) return null;
    var p1 = borderPoint(a, b.x + b.w / 2, b.y + b.h / 2);
    var p2 = borderPoint(b, a.x + a.w / 2, a.y + a.h / 2);
    return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
  }
  function renderEdges() {
    var ns = "http://www.w3.org/2000/svg";
    linesG.innerHTML = "";
    labelsBox.innerHTML = "";
    state.edges.forEach(function (e) {
      var g = edgeGeom(e);
      if (!g) return;
      var isSel = selected && selected.type === "edge" && selected.id === e.id;
      var hit = document.createElementNS(ns, "line");
      ["x1", "y1", "x2", "y2"].forEach(function (k) { hit.setAttribute(k, g[k]); });
      hit.setAttribute("class", "lk-hit");
      hit.setAttribute("data-edge", e.id);
      linesG.appendChild(hit);
      var line = document.createElementNS(ns, "line");
      ["x1", "y1", "x2", "y2"].forEach(function (k) { line.setAttribute(k, g[k]); });
      line.setAttribute("class", "lk-line" + (isSel ? " selected" : ""));
      line.setAttribute("marker-end", "url(#lk-arrow)");
      linesG.appendChild(line);
      var lab = document.createElement("button");
      lab.type = "button";
      lab.className = "lk-label" + (e.label ? "" : " empty") + (isSel ? " selected" : "");
      lab.textContent = e.label || "…";
      lab.setAttribute("data-edge", e.id);
      lab.setAttribute("aria-label", "Verbindung" + (e.label ? ": " + e.label : " ohne Beschriftung"));
      lab.style.left = g.mx + "px";
      lab.style.top = g.my + "px";
      labelsBox.appendChild(lab);
    });
  }

  function updateButtons() {
    var has = !!selected;
    btn("edit").disabled = !has;
    btn("delete").disabled = !has;
    btn("kind").disabled = !(selected && selected.type === "node" && node(selected.id) && node(selected.id).kind !== "center");
    btn("edit").textContent = selected && selected.type === "edge" ? "Beschriftung ändern" : "Text ändern";
    btn("connect").setAttribute("aria-pressed", connecting ? "true" : "false");
    btn("connect").classList.toggle("active", connecting);
  }

  function applyScale() {
    board.style.transform = "scale(" + scale + ")";
    sizer.style.width = (W * scale) + "px";
    sizer.style.height = (H * scale) + "px";
  }

  /* ---------- Aktionen ---------- */
  function visibleCenter() {
    return {
      x: (scroll.scrollLeft + scroll.clientWidth / 2) / scale,
      y: (scroll.scrollTop + scroll.clientHeight / 2) / scale
    };
  }
  function freeSpot(c) {
    var bw = 200, bh = 64;
    var rects = state.nodes.map(function (n) { return rectOf(n.id); }).filter(Boolean);
    function free(x, y) {
      if (x < 10 || y < 10 || x + bw > W - 10 || y + bh > H - 10) return false;
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        if (x < r.x + r.w + 16 && x + bw + 16 > r.x && y < r.y + r.h + 16 && y + bh + 16 > r.y) return false;
      }
      return true;
    }
    var x0 = c.x - bw / 2, y0 = c.y - bh / 2;
    for (var ring = 0; ring < 14; ring++) {
      var steps = Math.max(1, ring * 8);
      for (var k = 0; k < steps; k++) {
        var a = (k / steps) * Math.PI * 2;
        var x = Math.round(x0 + Math.cos(a) * ring * 70), y = Math.round(y0 + Math.sin(a) * ring * 45);
        if (free(x, y)) return { x: x, y: y };
      }
    }
    return { x: Math.round(Math.max(10, Math.min(W - bw, x0))), y: Math.round(Math.max(10, Math.min(H - bh, y0))) };
  }
  function addNode(text, kind) {
    var spot = freeSpot(visibleCenter());
    var n = { id: uid("n"), x: spot.x, y: spot.y, text: text, kind: kind || "term" };
    state.nodes.push(n);
    selected = { type: "node", id: n.id };
    save(); render();
    status("Karte hinzugefügt. Zum Verschieben mit dem Finger ziehen.");
  }

  function onSelect(sel) {
    if (connecting && sel && sel.type === "node") {
      if (!connectFrom) {
        connectFrom = sel.id;
        render();
        status("Jetzt die zweite Karte antippen, zu der der Pfeil führen soll.");
        return;
      }
      if (connectFrom === sel.id) { connectFrom = null; render(); status("Erste Karte wieder abgewählt."); return; }
      var from = connectFrom, to = sel.id;
      connectFrom = null; connecting = false;
      render();
      ask("Pfeil beschriften (z. B. „führt zu“, „zeigt sich in“). Darf auch leer bleiben.", "").then(function (r) {
        if (!r) { status("Verbinden abgebrochen."); return; }
        var e = { id: uid("e"), from: from, to: to, label: r.text };
        state.edges.push(e);
        selected = { type: "edge", id: e.id };
        save(); render();
        status("Verbindung erstellt.");
      });
      return;
    }
    selected = sel;
    render();
    status(sel ? (sel.type === "node" ? "Karte ausgewählt." : "Verbindung ausgewählt.") : "");
  }

  root.querySelector(".lk-toolbar").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]");
    if (!b || b.disabled) return;
    var act = b.getAttribute("data-act");
    if (act === "add") {
      ask("Text der neuen Karte", "", true, "term").then(function (r) {
        if (r && r.text) addNode(r.text, r.kind);
      });
    } else if (act === "connect") {
      connecting = !connecting;
      connectFrom = null;
      if (connecting) selected = null;
      render();
      status(connecting ? "Erste Karte antippen, von der der Pfeil ausgeht." : "Verbinden beendet.");
    } else if (act === "edit" && selected) {
      if (selected.type === "node") {
        var n = node(selected.id);
        if (!n) return;
        ask("Text der Karte ändern", n.text, n.kind !== "center", n.kind).then(function (r) {
          if (!r || !r.text) return;
          n.text = r.text;
          if (r.kind) n.kind = r.kind;
          save(); render();
        });
      } else {
        var e = edge(selected.id);
        if (!e) return;
        ask("Beschriftung des Pfeils", e.label).then(function (r) {
          if (!r) return;
          e.label = r.text;
          save(); render();
        });
      }
    } else if (act === "kind" && selected && selected.type === "node") {
      var nk = node(selected.id);
      if (!nk || nk.kind === "center") return;
      nk.kind = KIND_ORDER[(KIND_ORDER.indexOf(nk.kind) + 1) % KIND_ORDER.length];
      save(); render();
      status("Jetzt: " + KINDS[nk.kind] + ".");
    } else if (act === "delete" && selected) {
      if (selected.type === "node") {
        var id = selected.id;
        state.nodes = state.nodes.filter(function (x) { return x.id !== id; });
        state.edges = state.edges.filter(function (x) { return x.from !== id && x.to !== id; });
        status("Karte gelöscht.");
      } else {
        var eid = selected.id;
        state.edges = state.edges.filter(function (x) { return x.id !== eid; });
        status("Verbindung gelöscht.");
      }
      selected = null;
      save(); render();
    } else if (act === "zoomin" || act === "zoomout") {
      var c = visibleCenter();
      scale = Math.max(0.4, Math.min(1.6, Math.round((scale + (act === "zoomin" ? 0.15 : -0.15)) * 100) / 100));
      applyScale();
      scroll.scrollLeft = c.x * scale - scroll.clientWidth / 2;
      scroll.scrollTop = c.y * scale - scroll.clientHeight / 2;
    } else if (act === "png") {
      exportPng();
    } else if (act === "reset") {
      if (window.confirm("Die ganze Lernlandkarte löschen und neu beginnen?")) {
        state = JSON.parse(JSON.stringify(START));
        selected = null; connecting = false; connectFrom = null;
        save(); render();
        status("Neue Lernlandkarte begonnen.");
      }
    }
  });

  /* Begriffsspeicher */
  var chips = root.querySelector(".lk-chips");
  SUGGESTIONS.forEach(function (t) {
    var c = document.createElement("button");
    c.type = "button";
    c.className = "lk-chip";
    c.textContent = t;
    c.addEventListener("click", function () { addNode(t, "term"); });
    chips.appendChild(c);
  });

  /* ---------- Ziehen und Antippen ---------- */
  var drag = null;
  board.addEventListener("pointerdown", function (ev) {
    var nEl = ev.target.closest(".lk-node");
    if (nEl) {
      var n = node(nEl.getAttribute("data-id"));
      if (!n) return;
      ev.preventDefault();
      nEl.setPointerCapture(ev.pointerId);
      drag = { id: n.id, el: nEl, sx: ev.clientX, sy: ev.clientY, ox: n.x, oy: n.y, moved: false };
      return;
    }
    var eEl = ev.target.closest("[data-edge]");
    if (eEl) { onSelect({ type: "edge", id: eEl.getAttribute("data-edge") }); return; }
    if (ev.target === board || ev.target.closest(".lk-edges")) {
      if (connecting) return;
      if (selected) onSelect(null);
    }
  });
  board.addEventListener("pointermove", function (ev) {
    if (!drag) return;
    var dx = (ev.clientX - drag.sx) / scale, dy = (ev.clientY - drag.sy) / scale;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
    drag.moved = true;
    var n = node(drag.id);
    n.x = Math.round(Math.max(0, Math.min(W - drag.el.offsetWidth, drag.ox + dx)));
    n.y = Math.round(Math.max(0, Math.min(H - drag.el.offsetHeight, drag.oy + dy)));
    drag.el.style.left = n.x + "px";
    drag.el.style.top = n.y + "px";
    renderEdges();
  });
  function endDrag() {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.moved) { save(); render(); }
    else onSelect({ type: "node", id: d.id });
  }
  board.addEventListener("pointerup", endDrag);
  board.addEventListener("pointercancel", endDrag);
  nodesBox.addEventListener("keydown", function (ev) {
    var nEl = ev.target.closest(".lk-node");
    if (nEl && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); onSelect({ type: "node", id: nEl.getAttribute("data-id") }); }
  });

  /* ---------- Als Bild speichern ---------- */
  function wrapLines(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], line = "";
    words.forEach(function (w) {
      var t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }
  function exportPng() {
    if (!state.nodes.length) return;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var rects = {};
    state.nodes.forEach(function (n) {
      var r = rectOf(n.id); rects[n.id] = r;
      minX = Math.min(minX, r.x); minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.w); maxY = Math.max(maxY, r.y + r.h);
    });
    var pad = 40, k = 2;
    var cw = maxX - minX + pad * 2, ch = maxY - minY + pad * 2 + 40;
    var cv = document.createElement("canvas");
    cv.width = cw * k; cv.height = ch * k;
    var ctx = cv.getContext("2d");
    ctx.scale(k, k);
    ctx.translate(pad - minX, pad - minY + 40);
    var css = getComputedStyle(root);
    var col = function (v, d) { return (css.getPropertyValue(v) || "").trim() || d; };
    var colors = {
      bg: "#ffffff", text: "#22201c", line: "#5d584f",
      center: ["#7a2e2e", "#ffffff"], cat: ["#e3ebf3", "#1f3a55"], term: ["#ffffff", "#22201c"], sign: ["#e2f0e4", "#1f4a28"]
    };
    ctx.fillStyle = colors.bg;
    ctx.fillRect(minX - pad, minY - pad - 40, cw, ch);
    ctx.fillStyle = colors.text;
    ctx.font = "bold 18px " + col("--font-ui", "sans-serif");
    ctx.textBaseline = "top";
    ctx.fillText("Lernlandkarte Barock", minX - pad + 20, minY - pad - 24);
    ctx.lineWidth = 2;
    state.edges.forEach(function (e) {
      var g = edgeGeom(e); if (!g) return;
      ctx.strokeStyle = colors.line;
      ctx.beginPath(); ctx.moveTo(g.x1, g.y1); ctx.lineTo(g.x2, g.y2); ctx.stroke();
      var ang = Math.atan2(g.y2 - g.y1, g.x2 - g.x1);
      ctx.fillStyle = colors.line;
      ctx.beginPath();
      ctx.moveTo(g.x2, g.y2);
      ctx.lineTo(g.x2 - 12 * Math.cos(ang - 0.4), g.y2 - 12 * Math.sin(ang - 0.4));
      ctx.lineTo(g.x2 - 12 * Math.cos(ang + 0.4), g.y2 - 12 * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
      if (e.label) {
        ctx.font = "italic 14px " + col("--font-ui", "sans-serif");
        var tw = ctx.measureText(e.label).width;
        ctx.fillStyle = colors.bg;
        ctx.fillRect(g.mx - tw / 2 - 6, g.my - 11, tw + 12, 22);
        ctx.fillStyle = colors.text;
        ctx.textBaseline = "middle";
        ctx.fillText(e.label, g.mx - tw / 2, g.my);
        ctx.textBaseline = "top";
      }
    });
    state.nodes.forEach(function (n) {
      var r = rects[n.id], c = colors[n.kind] || colors.term;
      ctx.fillStyle = c[0];
      ctx.strokeStyle = n.kind === "term" ? "#b9b2a5" : c[0] === "#ffffff" ? "#b9b2a5" : c[0];
      ctx.lineWidth = 1.5;
      var rad = 10;
      ctx.beginPath();
      ctx.moveTo(r.x + rad, r.y);
      ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
      ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
      ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
      ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c[1];
      var fs = n.kind === "center" ? 22 : n.kind === "cat" ? 17 : 15;
      ctx.font = (n.kind === "term" || n.kind === "sign" ? "" : "bold ") + fs + "px " + col("--font-ui", "sans-serif");
      var lines = wrapLines(ctx, n.text, r.w - 24);
      var lh = fs * 1.25, ty = r.y + (r.h - lines.length * lh) / 2;
      lines.forEach(function (l, i) {
        var lw = ctx.measureText(l).width;
        ctx.fillText(l, r.x + (r.w - lw) / 2, ty + i * lh);
      });
    });
    cv.toBlob(function (blob) {
      if (!blob) { status("Das Bild konnte nicht erstellt werden."); return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "Lernlandkarte-Barock.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      status("Bild gespeichert (Lernlandkarte-Barock.png).");
    }, "image/png");
  }

  /* ---------- Start ---------- */
  applyScale();
  render();
  // Mitte der Karte zeigen
  setTimeout(function () {
    scroll.scrollLeft = (W * scale - scroll.clientWidth) / 2;
    scroll.scrollTop = (H * scale - scroll.clientHeight) / 2 - 80;
  }, 0);
  window.addEventListener("resize", function () { renderEdges(); });
})();
