"""CompetiMind 后端 —— SQLite 持久化层（多工作区隔离版）。

设计说明：
- 数据库文件固定存放于 backend/data/competimind.db，启动时自动建目录与建表；
- 【公网上线后的核心约束】应用免登录即可体验，多个用户会同时读写同一个后端，
  因此全部 7 个模块数据必须按「匿名工作区 ID」严格隔离：
  每个请求由 HTTP 头 `X-Workspace-Id` 标识身份（由前端在浏览器 localStorage 中
  随机生成并持久化），后端据此分区读写，任何两个工作区之间互不可见、互不影响；
- 主存储为规范化的分区表 `workspace_store(workspace_id, section, payload, item_count, updated_at)`：
  一个 (workspace_id, section) 一行，payload 以 JSON 无损保存，与前端 localStorage
  数据结构完全一致地往返；
- 旧的规范化明细表（student_profile / plan_items / ...）保留在库中以兼容历史版本，
  并在首次启动时自动一次性迁移到 `default` 工作区，之后仅作为只读历史快照，不再写入。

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
import re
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

# --------------------------------------------------------------------------- #
# 工作区 ID 规范
# --------------------------------------------------------------------------- #

DEFAULT_WORKSPACE_ID = "default"

# 严格格式校验：仅允许字母、数字、下划线、短横线，长度 4~64
WORKSPACE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{4,64}$")

_write_lock = threading.Lock()


def is_valid_workspace_id(value: Any) -> bool:
    """是否为合法的工作区 ID。"""
    return isinstance(value, str) and bool(WORKSPACE_ID_PATTERN.match(value))


def normalize_workspace_id(raw: Any) -> str:
    """把请求头里的原始值规范化为安全的工作区 ID。

    - 合法：原样返回；
    - 未提供 / 空串：回退为 ``default``；
    - 非法（长度或字符越界）：同样回退为 ``default``（由 main.py 决定是否直接拒绝）。
    """
    if isinstance(raw, str):
        candidate = raw.strip()
        if is_valid_workspace_id(candidate):
            return candidate
    return DEFAULT_WORKSPACE_ID


def now_iso() -> str:
    """本地时区的 ISO 时间戳（秒级）。"""
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def get_connection() -> sqlite3.Connection:
    """获取数据库连接（自动建目录）。"""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    # timeout：多进程 / 多请求并发写时等待锁，避免直接抛 database is locked
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=10000")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


SCHEMA = """
-- ------------------------------------------------------------------ --
-- 主存储：按 workspace_id 分区的模块数据（多用户隔离的唯一读写入口）
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS workspace_store (
    workspace_id TEXT    NOT NULL,
    section      TEXT    NOT NULL,
    payload      TEXT    NOT NULL,
    item_count   INTEGER NOT NULL DEFAULT 0,
    updated_at   TEXT    NOT NULL,
    PRIMARY KEY (workspace_id, section)
);

CREATE INDEX IF NOT EXISTS idx_workspace_store_workspace
    ON workspace_store (workspace_id);

-- 应用级元数据（迁移标记等）
CREATE TABLE IF NOT EXISTS app_meta (
    key        TEXT PRIMARY KEY,
    value      TEXT,
    updated_at TEXT NOT NULL
);

-- ------------------------------------------------------------------ --
-- 以下为历史版本的规范化明细表：保留兼容 + 用于一次性自动迁移，
-- 新版本不再写入，仅作为只读历史快照。
-- ------------------------------------------------------------------ --

-- 各模块的同步元信息：是否已初始化、条目数、最近更新时间
CREATE TABLE IF NOT EXISTS workspace_sections (
    section      TEXT PRIMARY KEY,
    initialized  INTEGER NOT NULL DEFAULT 0,
    item_count   INTEGER NOT NULL DEFAULT 0,
    updated_at   TEXT NOT NULL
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

MIGRATION_KEY = "migration:workspace_store:v1"


def init_db() -> None:
    """启动时建目录 + 建表 + 必要时执行一次性迁移（幂等）。"""
    with _write_lock:
        conn = get_connection()
        try:
            conn.executescript(SCHEMA)
            _migrate_legacy_to_workspace_store(conn)
            conn.commit()
        finally:
            conn.close()


def is_ready() -> bool:
    """SQLite 是否可用（建表成功且可读写）。"""
    try:
        conn = get_connection()
        try:
            conn.execute("SELECT 1 FROM workspace_store LIMIT 1").fetchone()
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


def count_workspaces() -> int:
    """已存在数据的工作区数量（用于健康检查 / 运维观测）。"""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT COUNT(DISTINCT workspace_id) AS total FROM workspace_store"
        ).fetchone()
        return int(row["total"]) if row else 0
    except sqlite3.Error:
        return 0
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


