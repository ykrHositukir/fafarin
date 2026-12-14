//! EasyList 行パーサと URL ホスト / パス抽出ユーティリティ。

use super::{NetworkFilter, ResourceType};

pub(super) fn parse_line(line: &str) -> Option<NetworkFilter> {
    let line = line.trim();
    if line.is_empty()
        || line.starts_with('!')
        || line.starts_with('[')
    {
        return None;
    }
    let (body, exception) = match line.strip_prefix("@@") {
        Some(b) => (b, true),
        None => (line, false),
    };

    // $ オプション分離（最後の $ から。パターン自体に $ は稀なので簡易処理）
    let (pattern_part, options) = match body.rsplit_once('$') {
        Some((p, o)) if o.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == ',') => {
            (p, o)
        }
        _ => (body, ""),
    };

    let mut resource_types = Vec::new();
    let mut third_party = None;
    for opt in options.split(',').filter(|s| !s.is_empty()) {
        let (neg, name) = match opt.strip_prefix('~') {
            Some(n) => (true, n),
            None => (false, opt),
        };
        if let Some(rt) = ResourceType::from_token(name) {
            resource_types.push(rt);
        } else if name == "third-party" {
            third_party = Some(!neg);
        }
    }

    if let Some(dom) = pattern_part
        .strip_prefix("||")
        .map(|d| d.trim_end_matches('^').to_string())
    {
        if dom.is_empty() {
            return None;
        }
        return Some(NetworkFilter {
            pattern: pattern_part.to_string(),
            domain_anchor: Some(dom),
            resource_types,
            third_party,
            exception,
        });
    }

    if pattern_part.is_empty() {
        return None;
    }
    Some(NetworkFilter {
        pattern: pattern_part.to_string(),
        domain_anchor: None,
        resource_types,
        third_party,
        exception,
    })
}

/// URL からホスト名（スキーム / パス / ポート / 認証情報を除去）を返す。
pub(super) fn host_of(url: &str) -> &str {
    let after_scheme = url
        .split_once("://")
        .map(|(_, r)| r)
        .unwrap_or(url);
    after_scheme
        .split('/')
        .next()
        .unwrap_or(after_scheme)
        .split('@')
        .last()
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("")
}

/// URL からパス部分（最初の `/` 以降。パスが無ければ空文字列）を返す。
pub(super) fn path_of(url: &str) -> &str {
    let after_scheme = url
        .split_once("://")
        .map(|(_, r)| r)
        .unwrap_or(url);
    let start = after_scheme
        .find('/')
        .unwrap_or(after_scheme.len());
    &after_scheme[start..]
}
