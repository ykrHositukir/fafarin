#
# package-ui.ps1 — ui/ を ui_bundle/ へパッケージ（設計書 第2章・第14章）
#
# fafarin-shell は fafarin:// リクエストを ui_bundle/ から配信する。
# CI（windows-installer.yml）では後続ステップの前提条件として次も行う:
#   1. NSIS 出力先 installer/output を確保（makensis は親ディレクトリを自動作成しないため）
#   2. install-nsis.ps1 で makensis を導入し installer/fafarin.nsi を先行コンパイル
#   3. EXE 完成後 publish-release.ps1 で Release v0.2.0 へ公開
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

foreach ($sub in @("shell", "start", "extensions", "themes", "settings", "splash", "assets")) {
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

# アイコン: リポジトリには SVG のみを保存しており、fafarin-engine の build.rs が
# cargo build 時に target/**/out/fafarin-icon.ico を生成する。それを NSIS 用に使う。
$IcoOut = Join-Path $Root "installer\fafarin.ico"
if (-not (Test-Path $IcoOut)) {
    $gen = Get-ChildItem -Path (Join-Path $Root "target") -Recurse -Filter "fafarin-icon.ico" -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($gen) {
        Copy-Item $gen.FullName $IcoOut
        Write-Host "  restored: installer/fafarin.ico (from build.rs output)"
    } else {
        Write-Host "::warning::fafarin-icon.ico が見つかりません（cargo build 先行が必要）"
    }
}

$NsiFile = Join-Path $Root "installer\fafarin.nsi"
$ExePath = Join-Path $InstallerOut "Fafarin-Setup-0.2.0.exe"

if ($env:GITHUB_ACTIONS -eq "true" -and (Test-Path $NsiFile)) {
    # install-nsis.ps1 の戻り値から makensis.exe のパスだけを取り出す
    # （ネイティブコマンドの stdout が混入してもフィルタで防ぐ）
    $nsisRaw = @(& (Join-Path $PSScriptRoot "install-nsis.ps1"))
    $nsisExe = $nsisRaw | Where-Object { $_ -is [string] -and $_.Trim().EndsWith("makensis.exe") } | Select-Object -First 1
    if (-not $nsisExe) {
        Write-Host "::error::install-nsis.ps1 が makensis.exe のパスを返しませんでした"
        Write-Host ("::error::raw output: {0}" -f (San ($nsisRaw -join ' | ')))
        throw "makensis path not returned"
    }
    Write-Host ("::notice::using makensis: {0}" -f $nsisExe)

    $bundleCount = @(Get-ChildItem -Recurse -File $Dst).Count
    $exeBuilt = Test-Path (Join-Path $Root "target\release\fafarin-app.exe")
    Write-Host ("::notice::ui_bundle files={0} target_exe={1}" -f $bundleCount, $exeBuilt)

    # 絶対パスでスクリプトを指定する（makensis は既定でスクリプトのディレクトリを
    # 作業ディレクトリにするため ..\ui_bundle や output\ 等の相対参照は
    # installer/ 基準で解決される。Push-Location は子プロセスの CWD に反映されない）
    $mkOut = (& $nsisExe "$NsiFile" 2>&1 | Out-String)
    $mkCode = $LASTEXITCODE
    Write-Host $mkOut
    Write-Host ("::notice::makensis exit={0} chars={1}" -f $mkCode, $mkOut.Length)
    if ($mkCode -ne 0) {
        $tail = $mkOut
        if ($tail.Length -gt 900) { $tail = $tail.Substring($tail.Length - 900) }
        $tail = (San $tail)
        $chunks = [Math]::Ceiling($tail.Length / 280)
        for ($i = 0; $i -lt $chunks; $i++) {
            $len = [Math]::Min(280, $tail.Length - $i * 280)
            Write-Host ("::error::mk[{0}/{1}] {2}" -f ($i + 1), $chunks, $tail.Substring($i * 280, $len))
        }
        throw ("makensis failed exit={0}" -f $mkCode)
    }
    if (-not (Test-Path $ExePath)) {
        Write-Host "::error::makensis exit=0 but output exe missing"
        throw ("makensis 成功扱いだが出力 EXE が存在しません: {0}" -f $ExePath)
    }
    Write-Host ("::notice::installer built: {0} bytes" -f (Get-Item $ExePath).Length)

    # --- Release 公開（非致命: 失敗してもビルド成果物は残る） ---
    & (Join-Path $PSScriptRoot "publish-release.ps1") -InstallerPath $ExePath
}

Write-Host "完了: $Dst"
