/* ============================================
   Gedichte deuten – Interaktive Elemente
   Alles läuft lokal im Browser. Gespeichert wird nur im
   localStorage des jeweiligen Geräts, nichts wird übertragen.
   ============================================ */

(function () {
  "use strict";

  var PREFIX = "gi:";

  /* ---------- Speicher (fehlertolerant) ---------- */
  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(PREFIX + key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(PREFIX + key, value); } catch (e) { /* ignorieren */ }
    },
    remove: function (key) {
      try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* ignorieren */ }
    }
  };

  /* ---------- Navigation (Mobil) ---------- */
  function initNav() {
    var btn = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".site-nav");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------- Quiz ---------- */
  function initQuiz() {
    document.querySelectorAll(".quiz .q").forEach(function (q) {
      var fb = q.querySelector(".feedback");
      q.querySelectorAll(".opt").forEach(function (opt) {
        opt.addEventListener("click", function () {
          var right = opt.dataset.correct === "true";
          q.querySelectorAll(".opt").forEach(function (o) { o.classList.remove("correct", "wrong"); });
          opt.classList.add(right ? "correct" : "wrong");
          if (fb) {
            fb.className = "feedback " + (right ? "ok" : "no");
            fb.textContent = (right ? "Richtig. " : "Noch nicht. ") + (opt.dataset.fb || "");
          }
        });
      });
    });
  }

  /* ---------- Zuordnungsübungen ---------- */
  function initMatch() {
    document.querySelectorAll(".match").forEach(function (m) {
      var selects = m.querySelectorAll("select");
      var result = m.querySelector(".result");
      var check = m.querySelector(".check");
      var reset = m.querySelector(".reset");
      if (check) check.addEventListener("click", function () {
        var count = 0;
        selects.forEach(function (s) {
          var ok = s.value === s.dataset.solution;
          s.classList.remove("right", "false");
          s.classList.add(ok ? "right" : "false");
          if (ok) count++;
        });
        if (result) result.textContent = count + " von " + selects.length + " richtig.";
      });
      if (reset) reset.addEventListener("click", function () {
        selects.forEach(function (s) { s.selectedIndex = 0; s.classList.remove("right", "false"); });
        if (result) result.textContent = "";
      });
    });
  }

  /* ---------- Notizfelder automatisch speichern ---------- */
  function initNotes() {
    document.querySelectorAll("textarea[data-save]").forEach(function (t) {
      var key = "note:" + t.dataset.save;
      var saved = store.get(key);
      if (saved !== null) t.value = saved;
      var timer;
      t.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { store.set(key, t.value); }, 400);
      });
    });
  }

  /* ---------- Selbstcheck & Fortschritt ---------- */
  function initSelfcheck() {
    document.querySelectorAll(".selfcheck[data-module]").forEach(function (box) {
      var mod = box.dataset.module;
      var boxes = box.querySelectorAll("input[type=checkbox]");
      store.set("total:" + mod, String(boxes.length));
      boxes.forEach(function (cb, i) {
        var key = "check:" + mod + ":" + i;
        cb.checked = store.get(key) === "1";
        cb.addEventListener("change", function () {
          if (cb.checked) store.set(key, "1"); else store.remove(key);
        });
      });
    });

    document.querySelectorAll("[data-progress]").forEach(function (card) {
      var mod = card.dataset.progress;
      var total = parseInt(store.get("total:" + mod) || "0", 10);
      var done = 0;
      for (var i = 0; i < total; i++) if (store.get("check:" + mod + ":" + i) === "1") done++;
      var bar = card.querySelector(".progress span");
      var label = card.querySelector(".progress-label");
      if (total > 0) {
        if (bar) bar.style.width = Math.round(done / total * 100) + "%";
        if (label) label.textContent = "Selbstcheck: " + done + " von " + total;
      } else if (label) {
        label.textContent = "Noch nicht begonnen";
      }
    });

    var resetAll = document.querySelector("#reset-all");
    if (resetAll) resetAll.addEventListener("click", function () {
      if (!window.confirm("Wirklich alle Notizen, Markierungen und Häkchen auf diesem Gerät löschen?")) return;
      try {
        Object.keys(window.localStorage).forEach(function (k) {
          if (k.indexOf(PREFIX) === 0) window.localStorage.removeItem(k);
        });
      } catch (e) { /* ignorieren */ }
      window.location.reload();
    });
  }

  /* ---------- Versnummern: jede fünfte Zeile über alle Strophen zählen ---------- */
  function initVerseNumbers() {
    document.querySelectorAll(".poem").forEach(function (poem) {
      poem.querySelectorAll(".line").forEach(function (line, i) {
        if ((i + 1) % 5 === 0) line.classList.add("n5");
      });
    });
  }

  /* ---------- Textmarker im Gedicht ----------
     Farbe wählen, dann Wörter antippen oder mit dem Finger bzw. der Maus
     darüberziehen. Funktioniert auf Tablets ohne Textauswahl. */
  function initMarker() {
    var boxes = document.querySelectorAll(".poem-box[data-marker]");
    if (!boxes.length) return;

    boxes.forEach(function (box) {
      var poem = box.querySelector(".poem");
      var tools = box.querySelector(".marker-tools");
      var key = "marks2:" + box.dataset.marker + ":" + (box.dataset.version || "1");
      var marks = {};
      try { marks = JSON.parse(store.get(key) || "{}") || {}; } catch (e) { marks = {}; }

      /* Wörter einzeln ansprechbar machen */
      var idx = 0;
      poem.querySelectorAll(".line").forEach(function (line) {
        var text = line.textContent;
        line.textContent = "";
        text.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { line.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement("span");
          w.className = "w";
          w.setAttribute("data-i", String(idx++));
          w.textContent = part;
          line.appendChild(w);
        });
      });
      var words = poem.querySelectorAll(".w");

      function paintAll() {
        words.forEach(function (w) {
          var c = marks[w.getAttribute("data-i")];
          w.className = "w" + (c ? " mk " + c : "");
        });
      }
      function save() {
        if (Object.keys(marks).length) store.set(key, JSON.stringify(marks));
        else store.remove(key);
      }
      paintAll();

      /* Hinweiszeile */
      var hint = document.createElement("p");
      hint.className = "marker-hint";
      hint.setAttribute("aria-live", "polite");
      hint.textContent = "Erst eine Farbe wählen, dann Wörter antippen oder mit dem Finger darüberziehen.";
      tools.insertAdjacentElement("afterend", hint);

      var tool = null;
      var colorBtns = box.querySelectorAll("[data-color]");
      function setTool(t) {
        tool = t;
        colorBtns.forEach(function (b) {
          var on = b.dataset.color === t;
          b.classList.toggle("active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        poem.classList.toggle("marking", !!t);
        if (!t) hint.textContent = "Markieren beendet. Zum Weitermachen wieder eine Farbe wählen.";
        else if (t === "erase") hint.textContent = "Radierer aktiv: Markierte Wörter antippen oder darüberziehen. Zum Beenden den Radierer noch einmal antippen.";
        else hint.textContent = "Farbe aktiv: Wörter antippen oder mit dem Finger darüberziehen. Zum Beenden die Farbe noch einmal antippen.";
      }
      colorBtns.forEach(function (btn) {
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", function () {
          setTool(tool === btn.dataset.color ? null : btn.dataset.color);
        });
      });

      /* Malen mit Finger, Stift oder Maus */
      var painting = false, stroke = null, last = null;
      function paint(w) {
        if (!w || w === last) return;
        last = w;
        var i = w.getAttribute("data-i");
        if (stroke === "erase") delete marks[i];
        else marks[i] = stroke;
        var c = marks[i];
        w.className = "w" + (c ? " mk " + c : "");
      }
      function wordAt(x, y) {
        var el = document.elementFromPoint(x, y);
        var w = el && el.closest ? el.closest(".w") : null;
        return w && poem.contains(w) ? w : null;
      }
      poem.addEventListener("pointerdown", function (e) {
        if (!tool) return;
        var w = e.target.closest(".w");
        if (!w) return;
        e.preventDefault();
        painting = true; last = null;
        // Antippen eines Wortes, das schon diese Farbe hat, entfernt die Farbe wieder
        stroke = (tool !== "erase" && marks[w.getAttribute("data-i")] === tool) ? "erase" : tool;
        paint(w);
      });
      poem.addEventListener("pointermove", function (e) {
        if (!painting) return;
        e.preventDefault();
        paint(wordAt(e.clientX, e.clientY));
      });
      function end() {
        if (!painting) return;
        painting = false; last = null;
        save();
      }
      document.addEventListener("pointerup", end);
      document.addEventListener("pointercancel", end);

      var clear = box.querySelector("[data-clear]");
      if (clear) clear.addEventListener("click", function () {
        marks = {};
        paintAll();
        store.remove(key);
      });

      var nums = box.querySelector("[data-numbers]");
      if (nums) nums.addEventListener("click", function () {
        poem.classList.toggle("show-all-numbers");
      });
    });
  }

  /* ---------- Glossar-Suche ---------- */
  function initGlossary() {
    var input = document.querySelector(".glossary-search");
    if (!input) return;
    var entries = document.querySelectorAll("dl.glossary dt");
    var count = document.querySelector(".glossary-count");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      var shown = 0;
      entries.forEach(function (dt) {
        var dd = dt.nextElementSibling;
        var hit = !q || (dt.textContent + " " + dd.textContent).toLowerCase().indexOf(q) !== -1;
        dt.hidden = !hit;
        dd.hidden = !hit;
        if (hit) shown++;
      });
      if (count) count.textContent = shown + " Begriffe";
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initQuiz();
    initMatch();
    initNotes();
    initSelfcheck();
    initVerseNumbers();
    initMarker();
    initGlossary();
  });
})();
