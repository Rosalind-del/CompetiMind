"""CompetiMind 后端 —— SQLite 持久化层。

设计说明：
- 数据库文件固定存放于 backend/data/competimind.db，启动时自动建目录与建表；
- 每个工作台模块（section）对应一组规范化的数据表，主键与常用查询字段落列，
  嵌套结构（如解析字段、任务清单）以 JSON payload 列无损保存，保证与前端
  localStorage 数据结构完全一致地往返；
- 每个 section 的整体保存采用「事务内整段替换」，并记录 item_count 与 updated_at。

section 与前端 localStorage 的对应关系：
  profile   -> 学生画像（单行）
  plan      -> 我的备赛计划条目
  planning  -> 各竞赛的分阶段备赛规划
  calendar  -> 竞赛日历节点
  assistant -> 解析历史 / 合规检查记录 / 顾问对话记录
  archives  -> 个人竞赛档案（参赛记录）
  projects  -> 竞赛项目列表 + 当前选中项目
"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "competimind.db"

SECTIONS: tuple[str, ...] = (
    "profile",
    "plan",
    "planning",
    "calendar",
    "assistant",
    "archives",
    "projects",
)

_write_lock = threading.Lock()


def now_iso() -> str:
    """本地时区的 ISO 时间戳（秒级）。"""
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def get_connection() -> sqlite3.Connection:
    """获取数据库连接（自动建目录）。"""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


SCHEMA = """
-- 各模块的同步元信息：是否已初始化、条目数、最近更新时间
CREATE TABLE IF NOT EXISTS workspace_sections (
    section      TEXT PRIMARY KEY,
    initialized  INTEGER NOT NULL DEFAULT 0,
    item_count   INTEGER NOT NULL DEFAULT 0,
    updated_at   TEXT    NOT NULL
);

-- 通用键值元数据（如当前选中的项目 id）
CREATE TABLE IF NOT EXISTS workspace_meta (
    key        TEXT PRIMARY KEY,
    value      TEXT,
    updated_at TEXT NOT NULL
);

-- 学生画像（单行表）
CREATE TABLE IF NOT EXISTS student_profile (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    major_name    TEXT,
    major         TEXT,
    grade         TEXT,
    weekly_hours  INTEGER,
    skills        TEXT,
    interests     TEXT,
    payload       TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);

-- 我的备赛计划
CREATE TABLE IF NOT EXISTS plan_items (
    competition_id TEXT PRIMARY KEY,
    added_at       TEXT,
    sort_order     INTEGER NOT NULL DEFAULT 0,
    updated_at     TEXT NOT NULL
);

-- 分阶段备赛规划（tasks 以 JSON 保存）
CREATE TABLE IF NOT EXISTS competition_plans (
    competition_id TEXT PRIMARY KEY,
    target_date    TEXT,
    weekly_hours   INTEGER,
    level          TEXT,
    task_count     INTEGER NOT NULL DEFAULT 0,
    is_sample      INTEGER NOT NULL DEFAULT 0,
    generator      TEXT,
    created_at     TEXT,
    updated_at     TEXT,
    payload        TEXT NOT NULL,
    sort_order     INTEGER NOT NULL DEFAULT 0
);

-- 竞赛日历节点
CREATE TABLE IF NOT EXISTS calendar_nodes (
    id              TEXT PRIMARY KEY,
    competition_id  TEXT,
    competition_name TEXT,
    title           TEXT,
    date            TEXT,
    type            TEXT,
    source          TEXT,
    done            INTEGER NOT NULL DEFAULT 0,
    linked_task_id  TEXT,
    payload         TEXT NOT NULL,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    updated_at      TEXT NOT NULL
);

-- 智能体 1：已解析的竞赛通知
CREATE TABLE IF NOT EXISTS parsed_notices (
    id          TEXT PRIMARY KEY,
    title       TEXT,
    is_sample   INTEGER NOT NULL DEFAULT 0,
    generator   TEXT,
    created_at  TEXT,
    payload     TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL
);

-- 智能体 2：作品合规检查记录
CREATE TABLE IF NOT EXISTS compliance_reports (
    id            TEXT PRIMARY KEY,
    notice_id     TEXT,
    notice_title  TEXT,
    work_title    TEXT,
    pass_count    INTEGER NOT NULL DEFAULT 0,
    partial_count INTEGER NOT NULL DEFAULT 0,
    missing_count INTEGER NOT NULL DEFAULT 0,
    rate          INTEGER NOT NULL DEFAULT 0,
    is_sample     INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT,
    payload       TEXT NOT NULL,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    updated_at    TEXT NOT NULL
);

-- 智能体 3：备赛顾问对话记录
CREATE TABLE IF NOT EXISTS advisor_messages (
    id          TEXT PRIMARY KEY,
    role        TEXT,
    content     TEXT,
    created_at  TEXT,
    payload     TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL
);

