//! タブモデル（Rust 側が所有する単一の実タブ状態）

/// 1 タブ = URL / タイトル / ファビコン / 履歴。
/// 描画はアクティブタブのみ子 Webview で行う。
#[derive(Debug, Clone)]
pub struct Tab {
    pub id: u64,
    pub url: String,
    pub title: String,
    /// ページが提供する実ファビコン URL（空なら UI 側でホスト別フォールバック）
    pub icon: String,
    pub hist: Vec<String>,
    pub hidx: usize,
}

pub fn is_start(url: &str) -> bool {
    // 開発: fafarin://localhost/start/... ／ Windows: http://fafarin.localhost/start/...
    (url.starts_with("fafarin://") || url.contains("fafarin.localhost"))
        && url.contains("/start/")
}

pub fn host_of(url: &str) -> String {
    if let Some(i) = url.find("://") {
        let rest = &url[i + 3..];
        let end = rest.find('/').unwrap_or(rest.len());
        return rest[..end]
            .trim_start_matches("www.")
            .trim_end_matches('.')
            .to_string();
    }
    url.to_string()
}

impl Tab {
    pub fn new(id: u64, url: String) -> Self {
        let title = if is_start(&url) {
            "スタートページ".into()
        } else {
            host_of(&url)
        };
        Tab {
            id,
            hist: vec![url.clone()],
            hidx: 0,
            url,
            title,
            icon: String::new(),
        }
    }

    pub fn is_start(&self) -> bool {
        is_start(&self.url)
    }

    /// 履歴を 1 件進めて記録（分岐は切り捨て）。連続重複は無視。
    pub fn push_hist(&mut self, url: &str) {
        if self.hist.last().map(|u| u == url).unwrap_or(false) {
            return;
        }
        self.hist.truncate(self.hidx + 1);
        self.hist.push(url.to_string());
        self.hidx = self.hist.len() - 1;
    }

    pub fn can_back(&self) -> bool {
        self.hidx > 0
    }

    pub fn can_fwd(&self) -> bool {
        self.hidx + 1 < self.hist.len()
    }

    pub fn back_url(&self) -> Option<&String> {
        self.can_back().then(|| &self.hist[self.hidx - 1])
    }

    pub fn fwd_url(&self) -> Option<&String> {
        self.can_fwd().then(|| &self.hist[self.hidx + 1])
    }

    pub fn go_hist(&mut self, url: &str) {
        self.url = url.to_string();
        self.title = if is_start(url) {
            "スタートページ".into()
        } else {
            host_of(url)
        };
        self.icon.clear();
    }
}

/// ブラウザ状態: タブ集合 + アクティブ ID + UI 設定。
#[derive(Debug, Clone)]
pub struct Browser {
    pub tabs: Vec<Tab>,
    pub active: u64,
    pub next_id: u64,
    pub engine: String,
    pub theme: String,
    /// シェルから報告されたコンテンツ領域 (x, y, w, h) 論理 px
    pub geom: Option<(f64, f64, f64, f64)>,
}

impl Browser {
    pub fn new(theme: String, engine: String, start_url: String) -> Self {
        let first = Tab::new(1, start_url);
        let active = first.id;
        Browser {
            tabs: vec![first],
            active,
            next_id: 2,
            engine,
            theme,
            geom: None,
        }
    }

    pub fn active_tab(&self) -> Option<&Tab> {
        self.tabs.iter().find(|t| t.id == self.active)
    }

    pub fn active_mut(&mut self) -> Option<&mut Tab> {
        self.tabs.iter_mut().find(|t| t.id == self.active)
    }

    /// 新しいタブを生成してアクティブ化する。
    pub fn open_tab(&mut self, url: Option<String>) -> u64 {
        let id = self.next_id;
        self.next_id += 1;
        let t = Tab::new(
            id,
            url.unwrap_or_else(|| format!("fafarin://localhost/start/index.html?ui={}", self.theme)),
        );
        self.tabs.push(t);
        self.active = id;
        id
    }

    /// タブを閉じる。最後の 1 枚はスタートタブの新規作成で置換する。
    /// 戻り値: 閉じた後にロードすべき URL（アクティブタブが変化した場合のみ）。
    pub fn close_tab(&mut self, id: u64) -> Option<String> {
        let idx = self.tabs.iter().position(|t| t.id == id)?;
        let was_active = self.active == id;
        self.tabs.remove(idx);
        if self.tabs.is_empty() {
            let nid = self.open_tab(None);
            return Some(self.tabs.iter().find(|t| t.id == nid)?.url.clone());
        }
        if was_active {
            let ni = idx.min(self.tabs.len() - 1);
            self.active = self.tabs[ni].id;
            return Some(self.tabs[ni].url.clone());
        }
        None
    }

    /// タブ状態の JSON（UI への通知 / tabs.list 応答に使用）。
    pub fn tabs_json(&self) -> serde_json::Value {
        let arr: Vec<serde_json::Value> = self
            .tabs
            .iter()
            .map(|t| {
                serde_json::json!({
                    "id": t.id,
                    "url": t.url,
                    "title": t.title,
                    "icon": t.icon,
                    "active": t.id == self.active,
                    "isStart": t.is_start(),
                    "canBack": t.can_back(),
                    "canFwd": t.can_fwd(),
                })
            })
            .collect();
        serde_json::Value::Array(arr)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn host_extraction() {
        assert_eq!(host_of("https://www.example.com/a?b=1"), "example.com");
        assert_eq!(host_of("https://github.com/ykrHositukir"), "github.com");
    }

    #[test]
    fn history_branch_truncates() {
        let mut b = Browser::new("safari".into(), "google".into(), "fafarin://localhost/start/index.html".into());
        let t = b.active_mut().unwrap();
        t.push_hist("https://a.com");
        t.push_hist("https://b.com");
        assert!(t.can_back());
        let back = t.back_url().unwrap().clone();
        t.hidx -= 1; // nav.back 相当（hidx は rpc 呼び出し側が管理する設計）
        t.go_hist(&back);
        assert_eq!(t.url, "https://a.com");
        t.push_hist("https://c.com");
        // b.com への分岐は切り捨てられ、履歴は [start, a.com, c.com] になる
        assert_eq!(t.hist.len(), 3);
        assert_eq!(t.hist[1], "https://a.com");
        assert_eq!(t.hist[2], "https://c.com");
    }

    #[test]
    fn last_tab_replaced_with_start() {
        let mut b = Browser::new("safari".into(), "google".into(), "fafarin://localhost/start/index.html".into());
        let id = b.active;
        let url = b.close_tab(id).unwrap();
        assert!(url.starts_with("fafarin://localhost/start"));
        assert_eq!(b.tabs.len(), 1);
    }
}
