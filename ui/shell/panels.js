/* panels.js — Vivaldi パネルの中身
   ブックマーク / 履歴 / ダウンロード / メモ / メール / カレンダー */

(function () {
  "use strict";

  const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const FOLDER = '<path d="M3.8 7a1.9 1.9 0 0 1 1.9-1.9h4.1l2 2.2h6.5a1.9 1.9 0 0 1 1.9 1.9v7.9a1.9 1.9 0 0 1-1.9 1.9H5.7a1.9 1.9 0 0 1-1.9-1.9z"/>';
  const STAR = '<path d="M12 4.4l2.3 4.7 5.1.7-3.7 3.6.9 5-4.6-2.4-4.6 2.4.9-5-3.7-3.6 5.1-.7z"/>';
  const sec = (t) => `<div class="p-sec">${t}</div>`;
  const it = (ic, label, time) =>
    `<button class="p-item"><span class="p-ico">${svg(ic)}</span>` +
    `<span class="p-grow">${label}</span>` +
    (time ? `<span class="p-time">${time}</span>` : "") + `</button>`;
  const dl = (name, pct, sub, done) =>
    `<div class="dl-item"><div class="dl-name">${name}</div>` +
    `<div class="dl-bar"><i style="width:${pct}%"></i></div>` +
    `<div class="dl-sub">${sub}</div>` +
    (done ? `<div class="dl-actions"><button type="button" data-dl-open>フォルダを表示</button><button type="button" data-dl-link>リンクをコピー</button></div>` : "") +
    `</div>`;

  window.VivaldiPanels = {
    bookmarks: {
      title: "ブックマーク",
      html:
        sec("ブックマーク バー") +
        it(FOLDER, "作業用") +
        it(FOLDER, "開発") +
        it(STAR, "GitHub") +
        it(STAR, "Qiita") +
        it(STAR, "MDN Web Docs") +
        sec("モバイルのブックマーク") +
        it(STAR, "Wikipedia") +
        it(STAR, "YouTube"),
    },
    history: {
      title: "履歴",
      html:
        sec("今日") +
        it(STAR, "fafarin/ui · GitHub", "21:24") +
        it(STAR, "Rails のデバッグ入門 - Qiita", "20:08") +
        it(STAR, "量子もつれ - Wikipedia", "19:41") +
        sec("昨日") +
        it(STAR, "Fafarin ストア", "22:15") +
        it(STAR, "Lo-Fi Beats - YouTube", "21:02"),
    },
    downloads: {
      title: "ダウンロード",
      html:
        dl("fafarin-2.4.1-setup.exe", 100, "86.3 MB ・ 完了", true) +
        dl("Title_Studio_ampus.png", 100, "12.8 MB ・ 完了", true) +
        dl("solar-view_v5.mov", 64, "64% ・ 残り 38 秒"),
    },
    notes: {
      title: "メモ",
      html:
        `<div class="p-note"><b>買い物リスト</b><p>・牛乳・卵・コーヒー豆（深煎り）</p></div>` +
        `<div class="p-note"><b>会議メモ 12/9</b><p>次回リリースは UI リニューアルを優先。拡張機能はその後。</p></div>`,
    },
    mail: {
      title: "メール",
      html: `<div class="p-empty">受信トレイに新しいメッセージはありません</div>`,
    },
    calendar: {
      title: "カレンダー",
      html: `<div class="p-empty">今日の予定はありません</div>`,
    },
  };
})();