-- 个人竞赛档案（参赛记录）
CREATE TABLE IF NOT EXISTS profile_records (
    id               TEXT PRIMARY KEY,
    competition_id   TEXT,
    competition_name TEXT,
    category         TEXT,
    project_name     TEXT,
    role             TEXT,
    status           TEXT,
    date             TEXT,
    source           TEXT,
    source_key       TEXT,
    is_sample        INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT,
    updated_at       TEXT,
    payload          TEXT NOT NULL,
    sort_order       INTEGER NOT NULL DEFAULT 0
);

-- 竞赛项目（成员 / 任务 / 文档 / 里程碑以 JSON 保存）
CREATE TABLE IF NOT EXISTS competition_projects (
    id               TEXT PRIMARY KEY,
    name             TEXT,
    competition_id   TEXT,
    competition_name TEXT,
    phase            TEXT,
    is_sample        INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT,
    updated_at       TEXT,
    payload          TEXT NOT NULL,
    sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_calendar_nodes_date ON calendar_nodes (date);
CREATE INDEX IF NOT EXISTS idx_profile_records_source_key ON profile_records (source_key);
CREATE INDEX IF NOT EXISTS idx_parsed_notices_created ON parsed_notices (created_at);
"""


def init_db() -> None:
    """启动时建目录 + 建表（幂等）。"""
    with _write_lock:
        conn = get_connection()
        try:
            conn.executescript(SCHEMA)
            conn.commit()
        finally:
            conn.close()


def is_ready() -> bool:
    """SQLite 是否可用（建表成功且可读写）。"""
    try:
        conn = get_connection()
        try:
            conn.execute("SELECT 1 FROM workspace_sections LIMIT 1").fetchone()
            return True
        finally:
            conn.close()
    except sqlite3.Error:
        return False


def list_tables() -> list[str]:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        ).fetchall()
        return [row["name"] for row in rows]
    finally:
        conn.close()


# --------------------------------------------------------------------------- #
# 工具函数
# --------------------------------------------------------------------------- #


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False)


def _loads(raw: str | None) -> Any:
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def _text(value: Any) -> str | None:
    return value if isinstance(value, str) else None


def _int(value: Any, default: int = 0) -> int:
    if isinstance(value, bool):
        return int(value)
    if isinstance(value, (int, float)):
        return int(value)
    return default


def _bool(value: Any) -> int:
    return 1 if bool(value) else 0


def _payloads(conn: sqlite3.Connection, table: str) -> list[Any]:
    rows = conn.execute(
        f"SELECT payload FROM {table} ORDER BY sort_order ASC"  # noqa: S608 - 表名为内部常量
    ).fetchall()
    return [item for item in (_loads(row["payload"]) for row in rows) if item is not None]


# --------------------------------------------------------------------------- #
# 各 section 的读取
# --------------------------------------------------------------------------- #


def _read_profile(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute("SELECT payload FROM student_profile WHERE id = 1").fetchone()
    return _as_dict(_loads(row["payload"])) if row else {}


def _read_plan(conn: sqlite3.Connection) -> list[Any]:
    rows = conn.execute(
        "SELECT competition_id, added_at FROM plan_items ORDER BY sort_order ASC"
    ).fetchall()
    return [
        {"competitionId": row["competition_id"], "addedAt": row["added_at"] or ""}
        for row in rows
    ]


def _read_planning(conn: sqlite3.Connection) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for item in _payloads(conn, "competition_plans"):
        competition_id = item.get("competitionId")
        if isinstance(competition_id, str):
            result[competition_id] = item
    return result


def _read_calendar(conn: sqlite3.Connection) -> list[Any]:
    return _payloads(conn, "calendar_nodes")


def _read_assistant(conn: sqlite3.Connection) -> dict[str, Any]:
    return {
        "notices": _payloads(conn, "parsed_notices"),
        "checks": _payloads(conn, "compliance_reports"),
        "messages": _payloads(conn, "advisor_messages"),
    }


def _read_archives(conn: sqlite3.Connection) -> list[Any]:
    return _payloads(conn, "profile_records")


def _read_projects(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute(
        "SELECT value FROM workspace_meta WHERE key = 'activeProject'"
    ).fetchone()
    active = _loads(row["value"]) if row else None
    return {
        "projects": _payloads(conn, "competition_projects"),
        "activeProject": active if isinstance(active, str) else None,
    }


# --------------------------------------------------------------------------- #
# 各 section 的写入（整段替换）
# --------------------------------------------------------------------------- #


def _write_profile(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM student_profile")
    profile = _as_dict(data)
    if not profile:
        return 0
    conn.execute(
        """
        INSERT INTO student_profile
            (id, major_name, major, grade, weekly_hours, skills, interests, payload, updated_at)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            _text(profile.get("majorName")),
            _text(profile.get("major")),
            _text(profile.get("grade")),
            _int(profile.get("weeklyHours")),
            _dumps(_as_list(profile.get("skills"))),
            _dumps(_as_list(profile.get("interests"))),
            _dumps(profile),
            now_iso(),
        ),
    )
    return 1


