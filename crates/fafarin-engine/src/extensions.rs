//! Chrome 拡張機能（CRX）のインストール / 管理 / コンテンツスクリプト注入
//!
//! - インストール: Chrome ウェブストアの URL または拡張機能 ID を受け取り、
//!   Google の配信サーバー (clients2.google.com/service/update2/crx) から直接
//!   CRX を取得して data_dir/extensions/<id>/ に展開する。
//!   ストアの Web ページを経由しないため「Microsoft Edge を使ってください」の
//!   誘導やダウンロードエラーが発生しない。
//! - 注入: ページロード完了時に content_scripts.matches に合致した JS / CSS を
//!   evaluate_script する。window.chrome の最小シム（storage.local /
//!   runtime.getURL / runtime.sendMessage）も一緒に注入する。

use serde::{Deserialize, Serialize};
use std::io::Read as _;
use std::path::{Path, PathBuf};

/// WebView2 既定 UA の Edg トークンを取り除いた Chrome UA。
/// Chrome ウェブストア等が「Microsoft Edge」を案内しないようにする。
pub const CHROME_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

/// ダウンロード上限（200 MiB）。異常に大きい応答の受信を打ち切る。
const MAX_CRX_BYTES: u64 = 200 * 1024 * 1024;

/// インストール済み拡張機能のメタデータ。
#[derive(Debug, Clone, Serialize)]
pub struct InstalledExt {
    pub id: String,
    pub name: String,
    pub version: String,
    pub enabled: bool,
    /// アイコン相対パス（manifest.icons から選択。空なら UI 側で頭文字フォールバック）
    pub icon: String,
    #[serde(skip)]
    pub js: Vec<String>,
    #[serde(skip)]
    pub css: Vec<String>,
    #[serde(skip)]
    pub matches: Vec<String>,
}

#[derive(Deserialize)]
struct Manifest {
    #[serde(default)]
    name: String,
    #[serde(default)]
    version: String,
    #[serde(default)]
    default_locale: Option<String>,
    #[serde(default)]
    content_scripts: Vec<ContentScript>,
    #[serde(default)]
    icons: std::collections::BTreeMap<String, String>,
}

#[derive(Deserialize)]
struct ContentScript {
    #[serde(default)]
    js: Vec<String>,
    #[serde(default)]
    css: Vec<String>,
    #[serde(default)]
    matches: Vec<String>,
}

/// 拡張機能の格納ルート（data_dir/extensions）。
pub fn ext_root(data_dir: &Path) -> PathBuf {
    data_dir.join("extensions")
}

