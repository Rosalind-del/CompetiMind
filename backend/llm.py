"""CompetiMind 后端（第四阶段）—— 大模型引擎（OpenAI 兼容 /chat/completions）。

设计目标：
- 统一通过 httpx 调用 OpenAI 兼容接口（DeepSeek / OpenAI / 其他兼容网关）；
- 结构化 JSON 输出 + 健壮容错（去代码围栏、截取首个 JSON 块、失败自动重试一次）；
- **防幻觉二次校验**：所有「原文摘录 / 段落编号 / 命中片段 / 建议日期」都在后端回查原文，
  校验不通过的证据一律丢弃，未提及的字段严格置为「未找到」；
- 任何异常都转成结构化的 LLMError（code + 中文 message），便于前端无感降级到规则引擎；
- **绝不在日志、报错或响应中泄露 LLM_API_KEY**（异常信息统一脱敏）。

配置来源：backend/.env（启动时自动加载），可用环境变量覆盖。
"""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

try:  # python-dotenv 为第四阶段新增依赖；缺失时退化为只读系统环境变量
    from dotenv import load_dotenv
except Exception:  # pragma: no cover - 依赖缺失兜底
    load_dotenv = None  # type: ignore[assignment]

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"

DEFAULT_BASE_URL = "https://api.deepseek.com/v1"
DEFAULT_MODEL = "deepseek-chat"
DEFAULT_TIMEOUT_SECONDS = 45.0

# 提示词输入上限（避免超长通知/说明书撑爆上下文）
MAX_PROMPT_CHARS = 12000

if load_dotenv is not None:
    # override=False：已存在的系统环境变量优先，便于部署时注入密钥
    load_dotenv(ENV_PATH, override=False)


# --------------------------------------------------------------------------- #
# 配置
# --------------------------------------------------------------------------- #


@dataclass(frozen=True)
class LLMSettings:
    api_key: str
    base_url: str
    model: str
    timeout: float


def get_settings() -> LLMSettings:
    """每次调用都重新读取环境变量，配置变更后重启即可生效。"""
    raw_timeout = (os.environ.get("LLM_TIMEOUT_SECONDS") or "").strip()
    try:
        timeout = float(raw_timeout) if raw_timeout else DEFAULT_TIMEOUT_SECONDS
    except ValueError:
        timeout = DEFAULT_TIMEOUT_SECONDS
    if timeout <= 0:
        timeout = DEFAULT_TIMEOUT_SECONDS

    return LLMSettings(
        api_key=(os.environ.get("LLM_API_KEY") or "").strip(),
        base_url=((os.environ.get("LLM_BASE_URL") or "").strip() or DEFAULT_BASE_URL),
        model=((os.environ.get("LLM_MODEL") or "").strip() or DEFAULT_MODEL),
        timeout=timeout,
    )


def is_configured() -> bool:
    """是否已配置非空 LLM_API_KEY。"""
    return bool(get_settings().api_key)


def model_name() -> str:
    return get_settings().model


def base_url_host() -> str:
    """仅返回域名部分（如 api.deepseek.com），不暴露路径、参数与密钥。"""
    url = get_settings().base_url
    try:
        host = urlparse(url).hostname
    except Exception:
        host = None
    return host or "未配置"


# --------------------------------------------------------------------------- #
# 错误类型
# --------------------------------------------------------------------------- #


class LLMError(Exception):
    """大模型调用失败（结构化错误，供前端降级）。"""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message

    def to_dict(self) -> dict[str, str]:
        return {"code": self.code, "message": self.message}


def _redact(text: str) -> str:
    """脱敏：确保任何异常信息里都不会出现 API Key。"""
    key = get_settings().api_key
    cleaned = text
    if key:
        cleaned = cleaned.replace(key, "***")
    cleaned = re.sub(r"(Bearer\s+)[A-Za-z0-9._\-]+", r"\1***", cleaned, flags=re.I)
    return cleaned


# --------------------------------------------------------------------------- #
# JSON 解析容错
# --------------------------------------------------------------------------- #