def _write_plan(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM plan_items")
    items = _as_list(data)
    stamp = now_iso()
    conn.executemany(
        "INSERT INTO plan_items (competition_id, added_at, sort_order, updated_at) VALUES (?, ?, ?, ?)",
        [
            (
                str(item.get("competitionId")),
                _text(item.get("addedAt")),
                index,
                stamp,
            )
            for index, item in enumerate(items)
            if isinstance(item, dict) and item.get("competitionId")
        ],
    )
    return len(items)


def _write_planning(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM competition_plans")
    plans = _as_dict(data)
    rows = []
    for index, (competition_id, plan) in enumerate(plans.items()):
        if not isinstance(plan, dict):
            continue
        rows.append(
            (
                str(competition_id),
                _text(plan.get("targetDate")),
                _int(plan.get("weeklyHours")),
                _text(plan.get("level")),
                len(_as_list(plan.get("tasks"))),
                _bool(plan.get("isSample")),
                _text(plan.get("generator")),
                _text(plan.get("createdAt")),
                _text(plan.get("updatedAt")),
                _dumps(plan),
                index,
            )
        )
    conn.executemany(
        """
        INSERT INTO competition_plans
            (competition_id, target_date, weekly_hours, level, task_count, is_sample,
             generator, created_at, updated_at, payload, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        rows,
    )
    return len(rows)


def _write_calendar(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM calendar_nodes")
    nodes = _as_list(data)
    stamp = now_iso()
    conn.executemany(
        """
        INSERT INTO calendar_nodes
            (id, competition_id, competition_name, title, date, type, source, done,
             linked_task_id, payload, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(node.get("id")),
                _text(node.get("competitionId")),
                _text(node.get("competitionName")),
                _text(node.get("title")),
                _text(node.get("date")),
                _text(node.get("type")),
                _text(node.get("source")),
                _bool(node.get("done")),
                _text(node.get("linkedTaskId")),
                _dumps(node),
                index,
                stamp,
            )
            for index, node in enumerate(nodes)
            if isinstance(node, dict) and node.get("id")
        ],
    )
    return len(nodes)


def _write_assistant(conn: sqlite3.Connection, data: Any) -> int:
    for table in ("parsed_notices", "compliance_reports", "advisor_messages"):
        conn.execute(f"DELETE FROM {table}")  # noqa: S608 - 表名为内部常量

    payload = _as_dict(data)
    stamp = now_iso()
    notices = _as_list(payload.get("notices"))
    checks = _as_list(payload.get("checks"))
    messages = _as_list(payload.get("messages"))

    conn.executemany(
        """
        INSERT INTO parsed_notices
            (id, title, is_sample, generator, created_at, payload, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(item.get("id")),
                _text(item.get("title")),
                _bool(item.get("isSample")),
                _text(item.get("generator")),
                _text(item.get("createdAt")),
                _dumps(item),
                index,
                stamp,
            )
            for index, item in enumerate(notices)
            if isinstance(item, dict) and item.get("id")
        ],
    )

    conn.executemany(
        """
        INSERT INTO compliance_reports
            (id, notice_id, notice_title, work_title, pass_count, partial_count,
             missing_count, rate, is_sample, created_at, payload, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(item.get("id")),
                _text(item.get("noticeId")),
                _text(item.get("noticeTitle")),
                _text(item.get("workTitle")),
                _int(_as_dict(item.get("summary")).get("pass")),
                _int(_as_dict(item.get("summary")).get("partial")),
                _int(_as_dict(item.get("summary")).get("missing")),
                _int(_as_dict(item.get("summary")).get("rate")),
                _bool(item.get("isSample")),
                _text(item.get("createdAt")),
                _dumps(item),
                index,
                stamp,
            )
            for index, item in enumerate(checks)
            if isinstance(item, dict) and item.get("id")
        ],
    )

    conn.executemany(
        """
        INSERT INTO advisor_messages
            (id, role, content, created_at, payload, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(item.get("id")),
                _text(item.get("role")),
                _text(item.get("content")),
                _text(item.get("createdAt")),
                _dumps(item),
                index,
                stamp,
            )
            for index, item in enumerate(messages)
            if isinstance(item, dict) and item.get("id")
        ],
    )

    return len(notices) + len(checks) + len(messages)


def _write_archives(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM profile_records")
    records = _as_list(data)
    conn.executemany(
        """
        INSERT INTO profile_records
            (id, competition_id, competition_name, category, project_name, role, status,
             date, source, source_key, is_sample, created_at, updated_at, payload, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(item.get("id")),
                _text(item.get("competitionId")),
                _text(item.get("competitionName")),
                _text(item.get("category")),
                _text(item.get("projectName")),
                _text(item.get("role")),
                _text(item.get("status")),
                _text(item.get("date")),
                _text(item.get("source")),
                _text(item.get("sourceKey")),
                _bool(item.get("isSample")),
                _text(item.get("createdAt")),
                _text(item.get("updatedAt")),
                _dumps(item),
                index,
            )
            for index, item in enumerate(records)
            if isinstance(item, dict) and item.get("id")
        ],
    )
    return len(records)


