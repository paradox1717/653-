# -*- coding: utf-8 -*-
"""把 Flask 页面导出为 GitHub Pages 可用的纯静态站点（docs/）。

后端接口由 static/js/static-api.js 用 localStorage 模拟：
- 留言墙、点灯、代号投票仍可互动，但数据只保存在访问者自己的浏览器里。
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from app import app
from content import LETTER_SEEDS

BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = BASE_DIR / "docs"
STATIC_DIR = BASE_DIR / "static"


def build() -> None:
    if DOCS_DIR.exists():
        shutil.rmtree(DOCS_DIR)
    DOCS_DIR.mkdir(parents=True)
    shutil.copytree(STATIC_DIR, DOCS_DIR / "static")
    (DOCS_DIR / ".nojekyll").write_text("", encoding="utf-8")

    with app.test_client() as client:
        response = client.get("/")
        html = response.get_data(as_text=True)

    # GitHub Pages 部署在 /653-/ 子路径下，改成相对路径。
    html = html.replace("/static/", "static/")

    config = (
        "<script>window.__STATIC_SITE__=true;"
        "window.__STATIC_SEEDS__="
        + json.dumps(LETTER_SEEDS, ensure_ascii=False)
        + ";</script>\n"
    )
    static_api = '<script src="static/js/static-api.js" defer></script>\n'
    main_script = '<script src="static/js/main.js" defer></script>'
    html = html.replace(main_script, config + static_api + main_script)

    (DOCS_DIR / "index.html").write_text(html, encoding="utf-8")
    print(f"Built {DOCS_DIR / 'index.html'} ({len(html):,} chars)")


if __name__ == "__main__":
    build()