def _strip_code_fence(text: str) -> str:
    fenced = re.search(r"```(?:json)?\s*(.+?)```", text, flags=re.S | re.I)
    return fenced.group(1).strip() if fenced else text.strip()


def _first_json_block(text: str) -> str | None:
    """截取第一个完整的 JSON 对象或数组（按括号配对，忽略字符串内的括号）。"""
    start = None
    opener = closer = ""
    for index, char in enumerate(text):
        if char in "{[":
            start = index
            opener, closer = char, ("}" if char == "{" else "]")
            break
    if start is None:
        return None

    depth = 0
    in_string = False
    escaped = False
    for index in range(start, len(text)):
        char = text[index]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char == opener:
            depth += 1
        elif char == closer:
            depth -= 1
            if depth == 0:
                return text[start : index + 1]
    return None


def parse_json_payload(raw: str) -> Any:
    """把模型输出解析为 JSON；失败时抛出 LLMError(invalid_output)。"""
    text = _strip_code_fence(raw or "")
    try:
        return json.loads(text)
    except Exception:
        block = _first_json_block(text)
        if block:
            try:
                return json.loads(block)
            except Exception:
                pass
    raise LLMError("invalid_output", "大模型返回的内容不是合法 JSON，已放弃本次结果。")


# --------------------------------------------------------------------------- #
# /chat/completions 调用
# --------------------------------------------------------------------------- #


