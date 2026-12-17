//! タブモデル（Rust 側が所有する単一の実タブ状態）
//!
//! ピン留め / タブグループ / セッション復元（自動 / 確認 / オフ）を含む。

/// タブグループのカラー候補（Safari 風パレット）
pub const GROUP_COLORS: [&str; 7] = [
    "#0a84ff", "#e0534b", "#d97f2f", "#4e9d58", "#8a63d2", "#2f9e9e", "#c9527e",
];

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
    /// ピン留め: UI からは閉じられず、セッション復元では常に復元される
    pub pinned: bool,
    /// 所属タブグループ（None = 未所属）
    pub group: Option<u64>,
    /// ページズーム（1.0 = 100%・0.25〜5.0。Safari 互換のページ単位ズーム）
    pub zoom: f64,
    /// ミュート（Safari 互換: タブ単位の音声ミュート・タブにスピーカー字形を出す）
    pub muted: bool,
}

/// 閉じたタブ（「閉じたタブを開く」用スタック・最大 30 件）
#[derive(Debug, Clone)]
pub struct ClosedTab {
    pub url: String,
    pub title: String,
    pub icon: String,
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
            pinned: false,
            group: None,
            zoom: 1.0,
            muted: false,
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

/// タブグループ（名前 + 表示色）。タブは group で 1 つに所属する。
#[derive(Debug, Clone)]
pub struct TabGroup {
    pub id: u64,
    pub name: String,
    pub color: String,
}

/// ブラウザ状態: タブ集合 + アクティブ ID + UI 設定。
#[derive(Debug, Clone)]
pub struct Browser {
    pub tabs: Vec<Tab>,
    pub active: u64,
    pub next_id: u64,
    pub engine: String,
    pub theme: String,
    /// タブグループ一覧
    pub groups: Vec<TabGroup>,
    pub next_gid: u64,
    /// シェルから報告されたコンテンツ領域 (x, y, w, h) 論理 px
    pub geom: Option<(f64, f64, f64, f64)>,
    /// 閉じたタブのスタック（tabs.reopen で最後の 1 枚を復元）
    pub closed: Vec<ClosedTab>,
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
            groups: Vec::new(),
            next_gid: 1,
            geom: None,
            closed: Vec::new(),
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

    /// 新しいグループを生成（名前空なら「新規グループ N」）。生成したグループを返す。
    pub fn new_group(&mut self, name: &str) -> TabGroup {
        let id = self.next_gid;
        self.next_gid += 1;
        let n = self.groups.len() + 1;
        let label = if name.trim().is_empty() {
            format!("新規グループ {}", n)
        } else {
            name.trim().to_string()
        };
        let color = GROUP_COLORS[(self.groups.len()) % GROUP_COLORS.len()].to_string();
        let g = TabGroup { id, name: label, color };
        self.groups.push(g.clone());
        g
    }

    #[allow(dead_code)]
    pub fn group_of(&self, gid: u64) -> Option<&TabGroup> {
        self.groups.iter().find(|g| g.id == gid)
    }

    /// 閉じたタブをスタックへ積む（最大 30 件・スタートページは対象外）
    fn push_closed(&mut self, t: &Tab) {
        if t.is_start() {
            return;
        }
        self.closed.push(ClosedTab {
            url: t.url.clone(),
            title: t.title.clone(),
            icon: t.icon.clone(),
        });
        let n = self.closed.len();
        if n > 30 {
            self.closed.drain(0..n - 30);
        }
    }

    /// 最後に閉じたタブを復元してアクティブ化する（復元したタブの URL を返す）。
    pub fn reopen_closed(&mut self) -> Option<(u64, String)> {
        let c = self.closed.pop()?;
        let id = self.next_id;
        self.next_id += 1;
        let mut t = Tab::new(id, c.url.clone());
        if !c.title.trim().is_empty() {
            t.title = c.title;
        }
        t.icon = c.icon;
        let url = t.url.clone();
        self.tabs.push(t);
        self.active = id;
        Some((id, url))
    }

