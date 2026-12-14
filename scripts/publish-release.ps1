#
# publish-release.ps1 — ビルド済みインストーラを GitHub Release v0.1.0 へ公開
#
# 前提: GitHub Actions 上で実行（actions/checkout の保存クレデンシャルを利用）。
#   windows-installer.yml に permissions: contents: write があるため、checkout が
#   git config へ保存する Authorization ヘッダから GITHUB_TOKEN を取り出して
#   Releases API を直接呼ぶ。GITHUB_TOKEN 由来の操作は別の workflow 実行を
#   誘発しないため、タグ push 用の Release ステップと競合しない。
#
param(
    [Parameter(Mandatory = $true)][string]$InstallerPath,
    [string]$Tag = "v0.1.0",
    [string]$AssetName = "Fafarin-Setup-0.1.0.exe"
)

$ErrorActionPreference = "Stop"

function Write-Warn([string]$msg) {
    Write-Host "::warning::publish-release: $msg"
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "**publish-release:** $msg"
    }
}

try {
    if ($env:GITHUB_ACTIONS -ne "true") { exit 0 }

    # タグ実行ではワークフローの Release ステップが担当するため何もしない
    if ("$env:GITHUB_REF" -like "refs/tags/*") {
        Write-Host "tag run -> publish-release をスキップ（Release ステップが担当）"
        exit 0
    }
    if (-not $env:GITHUB_REPOSITORY -or -not $env:GITHUB_SHA) {
        Write-Warn "GITHUB_REPOSITORY / GITHUB_SHA が未設定のためスキップ"
        exit 0
    }

    $hdr = git config --get http.https://github.com/.extraheader
    if (-not $hdr -or $hdr -notmatch '^AUTHORIZATION: basic (.+)$') {
        Write-Warn "checkout クレデンシャルが取得できずスキップ"
        exit 0
    }
    $tok = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Matches[1]))
    $tok = $tok.Substring($tok.IndexOf(':') + 1)
    $H = @{ Authorization = "Bearer $tok"; Accept = "application/vnd.github+json" }

    $api = "https://api.github.com/repos/$($env:GITHUB_REPOSITORY)"
    $sha = $env:GITHUB_SHA

    $rel = $null
    try { $rel = Invoke-RestMethod -Uri "$api/releases/tags/$Tag" -Headers $H -Method GET } catch { }

    if ($rel) {
        # 既存 Release: タグを最新コミットへ付け替え
        try {
            $body = @{ sha = $sha; force = $true } | ConvertTo-Json
            Invoke-RestMethod -Uri "$api/git/refs/tags/$Tag" -Headers $H -Method PATCH -ContentType "application/json" -Body $body | Out-Null
        } catch {
            Write-Warn ("タグ再設定に失敗（既存タグのまま継続）: {0}" -f $_.Exception.Message)
        }
        $rel = Invoke-RestMethod -Uri "$api/releases/tags/$Tag" -Headers $H -Method GET
        Write-Host "既存 Release を更新します: $($rel.html_url)"
    } else {
        $notes = "Windows インストーラ（main ブランチの自動ビルド）。`n`n- Fafarin-Setup-0.1.0.exe をダウンロードして実行`n- インストール先: %LOCALAPPDATA%\Fafarin（管理者権限不要）`n- アンインストール: スタートメニューの Fafarin フォルダ"
        $body = @{
            tag_name         = $Tag
            target_commitish = $sha
            name             = "Fafarin $Tag"
            body             = $notes
            draft            = $false
            prerelease       = $false
            make_latest      = "true"
        } | ConvertTo-Json
        $rel = Invoke-RestMethod -Uri "$api/releases" -Headers $H -Method POST -ContentType "application/json" -Body $body
        Write-Host "Release を新規作成: $($rel.html_url)"
    }

    # 同名アセットがあれば削除して差し替え
    $old = @($rel.assets) | Where-Object { $_.name -eq $AssetName }
    foreach ($a in $old) {
        Invoke-RestMethod -Uri "$api/releases/assets/$($a.id)" -Headers $H -Method DELETE | Out-Null
        Write-Host "既存アセットを削除: $($a.name)"
    }

    $up = Invoke-RestMethod -Uri "https://uploads.github.com/repos/$($env:GITHUB_REPOSITORY)/releases/$($rel.id)/assets?name=$AssetName" -Headers $H -ContentType "application/octet-stream" -Method POST -InFile $InstallerPath
    Write-Host ("アップロード完了: {0} ({1} bytes)" -f $up.name, $up.size)
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "**Release 公開済み:** [$($rel.html_url)]($($rel.html_url)) — アセット $AssetName"
    }
} catch {
    Write-Warn ("Release 公開に失敗（ビルドは継続）: {0}" -f $_.Exception.Message)
}
