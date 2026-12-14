#
# fetch-cef.ps1 — CEF バイナリ配布物の取得（設計書 第14章）
#
# 使い方:  ./scripts/fetch-cef.ps1 [-CefVersion 131.3.5]
# 結果:    third_party/cef/ に展開（.gitignore 対象）
#
param(
    [string]$CefVersion = "131.3.5",
    [string]$Platform = "windows64",
    [string]$OutDir = "third_party/cef"
)

$ErrorActionPreference = "Stop"

$BaseUrl = "https://cef-builds.spotifycdn.com"
$Archive = "cef_binary_${CefVersion}_windows64_minimal.tar.bz2"
$Url = "$BaseUrl/$Archive"
$Root = Split-Path -Parent $PSScriptRoot
$Dest = Join-Path $Root $OutDir

Write-Host "== Fafarin: CEF $CefVersion ($Platform) の取得 =="

New-Item -ItemType Directory -Force -Path $Dest | Out-Null
$Tmp = Join-Path $env:TEMP $Archive

if (-not (Test-Path $Tmp)) {
    Write-Host "ダウンロード中: $Url"
    Invoke-WebRequest -Uri $Url -OutFile $Tmp -UseBasicParsing
} else {
    Write-Host "キャッシュ済み: $Tmp"
}

Write-Host "展開中: $Dest"
tar -xjf $Tmp -C $Dest --strip-components=1

if ($LASTEXITCODE -ne 0) { throw "tar 展開に失敗しました" }

Write-Host @"

完了。次の手順:
  1. cargo build -p fafarin-cef     # cef ラッパのビルド
  2. ./scripts/package-ui.ps1       # ui_bundle 生成
  3. cargo run --release -p fafarin-app
"@