async def _post_chat(
    settings: LLMSettings,
    messages: list[dict[str, str]],
    temperature: float,
    use_json_mode: bool,
) -> str:
    url = settings.base_url.rstrip("/") + "/chat/completions"
    payload: dict[str, Any] = {
        "model": settings.model,
        "messages": messages,
        "temperature": temperature,
        "stream": False,
    }
    if use_json_mode:
        payload["response_format"] = {"type": "json_object"}

    headers = {
        "Authorization": f"Bearer {settings.api_key}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.timeout) as client:
            response = await client.post(url, headers=headers, json=payload)
    except httpx.TimeoutException as exc:
        raise LLMError(
            "timeout",
            f"大模型请求超时（超过 {settings.timeout:g} 秒），已自动降级为规则引擎。",
        ) from exc
    except httpx.HTTPError as exc:
        raise LLMError(
            "upstream_error", f"无法连接大模型接口：{_redact(str(exc))[:160]}"
        ) from exc

    if response.status_code >= 400:
        detail = ""
        try:
            body = response.json()
            if isinstance(body, dict):
                error = body.get("error")
                if isinstance(error, dict):
                    detail = str(error.get("message") or "")
                elif isinstance(error, str):
                    detail = error
        except Exception:
            detail = (response.text or "")[:160]
        raise LLMError(
            "upstream_error",
            f"大模型接口返回异常（HTTP {response.status_code}）：{_redact(detail)[:160]}",
        )

    try:
        data = response.json()
        content = data["choices"][0]["message"]["content"]
    except Exception as exc:
        raise LLMError("invalid_output", "大模型响应结构不符合 OpenAI 兼容格式。") from exc

    if not isinstance(content, str) or not content.strip():
        raise LLMError("invalid_output", "大模型返回内容为空。")
    return content


async def chat_json(
    system_prompt: str,
    user_prompt: str,
    *,
    temperature: float = 0.2,
) -> Any:
    """调用大模型并解析 JSON 输出；未配置密钥 / 超时 / 接口异常都会抛出 LLMError。"""
    settings = get_settings()
    if not settings.api_key:
        raise LLMError(
            "not_configured",
            "后端未配置 LLM_API_KEY（请在 backend/.env 中填写），已自动降级为规则引擎。",
        )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    try:
        content = await _post_chat(settings, messages, temperature, True)
    except LLMError as exc:
        # 部分兼容网关不支持 response_format=json_object：遇到 400 时去掉该参数重试一次
        if exc.code == "upstream_error" and "HTTP 400" in exc.message:
            content = await _post_chat(settings, messages, temperature, False)
        else:
            raise

    try:
        return parse_json_payload(content)
    except LLMError:
        # 首次输出不是合法 JSON：追加一次「只输出 JSON」的纠正重试
        retry_messages = messages + [
            {"role": "assistant", "content": content[:2000]},
            {
                "role": "user",
                "content": "上一条回复不是合法 JSON。请只输出一个 JSON 对象，不要任何解释、前后缀或代码围栏。",
            },
        ]
        content = await _post_chat(settings, retry_messages, temperature, False)
        return parse_json_payload(content)


# --------------------------------------------------------------------------- #
# 文本工具与防幻觉校验
# --------------------------------------------------------------------------- #


def split_paragraphs(text: str) -> list[str]:
    """按行切分段落（与前端 noticeParser.splitParagraphs 保持一致，序号从 1 开始）。"""
    return [line.strip() for line in (text or "").splitlines() if line.strip()]


def _norm(value: str) -> str:
    """忽略空白差异后的比对口径。"""
    return re.sub(r"\s+", "", value or "")


def _clip(text: str, limit: int = MAX_PROMPT_CHARS) -> tuple[str, bool]:
    text = text or ""
    if len(text) <= limit:
        return text, False
    return text[:limit], True


def _clean_str(value: Any, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    text = value.strip()
    return text[:limit]


def locate_quote(paragraphs: list[str], quote: str, paragraph_no: Any) -> int | None:
    """校验摘录是否逐字出现在原文中，返回真实段落序号；找不到返回 None。

    - 优先核对模型给出的段落编号；
    - 编号错误但在别处能找到时，纠正为真实段落序号；
    - 原文里根本找不到（模型臆造）时返回 None，由调用方丢弃。
    """
    normalized = _norm(quote)
    if len(normalized) < 2:
        return None

    if isinstance(paragraph_no, int) and 1 <= paragraph_no <= len(paragraphs):
        if normalized in _norm(paragraphs[paragraph_no - 1]):
            return paragraph_no

    for index, paragraph in enumerate(paragraphs, start=1):
        if normalized in _norm(paragraph):
            return index
    return None


def text_contains(haystack: str, needle: str) -> bool:
    normalized = _norm(needle)
    return len(normalized) >= 2 and normalized in _norm(haystack)


# --------------------------------------------------------------------------- #
# 智能体 1：文档解析
# --------------------------------------------------------------------------- #

NOTICE_FIELDS: list[tuple[str, str]] = [
    ("name", "比赛名称"),
    ("theme", "主题方向"),
    ("audience", "参赛对象与组队规则"),
    ("deadline", "截止时间"),
    ("workForm", "作品形式与要求"),
    ("materials", "提交材料清单"),
    ("review", "评审关注点"),
    ("notes", "特别注意事项"),
]

MISSING_HINT = "原文未明确提及，请人工核实"

PARSE_SYSTEM_PROMPT = """你是「竞赛通知文档解析」智能体。你的唯一任务是抽取原文里**明确写明**的信息。

铁律：
1. 只做抽取，不推测、不补全、不润色；原文没写就留空。
2. evidence.quote 必须是原文的**逐字摘录**（可截取子串），paragraph 是该摘录所在段落编号（从 1 开始）。
3. 严禁编造日期、主办方名称、奖项或任何原文没有的内容。
4. 只输出一个 JSON 对象，不要解释、不要代码围栏。

输出 JSON 结构：
{
  "fields": [
    {
      "key": "name | theme | audience | deadline | workForm | materials | review | notes",
      "items": ["抽取到的条目，原文未提及时为空数组"],
      "evidence": [{"paragraph": 1, "quote": "原文逐字摘录"}]
    }
  ]
}
必须输出全部 8 个 key，顺序与上面一致。"""


def _numbered_paragraphs(paragraphs: list[str]) -> str:
    return "\n".join(f"[{index}] {text}" for index, text in enumerate(paragraphs, start=1))


async def parse_notice(text: str) -> dict[str, Any]:
    """文档解析 Agent：提取 8 个核心字段 + 段落编号 + 原文逐字摘录（二次防幻觉校验）。"""
    paragraphs = split_paragraphs(text)
    if not paragraphs:
        raise LLMError("bad_request", "通知文本为空，无法解析。")

    clipped, truncated = _clip("\n".join(paragraphs))
    used_paragraphs = split_paragraphs(clipped)

    user_prompt = (
        "以下是竞赛通知原文，已按行编号（编号即段落序号）：\n\n"
        f"{_numbered_paragraphs(used_paragraphs)}\n\n"
        "请抽取 8 个字段，并为每条结果给出原文逐字摘录与段落编号。"
    )

    data = await chat_json(PARSE_SYSTEM_PROMPT, user_prompt, temperature=0.1)
    raw_fields = data.get("fields") if isinstance(data, dict) else None
    if not isinstance(raw_fields, list):
        raise LLMError("invalid_output", "大模型未返回字段列表。")

    by_key: dict[str, dict[str, Any]] = {}
    for item in raw_fields:
        if isinstance(item, dict) and isinstance(item.get("key"), str):
            by_key.setdefault(item["key"], item)

    source_text = "\n".join(used_paragraphs)
    fields: list[dict[str, Any]] = []
    dropped = 0

    for key, label in NOTICE_FIELDS:
        raw = by_key.get(key, {})
        raw_items = raw.get("items") if isinstance(raw, dict) else None
        raw_evidence = raw.get("evidence") if isinstance(raw, dict) else None

        evidence: list[dict[str, Any]] = []
        seen: set[tuple[int, str]] = set()
        if isinstance(raw_evidence, list):
            for entry in raw_evidence:
                if not isinstance(entry, dict):
                    continue
                quote = _clean_str(entry.get("quote"), 400)
                paragraph_no = locate_quote(used_paragraphs, quote, entry.get("paragraph"))
                if paragraph_no is None:
                    dropped += 1
                    continue
                signature = (paragraph_no, quote)
                if signature in seen:
                    continue
                seen.add(signature)
                evidence.append({"paragraph": paragraph_no, "quote": quote})

        quotes_text = " ".join(item["quote"] for item in evidence)
        items: list[str] = []
        if isinstance(raw_items, list):
            for value in raw_items:
                text_value = _clean_str(value, 300)
                if not text_value or text_value in items:
                    continue
                # 条目必须能在原文或已校验摘录中找到，否则视为臆造
                if text_contains(source_text, text_value) or text_contains(quotes_text, text_value):
                    items.append(text_value)
                else:
                    dropped += 1

        items = items[:8]
        evidence = evidence[:8]
        found = bool(items) and bool(evidence)

        fields.append(
            {
                "key": key,
                "label": label,
                "items": items if found else [],
                "found": found,
                "evidence": evidence if found else [],
                "missingHint": MISSING_HINT,
            }
        )

    name_field = next((item for item in fields if item["key"] == "name"), None)
    title = (
        name_field["items"][0]
        if name_field and name_field["found"] and name_field["items"]
        else "未识别比赛名称"
    )

    return {
        "generator": "llm",
        "model": model_name(),
        "title": title,
        "paragraphs": used_paragraphs,
        "fields": fields,
        "warnings": (
            [f"原文过长，已截取前 {MAX_PROMPT_CHARS} 字参与解析。"] if truncated else []
        ),
        "droppedEvidence": dropped,
    }


# --------------------------------------------------------------------------- #
# 智能体 2：作品合规评估
# --------------------------------------------------------------------------- #

# 与规则引擎保持一致的维度命名
DIMENSION_BY_KEY = {
    "theme": "主题方向",
    "audience": "团队成员与分工",
    "workForm": "作品形式与要求",
    "materials": "提交材料",
    "deadline": "提交时间安排",
    "review": "评审关注点回应",
    "notes": "特别注意事项",
}

PROCEDURAL_RE = re.compile(r"取消(参赛)?资格|自动放弃|不予受理|视为|逾期")
PROCEDURAL_ALLOW_RE = re.compile(r"原创|抄袭|查重|签字|盖章|命名|格式|字数|页")

CHECK_SYSTEM_PROMPT = """你是「作品合规评估」智能体。你要对照竞赛通知要求，逐项判断作品说明书是否覆盖。

铁律：
1. 只能评估给定的要求清单（按 index 编号），不得新增通知之外的要求。
2. status 只能是 pass（符合）/ partial（部分符合）/ missing（缺失）。
3. matched 必须是作品说明书里的**逐字片段**；找不到就留空数组。
4. suggestion 用中文给出可执行的修改建议；不要编造官方评审标准或获奖数据。
5. 只输出一个 JSON 对象，不要解释、不要代码围栏。

输出 JSON 结构：
{
  "items": [
    {"index": 0, "status": "pass", "matched": ["说明书原文片段"], "suggestion": "修改建议"}
  ]
}"""


def _build_requirement_units(notice: dict[str, Any]) -> tuple[list[dict[str, Any]], list[str]]:
    """从通知解析结果构建「可检查的要求清单」与「未纳入检查的维度」。"""
    units: list[dict[str, Any]] = []
    skipped: list[str] = []

    fields = notice.get("fields") if isinstance(notice, dict) else None
    fields = fields if isinstance(fields, list) else []

    for field in fields:
        if not isinstance(field, dict):
            continue
        key = field.get("key")
        label = _clean_str(field.get("label"), 40) or str(key or "")
        found = bool(field.get("found"))
        items = [str(item) for item in (field.get("items") or []) if str(item).strip()]
        evidence = field.get("evidence") if isinstance(field.get("evidence"), list) else []

        if key not in DIMENSION_BY_KEY:
            continue
        dimension = DIMENSION_BY_KEY[key]

        if not found or not items:
            skipped.append(f"{label}（通知未明确提及，未纳入检查）")
            continue

        if key in {"workForm", "materials", "notes"}:
            for item in items:
                if key == "notes" and PROCEDURAL_RE.search(item) and not PROCEDURAL_ALLOW_RE.search(item):
                    skipped.append(f"流程性条款（无需在作品说明书中体现，请人工知悉）：{item}")
                    continue
                basis = [e for e in evidence if isinstance(e, dict) and e.get("quote") == item]
                units.append(
                    {
                        "dimension": dimension,
                        "requirement": item,
                        "basis": (basis or evidence)[:2],
                    }
                )
        else:
            units.append(
                {
                    "dimension": dimension,
                    "requirement": "；".join(items),
                    "basis": evidence[:2],
                }
            )

    return units, skipped


def _normalize_status(value: Any) -> str:
    text = str(value or "").strip().lower()
    if text in {"pass", "partial", "missing"}:
        return text
    if text in {"符合", "通过"}:
        return "pass"
    if text in {"部分符合", "待完善"}:
        return "partial"
    if text in {"缺失", "不符合"}:
        return "missing"
    return "partial"


def _default_suggestion(status: str, requirement: str) -> str:
    short = requirement if len(requirement) <= 40 else f"{requirement[:40]}…"
    if status == "pass":
        return "当前表述已覆盖该要求，提交前建议再对照原文确认细节（如格式、命名、签章）。"
    if status == "partial":
        return f"请补全该要求中尚未覆盖的部分：{short}"
    return f"作品说明书缺少该项内容，请按通知要求补充：{short}"


async def check_compliance(
    notice: dict[str, Any], work_text: str, work_title: str
) -> dict[str, Any]:
    """作品评估 Agent：逐项评估 pass / partial / missing（命中片段回查原文）。"""
    work = (work_text or "").strip()
    if not work:
        raise LLMError("bad_request", "作品说明书为空，无法评估。")

    units, skipped = _build_requirement_units(notice)
    if not units:
        raise LLMError(
            "bad_request", "基准通知中没有可用于检查的要求（通知未提及任何要求）。"
        )

    clipped_work, truncated = _clip(work)

    requirement_lines = "\n".join(
        f"[{index}] 维度：{unit['dimension']}｜要求：{unit['requirement']}"
        for index, unit in enumerate(units)
    )
    user_prompt = (
        f"竞赛通知：{_clean_str(notice.get('title'), 80) or '未命名通知'}\n\n"
        f"【要求清单】\n{requirement_lines}\n\n"
        f"【作品说明书：{_clean_str(work_title, 80) or '未命名作品'}】\n{clipped_work}\n\n"
        "请逐项评估，并为每个 index 给出 status、matched（说明书逐字片段）与 suggestion。"
    )

    data = await chat_json(CHECK_SYSTEM_PROMPT, user_prompt, temperature=0.1)
    raw_items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(raw_items, list):
        raise LLMError("invalid_output", "大模型未返回检查项列表。")

    by_index: dict[int, dict[str, Any]] = {}
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        try:
            index = int(item.get("index"))
        except (TypeError, ValueError):
            continue
        if 0 <= index < len(units):
            by_index.setdefault(index, item)

    items: list[dict[str, Any]] = []
    for index, unit in enumerate(units):
        raw = by_index.get(index, {})
        status = _normalize_status(raw.get("status")) if raw else "partial"

        matched: list[str] = []
        raw_matched = raw.get("matched") if isinstance(raw, dict) else None
        if isinstance(raw_matched, list):
            for value in raw_matched:
                snippet = _clean_str(value, 240)
                # 命中片段必须真实出现在作品说明书中，否则丢弃
                if snippet and text_contains(clipped_work, snippet) and snippet not in matched:
                    matched.append(snippet)
        matched = matched[:3]

        suggestion = _clean_str(raw.get("suggestion"), 300) if isinstance(raw, dict) else ""
        if not suggestion:
            suggestion = (
                "大模型未给出明确判定，请人工核对。"
                if not raw
                else _default_suggestion(status, unit["requirement"])
            )

        items.append(
            {
                "id": f"ci-{index + 1}",
                "dimension": unit["dimension"],
                "status": status,
                "requirement": unit["requirement"],
                "basis": unit["basis"],
                "matched": matched,
                "suggestion": suggestion,
            }
        )

    pass_count = sum(1 for item in items if item["status"] == "pass")
    partial_count = sum(1 for item in items if item["status"] == "partial")
    missing_count = sum(1 for item in items if item["status"] == "missing")
    total = len(items)

    return {
        "generator": "llm",
        "model": model_name(),
        "items": items,
        "skipped": skipped,
        "summary": {
            "pass": pass_count,
            "partial": partial_count,
            "missing": missing_count,
            "total": total,
            "rate": 0 if total == 0 else round(((pass_count + partial_count * 0.5) / total) * 100),
        },
        "warnings": (
            [f"作品说明书过长，已截取前 {MAX_PROMPT_CHARS} 字参与评估。"] if truncated else []
        ),
    }


# --------------------------------------------------------------------------- #
# 智能体 3：备赛顾问
# --------------------------------------------------------------------------- #

ADVISOR_SYSTEM_PROMPT = """你是「备赛顾问」智能体，面向大学生提供备赛建议。

铁律：
1. 只能基于用户提供的画像、备赛计划与已解析通知作答，不得编造信息。
2. **严禁编造主办方官方报名时间、比赛时间、赛制细节或获奖数据**；涉及时间一律标注「以主办方官方公告为准」。
3. 建议要具体、可执行，按分点输出，每点一句话。
4. 只输出一个 JSON 对象，不要解释、不要代码围栏。

输出 JSON 结构：
{
  "sections": [{"title": "小标题", "points": ["分点建议"]}],
  "basis": ["参考依据说明"]
}
sections 最多 6 组，每组 points 最多 8 条；basis 说明本次回答依据了哪些输入。

当用户请求「选题推荐 / 创新选题」时：必须给出 3 个可落地的选题方向，每个选题包含
「方向、为什么适合该学生、可行性要点、风险提示」四类要点，并额外给出一组「落地建议」；
选题必须落在用户已提供的竞赛与画像范围内，不得虚构赛事赛制。"""


def _sanitize_sections(value: Any) -> list[dict[str, Any]]:
    sections: list[dict[str, Any]] = []
    if not isinstance(value, list):
        return sections
    for entry in value:
        if not isinstance(entry, dict):
            continue
        title = _clean_str(entry.get("title"), 60)
        raw_points = entry.get("points")
        points: list[str] = []
        if isinstance(raw_points, list):
            for point in raw_points:
                text = _clean_str(point, 400)
                if text and text not in points:
                    points.append(text)
        points = points[:8]
        if not title or not points:
            continue
        sections.append({"title": title, "points": points})
    return sections[:6]


async def ask_advisor(question: str, context: dict[str, Any]) -> dict[str, Any]:
    """备赛顾问 Agent：结合画像 / 计划 / 通知上下文回答自由提问。"""
    query = (question or "").strip()
    if not query:
        raise LLMError("bad_request", "提问内容为空。")

    context_text, truncated = _clip(
        json.dumps(context or {}, ensure_ascii=False, indent=2), 6000
    )
    user_prompt = (
        f"【用户提问】\n{query}\n\n"
        f"【可用上下文（JSON）】\n{context_text}\n\n"
        "请基于以上上下文给出分点建议与参考依据。"
    )

    data = await chat_json(ADVISOR_SYSTEM_PROMPT, user_prompt, temperature=0.3)
    if not isinstance(data, dict):
        raise LLMError("invalid_output", "大模型返回结构异常。")

    sections = _sanitize_sections(data.get("sections"))
    if not sections:
        raise LLMError("invalid_output", "大模型未返回有效的分点建议。")

    basis: list[str] = []
    raw_basis = data.get("basis")
    if isinstance(raw_basis, list):
        for item in raw_basis:
            text = _clean_str(item, 160)
            if text and text not in basis:
                basis.append(text)
    if not basis:
        basis = ["依据：大模型基于你提供的学生画像、备赛计划与已解析通知生成"]

    return {
        "generator": "llm",
        "model": model_name(),
        "sections": sections,
        "basis": basis[:6],
        "warnings": ["上下文过长，已截断后参与生成。"] if truncated else [],
    }


# --------------------------------------------------------------------------- #
# 智能体 4：项目规划
# --------------------------------------------------------------------------- #

PLAN_STAGE_WEIGHTS: list[tuple[str, str, float]] = [
    ("prep", "前期准备与选题", 0.2),
    ("core", "核心方案与实现", 0.4),
    ("polish", "成果打磨与文档", 0.25),
    ("defense", "答辩演练与提交检查", 0.15),
]

PLAN_SYSTEM_PROMPT = """你是「备赛项目规划」智能体，为大学生生成个性化分阶段备赛任务清单。

铁律：
1. 固定四个阶段：prep（前期准备与选题）、core（核心方案与实现）、polish（成果打磨与文档）、defense（答辩演练与提交检查），每个阶段都要有任务。
2. 任务要结合竞赛信息、学生画像、每周投入与当前基础，具体可执行。
3. **严禁编造主办方官方报名时间、比赛时间或获奖数据**；dueDate 必须是给定时间窗内的建议日期。
4. 只输出一个 JSON 对象，不要解释、不要代码围栏。

输出 JSON 结构：
{
  "tasks": [
    {"stage": "prep", "title": "任务标题", "detail": "一句话说明与依据", "dueDate": "YYYY-MM-DD"}
  ]
}
每个阶段 2–5 条任务，title 不超过 30 字，detail 不超过 120 字。"""


def _parse_iso_date(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return None
    year, month, day = (int(part) for part in text.split("-"))
    if not (1 <= month <= 12 and 1 <= day <= 31):
        return None
    return text


def _clamp_date(value: str, start: str, end: str) -> str:
    if value < start:
        return start
    if value > end:
        return end
    return value


def _stage_windows(today: str, target_date: str) -> dict[str, tuple[str, str]]:
    from datetime import date, timedelta

    def to_date(iso: str) -> date:
        year, month, day = (int(part) for part in iso.split("-"))
        return date(year, month, day)

    start_day = to_date(today)
    end_day = to_date(target_date)
    span = max((end_day - start_day).days, len(PLAN_STAGE_WEIGHTS))

    windows: dict[str, tuple[str, str]] = {}
    offset = 0
    for index, (key, _name, weight) in enumerate(PLAN_STAGE_WEIGHTS):
        days = max(1, round(span * weight))
        stage_start = start_day + timedelta(days=offset)
        if index == len(PLAN_STAGE_WEIGHTS) - 1:
            stage_end = start_day + timedelta(days=span)
        else:
            stage_end = start_day + timedelta(days=min(offset + days, span))
        offset = min(offset + days, span)
        windows[key] = (stage_start.isoformat(), stage_end.isoformat())
    return windows


async def generate_plan(payload: dict[str, Any]) -> dict[str, Any]:
    """项目规划 Agent：生成四阶段个性化任务清单（建议日期严格基于目标日期推算）。"""
    today = _parse_iso_date(payload.get("today"))
    target_date = _parse_iso_date(payload.get("targetDate"))
    if not today or not target_date:
        raise LLMError("bad_request", "缺少有效 today / targetDate（YYYY-MM-DD）。")
    if target_date < today:
        raise LLMError("bad_request", "目标完成日期早于今天，请重新选择。")

    windows = _stage_windows(today, target_date)
    window_lines = "\n".join(
        f"- {key}（{name}）：{windows[key][0]} 至 {windows[key][1]}"
        for key, name, _weight in PLAN_STAGE_WEIGHTS
    )

    info, truncated = _clip(json.dumps(payload, ensure_ascii=False, indent=2), 4000)
    user_prompt = (
        f"【今天】{today}\n【用户自定义目标完成日期】{target_date}（非主办方官方时间）\n"
        f"【各阶段可用时间窗（dueDate 必须落在窗内）】\n{window_lines}\n\n"
        f"【竞赛与学生信息（JSON）】\n{info}\n\n"
        "请生成四个阶段的个性化任务清单。"
    )

    data = await chat_json(PLAN_SYSTEM_PROMPT, user_prompt, temperature=0.3)
    raw_tasks = data.get("tasks") if isinstance(data, dict) else None
    if not isinstance(raw_tasks, list):
        raise LLMError("invalid_output", "大模型未返回任务列表。")

    valid_stages = {key for key, _name, _weight in PLAN_STAGE_WEIGHTS}
    grouped: dict[str, list[dict[str, str]]] = {key: [] for key in valid_stages}

    for entry in raw_tasks:
        if not isinstance(entry, dict):
            continue
        stage = str(entry.get("stage") or "").strip().lower()
        if stage not in valid_stages:
            continue
        title = _clean_str(entry.get("title"), 40)
        if not title:
            continue
        detail = _clean_str(entry.get("detail"), 200) or "大模型生成的个性化建议任务。"
        start, end = windows[stage]
        due = _parse_iso_date(entry.get("dueDate"))
        # 建议日期一律夹到阶段时间窗内（时间窗由目标日期推算，不会越过目标日期）
        due_date = _clamp_date(due, start, end) if due else end
        grouped[stage].append(
            {"stage": stage, "title": title, "detail": detail, "dueDate": due_date}
        )

    empty = [key for key in valid_stages if not grouped[key]]
    if empty:
        raise LLMError(
            "invalid_output",
            f"大模型返回的阶段不完整（缺少 {', '.join(empty)}），已放弃本次结果。",
        )

    tasks: list[dict[str, str]] = []
    for key, _name, _weight in PLAN_STAGE_WEIGHTS:
        tasks.extend(grouped[key][:6])

    return {
        "generator": "llm",
        "model": model_name(),
        "tasks": tasks,
        "stageWindows": [
            {"key": key, "name": name, "start": windows[key][0], "end": windows[key][1]}
            for key, name, _weight in PLAN_STAGE_WEIGHTS
        ],
        "warnings": ["输入信息过长，已截断后参与生成。"] if truncated else [],
    }
