//! fafarin-engine ビルドスクリプト
//!
//! アイコンは SVG テキスト（assets/icon.svg）としてリポジトリに保存しておき、
//! ビルド時に resvg でラスタライズして OUT_DIR へ書き出す:
//!   - fafarin-icon.rgba — tao のウィンドウアイコン（128×128・app.rs が include_bytes!）
//!   - fafarin-icon.ico  — Windows 実行ファイルのリソースアイコン（winresource・256/48/32/16）
//!
//! これによりバイナリをコミットせずに、CI（Windows）とローカル（Linux クロス
//! コンパイル）のどちらでも同じアイコンを再現できる。

use std::env;
use std::fs;
use std::path::{Path, PathBuf};

/// SVG を指定サイズの RGBA（ストレートアルファ）にラスタライズする。
fn rasterize(svg_path: &Path, size: u32) -> Result<Vec<u8>, String> {
    use resvg::tiny_skia;
    use resvg::usvg;

    let data = fs::read(svg_path).map_err(|e| format!("SVG 読込失敗: {e}"))?;
    let opt = usvg::Options::default();
    let tree = usvg::Tree::from_data(&data, &opt).map_err(|e| format!("SVG 解析失敗: {e}"))?;
    let mut pixmap = tiny_skia::Pixmap::new(size, size).ok_or("Pixmap 生成失敗")?;
    let transform = tiny_skia::Transform::from_scale(
        size as f32 / tree.size().width(),
        size as f32 / tree.size().height(),
    );
    resvg::render(&tree, transform, &mut pixmap.as_mut());

    // tiny-skia は premultiplied BGRA → tao 用の straight RGBA へ変換
    let mut rgba = Vec::with_capacity((size * size * 4) as usize);
    for p in pixmap.pixels() {
        let c = p.demultiply();
        rgba.extend_from_slice(&[c.red(), c.green(), c.blue(), c.alpha()]);
    }
    Ok(rgba)
}

/// 32bpp BMP エントリ（BITMAPINFOHEADER + XOR BGRA + AND マスク）を作る。
fn bmp_entry(rgba: &[u8], size: u32) -> Vec<u8> {
    let w = size as usize;
    let h = size as usize;
    let row_xor = w * 4;
    let row_and = ((w + 31) / 32) * 4;

    let mut out = Vec::with_capacity(40 + row_xor * h + row_and * h);
    // BITMAPINFOHEADER（height は XOR+AND 分の 2 倍・bottom-up）
    out.extend_from_slice(&40u32.to_le_bytes());
    out.extend_from_slice(&(w as i32).to_le_bytes());
    out.extend_from_slice(&((h as i32) * 2).to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&32u16.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes()); // BI_RGB
    out.extend_from_slice(&((row_xor * h + row_and * h) as u32).to_le_bytes());
    out.extend_from_slice(&2835i32.to_le_bytes()); // ppm 横
    out.extend_from_slice(&2835i32.to_le_bytes()); // ppm 縦
    out.extend_from_slice(&0u32.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes());

    // XOR（BGRA・bottom-up）
    for y in (0..h).rev() {
        for x in 0..w {
            let i = (y * w + x) * 4;
            out.push(rgba[i + 2]);
            out.push(rgba[i + 1]);
            out.push(rgba[i]);
            out.push(rgba[i + 3]);
        }
    }
    // AND マスク（1bpp・bottom-up・32bit 境界詰め）— アルファ付きなので 0 埋め
    let zero_row = vec![0u8; row_and];
    for _ in 0..h {
        out.extend_from_slice(&zero_row);
    }
    out
}

/// 複数サイズを束ねた ICO を生成する。
fn build_ico(svg_path: &Path, sizes: &[u32]) -> Result<Vec<u8>, String> {
    let count = sizes.len() as u16;
    let mut out = Vec::new();
    // ICONDIR
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&count.to_le_bytes());

    let mut entries: Vec<(u8, u8, Vec<u8>)> = Vec::new();
    for &s in sizes {
        let rgba = rasterize(svg_path, s)?;
        let data = bmp_entry(&rgba, s);
        // 256 は ICO 仕様で 0 表記
        let b = if s >= 256 { 0u8 } else { s as u8 };
        entries.push((b, b, data));
    }
    // ICONDIRENTRY 群（16 bytes × n）
    let mut offset = 6 + 16 * entries.len();
    for (w, h, data) in &entries {
        out.push(*w);
        out.push(*h);
        out.push(0); // palette
        out.push(0); // reserved
        out.extend_from_slice(&1u16.to_le_bytes()); // planes
        out.extend_from_slice(&32u16.to_le_bytes()); // bpp
        out.extend_from_slice(&(data.len() as u32).to_le_bytes());
        out.extend_from_slice(&(offset as u32).to_le_bytes());
        offset += data.len();
    }
    for (_, _, data) in &entries {
        out.extend_from_slice(data);
    }
    Ok(out)
}

fn main() {
    let manifest = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR"));
    let svg = manifest.join("assets/icon.svg");

    println!("cargo:rerun-if-changed=assets/icon.svg");

    let rgba = rasterize(&svg, 128).expect("アイコンのラスタライズに失敗 (assets/icon.svg)");
    let rgba_path = out_dir.join("fafarin-icon.rgba");
    fs::write(&rgba_path, &rgba).expect("fafarin-icon.rgba 書込失敗");

    let ico = build_ico(&svg, &[256, 48, 32, 16]).expect("ICO 生成に失敗");
    let ico_path = out_dir.join("fafarin-icon.ico");
    fs::write(&ico_path, &ico).expect("fafarin-icon.ico 書込失敗");

    println!("cargo:rustc-env=FAFARIN_ICON_RGBA={}", rgba_path.display());
    println!("cargo:rustc-env=FAFARIN_ICON_ICO={}", ico_path.display());

    // Windows 実行ファイルへアイコンリソースを埋め込む（Explorer / タスクバー用）。
    // winresource はホスト側で動き、rc.exe / llvm-rc を使ってリソースをコンパイルする。
    // ツールが無い環境では失敗してもビルドは続行（既定アイコンになる）。
    let mut res = winresource::WindowsResource::new();
    res.set_icon(ico_path.to_string_lossy().as_ref());
    if let Err(e) = res.compile() {
        println!("cargo:warning=アイコンリソースの埋め込みに失敗（既定アイコンで続行）: {e}");
    }
}
