/* Phone action bar on every page; on the home page, the rank picker and the scorecard hand-off to the form. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, root = document.documentElement;
  var form = $("#leadForm") || $("#bottomForm") || $("#heroForm");

  /* ---- call / free check bar: shows after the first screen, steps aside while a form or the footer is on screen ---- */
  if (!$(".go-bar")) {
    var bar = document.createElement("div"); bar.className = "go-bar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Call or get a free check");
    if (form && !form.id) { form.id = "leadForm"; }
    bar.innerHTML = '<a class="c" href="tel:18004818638">Call now</a><a class="f" href="' + ($("#start") ? "#start" : form ? "#" + form.id : "/#start") + '">Free check</a>';
    var tab = $("#krn-tab"), face = $("#krn-panel .face svg") || (tab && $("svg", tab));   /* on phones Kernel waits in the bar instead of standing on the text */
    if (tab && face) { var kb = document.createElement("button"); kb.type = "button"; kb.setAttribute("aria-label", "Chat with Kernel"); kb.innerHTML = face.outerHTML.replace(/\b(id="|url\(#)/g, "$1bar-").replace(/role="img"[^>]*?aria-label="[^"]*"/, 'aria-hidden="true"'); kb.addEventListener("click", function () { tab.click(); }); bar.insertBefore(kb, bar.firstChild); } else { bar.style.gridTemplateColumns = "1fr 1.25fr"; }
    document.body.appendChild(bar);
    var busy = new Set(), show = function () { var on = window.scrollY > window.innerHeight * 0.75 && !busy.size; bar.classList.toggle("on", on); root.classList.toggle("bar-on", on && innerWidth <= 760); };
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { busy.add(e.target); } else { busy.delete(e.target); } }); show(); }, { threshold: 0 });
      document.querySelectorAll("form:not(#krn-form), footer").forEach(function (f) { io.observe(f); });
    }
    addEventListener("scroll", show, { passive: true }); addEventListener("resize", show); show();
  }

  function hand(text, need) {
    var m = $("#f-msg"), s = $("#f-help"); if (!m) { return; }
    var keep = m.value.replace(/^\[(Scorecard|Ranking)\][^\n]*\n?/gm, "").trim(); m.value = text + (keep ? "\n" + keep : "");
    if (s && need && !s.value) { s.value = need; }
    var go = $("#start"); go.scrollIntoView(); setTimeout(function () { var n = $("#f-name"); if (n) { n.focus({ preventScroll: true }); } }, 700);
  }

  /* ---- rank picker: the published click rates, shown as 1,000 kernels on an ear ---- */
  var chart = $("#ctrChart");
  if (chart && $("#leadForm")) {
    var rows = [].slice.call(chart.querySelectorAll(".bar-row")), src = $(".chart-src", chart), pick = -1;
    var ask = document.createElement("p"); ask.className = "rank-ask"; ask.textContent = "Tap where you rank today."; chart.insertBefore(ask, rows[0]);
    var out = document.createElement("div"); out.className = "kern-out";
    out.innerHTML = '<canvas width="360" height="480" role="img" aria-label="An ear of corn with one kernel for each of 1,000 searches"></canvas><div><p aria-live="polite"></p><button type="button" class="btn btn-primary">Move me up</button><small>Each kernel is one of 1,000 searches. Example, using the click rates above. Your own numbers will differ.</small></div>';
    chart.insertBefore(out, src);
    var cv = $("canvas", out), g = cv.getContext("2d"), say = $("p", out), btn = $("button", out);
    rows = rows.map(function (r, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = r.className + " pick"; while (r.firstChild) { b.appendChild(r.firstChild); } r.replaceWith(b);
      b.addEventListener("click", function () { set(i); }); return b;
    });
    /* ear outline: 40 rows of 25 kernels, narrower toward the tip */
    var spots = [], r, c, k;
    for (r = 0; r < 40; r++) { var u = r / 39, w = 150 * Math.pow(Math.sin(Math.PI * (0.16 + 0.62 * u)), 0.8) * (u < 0.12 ? 0.7 + u * 2.5 : 1); for (c = 0; c < 25; c++) { var a = (c + 0.5) / 25 * Math.PI - Math.PI / 2; spots.push([180 + Math.sin(a) * w, 26 + u * 400, Math.max(1.6, Math.cos(a) * w * 0.068), Math.cos(a), r]); } }
    var order = spots.map(function (_, i) { return i; }).sort(function (x, y) { return spots[y][4] - spots[x][4] || Math.abs(spots[x][0] - 180) - Math.abs(spots[y][0] - 180); });
    var paint = function (n, first) {
      g.clearRect(0, 0, 360, 480);
      [[-1, "#5c8a35"], [1, "#6f9d3e"]].forEach(function (h) { g.fillStyle = h[1]; g.beginPath(); g.moveTo(180, 474); g.quadraticCurveTo(180 + h[0] * 190, 420, 180 + h[0] * 158, 250); g.quadraticCurveTo(180 + h[0] * 120, 400, 180, 420); g.fill(); });
      var on = {}; for (k = 0; k < n; k++) { on[order[k]] = 1; }
      for (k = 0; k < spots.length; k++) {
        var s = spots[k], li = 0.62 + 0.38 * s[3]; g.fillStyle = on[k] ? "rgb(" + Math.round(214 * li) + "," + Math.round(48 * li) + "," + Math.round(32 * li) + ")" : "rgb(" + Math.round(250 * li) + "," + Math.round(205 * li) + "," + Math.round(96 * li) + ")";
        g.beginPath(); g.ellipse(s[0], s[1], s[2], 5.1, 0, 0, 6.2832); g.fill();
        if (s[3] > 0.45) { g.fillStyle = "rgba(255,255,255,.42)"; g.beginPath(); g.ellipse(s[0] - s[2] * 0.25, s[1] - 1.7, s[2] * 0.4, 1.3, 0, 0, 6.2832); g.fill(); }
      }
    };
    var set = function (i) {
      pick = i; rows.forEach(function (b, j) { b.setAttribute("aria-pressed", String(i === j)); });
      var pct = parseFloat($(".bar-fill", rows[i]).getAttribute("data-pct")), n = Math.round(pct * 10); paint(n);
      say.innerHTML = '<b class="big">' + n + "</b>" + (i ? "of 1,000 searchers click you at #" + (i + 1) + ". The business at #1 gets 226." : "of 1,000 searchers click you at #1. Let's make sure you keep it.");
      btn.textContent = i ? "Move me up" : "Keep me there";
    };
    btn.addEventListener("click", function () { hand("[Ranking] We think we rank around #" + (pick + 1) + " on Google for our main service.", ""); });
    set(7);
  }

  /* ---- scorecard: carry the answers into the form so nobody types them twice ---- */
  var tool = $("#scoreTool"), list = $("#qList"), num = $("#scoreNum");
  if (tool && list && $("#f-msg")) {
    var send = document.createElement("div"); send.className = "score-send"; send.hidden = true;
    send.innerHTML = '<button type="button" class="btn btn-primary btn-lg">Send my score, get my fix list</button>'; $(".tool-foot", tool).appendChild(send);
    var read = function () { return [].map.call(list.children, function (q, i) { var no = q.querySelector("[data-v='0'],.no"), yes = q.querySelector("[data-v='1'],.yes"), on = function (b) { return b && (b.getAttribute("aria-pressed") === "true" || b.classList.contains("on") || b.classList.contains("sel") || b.checked); }; return on(no) ? "no" : on(yes) ? "yes" : ""; }); };
    new MutationObserver(function () { send.hidden = !/^\d+$/.test(num.textContent) || !/answered|shape|gaps|findable|invisible/i.test($("#scoreMsg").textContent + $("#scoreBand").textContent); }).observe($("#scoreBand"), { childList: true, characterData: true, subtree: true });
    $("button", send).addEventListener("click", function () {
      var a = read(), miss = []; a.forEach(function (v, i) { if (v === "no") { miss.push(($(".q-txt", list.children[i]).firstChild.textContent || "").trim().slice(0, 90)); } });
      hand("[Scorecard] Visibility score " + num.textContent + " of 100." + (miss.length ? " Answered no to: " + miss.join(" | ") : "") + " Please send my fix list.", "");
    });
  }
})();
