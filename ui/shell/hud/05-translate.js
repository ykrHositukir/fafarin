
  /* ---------- 翻訳 ---------- */
  var LANGS = [
    ["ja", "日本語"], ["en", "English"], ["zh-CN", "简体中文"], ["zh-TW", "繁體中文"],
    ["ko", "한국어"], ["es", "Español"], ["fr", "Français"], ["de", "Deutsch"],
    ["it", "Italiano"], ["pt", "Português"], ["ru", "Русский"], ["ar", "العربية"],
    ["th", "ไทย"], ["vi", "Tiếng Việt"], ["id", "Indonesia"]
  ];
  function currentLang() {
    try { return localStorage.getItem("fafarin.trg") || "ja"; } catch (e) { return "ja"; }
  }
  function translateMenu(x, y) {
    var cur = currentLang();
    var items = LANGS.map(function (l) {
      return {
        label: l[1], check: l[0] === cur && S.translated,
        action: function () {
          try { localStorage.setItem("fafarin.trg", l[0]); } catch (e) {}
          translatePage(l[0]);
        }
      };
    });
    items.push({ sep: true });
    items.push({ label: "原文に戻す", disabled: !S.translated, action: untranslatePage });
    items.push({ label: "Google 翻訳でこのページを開く…", action: translateViaGoog });
    showMenu(x, y, items);
  }
  $("h-tr").addEventListener("click", function () {
    var r = $("h-tr").getBoundingClientRect();
    translateMenu(r.right - 190, r.bottom + 6);
  });
  function translateViaGoog() {
    var tl = currentLang();
    var u = location.protocol + "//" + location.host.replace(/\./g, "-") +
      ".translate.goog" + location.pathname + location.search +
      "?_x_tr_sl=auto&_x_tr_tl=" + encodeURIComponent(tl) + "&_x_tr_hl=ja";
    rpc("nav.url", { input: u });
  }
  var origNodes = [];
  function collectNodes() {
    var skip = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, SVG: 1, CANVAS: 1 };
    var walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var v = n.nodeValue || "";
        if (!v.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || skip[p.tagName]) return NodeFilter.FILTER_REJECT;
        if (p.isContentEditable) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var out = [], n;
    while ((n = walker.nextNode())) {
      var skipDup = false;
      for (var i = 0; i < origNodes.length; i++) if (origNodes[i].node === n) { skipDup = true; break; }
      if (!skipDup) out.push(n);
    }
    return out;
  }
  function translatePage(tl) {
    if (!document.body) return;
    var btn = $("h-tr");
    btn.classList.add("busy");
    var nodes = collectNodes();
    if (document.title) nodes.unshift(document.createTextNode(document.title));
    if (!nodes.length) { btn.classList.remove("busy"); toast("翻訳できるテキストがありません"); return; }
    /* ノードを 1200 文字以内のチャンクへ束ね、\n 区切りで一括翻訳 */
    var chunks = [], cur = [], len = 0;
    nodes.forEach(function (n) {
      var v = n.nodeValue;
      if (len + v.length > 1200 && cur.length) { chunks.push(cur); cur = []; len = 0; }
      cur.push(n); len += v.length;
    });
    if (cur.length) chunks.push(cur);
    var done = 0, fail = 0;
    toast("翻訳中… 0/" + chunks.length, 60000);
    function applyNodes(ch, parts) {
      ch.forEach(function (n, i) {
        if (!origNodes.some(function (o) { return o.node === n; })) {
          origNodes.push({ node: n, orig: n.nodeValue });
        }
        if (parts[i] && parts[i].trim()) n.nodeValue = parts[i];
      });
    }
    /* チャンク一括翻訳で改行対応が崩れたときの個別再試行 */
    function retryPerNode(ch, tl) {
      var chain = Promise.resolve();
      var ok = 0;
      ch.forEach(function (n) {
        chain = chain.then(function () {
          return fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" +
            encodeURIComponent(tl) + "&dt=t&dj=1&q=" + encodeURIComponent(n.nodeValue))
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (j) {
              var trans = (j && j.sentences || []).map(function (s) { return s.trans || ""; }).join("");
              if (trans && trans.trim()) { applyNodes([n], [trans]); ok++; }
            })
            .catch(function () {});
        });
      });
      return chain.then(function () { return ok; });
    }
    var CONC = 5, idx = 0;
    function next() {
      if (idx >= chunks.length) {
        if (done + fail === chunks.length) {
          btn.classList.remove("busy");
          S.translated = true;
          if (fail) toast(done ? "一部を翻訳できませんでした" : "翻訳サーバーに接続できませんでした");
          else toast("ページを翻訳しました");
        }
        return;
      }
      var ch = chunks[idx++];
      var texts = ch.map(function (n) { return n.nodeValue; });
      fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" +
        encodeURIComponent(tl) + "&dt=t&dj=1&q=" + encodeURIComponent(texts.join("\n")))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) {
          var trans = (j && j.sentences || []).map(function (s) { return s.trans || ""; }).join("");
          var parts = trans.split("\n");
          if (parts.length === texts.length) {
            applyNodes(ch, parts);
            done++;
          } else {
            /* 改行が保持されなかったチャンクはノード単位でやり直す */
            return retryPerNode(ch, tl).then(function (ok) {
              if (ok > 0) done++; else fail++;
            });
          }
        })
        .catch(function () { fail++; })
        .then(function () {
          toast("翻訳中… " + (done + fail) + "/" + chunks.length, 60000);
          next();
        });
    }
    for (var i = 0; i < CONC; i++) next();
  }
  function untranslatePage() {
    origNodes.forEach(function (o) { try { o.node.nodeValue = o.orig; } catch (e) {} });
    origNodes = [];
    S.translated = false;
    toast("原文に戻しました");
  }