/// data_dir/extensions/<id>/ を走査してインストール済み一覧を構築。
pub fn load_installed(data_dir: &Path) -> Vec<InstalledExt> {
    let root = ext_root(data_dir);
    let mut out = Vec::new();
    let rd = match std::fs::read_dir(&root) {
        Ok(r) => r,
        Err(_) => return out,
    };
    for ent in rd.flatten() {
        let dir = ent.path();
        if !dir.is_dir() {
            continue;
        }
        let id = match ent.file_name().to_str() {
            Some(s) => s.to_string(),
            None => continue,
        };
        let raw = match std::fs::read(dir.join("manifest.json")) {
            Ok(r) => r,
            Err(_) => continue,
        };
        let m: Manifest = match serde_json::from_slice(&raw) {
            Ok(m) => m,
            Err(_) => continue,
        };
        let mut js = Vec::new();
        let mut css = Vec::new();
        let mut matches = Vec::new();
        for cs in &m.content_scripts {
            js.extend(read_files(&dir, &cs.js));
            css.extend(read_files(&dir, &cs.css));
            for mt in &cs.matches {
                if !matches.iter().any(|x| x == mt) {
                    matches.push(mt.clone());
                }
            }
        }
        let enabled = !dir.join(".disabled").exists();
        out.push(InstalledExt {
            id,
            name: resolve_name(&dir, &m),
            version: m.version,
            enabled,
            icon: pick_icon(&m.icons),
            js,
            css,
            matches,
        });
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

fn read_files(dir: &Path, paths: &[String]) -> Vec<String> {
    paths
        .iter()
        .filter_map(|p| std::fs::read(dir.join(p)).ok())
        .filter_map(|b| String::from_utf8(b).ok())
        .collect()
}

fn pick_icon(icons: &std::collections::BTreeMap<String, String>) -> String {
    for k in ["16", "32", "48", "128"] {
        if let Some(v) = icons.get(k) {
            return v.clone();
        }
    }
    icons.values().next().cloned().unwrap_or_default()
}

/// manifest.name が __MSG_key__ 形式なら _locales から解決を試みる。
fn resolve_name(dir: &Path, m: &Manifest) -> String {
    if m.name.starts_with("__MSG_") && m.name.ends_with("__") && m.name.len() > 8 {
        let key = &m.name[6..m.name.len() - 2];
        let mut locs: Vec<String> = Vec::new();
        if let Some(l) = &m.default_locale {
            locs.push(l.clone());
        }
        locs.push("en".into());
        locs.push("ja".into());
        for loc in &locs {
            let p = dir.join("_locales").join(loc).join("messages.json");
            if let Ok(raw) = std::fs::read(&p) {
                if let Ok(v) = serde_json::from_slice::<serde_json::Value>(&raw) {
                    if let Some(msg) = v
                        .get(key)
                        .and_then(|m| m.get("message"))
                        .and_then(|m| m.as_str())
                    {
                        return msg.to_string();
                    }
                }
            }
        }
    }
    if m.name.is_empty() {
        "拡張機能".into()
    } else {
        m.name.clone()
    }
}

/// ストア URL / ID 文字列から 32 文字の拡張機能 ID（a-p）を取り出す。
pub fn extract_ext_id(s: &str) -> Option<String> {
    let mut run: Vec<u8> = Vec::new();
    for ch in s.bytes() {
        let c = ch.to_ascii_lowercase();
        if (b'a'..=b'p').contains(&c) {
            run.push(c);
        } else {
            run.clear();
        }
        if run.len() == 32 {
            return Some(String::from_utf8(run).ok()?);
        }
    }
    None
}

/// CRX (Cr24) バイト列から ZIP ペイロードの開始オフセットを求める。
/// v2: Cr24 | ver | pk_len | sig_len | pk | sig | zip
/// v3: Cr24 | ver | header_len | header | zip
pub fn crx_zip_offset(b: &[u8]) -> Option<usize> {
    if b.len() < 16 || &b[0..4] != b"Cr24" {
        return None;
    }
    let u32le = |i: usize| u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]) as usize;
    match u32le(4) {
        3 => {
            let off = 12 + u32le(8);
            (off <= b.len()).then_some(off)
        }
        2 => {
            let off = 16 + u32le(8) + u32le(12);
            (off <= b.len()).then_some(off)
        }
        _ => None,
    }
}

/// Chrome パターン（"*://*.example.com/*" / "<all_urls>" 等）と URL の合致判定。
pub fn match_url(pat: &str, url: &str) -> bool {
    let pat = pat.trim();
    if pat == "<all_urls>" {
        return ["http://", "https://", "file://", "ftp://"]
            .iter()
            .any(|p| url.starts_with(p));
    }
    let (ps, rest) = match pat.split_once("://") {
        Some(v) => v,
        None => return false,
    };
    let (ph, pp) = match rest.split_once('/') {
        Some(v) => v,
        None => return false,
    };
    let pp = format!("/{}", pp);
    let (s, rest2) = match url.split_once("://") {
        Some(v) => v,
        None => return false,
    };
    let (h, p) = match rest2.split_once('/') {
        Some(v) => v,
        None => (rest2, "/"),
    };
    if !(ps == "*" || ps.eq_ignore_ascii_case(s)) {
        return false;
    }
    let h_lc = h.to_ascii_lowercase();
    if ph == "*" {
        // 任意ホスト
    } else if let Some(d) = ph.strip_prefix("*.") {
        let d_lc = d.to_ascii_lowercase();
        if h_lc != d_lc && !h_lc.ends_with(&format!(".{}", d_lc)) {
            return false;
        }
    } else if h_lc != ph.to_ascii_lowercase() {
        return false;
    }
    glob_match(&pp, &format!("/{}", p))
}

/// '*' を任意長として扱う簡易ワイルドカード一致。
pub fn glob_match(pat: &str, s: &str) -> bool {
    if !pat.contains('*') {
        return pat == s;
    }
    let parts: Vec<&str> = pat.split('*').collect();
    let mut pos = 0usize;
    if !s[pos..].starts_with(parts[0]) {
        return false;
    }
    pos += parts[0].len();
    for seg in &parts[1..parts.len() - 1] {
        if seg.is_empty() {
            continue;
        }
        match s[pos..].find(seg) {
            Some(i) => pos += i + seg.len(),
            None => return false,
        }
    }
    s.len() >= pos && s[pos..].ends_with(parts[parts.len() - 1])
}

/// URL をパーセントエンコード（検索クエリ用の最小実装）。
pub fn urlencode(s: &str) -> String {
    let mut o = String::new();
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                o.push(b as char)
            }
            _ => o.push_str(&format!("%{:02X}", b)),
        }
    }
    o
}

