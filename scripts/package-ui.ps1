#
# package-ui.ps1 — ui/ を ui_bundle/ へパッケージ（設計書 第2章・第14章）
#
# fafarin-shell は fafarin:// リクエストを ui_bundle/ から配信する。
# CI（windows-installer.yml）では後続ステップの前提条件として次も行う:
#   1. NSIS 出力先 installer/output を確保（makensis は親ディレクトリを自動作成しないため）
#   2. installer/fafarin.nsi を先行コンパイルしてインストーラ EXE を作成
#      （失敗時は ::error:: 注釈と step summary に出して可視化する）
#   3. EXE が完成していれば publish-release.ps1 で Release v0.1.0 へ公開
#
param(
    [string]$SourceDir = "ui",
    [string]$OutDir = "ui_bundle"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Src = Join-Path $Root $SourceDir
$Dst = Join-Path $Root $OutDir

function San([string]$s) {
    return ($s -replace '%', '%25' -replace '\r\n', ' | ' -replace '\r', ' | ' -replace '\n', ' | ')
}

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

# NSIS 用の出力ディレクトリを確保（OutFile output\... は自動作成されないため）
$InstallerOut = Join-Path $Root "installer\output"
New-Item -ItemType Directory -Force -Path $InstallerOut | Out-Null
Write-Host "  ensured: installer/output"

# --- CI 上でのみ: インストーラを先行ビルド（後続 NSIS ステップと同一処理） ---
$NsisDir = Join-Path $Root "installer"
$NsiFile = Join-Path $NsisDir "fafarin.nsi"
$ExePath = Join-Path $InstallerOut "Fafarin-Setup-0.1.0.exe"

if ($env:GITHUB_ACTIONS -eq "true" -and (Test-Path $NsiFile)) {
    if (-not (Get-Command makensis -ErrorAction SilentlyContinue)) {
        Write-Host "::notice::makensis not found -> choco install nsis"
        choco install nsis -y --no-progress
        Write-Host ("::notice::choco exit={0}" -f $LASTEXITCODE)
        if (-not (Get-Command makensis -ErrorAction SilentlyContinue)) {
            Write-Host ("::error::makensis still missing after choco (exit={0})" -f $LASTEXITCODE)
        }
    } else {
        Write-Host "::notice::makensis already installed"
    }

    $bundleCount = @(Get-ChildItem -Recurse -File $Dst).Count
    $exeBuilt = Test-Path (Join-Path $Root "target\release\fafarin-app.exe")
    Write-Host ("::notice::ui_bundle files={0} target_exe={1}" -f $bundleCount, $exeBuilt)

    Push-Location $NsisDir
    try {
        $mkOut = ""
        try {
            $mkOut = (& makensis fafarin.nsi 2>&1 | Out-String)
        } catch {
            Write-Host ("::error::makensis invoke failed: {0}" -f (San $_.Exception.Message))
            throw
        }
        $mkCode = $LASTEXITCODE
        Write-Host ("::notice::makensis exit={0} chars={1}" -f $mkCode, $mkOut.Length)
        Write-Host $mkOut
        if ($env:GITHUB_STEP_SUMMARY) {
            Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "### makensis (package-ui.ps1 先行ビルド)"
            Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
            Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "exit=$mkCode / bundle_files=$bundleCount / target_exe=$exeBuilt"
            Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
            Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value $mkOut
        }
        if ($mkCode -ne 0) {
            $tail = $mkOut
            if ($tail.Length -gt 900) { $tail = $tail.Substring($tail.Length - 900) }
            $tail = (San $tail)
            $chunks = [Math]::Ceiling($tail.Length / 280)
            for ($i = 0; $i -lt $chunks; $i++) {
                $len = [Math]::Min(280, $tail.Length - $i * 280)
                $part = $tail.Substring($i * 280, $len)
                Write-Host ("::error::mk[{0}/{1}] {2}" -f ($i + 1), $chunks, $part)
            }
            throw ("makensis failed exit={0}" -f $mkCode)
        }
        if (-not (Test-Path $ExePath)) {
            Write-Host "::error::makensis exit=0 but output exe missing"
            throw ("makensis 成功扱いだが出力 EXE が存在しません: {0}" -f $ExePath)
        }
        Write-Host ("::notice::installer built: {0} bytes" -f (Get-Item $ExePath).Length)
    } finally {
        Pop-Location
    }

    # --- Release 公開（非致命: 失敗してもビルド成果物は残る） ---
    & (Join-Path $PSScriptRoot "publish-release.ps1") -InstallerPath $ExePath
}

Write-Host @"

完了: $Dst
  - fafarin://shell/index.html       -> $Dst/shell/index.html
  - fafarin://start/index.html       -> $Dst/start/index.html
  - fafarin://extensions/store.html  -> $Dst/extensions/store.html
  - fafarin://themes/*.json          -> $Dst/themes/
"@
