#
# build-windows.ps1 — Windows 11 リリースビルドの一連手順（設計書 第14章）
#
param(
    [switch]$SkipCef,
    [switch]$SkipUi
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if (-not $SkipCef) {
    if (-not (Test-Path "third_party/cef")) {
        & "./scripts/fetch-cef.ps1"
    } else {
        Write-Host "third_party/cef 既存のため取得をスキップ"
    }
}

if (-not $SkipUi) {
    & "./scripts/package-ui.ps1"
}

Write-Host "== cargo build --release =="
cargo build --release --workspace
if ($LASTEXITCODE -ne 0) { throw "cargo build に失敗しました" }

Write-Host "== 単体テスト =="
cargo test --workspace

Write-Host @"

ビルド完了: target/release/fafarin-app.exe

インストーラ作成（NSIS 3.x が必要）:
  makensis installer/fafarin.nsi
  -> installer/output/Fafarin-Setup-<version>.exe
"@