/// インストール（ダウンロード → CRX 展開 → manifest 解析）。
/// 入力はストア URL / chrome.google.com URL / 32 文字 ID のいずれでも可。
pub fn install(data_dir: &Path, id_or_url: &str) -> Result<InstalledExt, String> {
    let id = extract_ext_id(id_or_url)
        .ok_or_else(|| "拡張機能の ID または URL を解析できません（32 文字の ID が見つかりません）".to_string())?;
    let url = format!(
        "https://clients2.google.com/service/update2/crx?response=redirect&acceptformat=crx2,crx3&prodversion=132.0.6834.83&prodchannel=stable&os=win&arch=x64&nacl_arch=x86-64&x=id%3D{}%26installsource%3Dondemand%26uc",
        id
    );
    let resp = ureq::get(&url)
        .set("User-Agent", CHROME_UA)
        .timeout(std::time::Duration::from_secs(60))
        .call()
        .map_err(|e| format!("CRX ダウンロードに失敗しました: {}", e))?;
    let mut bytes = Vec::new();
    resp.into_reader()
        .take(MAX_CRX_BYTES)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("CRX の読み取りに失敗しました: {}", e))?;
    if bytes.is_empty() {
        return Err("CRX が空の応答でした（ID が存在しない可能性があります）".into());
    }
    let off = crx_zip_offset(&bytes)
        .ok_or_else(|| "ダウンロードしたファイルは CRX 形式ではありません".to_string())?;
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(&bytes[off..]))
        .map_err(|e| format!("CRX (ZIP) の解析に失敗しました: {}", e))?;
    let dir = ext_root(data_dir).join(&id);
    std::fs::create_dir_all(&dir).map_err(|e| format!("フォルダ作成に失敗しました: {}", e))?;
    for i in 0..archive.len() {
        let mut f = archive
            .by_index(i)
            .map_err(|e| format!("CRX エントリの読み取りに失敗しました: {}", e))?;
        let name = f.name().to_string();
        if name.contains("..") || name.starts_with('/') || name.starts_with('\\') {
            continue;
        }
        let out = dir.join(&name);
        if f.is_dir() {
            std::fs::create_dir_all(&out).map_err(|e| format!("フォルダ作成に失敗しました: {}", e))?;
            continue;
        }
        if let Some(p) = out.parent() {
            std::fs::create_dir_all(p).map_err(|e| format!("フォルダ作成に失敗しました: {}", e))?;
        }
        let mut buf = Vec::new();
        f.read_to_end(&mut buf)
            .map_err(|e| format!("CRX エントリの読み取りに失敗しました: {}", e))?;
        std::fs::write(&out, buf).map_err(|e| format!("ファイル書き込みに失敗しました: {}", e))?;
    }
    let mraw = std::fs::read(dir.join("manifest.json"))
        .map_err(|_| "展開した拡張機能に manifest.json がありません".to_string())?;
    let m: Manifest = serde_json::from_slice(&mraw)
        .map_err(|e| format!("manifest.json の解析に失敗しました: {}", e))?;
    let mut js = Vec::new();
    let mut css = Vec::new();
    let mut matches = Vec::new();
    for cs in &m.content_scripts {
        js.extend(read_files(&dir, &cs.js));
        css.extend(read_files(&dir, &cs.css));
        for mt in &cs.matches {
            if !matches.iter().any(|x| x == mt) {
                matches.push(mt.clone());
            }
        }
    }
    Ok(InstalledExt {
        id,
        name: resolve_name(&dir, &m),
        version: m.version,
        enabled: true,
        icon: pick_icon(&m.icons),
        js,
        css,
        matches,
    })
}

/// 拡張機能を削除（フォルダごと消す）。
pub fn remove(data_dir: &Path, id: &str) -> Result<(), String> {
    let dir = ext_root(data_dir).join(id);
    if dir.is_dir() {
        std::fs::remove_dir_all(&dir).map_err(|e| format!("削除に失敗しました: {}", e))?;
    }
    Ok(())
}

/// 有効 / 無効の切り替え（.disabled マーカーファイルの有無で管理）。
pub fn set_enabled(data_dir: &Path, id: &str, enabled: bool) -> Result<(), String> {
    let marker = ext_root(data_dir).join(id).join(".disabled");
    if enabled {
        if marker.exists() {
            std::fs::remove_file(&marker).map_err(|e| format!("切替に失敗しました: {}", e))?;
        }
    } else {
        std::fs::write(&marker, b"").map_err(|e| format!("切替に失敗しました: {}", e))?;
    }
    Ok(())
}

