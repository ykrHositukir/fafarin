#
# package-ui.ps1 — ui/ を ui_bundle/ へパッケージ（設計書 第2章・第14章）
#
# fafarin-shell は fafarin:// リクエストを ui_bundle/ から配信する。
#
param(
    [string]$SourceDir = "ui",
    [string]$OutDir = "ui_bundle"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Src = Join-Path $Root $SourceDir
$Dst = Join-Path $Root $OutDir

Write-Host "== Fafarin: UI パッケージ $Src -> $Dst =="

if (Test-Path $Dst) { Remove-Item -Recurse -Force $Dst }
New-Item -ItemType Directory -Force -Path $Dst | Out-Null

# shell / start / extensions / themes をそのままコピー
foreach ($sub in @("shell", "start", "extensions", "themes")) {
    $from = Join-Path $Src $sub
    if (Test-Path $from) {
        Copy-Item -Recurse -Force $from (Join-Path $Dst $sub)
        Write-Host "  copied: $sub"
    }
}

Write-Host @"

完了: $Dst
  - fafarin://shell/index.html       -> $Dst/shell/index.html
  - fafarin://start/index.html       -> $Dst/start/index.html
  - fafarin://extensions/store.html  -> $Dst/extensions/store.html
  - fafarin://themes/*.json          -> $Dst/themes/
"@
