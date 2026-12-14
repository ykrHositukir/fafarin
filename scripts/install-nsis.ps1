#
# install-nsis.ps1 — makensis を確実に実行可能にする（CI 向け）
#
# choco の nsis パッケージは makensis.exe の shim を作らず Machine PATH の
# レジストリ更新のみを行う。GitHub Actions のステップはプロセス起動時の
# PATH のままなので、本スクリプトが次を行う:
#   1. 未導入なら choco install nsis
#   2. Machine PATH / 標準パスから makensis.exe を探索
#   3. 現プロセスの $env:Path に追加し、chocolatey\bin へ makensis.cmd shim を作成
#      （shim は相対パス引数を絶対化するため、frozen workflow の
#        "Set-Location installer; makensis fafarin.nsi" からも正しく動く）
# 成功時は makensis.exe の絶対パスを標準出力へ返す。
#
$ErrorActionPreference = "Stop"

$mk = Get-Command makensis -ErrorAction SilentlyContinue
if ($mk -and $mk.Source -like "*.exe" -and (Test-Path $mk.Source)) {
    Write-Host ("::notice::makensis already available: {0}" -f $mk.Source)
    Write-Output $mk.Source
    return
}

if (-not $mk) {
    Write-Host "::notice::makensis not found -> choco install nsis"
    # choco の stdout を Out-Host へ流す（戻り値パイプラインを汚染しないように）
    choco install nsis -y --no-progress 2>&1 | Out-Host
    Write-Host ("::notice::choco exit={0}" -f $LASTEXITCODE)
}

$nsisExe = $null
$machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
$dirs = @((($machinePath -split ';') | Where-Object { $_ })) + @("C:\Program Files (x86)\NSIS", "C:\Program Files\NSIS")
foreach ($d in $dirs) {
    $p = Join-Path $d "makensis.exe"
    if (Test-Path $p) { $nsisExe = $p; break }
}

if (-not $nsisExe) {
    Write-Host "::error::makensis.exe not found after choco install"
    throw "makensis unavailable"
}

# 現プロセス用: exe のディレクトリを PATH 先頭へ
$env:Path = "$(Split-Path -Parent $nsisExe);$env:Path"

# 後続ステップ用 shim（相対パス引数を絶対化して渡す）
$shimDir = Join-Path $env:ProgramData "chocolatey\bin"
if (Test-Path $shimDir) {
    $shim = Join-Path $shimDir "makensis.cmd"
    $ws = "$env:GITHUB_WORKSPACE"
    $lines = @(
        '@echo off',
        'setlocal enabledelayedexpansion',
        "set `"NSIS_EXE=$nsisExe`"",
        'set "ARGS="',
        ':loop',
        'if "%~1"=="" goto run',
        'if exist "%~f1" (',
        '  set ARGS=!ARGS! "%~f1"',
        ") else if exist `"$ws\installer\%~1`" (",
        "  set ARGS=!ARGS! `"$ws\installer\%~1`"",
        ') else (',
        '  set ARGS=!ARGS! "%~1"',
        ')',
        'shift',
        'goto loop',
        ':run',
        '"%NSIS_EXE%" %ARGS%'
    )
    Set-Content -Path $shim -Value $lines -Encoding ASCII
    Write-Host ("::notice::makensis shim created: {0}" -f $shim)
}

Write-Host ("::notice::makensis located: {0}" -f $nsisExe)
Write-Output $nsisExe