def _payloads(conn: sqlite3.Connection, table: str) -> list[Any]:
    rows = conn.execute(
        f"SELECT payload FROM {table} ORDER BY sort_order ASC"  # noqa: S608 - 表名为内部常量
    ).fetchall()
    return [item for item in (_loads(row["payload"]) for row in rows) if item is not None]


# --------------------------------------------------------------------------- #
# section 规范化与条目计数
# --------------------------------------------------------------------------- #

# 列表型 / 对象型 section
_LIST_SECTIONS = frozenset({"plan", "calendar", "archives"})
_OBJECT_SECTIONS = frozenset({"profile", "planning", "assistant", "projects"})


def empty_section_data(section: str) -> Any:
    """某个 section 的空数据结构（与前端 localStorage 初始值一致）。"""
    if section == "assistant":
        return {"notices": [], "checks": [], "messages": []}
    if section == "projects":
        return {"projects": [], "activeProject": None}
    if section in _LIST_SECTIONS:
        return []
    if section in _OBJECT_SECTIONS:
        return {}
    return {}


def normalize_section_data(section: str, data: Any) -> Any:
    """按 section 的既定形态规范化数据（列表 / 对象），非法输入降级为空结构。"""
    if section in _LIST_SECTIONS:
        return _as_list(data)
    if section in _OBJECT_SECTIONS:
        return _as_dict(data)
    return data


def count_section_items(section: str, data: Any) -> int:
    """统计条目数（与前端展示的「条目数」语义保持一致）。"""
    if section == "profile":
        return 1 if _as_dict(data) else 0
    if section == "assistant":
        payload = _as_dict(data)
        return (
            len(_as_list(payload.get("notices")))
            + len(_as_list(payload.get("checks")))
            + len(_as_list(payload.get("messages")))
        )
    if section == "projects":
        return len(_as_list(_as_dict(data).get("projects")))
    if section in _LIST_SECTIONS:
        return len(_as_list(data))
    if section == "planning":
        return len(_as_dict(data))
    return 0


# --------------------------------------------------------------------------- #
# 历史明细表的读取（仅用于一次性自动迁移）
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


_LEGACY_READERS: dict[str, Callable[[sqlite3.Connection], Any]] = {
    "profile": _read_profile,
    "plan": _read_plan,
    "planning": _read_planning,
    "calendar": _read_calendar,
    "assistant": _read_assistant,
    "archives": _read_archives,
    "projects": _read_projects,
}


def _migrate_legacy_to_workspace_store(conn: sqlite3.Connection) -> None:
    """把旧版明细表里已初始化的数据一次性迁移到 `default` 工作区。

    幂等：通过 app_meta 中的迁移标记控制，只执行一次；即使后续 default 工作区
    被清空，也不会重复从旧表回灌数据。
    """
    done = conn.execute("SELECT value FROM app_meta WHERE key = ?", (MIGRATION_KEY,)).fetchone()
    if done is not None:
        return

    legacy_rows = conn.execute(
        "SELECT section, initialized, updated_at FROM workspace_sections"
    ).fetchall()
    legacy_meta = {row["section"]: row for row in legacy_rows}

    for section in SECTIONS:
        meta = legacy_meta.get(section)
        if meta is None or not meta["initialized"]:
            continue
        try:
            data = _LEGACY_READERS[section](conn)
        except sqlite3.Error:
            continue
        normalized = normalize_section_data(section, data)
        conn.execute(
            """
            INSERT INTO workspace_store (workspace_id, section, payload, item_count, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(workspace_id, section) DO NOTHING
            """,
            (
                DEFAULT_WORKSPACE_ID,
                section,
                _dumps(normalized),
                count_section_items(section, normalized),
                _text(meta["updated_at"]) or now_iso(),
            ),
        )

    conn.execute(
        """
        INSERT INTO app_meta (key, value, updated_at) VALUES (?, '1', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        """,
        (MIGRATION_KEY, now_iso()),
    )


# --------------------------------------------------------------------------- #
# 对外接口（全部按 workspace_id 隔离）
# --------------------------------------------------------------------------- #


def _ensure_section(section: str) -> None:
    if section not in SECTIONS:
        raise KeyError(section)


