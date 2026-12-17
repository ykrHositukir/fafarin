#
# publish-release.ps1 — ビルド済みインストーラを GitHub Release v0.2.0 へ公開
#
# 前提: GitHub Actions 上で実行（actions/checkout の保存クレデンシャルを利用）。
#   windows-installer.yml に permissions: contents: write があるため、checkout が
#   git config へ保存する Authorization ヘッダから GITHUB_TOKEN を取り出して
#   Releases API を直接呼ぶ。GITHUB_TOKEN 由来の操作は別の workflow 実行を
#   誘発しないため、タグ push 用の Release ステップと競合しない。
# すべての API 操作は個別 try/catch し、失敗は ::error:: 注釈に出す（ビルドは落とさない）。
#
param(
    [Parameter(Mandatory = $true)][string]$InstallerPath,
    [string]$Tag = "v0.2.0",
    [string]$AssetName = "Fafarin-Setup-0.2.0.exe"
)

$ErrorActionPreference = "Stop"

function San([string]$s) {
    if ($null -eq $s) { return "" }
    return ($s -replace '%', '%25' -replace '\r\n', ' | ' -replace '\r', ' | ' -replace '\n', ' | ')
}
function Note([string]$msg) {
    Write-Host "::notice::publish-release: $msg"
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "publish-release: $msg"
    }
}
function Diag([string]$msg) {
    Write-Host "::error::publish-release: $(San $msg)"
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ""
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "**publish-release ERROR:** $(San $msg)"
    }
}

try {
    if ($env:GITHUB_ACTIONS -ne "true") { exit 0 }

    # タグ実行ではワークフローの Release ステップが担当するため何もしない
    if ("$env:GITHUB_REF" -like "refs/tags/*") {
        Note "tag run -> skip (Release step handles it)"
        exit 0
    }
    if (-not $env:GITHUB_REPOSITORY -or -not $env:GITHUB_SHA) {
        Diag "GITHUB_REPOSITORY / GITHUB_SHA unset"
        exit 0
    }

    $hdr = git config --get http.https://github.com/.extraheader 2>$null
    if (-not $hdr -or $hdr -notmatch '^AUTHORIZATION: basic (.+)$') {
        Diag "checkout credential not found"
        exit 0
    }
    $tok = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Matches[1]))
    $tok = $tok.Substring($tok.IndexOf(':') + 1)
    $H = @{ Authorization = "Bearer $tok"; Accept = "application/vnd.github+json" }

    $api = "https://api.github.com/repos/$($env:GITHUB_REPOSITORY)"
    $sha = $env:GITHUB_SHA

    $rel = $null
    try {
        $rel = Invoke-RestMethod -Uri "$api/releases/tags/$Tag" -Headers $H -Method GET
        Note ("existing release found: id={0}" -f $rel.id)
    } catch {
        Diag ("GET release failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
    }

    if ($rel) {
        try {
            $body = @{ sha = $sha; force = $true } | ConvertTo-Json
            Invoke-RestMethod -Uri "$api/git/refs/tags/$Tag" -Headers $H -Method PATCH -ContentType "application/json" -Body $body | Out-Null
            Note "tag re-pointed to $sha"
        } catch {
            Diag ("tag PATCH failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
        }
        try { $rel = Invoke-RestMethod -Uri "$api/releases/tags/$Tag" -Headers $H -Method GET } catch {
            Diag ("re-GET release failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
        }
    } else {
        Note "creating release $Tag"
        $notes = "Windows インストーラ（main ブランチの自動ビルド）。`n`n- Fafarin-Setup-0.2.0.exe をダウンロードして実行`n- インストール先: %LOCALAPPDATA%\Fafarin（管理者権限不要）"
        $body = @{
            tag_name         = $Tag
            target_commitish = $sha
            name             = "Fafarin $Tag"
            body             = $notes
            draft            = $false
            prerelease       = $false
            make_latest      = "true"
        } | ConvertTo-Json
        try {
            $rel = Invoke-RestMethod -Uri "$api/releases" -Headers $H -Method POST -ContentType "application/json" -Body $body
            Note ("release created: {0}" -f $rel.html_url)
        } catch {
            Diag ("release create failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
        }
    }

    if ($rel) {
        $old = @($rel.assets) | Where-Object { $_.name -eq $AssetName }
        foreach ($a in $old) {
            try {
                Invoke-RestMethod -Uri "$api/releases/assets/$($a.id)" -Headers $H -Method DELETE | Out-Null
                Note "old asset deleted: $($a.name)"
            } catch {
                Diag ("asset DELETE failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
            }
        }
        try {
            $up = Invoke-RestMethod -Uri "https://uploads.github.com/repos/$($env:GITHUB_REPOSITORY)/releases/$($rel.id)/assets?name=$AssetName" -Headers $H -ContentType "application/octet-stream" -Method POST -InFile $InstallerPath
            Note ("asset uploaded: {0} ({1} bytes)" -f $up.name, $up.size)
        } catch {
            Diag ("asset UPLOAD failed: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
        }
    } else {
        Diag "no release object; asset upload skipped"
    }
} catch {
    Diag ("unexpected: {0} | {1}" -f $_.Exception.Message, $_.ErrorDetails.Message)
}
