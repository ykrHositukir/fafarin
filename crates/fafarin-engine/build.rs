//! fafarin-engine ビルドスクリプト
//!
//! アイコンはテキスト（base64）としてリポジトリに保存しておき、
//! ビルド時にデコードして OUT_DIR へ書き出す:
//!   - fafarin-icon.rgba  — tao のウィンドウアイコン（app.rs が include_bytes!）
//!   - fafarin-icon.ico   — Windows 実行ファイルのリソースアイコン（winresource）
//!
//! これによりバイナリをコミットせずに、CI（Windows）とローカル（Linux クロス
//! コンパイル）のどちらでも同じアイコンを埋め込める。

use std::env;
use std::fs;
use std::path::PathBuf;

fn decode_b64(rel: &str, out_name: &str) -> Option<PathBuf> {
    let src = PathBuf::from(env::var("CARGO_MANIFEST_DIR").ok()?).join(rel);
    let text = fs::read_to_string(&src).ok()?;
    let bytes = data_encoding_wrap(&text)?;
    let out = PathBuf::from(env::var("OUT_DIR").ok()?).join(out_name);
    fs::write(&out, bytes).ok()?;
    Some(out)
}

/// 標準 base64（将来の依存追加を避けるため軽量実装）
fn data_encoding_wrap(text: &str) -> Option<Vec<u8>> {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut rev = [255u8; 256];
    for (i, &c) in TABLE.iter().enumerate() {
        rev[c as usize] = i as u8;
    }
    let mut out = Vec::with_capacity(text.len() * 3 / 4);
    let mut acc: u32 = 0;
    let mut bits: u32 = 0;
    for &c in text.as_bytes() {
        if c == b'\n' || c == b'\r' || c == b' ' || c == b'=' {
            continue;
        }
        let v = rev[c as usize];
        if v == 255 {
            return None;
        }
        acc = (acc << 6) | v as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
        }
    }
    Some(out)
}

fn main() {
    let rgba = decode_b64("assets/fafarin-icon.rgba.b64", "fafarin-icon.rgba")
        .expect("アイコン b64 デコードに失敗 (assets/fafarin-icon.rgba.b64)");
    let ico = decode_b64("assets/fafarin-icon.ico.b64", "fafarin-icon.ico")
        .expect("アイコン b64 デコードに失敗 (assets/fafarin-icon.ico.b64)");

    println!("cargo:rerun-if-changed=assets/fafarin-icon.rgba.b64");
    println!("cargo:rerun-if-changed=assets/fafarin-icon.ico.b64");
    println!("cargo:rustc-env=FAFARIN_ICON_RGBA={}", rgba.display());
    println!("cargo:rustc-env=FAFARIN_ICON_ICO={}", ico.display());

    // Windows 実行ファイルへアイコンリソースを埋め込む（Explorer / タスクバー用）。
    // winresource はホスト側で動き、rc.exe / llvm-rc を使ってリソースをコンパイルする。
    // ツールが無い環境では失敗してもビルドは続行（既定アイコンになる）。
    let mut res = winresource::WindowsResource::new();
    res.set_icon(ico.to_string_lossy().as_ref());
    if let Err(e) = res.compile() {
        println!("cargo:warning=アイコンリソースの埋め込みに失敗（既定アイコンで続行）: {e}");
    }
}