def _write_projects(conn: sqlite3.Connection, data: Any) -> int:
    conn.execute("DELETE FROM competition_projects")
    conn.execute("DELETE FROM workspace_meta WHERE key = 'activeProject'")

    payload = _as_dict(data)
    projects = _as_list(payload.get("projects"))
    conn.executemany(
        """
        INSERT INTO competition_projects
            (id, name, competition_id, competition_name, phase, is_sample,
             created_at, updated_at, payload, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                str(item.get("id")),
                _text(item.get("name")),
                _text(item.get("competitionId")),
                _text(item.get("competitionName")),
                _text(item.get("phase")),
                _bool(item.get("isSample")),
                _text(item.get("createdAt")),
                _text(item.get("updatedAt")),
                _dumps(item),
                index,
            )
            for index, item in enumerate(projects)
            if isinstance(item, dict) and item.get("id")
        ],
    )

    active = payload.get("activeProject")
    conn.execute(
        "INSERT INTO workspace_meta (key, value, updated_at) VALUES ('activeProject', ?, ?)",
        (_dumps(active if isinstance(active, str) else None), now_iso()),
    )
    return len(projects)


_READERS: dict[str, Callable[[sqlite3.Connection], Any]] = {
    "profile": _read_profile,
    "plan": _read_plan,
    "planning": _read_planning,
    "calendar": _read_calendar,
    "assistant": _read_assistant,
    "archives": _read_archives,
    "projects": _read_projects,
}

_WRITERS: dict[str, Callable[[sqlite3.Connection, Any], int]] = {
    "profile": _write_profile,
    "plan": _write_plan,
    "planning": _write_planning,
    "calendar": _write_calendar,
    "assistant": _write_assistant,
    "archives": _write_archives,
    "projects": _write_projects,
}


# --------------------------------------------------------------------------- #
# 对外接口
# --------------------------------------------------------------------------- #


def read_section(section: str) -> dict[str, Any]:
    """读取某个 section 的完整数据与同步元信息。"""
    conn = get_connection()
    try:
        meta = conn.execute(
            "SELECT initialized, item_count, updated_at FROM workspace_sections WHERE section = ?",
            (section,),
        ).fetchone()
        data = _READERS[section](conn)
        return {
            "section": section,
            "data": data,
            "initialized": bool(meta["initialized"]) if meta else False,
            "itemCount": int(meta["item_count"]) if meta else 0,
            "updatedAt": meta["updated_at"] if meta else None,
        }
    finally:
        conn.close()


def read_all() -> dict[str, Any]:
    """一次汇总拉取全部 section。"""
    conn = get_connection()
    try:
        metas = {
            row["section"]: row
            for row in conn.execute(
                "SELECT section, initialized, item_count, updated_at FROM workspace_sections"
            ).fetchall()
        }
        sections: dict[str, Any] = {}
        for section in SECTIONS:
            meta = metas.get(section)
            sections[section] = {
                "data": _READERS[section](conn),
                "initialized": bool(meta["initialized"]) if meta else False,
                "itemCount": int(meta["item_count"]) if meta else 0,
                "updatedAt": meta["updated_at"] if meta else None,
            }
        return {"sections": sections, "serverTime": now_iso()}
    finally:
        conn.close()


def write_section(section: str, data: Any) -> dict[str, Any]:
    """整段替换某个 section 的数据（单事务），并记录 updated_at。"""
    with _write_lock:
        conn = get_connection()
        try:
            count = _WRITERS[section](conn, data)
            stamp = now_iso()
            conn.execute(
                """
                INSERT INTO workspace_sections (section, initialized, item_count, updated_at)
                VALUES (?, 1, ?, ?)
                ON CONFLICT(section) DO UPDATE SET
                    initialized = 1,
                    item_count = excluded.item_count,
                    updated_at = excluded.updated_at
                """,
                (section, count, stamp),
            )
            conn.commit()
            return {
                "section": section,
                "initialized": True,
                "itemCount": count,
                "updatedAt": stamp,
            }
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
