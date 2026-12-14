//! fafarin:// スキームハンドラ（設計書 第2章・第3章・第8章）
//!
//! | URL | 配信内容 |
//! |---|---|
//! | fafarin://shell/index.html | ブラウザ UI シェル（Liquid Glass） |
//! | fafarin://start/index.html | スタートページ（4 タブ + ウィジェット） |
//! | fafarin://extensions/store.html | Fafarin 拡張機能ストア |
//! | fafarin://themes/{name}.theme.json | テーマ定義 |
//!
//! ui_bundle/ ディレクトリをルートとして解決する。M2 で CefResourceHandler に接続。

use std::path::{Path, PathBuf};

/// fafarin:// 内の仮想ルート
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SchemeRoute {
    Shell,
    Start,
    Themes,
    Extensions,
}

/// URL を (ルート, バンドル内相対パス) に解決する。
pub fn resolve(url: &str) -> Option<(SchemeRoute, PathBuf)> {
    let rest = url.strip_prefix("fafarin://")?;
    let (root, tail) = match rest.split_once('/') {
        Some(("shell", t)) => (SchemeRoute::Shell, t),
        Some(("start", t)) => (SchemeRoute::Start, t),
        Some(("extensions", t)) => (SchemeRoute::Extensions, t),
        Some(("themes", t)) => (SchemeRoute::Themes, t),
        _ => return None,
    };
    let tail = tail.split('?').next()?.split('#').next()?;
    if tail.is_empty() {
        return None;
    }
    // パストラバーサル防止
    let rel: PathBuf = tail
        .split('/')
        .filter(|s| !s.is_empty() && *s != ".." && *s != ".")
        .collect();
    Some((root, rel))
}

/// バンドル内パス → 実ファイルパス。
pub fn asset_path(bundle_dir: &Path, route: &SchemeRoute, rel: &Path) -> PathBuf {
    let root = match route {
        SchemeRoute::Shell => "shell",
        SchemeRoute::Start => "start",
        SchemeRoute::Extensions => "extensions",
        SchemeRoute::Themes => "themes",
    };
    bundle_dir.join(root).join(rel)
}

/// Content-Type の推定（CEF リソースハンドラ用）。
pub fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "webp" => "image/webp",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_shell_index() {
        let (route, rel) = resolve("fafarin://shell/index.html").unwrap();
        assert_eq!(route, SchemeRoute::Shell);
        assert_eq!(rel, PathBuf::from("index.html"));
    }

    #[test]
    fn resolves_extensions_store() {
        let (route, rel) = resolve("fafarin://extensions/store.html").unwrap();
        assert_eq!(route, SchemeRoute::Extensions);
        assert_eq!(rel, PathBuf::from("store.html"));
    }

    #[test]
    fn blocks_traversal() {
        let (_, rel) = resolve("fafarin://shell/../../etc/passwd").unwrap();
        assert!(!rel.to_string_lossy().contains(".."));
    }
}
