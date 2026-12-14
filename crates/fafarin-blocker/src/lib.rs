//! 広告ブロック フィルタエンジン（設計書 第11章）
//!
//! EasyList / uBlock 系構文の実用サブセット:
//!
//! | 構文 | 意味 |
//! |---|---|
//! | `||example.com^` | ドメインアンカー（サブドメイン含む） |
//! | `@@...` | 例外（allow）ルール |
//! | `$script`, `$image`, `$xhr`, `$subdocument` | リソースタイプ制限 |
//! | `$third-party` / `$~third-party` | サードパーティ制限 |
//! | `!` コメント / `[Adblock Plus ...]` ヘッダ | 無視 |
//!
//! M4 で SIMD 検索（memchr 系）と CEF ResourceRequestHandler 統合を実装。

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ResourceType {
    Script,
    Image,
    Xhr,
    Subdocument,
    Other,
}

impl ResourceType {
    fn from_token(t: &str) -> Option<Self> {
        match t {
            "script" => Some(Self::Script),
            "image" => Some(Self::Image),
            "xhr" | "xmlhttprequest" => Some(Self::Xhr),
            "subdocument" | "frame" => Some(Self::Subdocument),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Block,
    Allow,
    NoMatch,
}

#[derive(Debug, Clone)]
pub struct NetworkFilter {
    /// マッチ対象パターン（`||` はドメインアンカーとして格納）
    pub pattern: String,
    pub domain_anchor: Option<String>,
    pub resource_types: Vec<ResourceType>,
    pub third_party: Option<bool>,
    pub exception: bool,
}

/// フィルタセット。
#[derive(Debug, Clone, Default)]
pub struct FilterEngine {
    filters: Vec<NetworkFilter>,
}

impl FilterEngine {
    pub fn from_easylist(text: &str) -> Self {
        let filters = text
            .lines()
            .filter_map(parse_line)
            .collect();
        Self { filters }
    }

    pub fn len(&self) -> usize {
        self.filters.len()
    }

    pub fn is_empty(&self) -> bool {
        self.filters.is_empty()
    }

    /// URL とリクエスト文脈から判定。例外ルールが優先。
    pub fn verdict(&self, url: &str, ty: ResourceType, third_party: bool) -> Verdict {
        let host = host_of(url);
        let mut blocked = false;
        for f in &self.filters {
            if !f.matches(url, host, ty, third_party) {
                continue;
            }
            if f.exception {
                return Verdict::Allow;
            }
            blocked = true;
        }
        if blocked {
            Verdict::Block
        } else {
            Verdict::NoMatch
        }
    }
}

impl NetworkFilter {
    fn matches(
        &self,
        url: &str,
        host: &str,
        ty: ResourceType,
        third_party: bool,
    ) -> bool {
        if let Some(tp) = self.third_party {
            if tp != third_party {
                return false;
            }
        }
        if !self.resource_types.is_empty()
            && !self.resource_types.contains(&ty)
        {
            return false;
        }
        if let Some(dom) = &self.domain_anchor {
            if !host.ends_with(dom) {
                return false;
            }
            // ドメイン境界確認（ad.example.com が ||example.com にマッチ、
            // ただし notad.example.com はマッチしない）
            let rest = &host[..host.len() - dom.len()];
            if !(rest.is_empty() || rest.ends_with('.')) {
                return false;
            }
            return true;
        }
        url.contains(&self.pattern)
    }
}

fn parse_line(line: &str) -> Option<NetworkFilter> {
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

fn host_of(url: &str) -> &str {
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

#[cfg(test)]
mod tests {
    use super::*;

    const LIST: &str = "! EasyList 風サンプル\n||ads.example.com^\n||cdn.tracker.net^$script\n@@||ads.example.com/allowed^$image\n/banner/$image,third-party\n";

    #[test]
    fn blocks_domain_anchor() {
        let e = FilterEngine::from_easylist(LIST);
        assert_eq!(e.len(), 4);
        let v = e.verdict("https://ads.example.com/x.js", ResourceType::Other, false);
        assert_eq!(v, Verdict::Block);
    }

    #[test]
    fn exception_wins() {
        let e = FilterEngine::from_easylist(LIST);
        let v = e.verdict("https://ads.example.com/allowed.png", ResourceType::Image, false);
        assert_eq!(v, Verdict::Allow);
    }

    #[test]
    fn respects_resource_type() {
        let e = FilterEngine::from_easylist(LIST);
        let v = e.verdict("https://cdn.tracker.net/x.png", ResourceType::Image, false);
        assert_eq!(v, Verdict::NoMatch); // $script 制限により画像は通過
    }

    #[test]
    fn third_party_only() {
        let e = FilterEngine::from_easylist(LIST);
        let blocked = e.verdict("https://news.site/banner/ad.png", ResourceType::Image, true);
        let first_party = e.verdict("https://news.site/banner/ad.png", ResourceType::Image, false);
        assert_eq!(blocked, Verdict::Block);
        assert_eq!(first_party, Verdict::NoMatch);
    }
}
