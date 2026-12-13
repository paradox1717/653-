# -*- coding: utf-8 -*-
"""连城山下 · 653 —— 陕西理工大学校史交互页面。

运行：
    python app.py
然后打开 http://127.0.0.1:6530
"""

from __future__ import annotations

import argparse
import os
import sqlite3
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, g, jsonify, render_template, request

import content

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "instance" / "museum.sqlite3"
TZ = ZoneInfo("Asia/Shanghai")

LETTER_STAMPS = {
    "初": "初见",
    "念": "想念",
    "行": "出发",
    "志": "立志",
    "山": "连城山",
    "灯": "点灯",
}

app = Flask(__name__)
app.json.ensure_ascii = False
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024


def now_text() -> str:
    return datetime.now(TZ).strftime("%Y.%m.%d")


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc: BaseException | None = None) -> None:
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS letters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            content TEXT NOT NULL,
            stamp TEXT NOT NULL DEFAULT '初',
            lights INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            is_seed INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS poll_votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            choice TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """
    )
    count = db.execute("SELECT COUNT(*) FROM letters").fetchone()[0]
    if count == 0:
        for seed in content.LETTER_SEEDS:
            db.execute(
                "INSERT INTO letters(name, content, stamp, lights, created_at, is_seed) "
                "VALUES (?, ?, ?, ?, ?, 1)",
                (
                    seed["name"],
                    seed["content"],
                    seed["stamp"],
                    seed["lights"],
                    now_text(),
                ),
            )
    db.commit()
    db.close()


@app.after_request
def security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
        "script-src 'self'; connect-src 'self'; font-src 'self' data:; "
        "base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
    )
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


def letter_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "content": row["content"],
        "stamp": row["stamp"],
        "stamp_label": LETTER_STAMPS.get(row["stamp"], "留言"),
        "lights": row["lights"],
        "date": row["created_at"],
        "seed": bool(row["is_seed"]),
    }


@app.get("/")
def index():
    data = {
        "journey": content.JOURNEY,
        "scenes": content.SCENES,
        "quiz": content.QUIZ,
        "poll": content.POLL,
        "spirit": content.SPIRIT,
        "stamps": LETTER_STAMPS,
        "site": content.SITE,
    }
    return render_template(
        "index.html",
        site=content.SITE,
        stats=content.STATS,
        timeline=content.TIMELINE,
        archives=content.ARCHIVES,
        spirit=content.SPIRIT,
        sources=content.SOURCES,
        footnote=content.FOOTNOTE,
        data=data,
    )


@app.get("/healthz")
def healthz():
    return jsonify({"ok": True, "service": "snut653"})


@app.get("/api/letters")
def get_letters():
    db = get_db()
    rows = db.execute(
        "SELECT * FROM letters ORDER BY id DESC LIMIT 30"
    ).fetchall()
    return jsonify({"letters": [letter_to_dict(r) for r in rows]})


_letter_last_post: dict[str, float] = {}


@app.post("/api/letters")
def post_letter():
    payload = request.get_json(silent=True) or {}
    content_text = str(payload.get("content", "")).strip()
    name = str(payload.get("name", "")).strip() or "匿名参观者"
    stamp = str(payload.get("stamp", "初")).strip()

    if not (2 <= len(content_text) <= 160):
        return jsonify({"error": "留言需为 2—160 个字。"}), 400
    if len(name) > 16:
        return jsonify({"error": "署名最多 16 个字。"}), 400
    if stamp not in LETTER_STAMPS:
        stamp = "初"

    ip = request.remote_addr or "local"
    now = time.time()
    if now - _letter_last_post.get(ip, 0) < 8:
        return jsonify({"error": "慢一点，让上一封信先寄出去。"}), 429
    _letter_last_post[ip] = now

    db = get_db()
    cur = db.execute(
        "INSERT INTO letters(name, content, stamp, lights, created_at, is_seed) "
        "VALUES (?, ?, ?, 0, ?, 0)",
        (name, content_text, stamp, now_text()),
    )
    db.commit()
    row = db.execute("SELECT * FROM letters WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"letter": letter_to_dict(row)}), 201


@app.post("/api/letters/<int:letter_id>/light")
def light_letter(letter_id: int):
    db = get_db()
    row = db.execute("SELECT id FROM letters WHERE id = ?", (letter_id,)).fetchone()
    if row is None:
        return jsonify({"error": "这封信不存在。"}), 404
    db.execute("UPDATE letters SET lights = lights + 1 WHERE id = ?", (letter_id,))
    db.commit()
    lights = db.execute(
        "SELECT lights FROM letters WHERE id = ?", (letter_id,)
    ).fetchone()[0]
    return jsonify({"id": letter_id, "lights": lights})


@app.get("/api/poll")
def get_poll():
    db = get_db()
    rows = db.execute(
        "SELECT choice, COUNT(*) AS n FROM poll_votes GROUP BY choice"
    ).fetchall()
    counts = {item["id"]: 0 for item in content.POLL["choices"]}
    for row in rows:
        if row["choice"] in counts:
            counts[row["choice"]] = row["n"]
    return jsonify({"counts": counts, "total": sum(counts.values())})


@app.post("/api/poll")
def vote_poll():
    payload = request.get_json(silent=True) or {}
    choice = str(payload.get("choice", ""))
    valid = {item["id"] for item in content.POLL["choices"]}
    if choice not in valid:
        return jsonify({"error": "未知选项。"}), 400
    db = get_db()
    db.execute(
        "INSERT INTO poll_votes(choice, created_at) VALUES (?, ?)",
        (choice, datetime.now(TZ).isoformat(timespec="seconds")),
    )
    db.commit()
    counts = {item["id"]: 0 for item in content.POLL["choices"]}
    for row in db.execute(
        "SELECT choice, COUNT(*) AS n FROM poll_votes GROUP BY choice"
    ).fetchall():
        if row["choice"] in counts:
            counts[row["choice"]] = row["n"]
    return jsonify({"counts": counts, "total": sum(counts.values())})


def main() -> None:
    parser = argparse.ArgumentParser(description="陕西理工大学653校史交互页面")
    parser.add_argument(
        "--host",
        default=os.environ.get("HOST", "127.0.0.1"),
        help="监听地址，局域网访问可用 0.0.0.0",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("PORT", "6530")),
        help="端口，默认 6530",
    )
    parser.add_argument("--debug", action="store_true", help="开启调试模式")
    args = parser.parse_args()

    init_db()
    print(f"\n  连城山下 · 653  →  http://{args.host}:{args.port}\n")
    app.run(
        host=args.host,
        port=args.port,
        debug=args.debug,
        use_reloader=args.debug,
    )


if __name__ == "__main__":
    main()
