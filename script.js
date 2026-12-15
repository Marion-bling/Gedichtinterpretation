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

  /* ---------- Schreibfläche (z. B. Betonungszeichen über einem Vers) ---------- */
  function initInk() {
    document.querySelectorAll(".ink[data-ink]").forEach(function (box) {
      var key = "ink:" + box.getAttribute("data-ink");
      var area = box.querySelector(".ink-area");
      var canvas = box.querySelector(".ink-canvas");
      var ctx = canvas.getContext("2d");
      var penBtn = box.querySelector("[data-ink-pen]");
      var strokes = [];
      try { strokes = JSON.parse(store.get(key) || "[]") || []; } catch (e) { strokes = []; }
      var active = false, current = null, sawPen = false;

      function size() {
        var r = area.getBoundingClientRect();
        var dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(r.width * dpr);
        canvas.height = Math.round(r.height * dpr);
        canvas.style.width = r.width + "px";
        canvas.style.height = r.height + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        redraw();
      }
      function inkColor() {
        return getComputedStyle(box).getPropertyValue("--ink-color").trim() || "#b3261e";
      }
      function drawStroke(st) {
        if (!st.length) return;
        ctx.strokeStyle = inkColor();
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(st[0][0], st[0][1]);
        if (st.length === 1) ctx.lineTo(st[0][0] + 0.1, st[0][1] + 0.1);
        for (var i = 1; i < st.length; i++) ctx.lineTo(st[i][0], st[i][1]);
        ctx.stroke();
      }
      function redraw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        strokes.forEach(drawStroke);
      }
      function save() {
        if (strokes.length) store.set(key, JSON.stringify(strokes));
        else store.remove(key);
      }
      function pos(e) {
        var r = canvas.getBoundingClientRect();
        return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10];
      }
      function setActive(on) {
        active = on;
        box.classList.toggle("drawing", on);
        penBtn.setAttribute("aria-pressed", on ? "true" : "false");
        penBtn.classList.toggle("active", on);
      }
      penBtn.addEventListener("click", function () { setActive(!active); });
      box.querySelector("[data-ink-undo]").addEventListener("click", function () {
        strokes.pop(); redraw(); save();
      });
      box.querySelector("[data-ink-clear]").addEventListener("click", function () {
        strokes = []; redraw(); save();
      });

      canvas.addEventListener("pointerdown", function (e) {
        if (!active) return;
        if (e.pointerType === "pen") sawPen = true;
        else if (e.pointerType === "touch" && sawPen) return; // Handballen ignorieren, wenn ein Stift benutzt wird
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        current = { id: e.pointerId, pts: [pos(e)] };
        strokes.push(current.pts);
        redraw();
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!current || e.pointerId !== current.id) return;
        e.preventDefault();
        var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        if (!evs.length) evs = [e];
        evs.forEach(function (ev) { current.pts.push(pos(ev)); });
        redraw();
      });
      function end(e) {
        if (!current || (e && e.pointerId !== current.id)) return;
        current = null;
        save();
      }
      canvas.addEventListener("pointerup", end);
      canvas.addEventListener("pointercancel", end);

      size();
      window.addEventListener("resize", size);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    });
  }

  /* ---------- Passwortgeschützte Lösungen ----------
     Der Text liegt verschlüsselt (AES-GCM, Schlüssel aus dem Passwort per PBKDF2)
     in der Seite und wird erst mit dem richtigen Passwort lesbar. */
  function initLocks() {
    var boxes = document.querySelectorAll(".locked[data-cipher]");
    if (!boxes.length) return;
    function bytes(b64) {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    function decrypt(box, pw) {
      if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("nocrypto"));
      return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"])
        .then(function (base) {
          return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt: bytes(box.dataset.salt), iterations: parseInt(box.dataset.iter, 10), hash: "SHA-256" },
            base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        })
        .then(function (key) {
          return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.dataset.iv) }, key, bytes(box.dataset.cipher));
        })
        .then(function (buf) { return new TextDecoder().decode(buf); });
    }
    boxes.forEach(function (box) {
      var form = box.querySelector(".lock-form");
      var input = form.querySelector("input");
      var msg = form.querySelector(".lock-msg");
      var content = box.querySelector(".lock-content");
      var key = "unlock:" + box.dataset.lock;
      function open(pw, quiet) {
        return decrypt(box, pw).then(function (html) {
          content.innerHTML = html;
          form.hidden = true;
          box.classList.add("unlocked");
          store.set(key, pw);
        }, function (err) {
          if (quiet) { store.remove(key); return; }
          msg.textContent = err && err.message === "nocrypto"
            ? "Dieser Browser kann die Lösung nicht öffnen. Bitte einen aktuellen Browser verwenden."
            : "Das Passwort stimmt nicht. Achte auf Groß- und Kleinschreibung.";
          input.select();
        });
      }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        msg.textContent = "";
        if (input.value) open(input.value, false);
      });
      var saved = store.get(key);
      if (saved) open(saved, true);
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
    initLocks();
    initInk();
    initMarker();
    initGlossary();
  });
})();
