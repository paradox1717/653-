/* GitHub Pages 静态版：用 localStorage 模拟 Flask 的留言/投票接口。 */
(function () {
  "use strict";
  if (!window.__STATIC_SITE__) return;

  var LETTERS_KEY = "653-static-letters";
  var POLL_KEY = "653-static-poll";
  var seeds = Array.isArray(window.__STATIC_SEEDS__) ? window.__STATIC_SEEDS__ : [];

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* ignore */ }
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0");
  }

  function response(data, status) {
    return Promise.resolve(new Response(JSON.stringify(data), {
      status: status || 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    }));
  }

  function getLetters() {
    var list = read(LETTERS_KEY, null);
    if (!Array.isArray(list)) {
      list = seeds.map(function (item, index) {
        return {
          id: index + 1,
          name: item.name,
          content: item.content,
          stamp: item.stamp,
          stamp_label: "馆藏留言",
          lights: item.lights || 0,
          date: today(),
          seed: true
        };
      });
      write(LETTERS_KEY, list);
    }
    return list.slice().sort(function (a, b) { return b.id - a.id; });
  }

  function saveLetters(list) {
    write(LETTERS_KEY, list);
  }

  var originalFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var raw = typeof input === "string" ? input : (input && input.url) || "";
    var url;
    try { url = new URL(raw, window.location.href); } catch (err) { url = null; }
    if (!url) return originalFetch ? originalFetch(input, init) : Promise.reject(new Error("fetch unavailable"));

    var path = url.pathname.replace(/\/+$/, "");
    var method = ((init && init.method) || "GET").toUpperCase();

    if (path.endsWith("/api/letters")) {
      if (method === "GET") {
        return response({ letters: getLetters().slice(0, 30) });
      }
      if (method === "POST") {
        var payload = {};
        try { payload = JSON.parse(init.body || "{}"); } catch (err) { payload = {}; }
        var text = String(payload.content || "").trim();
        if (text.length < 2 || text.length > 160) {
          return response({ error: "留言需为 2—160 个字。" }, 400);
        }
        var list = getLetters();
        var letter = {
          id: Date.now(),
          name: String(payload.name || "").trim() || "匿名参观者",
          content: text,
          stamp: payload.stamp || "初",
          stamp_label: "新寄来的信",
          lights: 0,
          date: today(),
          seed: false
        };
        list.unshift(letter);
        saveLetters(list);
        return response({ letter: letter }, 201);
      }
    }

    var lightMatch = path.match(/\/api\/letters\/(\d+)\/light$/);
    if (lightMatch && method === "POST") {
      var id = Number(lightMatch[1]);
      var letters = getLetters();
      var found = letters.find(function (item) { return Number(item.id) === id; });
      if (!found) return response({ error: "这封信不存在。" }, 404);
      found.lights = (found.lights || 0) + 1;
      saveLetters(letters);
      return response({ id: id, lights: found.lights });
    }

    if (path.endsWith("/api/poll")) {
      var poll = read(POLL_KEY, null);
      if (!poll || !poll.counts) {
        poll = { counts: { march: 0, serial: 0, secret: 0, open: 0 }, total: 0 };
      }
      if (method === "GET") {
        return response({ counts: poll.counts, total: poll.total });
      }
      if (method === "POST") {
        var body = {};
        try { body = JSON.parse(init.body || "{}"); } catch (err) { body = {}; }
        if (!Object.prototype.hasOwnProperty.call(poll.counts, body.choice)) {
          return response({ error: "未知选项。" }, 400);
        }
        poll.counts[body.choice] += 1;
        poll.total += 1;
        write(POLL_KEY, poll);
        return response({ counts: poll.counts, total: poll.total });
      }
    }

    return originalFetch ? originalFetch(input, init) : Promise.reject(new Error("fetch unavailable"));
  };
})();