    /// タブを複製して右隣に挿入・アクティブ化する（Safari 互換）。
    pub fn duplicate_tab(&mut self, id: u64) -> Option<(u64, String)> {
        let src = self.tabs.iter().position(|t| t.id == id)?;
        let src_url = self.tabs[src].url.clone();
        if is_start(&src_url) {
            return None;
        }
        let nid = self.next_id;
        self.next_id += 1;
        let mut t = Tab::new(nid, src_url.clone());
        t.title = self.tabs[src].title.clone();
        t.icon = self.tabs[src].icon.clone();
        let url = t.url.clone();
        self.tabs.insert(src + 1, t);
        self.active = nid;
        Some((nid, url))
    }

    /// タブを閉じる。最後の 1 枚はスタートタブの新規作成で置換する。
    /// ピン留めタブは閉じられない（Err を返す）。
    /// 戻り値: 閉じた後にロードすべき URL（アクティブタブが変化した場合のみ）。
    pub fn close_tab(&mut self, id: u64) -> Result<Option<String>, String> {
        let idx = match self.tabs.iter().position(|t| t.id == id) {
            Some(i) => i,
            None => return Ok(None),
        };
        if self.tabs[idx].pinned {
            return Err("ピン留めされたタブはピンを外してから閉じてください".into());
        }
        let was_active = self.active == id;
        let closed = self.tabs[idx].clone();
        self.push_closed(&closed);
        self.tabs.remove(idx);
        if self.tabs.is_empty() {
            let nid = self.open_tab(None);
            return Ok(self.tabs.iter().find(|t| t.id == nid).map(|t| t.url.clone()));
        }
        if was_active {
            let ni = idx.min(self.tabs.len() - 1);
            self.active = self.tabs[ni].id;
            return Ok(Some(self.tabs[ni].url.clone()));
        }
        Ok(None)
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
                    "pinned": t.pinned,
                    "group": t.group,
                    "zoom": t.zoom,
                    "muted": t.muted,
                })
            })
            .collect();
        serde_json::Value::Array(arr)
    }

    /// グループ一覧の JSON。
    pub fn groups_json(&self) -> serde_json::Value {
        serde_json::json!(self
            .groups
            .iter()
            .map(|g| serde_json::json!({"id": g.id, "name": g.name, "color": g.color}))
            .collect::<Vec<_>>())
    }

    /// セッション保存 / 復元用スナップショット（ID ではなく位置でアクティブを保持）。
    pub fn session_json(&self) -> serde_json::Value {
        let active_idx = self
            .tabs
            .iter()
            .position(|t| t.id == self.active)
            .unwrap_or(0);
        serde_json::json!({
            "active": active_idx,
            "tabs": self
                .tabs
                .iter()
                .map(|t| serde_json::json!({
                    "url": t.url,
                    "title": t.title,
                    "icon": t.icon,
                    "pinned": t.pinned,
                    "group": t.group,
                    "zoom": t.zoom,
                    "muted": t.muted,
                }))
                .collect::<Vec<_>>(),
            "groups": self
                .groups
                .iter()
                .map(|g| serde_json::json!({"id": g.id, "name": g.name, "color": g.color}))
                .collect::<Vec<_>>(),
        })
    }

    /// セッションスナップショットを適用する（復元成功でアクティブ URL を返す）。
    /// 既存タブは破棄され、ID は振り直し。ピン / グループも復元する。
    pub fn apply_session(&mut self, v: &serde_json::Value) -> Option<String> {
        let arr = v.get("tabs")?.as_array()?;
        if arr.is_empty() {
            return None;
        }
        let mut new_tabs: Vec<Tab> = Vec::new();
        for item in arr {
            let url = item.get("url").and_then(|u| u.as_str()).unwrap_or("");
            if url.is_empty() {
                continue;
            }
            let mut t = Tab::new(self.next_id, url.to_string());
            self.next_id += 1;
            if let Some(ti) = item.get("title").and_then(|x| x.as_str()) {
                if !ti.trim().is_empty() && !t.is_start() {
                    t.title = ti.to_string();
                }
            }
            if let Some(ic) = item.get("icon").and_then(|x| x.as_str()) {
                t.icon = ic.to_string();
            }
            t.pinned = item.get("pinned").and_then(|x| x.as_bool()).unwrap_or(false);
            t.group = item.get("group").and_then(|x| x.as_u64());
            t.zoom = item
                .get("zoom")
                .and_then(|x| x.as_f64())
                .map(|z| z.clamp(0.25, 5.0))
                .unwrap_or(1.0);
            t.muted = item.get("muted").and_then(|x| x.as_bool()).unwrap_or(false);
            new_tabs.push(t);
        }
        if new_tabs.is_empty() {
            return None;
        }
        let active_idx = v
            .get("active")
            .and_then(|x| x.as_u64())
            .map(|i| (i as usize).min(new_tabs.len() - 1))
            .unwrap_or(0);
        // グループ復元（欠落グループの所属は None に直す）
        self.groups.clear();
        if let Some(garr) = v.get("groups").and_then(|x| x.as_array()) {
            for g in garr {
                let id = match g.get("id").and_then(|i| i.as_u64()) {
                    Some(i) => i,
                    None => continue,
                };
                self.groups.push(TabGroup {
                    id,
                    name: g
                        .get("name")
                        .and_then(|n| n.as_str())
                        .unwrap_or("グループ")
                        .to_string(),
                    color: g
                        .get("color")
                        .and_then(|c| c.as_str())
                        .unwrap_or("#0a84ff")
                        .to_string(),
                });
            }
            for t in new_tabs.iter_mut() {
                if let Some(gid) = t.group {
                    if !self.groups.iter().any(|g| g.id == gid) {
                        t.group = None;
                    }
                }
            }
            let max_gid = self.groups.iter().map(|g| g.id).max().unwrap_or(0);
            self.next_gid = max_gid + 1;
        }
        self.next_id = new_tabs.iter().map(|t| t.id).max().unwrap_or(0) + 1;
        let url = new_tabs[active_idx].url.clone();
        self.tabs = new_tabs;
        self.active = self.tabs[active_idx].id;
        Some(url)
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
        let url = b.close_tab(id).unwrap().unwrap();
        assert!(url.starts_with("fafarin://localhost/start"));
        assert_eq!(b.tabs.len(), 1);
    }

    #[test]
    fn pinned_tab_cannot_close() {
        let mut b = Browser::new("safari".into(), "google".into(), "fafarin://localhost/start/index.html".into());
        let id = b.active;
        b.active_mut().unwrap().pinned = true;
        assert!(b.close_tab(id).is_err());
        assert_eq!(b.tabs.len(), 1);
        b.active_mut().unwrap().pinned = false;
        assert!(b.close_tab(id).is_ok());
    }

    #[test]
    fn reopen_and_duplicate() {
        let mut b = Browser::new(
            "safari".into(),
            "google".into(),
            "fafarin://localhost/start/index.html".into(),
        );
        b.open_tab(Some("https://example.com".into()));
        let dup_src = b.active;
        let (nid, url) = b.duplicate_tab(dup_src).unwrap();
        assert_eq!(url, "https://example.com");
        assert_eq!(b.active, nid);
        let closed_id = nid;
        b.close_tab(closed_id).unwrap();
        assert_eq!(b.closed.len(), 1);
        let (rid, rurl) = b.reopen_closed().unwrap();
        assert_eq!(rurl, "https://example.com");
        assert_eq!(b.active, rid);
        // スタートページは複製・スタック対象外
        let start_id = b.tabs.iter().find(|t| t.is_start()).map(|t| t.id).unwrap();
        assert!(b.duplicate_tab(start_id).is_none());
        b.close_tab(start_id).unwrap();
        assert_eq!(b.closed.len(), 0);
    }

    #[test]
    fn session_roundtrip() {
        let mut b = Browser::new("safari".into(), "google".into(), "fafarin://localhost/start/index.html".into());
        b.open_tab(Some("https://example.com".into()));
        b.active_mut().unwrap().pinned = true;
        let g = b.new_group("仕事").id;
        b.tabs[0].group = Some(g);
        let snap = b.session_json();
        let raw = serde_json::to_string(&snap).unwrap();
        let mut b2 = Browser::new("safari".into(), "google".into(), "fafarin://localhost/start/index.html".into());
        let v: serde_json::Value = serde_json::from_str(&raw).unwrap();
        let url = b2.apply_session(&v).unwrap();
        assert_eq!(b2.tabs.len(), 2);
        assert!(b2.tabs[0].pinned);
        assert_eq!(b2.tabs[0].group, Some(g));
        assert_eq!(b2.groups.len(), 1);
        assert!(url == "https://example.com");
        assert_eq!(b2.active_tab().unwrap().url, "https://example.com");
    }
}