def _ensure_workspace(workspace_id: str) -> str:
    """内部兜底：任何非法 ID 都降级为 default，绝不产生越界读写。"""
    return workspace_id if is_valid_workspace_id(workspace_id) else DEFAULT_WORKSPACE_ID


def read_section(workspace_id: str, section: str) -> dict[str, Any]:
    """读取某个工作区下某个 section 的完整数据与同步元信息。"""
    _ensure_section(section)
    workspace_id = _ensure_workspace(workspace_id)
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT payload, item_count, updated_at
            FROM workspace_store
            WHERE workspace_id = ? AND section = ?
            """,
            (workspace_id, section),
        ).fetchone()
        if row is None:
            return {
                "section": section,
                "workspaceId": workspace_id,
                "data": empty_section_data(section),
                "initialized": False,
                "itemCount": 0,
                "updatedAt": None,
            }
        data = _loads(row["payload"])
        return {
            "section": section,
            "workspaceId": workspace_id,
            "data": data if data is not None else empty_section_data(section),
            "initialized": True,
            "itemCount": int(row["item_count"]),
            "updatedAt": row["updated_at"],
        }
    finally:
        conn.close()


def read_all(workspace_id: str) -> dict[str, Any]:
    """一次汇总拉取某个工作区下全部 section。"""
    workspace_id = _ensure_workspace(workspace_id)
    conn = get_connection()
    try:
        rows = {
            row["section"]: row
            for row in conn.execute(
                """
                SELECT section, payload, item_count, updated_at
                FROM workspace_store
                WHERE workspace_id = ?
                """,
                (workspace_id,),
            ).fetchall()
        }
        sections: dict[str, Any] = {}
        for section in SECTIONS:
            row = rows.get(section)
            if row is None:
                sections[section] = {
                    "data": empty_section_data(section),
                    "initialized": False,
                    "itemCount": 0,
                    "updatedAt": None,
                }
                continue
            data = _loads(row["payload"])
            sections[section] = {
                "data": data if data is not None else empty_section_data(section),
                "initialized": True,
                "itemCount": int(row["item_count"]),
                "updatedAt": row["updated_at"],
            }
        return {
            "workspaceId": workspace_id,
            "sections": sections,
            "serverTime": now_iso(),
        }
    finally:
        conn.close()


def write_section(workspace_id: str, section: str, data: Any) -> dict[str, Any]:
    """整段替换某个工作区下某个 section 的数据（单事务），并记录 updated_at。"""
    _ensure_section(section)
    workspace_id = _ensure_workspace(workspace_id)
    normalized = normalize_section_data(section, data)
    count = count_section_items(section, normalized)
    stamp = now_iso()
    with _write_lock:
        conn = get_connection()
        try:
            conn.execute(
                """
                INSERT INTO workspace_store (workspace_id, section, payload, item_count, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(workspace_id, section) DO UPDATE SET
                    payload = excluded.payload,
                    item_count = excluded.item_count,
                    updated_at = excluded.updated_at
                """,
                (workspace_id, section, _dumps(normalized), count, stamp),
            )
            conn.commit()
            return {
                "section": section,
                "workspaceId": workspace_id,
                "initialized": True,
                "itemCount": count,
                "updatedAt": stamp,
            }
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def clear_section(workspace_id: str, section: str) -> dict[str, Any]:
    """清空某个工作区下某个 section（仅影响该工作区）。"""
    _ensure_section(section)
    workspace_id = _ensure_workspace(workspace_id)
    with _write_lock:
        conn = get_connection()
        try:
            cursor = conn.execute(
                "DELETE FROM workspace_store WHERE workspace_id = ? AND section = ?",
                (workspace_id, section),
            )
            conn.commit()
            return {
                "section": section,
                "workspaceId": workspace_id,
                "initialized": False,
                "itemCount": 0,
                "updatedAt": None,
                "cleared": cursor.rowcount if cursor.rowcount is not None else 0,
            }
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def clear_workspace(workspace_id: str) -> dict[str, Any]:
    """清空某个工作区的全部模块数据（仅影响该工作区）。"""
    workspace_id = _ensure_workspace(workspace_id)
    with _write_lock:
        conn = get_connection()
        try:
            cursor = conn.execute(
                "DELETE FROM workspace_store WHERE workspace_id = ?",
                (workspace_id,),
            )
            conn.commit()
            return {
                "workspaceId": workspace_id,
                "initialized": False,
                "itemCount": 0,
                "updatedAt": None,
                "cleared": cursor.rowcount if cursor.rowcount is not None else 0,
            }
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
