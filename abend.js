/* ============================================
   Gedichte deuten – Gedicht-Werkstatt (Zusatzstunde „Abend“)
   Farbig unterstreichen, Hebungen/Senkungen, Reimschema.
   Gespeichert wird nur im localStorage dieses Geräts.
   ============================================ */

(function () {
  "use strict";

  var root = document.querySelector("[data-werkstatt]");
  if (!root) return;
  var KEY = "gi:" + root.getAttribute("data-werkstatt");

  /* Silben mit | getrennt; „/“ ist die barocke Virgel (Komma). Leere Zeile = Strophenende. */
  var POEM = [
    "Der schnel|le Tag ist hin / die Nacht schwingt ih|re Fahn /",
    "Und führt die Ster|nen auff. Der Men|schen mü|den Scha|ren",
    "Ver|las|sen Feld und Werck / Wo Thir und Voe|gel wa|ren",
    "Traurt itzt die Ein|sam|keit. Wie ist die Zeit ver|than!",
    "",
    "Der Port naht mehr und mehr sich / zu der Gli|der Kahn.",
    "Gleich wie diß Licht ver|fil / so wird in we|nig Jah|ren",
    "Ich / du / und was man hat / und was man siht / hin|fah|ren.",
    "Diß Le|ben koemmt mir vor als ei|ne Ren|ne|bahn.",
    "",
    "Laß hoech|ster Gott mich doch nicht auff dem Lauff|platz glei|ten",
    "Laß mich nicht Ach / nicht Pracht / nicht Lust / nicht angst ver|lei|ten!",
    "Dein e|wig hel|ler Glantz sey von und ne|ben mir /",
    "",
    "Laß / wenn der mue|de Leib ent|schlaefft / die See|le wa|chen",
    "Und wenn der letz|te Tag wird mit mir A|bend ma|chen /",
    "So reiß mich aus dem Thal der Fin|ster|nueß zu dir."
  ];
  var RHYME = ["a", "b", "b", "a", "a", "b", "b", "a", "c", "c", "d", "e", "e", "d"];
  var COLORS = {
    zeit: "Zeit und Vergänglichkeit",
    bild: "Bilder für das Leben",
    dunkel: "Nacht, Dunkel und Tod",
    gott: "Gott, Licht und Ewigkeit"
  };

  /* ---------- Zustand ---------- */
  var st = { u: {}, m: {}, r: {} };
  try {
    var raw = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (raw && typeof raw === "object") st = { u: raw.u || {}, m: raw.m || {}, r: raw.r || {} };
  } catch (e) { /* ignorieren */ }
  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignorieren */ }
  }

  /* ---------- Aufbau ---------- */
  var poemEl = root.querySelector(".ws-poem");
  var syllables = [];   // {el, word, line, pos}
  var lines = [];       // {el, slot, sylIdx:[]}
  var wordCount = 0, lineNo = 0;
  var stanza = document.createElement("div");
  stanza.className = "ws-stanza";
  poemEl.appendChild(stanza);

  POEM.forEach(function (text) {
    if (!text) {
      stanza = document.createElement("div");
      stanza.className = "ws-stanza";
      poemEl.appendChild(stanza);
      return;
    }
    lineNo++;
    var row = document.createElement("div");
    row.className = "ws-line" + (lineNo % 5 === 0 ? " n5" : "");
    var num = document.createElement("span");
    num.className = "ws-num";
    num.textContent = String(lineNo);
    num.setAttribute("aria-hidden", "true");
    var t = document.createElement("span");
    t.className = "ws-text";
    var info = { el: row, sylIdx: [], n: lineNo };
    var pos = 0;
    text.split(" ").forEach(function (tok, ti) {
      if (ti > 0) t.appendChild(document.createTextNode(" "));
      if (tok === "/") { var v = document.createElement("span"); v.className = "ws-virgel"; v.textContent = "/"; t.appendChild(v); return; }
      var w = wordCount++;
      var wEl = document.createElement("span");
      wEl.className = "ws-word";
      wEl.setAttribute("data-w", String(w));
      tok.split("|").forEach(function (sy) {
        var s = document.createElement("span");
        s.className = "ws-syl";
        s.textContent = sy;
        s.setAttribute("data-s", String(syllables.length));
        info.sylIdx.push(syllables.length);
        syllables.push({ el: s, word: w, line: lineNo, pos: pos++ });
        wEl.appendChild(s);
      });
      t.appendChild(wEl);
    });
    var slot = document.createElement("button");
    slot.type = "button";
    slot.className = "ws-rhyme";
    slot.setAttribute("data-line", String(lineNo));
    slot.setAttribute("aria-label", "Reimbuchstabe für Vers " + lineNo);
    info.slot = slot;
    row.appendChild(num);
    row.appendChild(t);
    row.appendChild(slot);
    stanza.appendChild(row);
    lines.push(info);
  });

  /* ---------- Darstellung ---------- */
  function paint() {
    root.querySelectorAll(".ws-word").forEach(function (w) {
      var c = st.u[w.getAttribute("data-w")];
      w.className = "ws-word" + (c ? " u-" + c : "");
    });
    syllables.forEach(function (s, i) {
      var m = st.m[i];
      s.el.classList.toggle("m-h", m === "h");
      s.el.classList.toggle("m-s", m === "s");
      s.el.classList.remove("wrong", "right");
    });
    lines.forEach(function (l) {
      var r = st.r[l.n] || "";
      l.slot.textContent = r || "·";
      l.slot.classList.toggle("empty", !r);
      l.slot.classList.remove("wrong", "right");
    });
  }

  /* ---------- Werkzeuge ---------- */
  var mode = "u", color = "zeit";
  var feedback = root.querySelector(".ws-feedback");
  function say(t) { feedback.textContent = t || ""; }

  root.querySelectorAll("[data-mode]").forEach(function (b) {
    b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); });
  });
  function setMode(m) {
    mode = m;
    root.setAttribute("data-current", m);
    root.querySelectorAll("[data-mode]").forEach(function (b) {
      var on = b.getAttribute("data-mode") === m;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.classList.toggle("active", on);
    });
    root.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== m; });
    say("");
    paint();
  }
  root.querySelectorAll("[data-color]").forEach(function (b) {
    b.addEventListener("click", function () {
      color = b.getAttribute("data-color");
      root.querySelectorAll("[data-color]").forEach(function (x) {
        var on = x === b;
        x.classList.toggle("active", on);
        x.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });

  /* Unterstreichen: Wort antippen oder darüberziehen */
  var painting = false, strokeMode = null, lastW = null;
  function underline(wEl) {
    if (!wEl || wEl === lastW) return;
    lastW = wEl;
    var id = wEl.getAttribute("data-w");
    if (strokeMode === "erase") delete st.u[id]; else st.u[id] = strokeMode;
    var c = st.u[id];
    wEl.className = "ws-word" + (c ? " u-" + c : "");
  }
  poemEl.addEventListener("pointerdown", function (e) {
    if (mode === "u") {
      var w = e.target.closest(".ws-word");
      if (!w) return;
      e.preventDefault();
      painting = true; lastW = null;
      var cur = st.u[w.getAttribute("data-w")];
      strokeMode = color === "erase" ? "erase" : (cur === color ? "erase" : color);
      underline(w);
    }
  });
  poemEl.addEventListener("pointermove", function (e) {
    if (!painting) return;
    e.preventDefault();
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var w = el && el.closest ? el.closest(".ws-word") : null;
    if (w && poemEl.contains(w)) underline(w);
  });
  document.addEventListener("pointerup", function () { if (painting) { painting = false; save(); } });
  document.addEventListener("pointercancel", function () { if (painting) { painting = false; save(); } });

  /* Hebungen/Senkungen und Reim: Antippen */
  poemEl.addEventListener("click", function (e) {
    if (mode === "m") {
      var s = e.target.closest(".ws-syl");
      if (!s) return;
      var i = s.getAttribute("data-s");
      var cur = st.m[i];
      if (!cur) st.m[i] = "h"; else if (cur === "h") st.m[i] = "s"; else delete st.m[i];
      save(); paint();
    } else if (mode === "r") {
      var slot = e.target.closest(".ws-rhyme");
      if (!slot) return;
      var n = slot.getAttribute("data-line");
      var order = ["", "a", "b", "c", "d", "e", "f"];
      var next = order[(order.indexOf(st.r[n] || "") + 1) % order.length];
      if (next) st.r[n] = next; else delete st.r[n];
      save(); paint();
    }
  });

  /* ---------- Prüfen und Lösungen ---------- */
  function checkMeter() {
    paint();
    var marked = 0, right = 0;
    syllables.forEach(function (s, i) {
      var m = st.m[i];
      if (!m) return;
      marked++;
      var want = s.pos % 2 === 1 ? "h" : "s";
      var ok = m === want;
      if (ok) right++;
      s.el.classList.add(ok ? "right" : "wrong");
    });
    if (!marked) { say("Du hast noch keine Silbe markiert. Tippe Silben an: einmal = betont (x́), zweimal = unbetont (x)."); return; }
    say(right + " von " + marked + " markierten Silben stimmen mit dem Versmaß überein." +
      (right < marked ? " Rot umrandete Silben noch einmal prüfen. Tipp: Lies den Vers laut und klopfe den Takt mit." : " Sehr gut!"));
  }
  function solveMeter(onlyFirstStanza) {
    syllables.forEach(function (s, i) {
      if (onlyFirstStanza && s.line > 4) return;
      st.m[i] = s.pos % 2 === 1 ? "h" : "s";
    });
    save(); paint();
    say(onlyFirstStanza ? "Lösung für Vers 1–4 eingetragen." : "Lösung für alle Verse eingetragen.");
  }
  function checkRhyme() {
    paint();
    var filled = lines.filter(function (l) { return st.r[l.n]; });
    if (!filled.length) { say("Tippe rechts neben jedem Vers auf den Punkt, um einen Reimbuchstaben einzutragen."); return; }
    // Gleiche Struktur zählt auch mit anderen Buchstaben
    var map = {}, rev = {}, right = 0;
    lines.forEach(function (l, i) {
      var r = st.r[l.n];
      if (!r) return;
      var want = RHYME[i];
      var ok = (map[r] === undefined || map[r] === want) && (rev[want] === undefined || rev[want] === r);
      if (ok) { map[r] = want; rev[want] = r; right++; }
      l.slot.classList.add(ok ? "right" : "wrong");
    });
    say(right + " von " + filled.length + " Reimbuchstaben passen." +
      (filled.length < 14 ? " Es fehlen noch " + (14 - filled.length) + " Verse." : "") +
      (right === 14 ? " Das Reimschema ist vollständig richtig!" : ""));
  }
  function solveRhyme() {
    lines.forEach(function (l, i) { st.r[l.n] = RHYME[i]; });
    save(); paint();
    say("Lösung eingetragen: abba abba ccd eed.");
  }

  root.querySelector("[data-act='check-m']").addEventListener("click", checkMeter);
  root.querySelector("[data-act='solve-m1']").addEventListener("click", function () { solveMeter(true); });
  root.querySelector("[data-act='solve-m']").addEventListener("click", function () { solveMeter(false); });
  // Zäsur nach der dritten Hebung (6. Silbe) jedes Verses
  syllables.forEach(function (s) { if (s.pos === 5) s.el.classList.add("z-after"); });
  var zBtn = root.querySelector("[data-act='zaesur']");
  zBtn.addEventListener("click", function () {
    var on = !root.classList.contains("show-z");
    root.classList.toggle("show-z", on);
    zBtn.setAttribute("aria-pressed", on ? "true" : "false");
    zBtn.classList.toggle("active", on);
    say(on ? "Die Zäsur ‖ liegt in jedem Vers nach der dritten Hebung. Vergleiche: Fällt sie immer mit einem Satzzeichen zusammen?" : "");
  });
  root.querySelector("[data-act='check-r']").addEventListener("click", checkRhyme);
  root.querySelector("[data-act='solve-r']").addEventListener("click", solveRhyme);
  root.querySelectorAll("[data-clear]").forEach(function (b) {
    b.addEventListener("click", function () {
      var what = b.getAttribute("data-clear");
      if (!window.confirm("Alle Einträge dieses Werkzeugs löschen?")) return;
      st[what] = {};
      save(); paint(); say("Gelöscht.");
    });
  });

  setMode("u");
})();
