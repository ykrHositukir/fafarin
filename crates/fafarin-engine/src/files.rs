//! `fafarin://` カスタムプロトコル — ui_bundle/ と拡張機能フォルダの静的配信

use http::{Request, Response};
use std::borrow::Cow;
use std::path::{Path, PathBuf};

/// リクエストパスに対応するファイルを返す。URL は
///   - Linux/macOS: fafarin://localhost/shell/index.html
///   - Windows:     http://fafarin.localhost/shell/index.html
/// のいずれでも path 部分だけを見ればよい。
///
/// `/ext/<id>/...` は拡張機能フォルダ (exts_dir) からの配信に振り分ける。
/// 拡張機能のアイコンや web_accessible_resources を UI / ページから参照可能にする。
pub fn serve_ext(bundle: &PathBuf, exts_dir: &Path, req: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = req.uri().path().to_string();
    if let Some(rest) = path.strip_prefix("/ext/") {
        let segs: Vec<&str> = rest.split('/').filter(|s| !s.is_empty()).collect();
        if segs.is_empty() || segs.iter().any(|s| *s == "..") {
            return err_page(400, "不正なリクエストです");
        }
        let mut full = exts_dir.to_path_buf();
        for seg in &segs {
            full.push(seg);
        }
        if full.is_dir() {
            full.push("index.html");
        }
        return match std::fs::read(&full) {
            Ok(bytes) => file_resp(&full, bytes),
            Err(_) => err_page(404, &format!("見つかりません: /{}", path.trim_start_matches('/'))),
        };
    }
    serve(bundle, req)
}

/// 従来どおり ui_bundle/ 配下のみ配信する（テスト・単体利用用）。
pub fn serve(bundle: &PathBuf, req: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = req.uri().path().to_string();
    let rel = path.trim_start_matches('/');
    let rel = if rel.is_empty() { "shell/index.html" } else { rel };

    if rel.split('/').any(|seg| seg == "..") {
        return err_page(400, "不正なリクエストです");
    }

    let mut full = bundle.clone();
    for seg in rel.split('/') {
        full.push(seg);
    }
    if full.is_dir() {
        full.push("index.html");
    }

    match std::fs::read(&full) {
        Ok(bytes) => file_resp(&full, bytes),
        Err(_) => err_page(404, &format!("見つかりません: /{}", rel)),
    }
}

fn file_resp(p: &Path, bytes: Vec<u8>) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(200)
        .header("Content-Type", mime_of(p))
        .header("Cache-Control", "no-cache")
        .body(Cow::Owned(bytes))
        .unwrap()
}

fn err_page(status: u16, msg: &str) -> Response<Cow<'static, [u8]>> {
    let html = format!(
        "<!DOCTYPE html><meta charset='utf-8'><body style='margin:0;background:#1c1c1e;\
color:#f2f2f5;font-family:system-ui;display:grid;place-items:center;height:100vh'>\
<div style='text-align:center'><h1 style='font-size:18px'>{}</h1>\
<p style='color:#999;font-size:12px'>Fafarin</p></div></body>",
        msg
    );
    Response::builder()
        .status(status)
        .header("Content-Type", "text/html; charset=utf-8")
        .body(Cow::Owned(html.into_bytes()))
        .unwrap()
}

fn mime_of(p: &std::path::Path) -> &'static str {
    match p
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn serves_files() {
        let dir = std::env::temp_dir().join(format!("fafarin-serve-{}", std::process::id()));
        fs::create_dir_all(dir.join("shell")).unwrap();
        fs::write(dir.join("shell").join("index.html"), "<h1>ok</h1>").unwrap();
        let req = Request::builder().uri("http://fafarin.localhost/shell/index.html").body(Vec::new()).unwrap();
        let resp = serve(&dir, req);
        assert_eq!(resp.status(), 200);
        assert!(resp.body().starts_with(b"<h1>ok</h1>"));
        let req2 = Request::builder().uri("fafarin://localhost/shell/missing.js").body(Vec::new()).unwrap();
        assert_eq!(serve(&dir, req2).status(), 404);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn blocks_traversal() {
        let dir = std::env::temp_dir().join("fafarin-trav");
        let req = Request::builder().uri("http://fafarin.localhost/../Cargo.toml").body(Vec::new()).unwrap();
        assert_eq!(serve(&dir, req).status(), 400);
    }

    #[test]
    fn serves_extension_files() {
        let bundle = std::env::temp_dir().join(format!("fafarin-bundle-{}", std::process::id()));
        let exts = std::env::temp_dir().join(format!("fafarin-exts-{}", std::process::id()));
        fs::create_dir_all(exts.join("abc").join("icons")).unwrap();
        fs::write(exts.join("abc").join("icons").join("16.png"), b"PNG").unwrap();
        let req = Request::builder()
            .uri("http://fafarin.localhost/ext/abc/icons/16.png")
            .body(Vec::new())
            .unwrap();
        let resp = serve_ext(&bundle, &exts, req);
        assert_eq!(resp.status(), 200);
        assert_eq!(resp.body().as_ref(), b"PNG");
        // トラバーサルは拒否
        let bad = Request::builder()
            .uri("http://fafarin.localhost/ext/../secret.txt")
            .body(Vec::new())
            .unwrap();
        assert_eq!(serve_ext(&bundle, &exts, bad).status(), 400);
        let _ = fs::remove_dir_all(&bundle);
        let _ = fs::remove_dir_all(&exts);
    }
}
