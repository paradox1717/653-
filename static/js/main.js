/* ============================================================
   连城山下 · 653  —  交互脚本
   ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var DATA = {};
  try {
    DATA = JSON.parse(document.getElementById("app-data").textContent);
  } catch (err) {
    console.warn("数据读取失败", err);
  }

  var toastTimer = null;
  function toast(message) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }

  function storeGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (err) { return fallback; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* ignore */ }
  }

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function formatNumber(n) {
    return Number(n).toLocaleString("en-US");
  }

  function api(url, options) {
    var opts = options || {};
    var init = { method: opts.method || "GET", headers: {} };
    if (opts.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    return fetch(url, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) throw new Error(body.error || "请求失败");
        return body;
      });
    });
  }

  function setUseHref(use, id) {
    if (!use) return;
    use.setAttribute("href", id);
    use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", id);
  }

  /* ---------- loader ---------- */
  function initLoader() {
    var loader = $("#loader");
    if (!loader) return;
    var hide = function () {
      loader.classList.add("is-done");
      document.body.classList.remove("is-loading");
      window.setTimeout(function () { loader.style.display = "none"; }, 900);
    };
    var quick = reduceMotion || sessionStorage.getItem("653-visited") === "1";
    window.addEventListener("load", function () {
      setTimeout(hide, quick ? 80 : 550);
    });
    setTimeout(hide, quick ? 250 : 3000);
    try { sessionStorage.setItem("653-visited", "1"); } catch (err) { /* ignore */ }
  }

  /* ---------- nav + scroll ---------- */
  function initNav() {
    var nav = $("#siteNav");
    var progress = $("#navProgress");
    var menuBtn = $("#menuBtn");
    var navLinks = $("#navLinks");

    function onScroll() {
      var y = window.scrollY || window.pageYOffset;
      if (nav) nav.classList.toggle("is-stuck", y > 36);
      if (progress) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (menuBtn) {
      menuBtn.addEventListener("click", function () {
        var open = document.body.classList.toggle("menu-open");
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
      });
    }
    if (navLinks) {
      navLinks.addEventListener("click", function (e) {
        if (e.target.closest("a")) {
          document.body.classList.remove("menu-open");
          if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
        }
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
        document.body.classList.remove("menu-open");
        if (menuBtn) {
          menuBtn.setAttribute("aria-expanded", "false");
          menuBtn.focus();
        }
      }
    });

    var links = $$("[data-nav-link]");
    var sections = $$("[data-nav]");
    if ("IntersectionObserver" in window && sections.length) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          links.forEach(function (link) {
            var active = link.getAttribute("data-nav-link") === id;
            if (active) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
          });
        });
      }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });
      sections.forEach(function (section) { observer.observe(section); });
    }
  }

  function initReveal() {
    var items = $$(".reveal");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- hero canvas ---------- */
  function initHero() {
    var hero = $(".hero");
    var canvas = $("#starfield");
    var lightBtn = $("#lightBtn");
    var status = $("#lightStatus");
    var mount = $("#heroMountains");
    if (!hero || !canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0;
    var stars = [];
    var lights = [];
    var lit = false;
    var visible = true;
    var raf = 0;
    var last = 0;

    function buildStars() {
      var count = W < 700 ? 70 : 150;
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.78,
          r: Math.random() * 1.25 + 0.25,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 1.2,
          warm: Math.random() > 0.82
        });
      }
    }

    function resize() {
      var rect = hero.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    }

    function spawn(count) {
      for (var i = 0; i < count; i++) {
        var life = 4200 + Math.random() * 7200;
        lights.push({
          x: Math.random() * W,
          y: H * (0.5 + Math.random() * 0.46),
          vx: (Math.random() - 0.5) * 0.06,
          vy: -0.012 - Math.random() * 0.045,
          r: 0.7 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          life: life,
          maxLife: life,
          warm: Math.random() > 0.24
        });
      }
      if (lights.length > 900) lights.splice(0, lights.length - 900);
    }

    function draw(now) {
      var dt = Math.min(40, now - last || 16);
      last = now;
      ctx.clearRect(0, 0, W, H);

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var twinkle = 0.32 + Math.abs(Math.sin(now * 0.001 * s.speed + s.phase)) * 0.55;
        ctx.beginPath();
        ctx.fillStyle = s.warm ? "rgba(226, 191, 138," + twinkle + ")" : "rgba(232, 234, 220," + twinkle * 0.8 + ")";
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (var j = lights.length - 1; j >= 0; j--) {
        var p = lights[j];
        p.life -= dt;
        if (p.life <= 0) { lights.splice(j, 1); continue; }
        p.x += p.vx * dt * 0.06;
        p.y += p.vy * dt * 0.06;
        var lifeRatio = p.life / p.maxLife;
        var alpha = Math.sin(Math.PI * Math.min(1, lifeRatio * 1.4)) * (0.55 + Math.sin(now * 0.002 + p.phase) * 0.25);
        alpha = Math.max(0, alpha);
        var color = p.warm ? "211,171,104" : "207,75,57";
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + color + "," + alpha * 0.16 + ")";
        ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + color + "," + alpha + ")";
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

    function start() {
      resize();
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }

    if (lightBtn) {
      lightBtn.addEventListener("click", function () {
        if (!lit) {
          lit = true;
          spawn(reduceMotion ? 220 : 653);
          lightBtn.classList.add("is-lit");
          lightBtn.setAttribute("aria-pressed", "true");
          var label = lightBtn.querySelector(".light-label");
          if (label) label.textContent = "再点亮一次";
          if (status) status.textContent = "653 盏灯，已点亮 · 连城山";
          hero.classList.add("is-lit");
          toast("653 盏灯，亮了。");
        } else {
          spawn(reduceMotion ? 90 : 220);
          if (status) status.textContent = "灯光仍在连城山上";
          toast("山风一吹，灯又亮了一些。");
        }
      });
    }

    if (mount && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
      var heroRect = null;
      var ticking = false;
      hero.addEventListener("pointermove", function (e) {
        if (!heroRect) heroRect = hero.getBoundingClientRect();
        var mx = ((e.clientX - heroRect.left) / heroRect.width - 0.5) * 2;
        var my = ((e.clientY - heroRect.top) / heroRect.height - 0.5) * 2;
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          hero.style.setProperty("--mx", mx.toFixed(3));
          hero.style.setProperty("--my", my.toFixed(3));
          ticking = false;
        });
      });
      hero.addEventListener("pointerleave", function () {
        hero.style.setProperty("--mx", "0");
        hero.style.setProperty("--my", "0");
        heroRect = null;
      });
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0 });
      io.observe(hero);
    }
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) last = performance.now();
    });

    window.addEventListener("resize", function () {
      resize();
      if (lights.length) lights = lights.filter(function (p) { return p.y > 0 && p.x > -20 && p.x < W + 20; });
    });
    start();
  }

  /* ---------- counters ---------- */
  function initCounters() {
    var stats = $(".stats");
    if (!stats) return;
    var counters = $$(".count", stats);
    var done = false;

    function run() {
      if (done) return;
      done = true;
      counters.forEach(function (el) {
        var target = Number(el.getAttribute("data-target")) || 0;
        if (reduceMotion) { el.textContent = formatNumber(target); return; }
        var startTime = 0;
        var duration = 1500;
        el.textContent = "0";
        function tick(now) {
          if (!startTime) startTime = now;
          var p = Math.min(1, (now - startTime) / duration);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = formatNumber(Math.round(target * eased));
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { run(); io.disconnect(); }
      }, { threshold: 0.2 });
      io.observe(stats);
    } else {
      run();
    }
  }

  /* ---------- poll ---------- */
  function initPoll() {
    var root = $("#poll");
    if (!root) return;
    var options = $$(".poll-option", root);
    var totalEl = $("#pollTotal");
    var chosenId = storeGet("653-poll-vote", null);
    var votedThisLoad = false;

    function paint(counts, total) {
      var max = 0;
      Object.keys(counts).forEach(function (key) { max = Math.max(max, counts[key]); });
      options.forEach(function (btn) {
        var id = btn.getAttribute("data-choice");
        var n = counts[id] || 0;
        var pct = total > 0 ? Math.round((n / total) * 100) : 0;
        var bar = btn.querySelector(".poll-bar i");
        var count = btn.querySelector(".poll-count");
        if (bar) bar.style.width = (total > 0 ? pct : 0) + "%";
        if (count) count.textContent = total > 0 ? n + " · " + pct + "%" : "—";
        btn.classList.toggle("is-chosen", id === chosenId);
        btn.setAttribute("aria-pressed", String(id === chosenId));
      });
      if (totalEl) totalEl.textContent = "已有 " + total + " 人留下判断";
    }

    function load() {
      api("/api/poll").then(function (body) {
        paint(body.counts || {}, body.total || 0);
      }).catch(function () {
        if (totalEl) totalEl.textContent = "投票暂时离线";
      });
    }

    options.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-choice");
        if (chosenId) {
          toast("你已经留下过判断了。历史允许保留问号。");
          return;
        }
        if (votedThisLoad) return;
        votedThisLoad = true;
        btn.disabled = true;
        api("/api/poll", { method: "POST", body: { choice: id } }).then(function (body) {
          chosenId = id;
          storeSet("653-poll-vote", id);
          paint(body.counts || {}, body.total || 0);
          toast("判断已记录。感谢你为这个问号添上一笔。");
        }).catch(function (err) {
          toast(err.message || "投票失败，请稍后再试。");
          btn.disabled = false;
        }).finally(function () {
          votedThisLoad = false;
        });
      });
    });

    load();
  }

  /* ---------- timeline ---------- */
  function initTimeline() {
    var rail = $("#tlRail");
    if (!rail) return;
    var tabs = $$(".tl-item", rail);
    var panels = $$(".tl-panel");
    var current = tabs.findIndex(function (t) { return t.classList.contains("is-active"); });
    if (current < 0) current = 0;

    function setActive(index, focus) {
      if (!tabs.length) return;
      index = Math.max(0, Math.min(tabs.length - 1, index));
      current = index;
      tabs.forEach(function (tab, i) {
        var active = i === index;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.setAttribute("tabindex", active ? "0" : "-1");
      });
      panels.forEach(function (panel, i) {
        var active = i === index;
        panel.classList.toggle("is-active", active);
        panel.hidden = !active;
      });
      if (focus) {
        tabs[index].focus();
      }
      if (window.matchMedia("(max-width: 760px)").matches && focus) {
        tabs[index].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest", inline: "center" });
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { setActive(i, false); });
      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          e.preventDefault(); setActive((current + 1) % tabs.length, true);
        } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault(); setActive((current - 1 + tabs.length) % tabs.length, true);
        } else if (e.key === "Home") {
          e.preventDefault(); setActive(0, true);
        } else if (e.key === "End") {
          e.preventDefault(); setActive(tabs.length - 1, true);
        }
      });
    });

    $$(".tl-step").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var panel = btn.closest(".tl-panel");
        var index = panel ? Number(panel.getAttribute("data-panel")) : current;
        var step = Number(btn.getAttribute("data-step")) || 0;
        setActive(index + step, false);
      });
    });

    setActive(current, false);
  }

  /* ---------- journey ---------- */
  function initJourney() {
    var card = $(".train-card");
    var train = $("#train");
    var fill = $("#trackFill");
    var status = $("#trainStatus");
    var depart = $("#departBtn");
    var reset = $("#resetTrainBtn");
    var stations = $$(".station");
    var kindEl = $("#stationKind");
    var dateEl = $("#stationDate");
    var titleEl = $("#stationTitle");
    var bodyEl = $("#stationBody");
    var journey = DATA.journey;
    if (!card || !train || !journey || !journey.stations) return;
    var list = journey.stations;
    var current = 0;
    var busy = false;

    function paint(index) {
      var st = list[index];
      if (!st) return;
      stations.forEach(function (btn, i) {
        btn.classList.toggle("is-active", i === index);
        btn.setAttribute("aria-current", i === index ? "step" : "false");
      });
      if (kindEl) kindEl.textContent = st.kind;
      if (dateEl) dateEl.textContent = st.date + " · " + st.name;
      if (titleEl) titleEl.textContent = st.title;
      if (bodyEl) bodyEl.textContent = st.body;
      var ratio = Math.max(0, Math.min(1, st.pct / 100));
      train.style.setProperty("--ratio", ratio);
      if (fill) fill.style.width = Math.max(0, Math.min(100, st.pct)) + "%";
      if (depart) {
        depart.innerHTML = index === list.length - 1 ? "再走一遍 <span>↺</span>" : (index === 0 ? "发车 <span>→</span>" : "继续前行 <span>→</span>");
      }
      if (index === list.length - 1) {
        card.classList.add("is-arrived");
        if (status) {
          status.textContent = "已抵达 · 连城山";
          status.classList.add("is-done");
        }
      } else {
        card.classList.remove("is-arrived");
        if (status) {
          status.textContent = (index === 0 ? "始发" : "停靠") + " · " + st.name;
          status.classList.remove("is-done");
        }
      }
    }

    function goTo(index, instant) {
      if (busy || index === current) return;
      busy = true;
      var target = list[index];
      var from = list[current];
      train.classList.add("is-moving");
      if (status) {
        status.textContent = "行驶中 · 开往 " + target.name;
        status.classList.remove("is-done");
      }
      var duration = instant || reduceMotion ? 80 : 1050;
      if (instant || reduceMotion) {
        paint(index);
        current = index;
        busy = false;
        train.classList.remove("is-moving");
        return;
      }
      window.setTimeout(function () {
        current = index;
        paint(index);
        train.classList.remove("is-moving");
        busy = false;
        if (index === list.length - 1) {
          if (status) status.textContent = "已抵达 · 连城山";
          toast("1969年10月26日凌晨，抵达连城山。");
        } else {
          if (status) status.textContent = "停靠 · " + target.name;
        }
        if (from.name === target.name) return;
      }, duration);
    }

    stations.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var index = Number(btn.getAttribute("data-station"));
        if (index === list.length - 1 && current === list.length - 1) {
          resetJourney();
          return;
        }
        goTo(index, false);
      });
    });

    function resetJourney() {
      if (busy) return;
      card.classList.remove("is-arrived");
      current = 0;
      paint(0);
      if (status) {
        status.textContent = "始发 · 北京";
        status.classList.remove("is-done");
      }
      train.style.transition = "none";
      train.style.setProperty("--ratio", 0);
      requestAnimationFrame(function () {
        train.style.transition = "";
      });
    }

    if (depart) {
      depart.addEventListener("click", function () {
        if (current === list.length - 1) {
          resetJourney();
          return;
        }
        goTo(current + 1, false);
      });
    }
    if (reset) reset.addEventListener("click", resetJourney);
    paint(0);
  }

  /* ---------- archive ---------- */
  function initArchive() {
    var cards = $$(".archive-card");
    if (!cards.length) return;
    var countEl = $("#archiveCount");
    var barEl = $("#archiveBar");
    var completeEl = $("#archiveComplete");
    var resetBtn = $("#resetArchive");
    var opened = new Set();
    var completeShown = false;

    function sync() {
      var n = opened.size;
      if (countEl) countEl.textContent = "已翻阅 " + n + " / " + cards.length;
      if (barEl) barEl.style.width = (n / cards.length) * 100 + "%";
      if (completeEl) {
        completeEl.hidden = n < cards.length;
        if (n >= cards.length && !completeShown) {
          completeShown = true;
          toast("六份档案已集齐。653的轮廓，被你拼出来了。");
          confetti(48);
        }
      }
    }

    function toggle(card) {
      var flipped = card.classList.toggle("is-flipped");
      card.setAttribute("aria-pressed", String(flipped));
      var index = Number(card.getAttribute("data-archive"));
      if (flipped) opened.add(index);
      sync();
    }

    cards.forEach(function (card) {
      card.addEventListener("click", function () { toggle(card); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          toggle(card);
        }
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        opened.clear();
        completeShown = false;
        cards.forEach(function (card) {
          card.classList.remove("is-flipped");
          card.setAttribute("aria-pressed", "false");
        });
        if (completeEl) completeEl.hidden = true;
        sync();
      });
    }
    sync();
  }

  /* ---------- choice story ---------- */
  function initChoice() {
    var card = $("#choiceCard");
    var end = $("#choiceEnd");
    var optionsEl = $("#choiceOptions");
    var result = $("#choiceResult");
    var resultTag = $("#resultTag");
    var resultReply = $("#resultReply");
    var resultItem = $("#resultItem");
    var nextBtn = $("#nextScene");
    var restart = $("#restartScene");
    var bag = $("#bagList");
    var dots = $$("#sceneDots i");
    var kicker = $("#sceneKicker");
    var title = $("#sceneTitle");
    var text = $("#sceneText");
    var counter = $("#sceneCounter");
    var scenes = DATA.scenes;
    if (!card || !optionsEl || !scenes || !scenes.length) return;
    var sceneIndex = 0;
    var picks = [];
    var locked = false;

    function renderScene() {
      var scene = scenes[sceneIndex];
      locked = false;
      if (kicker) kicker.textContent = scene.kicker;
      if (title) title.textContent = scene.title;
      if (text) text.textContent = scene.text;
      if (counter) counter.textContent = "场景 " + (sceneIndex + 1) + " / " + scenes.length;
      if (result) result.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
      if (optionsEl) {
        optionsEl.innerHTML = "";
        scene.choices.forEach(function (choice, i) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "choice-option";
          var mark = document.createElement("span");
          mark.className = "opt-mark";
          mark.textContent = String.fromCharCode(65 + i);
          var label = document.createElement("span");
          label.textContent = choice.label;
          btn.append(mark, label);
          btn.addEventListener("click", function () { pick(choice, btn); });
          optionsEl.appendChild(btn);
        });
      }
      dots.forEach(function (dot, i) { dot.classList.toggle("is-on", i <= sceneIndex); });
    }

    function pick(choice, btn) {
      if (locked) return;
      locked = true;
      picks[sceneIndex] = choice;
      $$(".choice-option", optionsEl).forEach(function (b) {
        b.disabled = true;
        b.classList.toggle("is-picked", b === btn);
      });
      if (resultTag) resultTag.textContent = choice.tag;
      if (resultReply) resultReply.textContent = choice.reply;
      if (resultItem) resultItem.textContent = choice.item;
      if (result) result.hidden = false;
      if (nextBtn) {
        nextBtn.hidden = false;
        nextBtn.textContent = sceneIndex === scenes.length - 1 ? "打开我的行囊 →" : "继续 →";
        nextBtn.focus({ preventScroll: true });
      }
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (sceneIndex < scenes.length - 1) {
          sceneIndex += 1;
          renderScene();
        } else {
          showEnd();
        }
      });
    }

    function showEnd() {
      if (card) card.hidden = true;
      if (end) end.hidden = false;
      if (bag) {
        bag.innerHTML = "";
        picks.forEach(function (choice) {
          if (!choice) return;
          var li = document.createElement("li");
          li.textContent = choice.item;
          bag.appendChild(li);
        });
      }
      dots.forEach(function (dot) { dot.classList.add("is-on"); });
      toast("行囊收好了。没有标准答案，只有你走过的路。");
    }

    if (restart) {
      restart.addEventListener("click", function () {
        sceneIndex = 0;
        picks = [];
        if (end) end.hidden = true;
        if (card) card.hidden = false;
        renderScene();
      });
    }
    renderScene();
  }

  /* ---------- quiz ---------- */
  function initQuiz() {
    var body = $("#quizBody");
    var result = $("#quizResult");
    var questionEl = $("#quizQuestion");
    var optionsEl = $("#quizOptions");
    var feedback = $("#quizFeedback");
    var verdict = $("#quizVerdict");
    var why = $("#quizWhy");
    var nextBtn = $("#quizNext");
    var progressText = $("#quizProgressText");
    var progressBar = $("#quizBar");
    var scoreEl = $("#quizScore");
    var restart = $("#restartQuiz");
    var resultScore = $("#resultScore");
    var resultRing = $("#resultRing");
    var resultTitle = $("#resultTitle");
    var resultText = $("#resultText");
    var questions = DATA.quiz;
    if (!body || !optionsEl || !questions || !questions.length) return;

    var order = [];
    var index = 0;
    var score = 0;
    var answered = false;
    var currentOrder = [];

    function start() {
      order = shuffle(questions.map(function (_, i) { return i; }));
      index = 0;
      score = 0;
      answered = false;
      if (body) body.hidden = false;
      if (result) result.hidden = true;
      if (scoreEl) scoreEl.textContent = "答对 0";
      render();
    }

    function render() {
      var qIndex = order[index];
      var q = questions[qIndex];
      answered = false;
      currentOrder = shuffle(q.options.map(function (text, i) {
        return { text: text, correct: i === q.answer };
      }));
      if (questionEl) questionEl.textContent = q.q;
      if (progressText) progressText.textContent = "第 " + (index + 1) + " / " + questions.length + " 题";
      if (progressBar) progressBar.style.width = ((index) / questions.length) * 100 + "%";
      if (feedback) feedback.hidden = true;
      if (optionsEl) {
        optionsEl.innerHTML = "";
        currentOrder.forEach(function (opt, i) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-option";
          btn.setAttribute("data-correct", String(opt.correct));
          var mark = document.createElement("span");
          mark.className = "q-mark";
          mark.textContent = String.fromCharCode(65 + i);
          var label = document.createElement("span");
          label.textContent = opt.text;
          btn.append(mark, label);
          btn.addEventListener("click", function () { answer(btn, opt); });
          optionsEl.appendChild(btn);
        });
      }
      if (scoreEl) scoreEl.textContent = "答对 " + score;
    }

    function answer(btn, opt) {
      if (answered) return;
      answered = true;
      var buttons = $$(".quiz-option", optionsEl);
      buttons.forEach(function (b) {
        b.disabled = true;
        if (b.getAttribute("data-correct") === "true") b.classList.add("is-correct");
      });
      if (opt.correct) {
        score += 1;
        if (verdict) {
          verdict.textContent = "答对了。";
          verdict.className = "quiz-verdict is-good";
        }
      } else {
        btn.classList.add("is-wrong");
        if (verdict) {
          verdict.textContent = "再记一次这个细节。";
          verdict.className = "quiz-verdict is-bad";
        }
      }
      if (scoreEl) scoreEl.textContent = "答对 " + score;
      if (why) why.textContent = questions[order[index]].why;
      if (feedback) feedback.hidden = false;
      if (nextBtn) {
        nextBtn.textContent = index === questions.length - 1 ? "查看结果 →" : "下一题 →";
        nextBtn.focus({ preventScroll: true });
      }
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (index < questions.length - 1) {
          index += 1;
          render();
        } else {
          showResult();
        }
      });
    }

    function showResult() {
      if (progressBar) progressBar.style.width = "100%";
      if (body) body.hidden = true;
      if (result) result.hidden = false;
      if (resultScore) resultScore.textContent = score;
      if (resultRing) resultRing.style.setProperty("--p", String((score / questions.length) * 100));
      var titleText = "";
      var bodyText = "";
      if (score === questions.length) {
        titleText = "653 · 守档人";
        bodyText = "八个细节，一个不差。你已经有资格替连城山下的老楼，给新来的人讲这段故事了。";
      } else if (score >= 6) {
        titleText = "653 · 同行者";
        bodyText = "你已经走进了这段历史，只差几页档案。回到时间轴，把没记住的年份再走一遍。";
      } else if (score >= 3) {
        titleText = "653 · 初见者";
        bodyText = "故事刚刚开始。记住“1965、1969、1978、2001、2016”这几个年份，你就摸到了它的骨架。";
      } else {
        titleText = "连城山的新访客";
        bodyText = "没关系，历史本来就需要多走几遍。先去档案柜翻一翻，再回来。";
      }
      if (resultTitle) resultTitle.textContent = titleText;
      if (resultText) resultText.textContent = bodyText;
      if (score >= 6) confetti(score === questions.length ? 90 : 50);
      storeSet("653-best", Math.max(score, Number(storeGet("653-best", 0)) || 0));
    }

    if (restart) restart.addEventListener("click", start);
    start();
  }

  /* ---------- spirit ---------- */
  function initSpirit() {
    var buttons = $$(".seal");
    if (!buttons.length) return;
    var items = DATA.spirit;
    if (!items) return;
    var lit = new Set();
    var note = $("#spiritNote");
    var title = $("#spiritTitle");
    var body = $("#spiritBody");
    var count = $("#spiritCount");
    var done = $("#spiritDone");

    buttons.forEach(function (btn, i) {
      btn.addEventListener("click", function () {
        var item = items[i];
        if (!item) return;
        lit.add(i);
        btn.classList.add("is-lit");
        btn.setAttribute("aria-pressed", "true");
        if (note) note.textContent = item.note + " · 第 " + (i + 1) + " 枚印章";
        if (title) title.textContent = item.title;
        if (body) body.textContent = item.body;
        if (count) count.textContent = String(lit.size);
        if (done) done.hidden = lit.size < items.length;
        if (lit.size === items.length) {
          toast("四枚印章已集齐。653，仍在路上。");
          confetti(44);
        }
      });
    });
  }

  /* ---------- letters ---------- */
  function initLetters() {
    var form = $("#letterForm");
    var wall = $("#letterWall");
    if (!form || !wall) return;
    var nameInput = $("#letterName");
    var contentInput = $("#letterContent");
    var countEl = $("#letterCount");
    var errorEl = $("#letterError");
    var submitBtn = $("#letterSubmit");
    var litIds = storeGet("653-lit", []);
    if (!Array.isArray(litIds)) litIds = [];
    var litSet = new Set(litIds.map(String));

    function setBusy(busy) {
      if (!submitBtn) return;
      submitBtn.disabled = busy;
      submitBtn.textContent = busy ? "寄出中…" : "寄出这封信";
    }

    function showError(msg) {
      if (errorEl) errorEl.textContent = msg || "";
    }

    function makeCard(letter) {
      var card = document.createElement("article");
      card.className = "letter-card";

      var head = document.createElement("div");
      head.className = "letter-head";
      var stamp = document.createElement("span");
      stamp.className = "letter-stamp";
      stamp.textContent = letter.stamp;
      var name = document.createElement("span");
      name.className = "letter-name";
      name.textContent = letter.name;
      var date = document.createElement("span");
      date.className = "letter-date";
      date.textContent = letter.date;
      head.append(stamp, name, date);

      var content = document.createElement("p");
      content.className = "letter-content";
      content.textContent = letter.content;

      var foot = document.createElement("div");
      foot.className = "letter-foot";
      var tag = document.createElement("span");
      tag.className = "letter-tag";
      tag.textContent = letter.seed ? "馆藏留言" : "新寄来的信";
      var light = document.createElement("button");
      light.type = "button";
      light.className = "light-btn";
      light.setAttribute("data-letter-id", String(letter.id));
      light.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-flame"></use></svg><span></span>';
      var label = light.querySelector("span");
      label.textContent = "点灯 " + letter.lights;
      if (litSet.has(String(letter.id))) {
        light.disabled = true;
        light.title = "你已经为这封信点过灯";
      }
      light.addEventListener("click", function () {
        if (light.disabled) return;
        light.disabled = true;
        api("/api/letters/" + letter.id + "/light", { method: "POST" }).then(function (body) {
          label.textContent = "点灯 " + body.lights;
          litSet.add(String(letter.id));
          storeSet("653-lit", Array.from(litSet));
          toast("你为这封信点了一盏灯。");
        }).catch(function (err) {
          light.disabled = false;
          toast(err.message || "点灯失败，请稍后再试。");
        });
      });
      foot.append(tag, light);
      card.append(head, content, foot);
      return card;
    }

    function render(letters) {
      wall.innerHTML = "";
      if (!letters || !letters.length) {
        var empty = document.createElement("p");
        empty.className = "wall-loading";
        empty.textContent = "信箱还是空的。写第一封信吧。";
        wall.appendChild(empty);
        return;
      }
      letters.forEach(function (letter) { wall.appendChild(makeCard(letter)); });
    }

    function load() {
      api("/api/letters").then(function (body) {
        render(body.letters || []);
      }).catch(function () {
        wall.innerHTML = '<p class="wall-loading">信箱暂时打不开。请确认 Flask 服务正在运行。</p>';
      });
    }

    if (contentInput && countEl) {
      contentInput.addEventListener("input", function () {
        countEl.textContent = contentInput.value.length + " / 160";
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      showError("");
      var contentText = contentInput ? contentInput.value.trim() : "";
      var name = nameInput ? nameInput.value.trim() : "";
      if (contentText.length < 2) {
        showError("至少写两个字，再寄出去。");
        if (contentInput) contentInput.focus();
        return;
      }
      if (contentText.length > 160) {
        showError("留言最多 160 个字。");
        return;
      }
      var stampInput = form.querySelector('input[name="stamp"]:checked');
      setBusy(true);
      api("/api/letters", {
        method: "POST",
        body: { name: name, content: contentText, stamp: stampInput ? stampInput.value : "初" }
      }).then(function () {
        if (contentInput) contentInput.value = "";
        if (countEl) countEl.textContent = "0 / 160";
        if (nameInput) nameInput.value = "";
        toast("信已寄出。它现在贴在62号信箱的墙上了。");
        return api("/api/letters");
      }).then(function (body) {
        render(body.letters || []);
      }).catch(function (err) {
        showError(err.message || "寄信失败，请稍后再试。");
      }).finally(function () {
        setBusy(false);
      });
    });

    load();
  }

  /* ---------- confetti ---------- */
  function confetti(count) {
    if (reduceMotion) return;
    var colors = ["#b53a2d", "#d2aa68", "#f2ead8", "#5f7d63", "#8f2b21"];
    for (var i = 0; i < count; i++) {
      var piece = document.createElement("i");
      var size = 3 + Math.random() * 7;
      piece.style.cssText = "position:fixed;z-index:10003;pointer-events:none;left:" +
        (Math.random() * 100) + "vw;top:-12px;width:" + size + "px;height:" + (size * 0.55) + "px;background:" +
        colors[Math.floor(Math.random() * colors.length)] + ";opacity:0;";
      document.body.appendChild(piece);
      var duration = 1800 + Math.random() * 1800;
      var drift = (Math.random() - 0.5) * 260;
      var spin = (Math.random() - 0.5) * 920;
      var anim = piece.animate([
        { transform: "translate3d(0,0,0) rotate(0deg)", opacity: 0 },
        { opacity: 1, offset: 0.08 },
        { transform: "translate3d(" + drift + "px," + (window.innerHeight + 60) + "px,0) rotate(" + spin + "deg)", opacity: 0.9 }
      ], { duration: duration, easing: "cubic-bezier(.18,.72,.42,1)" });
      (function (node) {
        anim.onfinish = function () { node.remove(); };
      })(piece);
    }
  }

  /* ---------- ticket ---------- */
  function initTicket() {
    var dialog = $("#ticketDialog");
    var canvas = $("#ticketCanvas");
    var nameInput = $("#ticketName");
    var makeBtn = $("#makeTicket");
    var download = $("#downloadTicket");
    if (!dialog || !canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var serial = "";

    function hashString(str) {
      var h = 2166136261;
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return Math.abs(h >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-4);
    }

    function drawTicket(name) {
      var W = canvas.width;
      var H = canvas.height;
      var today = new Date();
      var dateStr = today.getFullYear() + "." + String(today.getMonth() + 1).padStart(2, "0") + "." + String(today.getDate()).padStart(2, "0");
      serial = "NO. 0653-" + hashString(name + dateStr);

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#f2e7d2";
      ctx.fillRect(0, 0, W, H);

      // paper grain
      ctx.globalAlpha = 0.055;
      for (var i = 0; i < 900; i++) {
        ctx.fillStyle = i % 3 === 0 ? "#6d5b3f" : "#ffffff";
        ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 2 + 0.5, Math.random() * 2 + 0.5);
      }
      ctx.globalAlpha = 1;

      // left dark panel
      ctx.fillStyle = "#0d1512";
      ctx.fillRect(36, 36, 330, H - 72);
      ctx.strokeStyle = "#a77d3f";
      ctx.lineWidth = 1;
      ctx.strokeRect(48, 48, 306, H - 96);

      // vertical 653
      ctx.save();
      ctx.translate(120, H - 92);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "#f2ead8";
      ctx.font = '700 188px "Songti SC","STSong","SimSun",serif';
      ctx.textAlign = "left";
      ctx.fillText("653", 0, 0);
      ctx.restore();

      ctx.fillStyle = "#d2aa68";
      ctx.font = '500 19px "Songti SC","STSong","SimSun",serif';
      ctx.textAlign = "center";
      ctx.fillText("连 城 山 下", 201, 120);
      ctx.fillStyle = "rgba(242,234,216,.52)";
      ctx.font = '11px Consolas,monospace';
      ctx.fillText("1965 — 1978", 201, 146);

      // main text
      ctx.textAlign = "left";
      ctx.fillStyle = "#8f2b21";
      ctx.font = '600 15px Consolas,monospace';
      ctx.fillText("SHAANXI UNIVERSITY OF TECHNOLOGY · MEMORY ARCHIVE", 418, 108);

      ctx.fillStyle = "#17211b";
      ctx.font = '700 56px "Songti SC","STSong","SimSun",serif';
      ctx.fillText("653 同行者", 414, 178);

      ctx.fillStyle = "#556055";
      ctx.font = '400 20px "Songti SC","STSong","SimSun",serif';
      ctx.fillText("从北京大学汉中分校，到陕西理工大学", 416, 212);

      ctx.strokeStyle = "rgba(23,33,27,.22)";
      ctx.beginPath();
      ctx.moveTo(416, 240);
      ctx.lineTo(1120, 240);
      ctx.stroke();

      ctx.fillStyle = "#6d7568";
      ctx.font = '13px Consolas,monospace';
      ctx.fillText("同 行 者 / VISITOR", 416, 286);
      ctx.fillStyle = "#17211b";
      ctx.font = '700 42px "Songti SC","STSong","SimSun",serif';
      ctx.fillText(name, 414, 338);

      ctx.fillStyle = "#6d7568";
      ctx.font = '12px Consolas,monospace';
      ctx.fillText("参观日期  " + dateStr, 416, 386);
      ctx.fillText(serial, 416, 410);

      ctx.fillStyle = "#556055";
      ctx.font = '400 16px "Songti SC","STSong","SimSun",serif';
      ctx.fillText("凭此票，记住一段被代号珍藏的青春。", 416, 458);

      // mountain silhouette
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(390, H - 66);
      ctx.lineTo(472, H - 118);
      ctx.lineTo(530, H - 86);
      ctx.lineTo(604, H - 138);
      ctx.lineTo(682, H - 92);
      ctx.lineTo(748, H - 126);
      ctx.lineTo(824, H - 82);
      ctx.lineTo(906, H - 124);
      ctx.lineTo(986, H - 88);
      ctx.lineTo(1062, H - 120);
      ctx.lineTo(1140, H - 80);
      ctx.lineTo(1140, H - 66);
      ctx.closePath();
      ctx.fillStyle = "rgba(23,33,27,.13)";
      ctx.fill();
      ctx.restore();

      // red seal
      ctx.save();
      ctx.translate(1024, 428);
      ctx.rotate(-0.18);
      ctx.strokeStyle = "rgba(181,58,45,.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 47, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(181,58,45,.9)";
      ctx.textAlign = "center";
      ctx.font = '700 30px "Songti SC","STSong","SimSun",serif';
      ctx.fillText("653", 0, 6);
      ctx.font = '10px Consolas,monospace';
      ctx.fillText("LIANCHENG", 0, 25);
      ctx.restore();

      // frame
      ctx.strokeStyle = "#8f2b21";
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.strokeStyle = "rgba(167,125,63,.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(32, 32, W - 64, H - 64);

      ctx.fillStyle = "rgba(23,33,27,.42)";
      ctx.font = '10px Consolas,monospace';
      ctx.textAlign = "left";
      ctx.fillText("62号信箱 · 陕西汉中 · 1965—1978", 416, H - 50);
      ctx.textAlign = "right";
      ctx.fillText("连城山下 · 653 记忆档案", W - 46, H - 50);

      if (download) {
        download.href = canvas.toDataURL("image/png");
        download.classList.remove("is-disabled");
        download.setAttribute("aria-disabled", "false");
      }
    }

    function open() {
      var saved = storeGet("653-ticket-name", "");
      if (nameInput) nameInput.value = typeof saved === "string" ? saved : "";
      drawTicket(nameInput && nameInput.value.trim() ? nameInput.value.trim() : "无名同行者");
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      window.setTimeout(function () { if (nameInput) nameInput.focus(); }, 120);
    }

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-ticket]");
      if (trigger) {
        e.preventDefault();
        open();
      }
    });

    if (makeBtn) {
      makeBtn.addEventListener("click", function () {
        var name = nameInput && nameInput.value.trim() ? nameInput.value.trim() : "无名同行者";
        storeSet("653-ticket-name", name === "无名同行者" ? "" : name);
        drawTicket(name);
        toast("纪念票已生成。可以保存图片了。");
      });
    }
    if (nameInput) {
      nameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (makeBtn) makeBtn.click();
        }
      });
    }

    var closeBtn = dialog.querySelector("[data-close]");
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  /* ---------- secret ---------- */
  function initSecret() {
    var dialog = $("#secretDialog");
    var btn = $("#secretBtn");
    if (!dialog) return;
    function open() {
      if (dialog.open) return;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      confetti(30);
    }
    if (btn) btn.addEventListener("click", open);
    var closeBtn = dialog.querySelector("[data-close]");
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });

    var buffer = "";
    document.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
      if (e.key && e.key.length === 1) {
        buffer = (buffer + e.key).slice(-8);
        if (buffer.endsWith("653")) {
          buffer = "";
          open();
        }
      }
    });
  }

  /* ---------- theme ---------- */
  function initTheme() {
    var btn = $("#themeBtn");
    if (!btn) return;
    var meta = document.querySelector('meta[name="theme-color"]');
    var current = storeGet("653-theme", "light");

    function apply(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      var night = theme === "night";
      btn.setAttribute("aria-pressed", String(night));
      var label = btn.querySelector("span");
      if (label) label.textContent = night ? "昼览" : "夜读";
      var use = btn.querySelector("use");
      if (use) setUseHref(use, night ? "#i-sun" : "#i-moon");
      if (meta) meta.setAttribute("content", night ? "#0e1612" : "#0d1512");
      storeSet("653-theme", theme);
    }

    apply(current === "night" ? "night" : "light");
    btn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "night" ? "light" : "night";
      apply(next);
      toast(next === "night" ? "夜读模式。灯光调暗了。" : "昼览模式。纸页亮起来了。");
    });
  }

  /* ---------- sound ---------- */
  function initSound() {
    var btn = $("#soundBtn");
    if (!btn) return;
    var ctx = null;
    var master = null;
    var source = null;
    var drone = null;
    var on = false;

    function build() {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error("浏览器不支持 Web Audio");
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      var length = Math.floor(ctx.sampleRate * 4);
      var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      var brown = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = brown * 3.2;
      }
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      var filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      filter.Q.value = 0.4;
      source.connect(filter).connect(master);
      source.start();

      drone = ctx.createOscillator();
      drone.type = "sine";
      drone.frequency.value = 58;
      var droneGain = ctx.createGain();
      droneGain.gain.value = 0.22;
      drone.connect(droneGain).connect(master);
      drone.start();
    }

    function setOn(next) {
      if (next && !ctx) {
        try { build(); } catch (err) { toast(err.message); return; }
      }
      if (!ctx || !master) return;
      on = next;
      var now = ctx.currentTime;
      if (ctx.state === "suspended") ctx.resume();
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(on ? 0.055 : 0, now + (on ? 1.6 : 0.7));
      btn.setAttribute("aria-pressed", String(on));
      btn.classList.toggle("is-on", on);
      btn.title = on ? "关闭山风环境声" : "开启山风环境声";
    }

    btn.addEventListener("click", function () {
      setOn(!on);
      if (on) toast("山风起。声音是合成的，不加载任何音频文件。");
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    var modules = [
      initLoader, initNav, initReveal, initHero, initCounters, initPoll,
      initTimeline, initJourney, initArchive, initChoice, initQuiz,
      initSpirit, initLetters, initTicket, initSecret, initTheme, initSound
    ];
    modules.forEach(function (fn) {
      try { fn(); } catch (err) {
        console.error("[653] 模块初始化失败:", fn.name, err);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
