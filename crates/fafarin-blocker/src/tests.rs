//! fafarin-blocker の単体テスト。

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

#[test]
fn path_anchor_scopes_exception_to_path() {
    let e = FilterEngine::from_easylist(LIST);
    // /allowed 以外のパスは例外にならない（ドメインアンカーでブロック）
    let v = e.verdict("https://ads.example.com/other.png", ResourceType::Image, false);
    assert_eq!(v, Verdict::Block);
    // サブドメインの同一パスは例外が効く
    let v = e.verdict(
        "https://cdn.ads.example.com/allowed.png",
        ResourceType::Image,
        false,
    );
    assert_eq!(v, Verdict::Allow);
}

#[test]
fn domain_boundary_is_respected() {
    let e = FilterEngine::from_easylist(LIST);
    // notads.example.com は ads.example.com アンカーにマッチしない
    let v = e.verdict("https://notads.example.com/x.js", ResourceType::Other, false);
    assert_eq!(v, Verdict::NoMatch);
}
