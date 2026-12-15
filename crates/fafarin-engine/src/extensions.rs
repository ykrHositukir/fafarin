//! Chrome 拡張機能（CRX）のインストール / 管理 / コンテンツスクリプト注入

use serde::{Deserialize, Serialize};
use std::io::Read as _;
use std::path::{Path, PathBuf};