/// window.chrome 最小シム（storage.local は localStorage 永続化）。
/// ここでは生文字列テンプレ + 置換を使い、format! の波括弧エスケープ事故を避ける。
pub fn shim_script(id: &str) -> String {
    r#"(function () {
  if (window.chrome && window.chrome.__fafarinShim) return;
  var st = {};
  try { st = JSON.parse(localStorage.getItem("chrome.storage.local.__EXTID__") || "{}") || {}; } catch (e) { st = {}; }
  function save() { try { localStorage.setItem("chrome.storage.local.__EXTID__", JSON.stringify(st)); } catch (e) {} }
  window.chrome = window.chrome || {};
  chrome.runtime = chrome.runtime || {};
  chrome.__fafarinShim = true;
  chrome.runtime.id = chrome.runtime.id || "__EXTID__";
  chrome.runtime.getURL = function (p) { return "http://fafarin.localhost/ext/__EXTID__/" + (p || "").replace(/^\//, ""); };
  chrome.runtime.sendMessage = function (m, cb) { if (typeof cb === "function") setTimeout(function () { cb(); }, 0); };
  chrome.runtime.onMessage = chrome.runtime.onMessage || { addListener: function () {} };
  if (!chrome.storage) chrome.storage = {};
  chrome.storage.local = {
    get: function (keys, cb) {
      var out = {};
      if (keys == null) { for (var k in st) out[k] = st[k]; }
      else if (typeof keys === "string") { if (keys in st) out[keys] = st[keys]; }
      else if (Array.isArray(keys)) { keys.forEach(function (k) { if (k in st) out[k] = st[k]; }); }
      else { for (var k in keys) out[k] = (k in st) ? st[k] : keys[k]; }
      if (typeof cb === "function") setTimeout(function () { cb(out); }, 0);
    },
    set: function (obj, cb) { for (var k in obj) st[k] = obj[k]; save(); if (typeof cb === "function") setTimeout(cb, 0); },
    remove: function (keys, cb) { (Array.isArray(keys) ? keys : [keys]).forEach(function (k) { delete st[k]; }); save(); if (typeof cb === "function") setTimeout(cb, 0); },
    clear: function (cb) { st = {}; save(); if (typeof cb === "function") setTimeout(cb, 0); }
  };
})();
"#
    .replace("__EXTID__", id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ext_id_extraction() {
        assert_eq!(
            extract_ext_id("https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh"),
            Some("ddkjiahejlhfcafbddmgiahcphecmpfh".to_string())
        );
        assert_eq!(
            extract_ext_id("DDKJIAHEJLHFCAFBDDMGIAHCPHECMPFH"),
            Some("ddkjiahejlhfcafbddmgiahcphecmpfh".to_string())
        );
        assert_eq!(extract_ext_id("no id here"), None);
    }

    #[test]
    fn crx_offset_v3() {
        // Cr24 / ver=3 / header_len=8 / zip starts at 20
        let mut b = vec![b'C', b'r', b'2', b'4', 3, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        b.push(b'P');
        assert_eq!(crx_zip_offset(&b), Some(20));
    }

    #[test]
    fn crx_offset_v2() {
        // Cr24 / ver=2 / pk_len=4 / sig_len=4 / zip starts at 24
        let b: Vec<u8> = vec![
            b'C', b'r', b'2', b'4', 2, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
        ];
        assert_eq!(crx_zip_offset(&b), Some(24));
    }

    #[test]
    fn url_patterns() {
        assert!(match_url("<all_urls>", "https://a.com/x"));
        assert!(match_url("https://*/*", "https://a.com/b"));
        assert!(match_url("*://*.google.com/*", "https://mail.google.com/x"));
        assert!(match_url("*://*.google.com/*", "https://google.com/"));
        assert!(!match_url("*://*.google.com/*", "https://example.org/"));
        assert!(!match_url("https://*/*", "http://a.com/"));
        assert!(match_url("https://example.com/foo*", "https://example.com/foo/bar?x=1"));
    }

    #[test]
    fn glob_patterns() {
        assert!(glob_match("/*", "/anything/here"));
        assert!(glob_match("/foo*", "/foo/bar"));
        assert!(glob_match("/a*b", "aXXb"));
        assert!(!glob_match("/foo*", "/bar/foo"));
        assert!(glob_match("/exact", "/exact"));
    }

    #[test]
    fn shim_contains_id() {
        let s = shim_script("abc");
        assert!(s.contains("chrome.storage.local.abc"));
        assert!(s.contains("/ext/abc/"));
    }
}
