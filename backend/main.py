"""CompetiMind 后端（第五阶段）—— FastAPI + SQLite + 文档解析 + 多智能体大模型。

启动：
    cd backend
    .venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload

生产（云平台单端口）：
    先在项目根目录执行 npm run build，再执行
    .venv/Scripts/python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
    端口可由环境变量 PORT 覆盖（默认 8000），也可直接 python main.py 启动。

大模型配置：
    复制 backend/.env.example 为 backend/.env 并填写 LLM_API_KEY；
    未配置密钥、超时或接口异常时，/api/ai/* 返回结构化错误，前端自动降级到本地规则引擎。

多用户隔离（公网上线后的核心约束）：
    应用免登录即可体验，因此所有 /api/workspace* 请求都通过 HTTP 头 `X-Workspace-Id`
    标识匿名工作区（由前端在浏览器 localStorage 中随机生成并持久化）。
    后端对该头做严格格式校验（仅 [a-zA-Z0-9_-]{4,64}）：
    - 合法：按该 ID 隔离读写；
    - 未提供 / 非法：回退为共享的 `default` 工作区（保证旧客户端与接口探活不受影响）；
    不同工作区之间的读取、写入、清空完全隔离、互不影响。

AI 防刷（第五阶段新增）：
    /api/ai/* 四个接口按客户端 IP 做内存滑动窗口限流，
    每分钟上限由环境变量 AI_RATE_LIMIT_PER_MIN 配置（默认 20），超限返回 HTTP 429。

接口文档：
    http://127.0.0.1:8000/docs

生产静态托管（为第六阶段一键部署铺路）：
    若项目根目录存在 dist/ 构建产物，本服务会同时托管前端静态资源，
    并对非 /api/*、非 /docs 的路径做 SPA 路由回退，单端口即可运行整站。
"""

from __future__ import annotations

import io
import os
import time
from collections import deque
from pathlib import Path
from typing import Any

from fastapi import Body, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import db
import llm

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
DIST_DIR = ROOT_DIR / "dist"

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 单文件上限 10MB
SUPPORTED_EXTENSIONS = (".pdf", ".docx", ".txt", ".md")

# 云平台注入 PORT 时以环境变量为准（默认 8000）
PORT = int(os.getenv("PORT", "8000") or 8000)

app = FastAPI(
    title="CompetiMind API",
    description="竞智通后端：工作台数据持久化（SQLite）、PDF / Word 文档解析与多智能体大模型接口。",
    version="1.0.0",
)

# 开发期允许前端开发服务器跨域访问（生产为同源托管，不受影响）
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    db.init_db()


# --------------------------------------------------------------------------- #
# 响应模型
# --------------------------------------------------------------------------- #


class HealthResponse(BaseModel):
    status: str = Field(description="后端状态：ok 表示服务正常")
    service: str
    version: str
    sqliteReady: bool = Field(description="SQLite 是否就绪（建表成功且可读写）")
    database: str = Field(description="数据库文件相对路径")
    tables: list[str] = Field(default_factory=list, description="已建立的数据表")
    multiWorkspace: bool = Field(
        default=True, description="是否支持基于 X-Workspace-Id 的匿名多工作区隔离"
    )
    workspaceHeader: str = Field(
        default="X-Workspace-Id", description="标识匿名工作区的请求头名称"
    )
    workspaceCount: int = Field(default=0, description="已存在数据的匿名工作区数量")
    pdfSupported: bool = Field(description="是否支持 PDF 文本提取（pypdf）")
    docxSupported: bool = Field(description="是否支持 Word 文本提取（python-docx）")
    textSupported: bool = Field(description="是否支持 .txt / .md 纯文本")
    maxUploadMB: int
    llmConfigured: bool = Field(description="是否已配置非空 LLM_API_KEY")
    llmModel: str = Field(description="当前大模型名称，如 deepseek-chat")
    llmBaseUrlHost: str = Field(description="大模型接口域名（仅域名，不含路径与密钥）")
    serverTime: str


class ExtractResponse(BaseModel):
    filename: str
    fileType: str = Field(description="pdf / docx / txt / md")
    text: str = Field(description="提取后的纯文本")
    charCount: int
    pageCount: int | None = Field(default=None, description="PDF 页数；非 PDF 为 null")
    paragraphCount: int = Field(description="段落数（非空段落 / 表格行）")
    pages: list[dict[str, Any]] | None = Field(
        default=None, description="PDF 逐页文本（保留页码信息）"
    )
    warnings: list[str] = Field(default_factory=list)


# --------------------------------------------------------------------------- #
# 健康检查
# --------------------------------------------------------------------------- #


def _module_available(name: str) -> bool:
    try:
        __import__(name)
        return True
    except Exception:
        return False


@app.get("/api/health", response_model=HealthResponse, tags=["系统"])
def health() -> HealthResponse:
    """后端状态、SQLite 就绪状态、文档解析支持状态与大模型配置状态（动态读取）。"""
    ready = db.is_ready()
    return HealthResponse(
        status="ok",
        service="competimind-backend",
        version=app.version,
        sqliteReady=ready,
        database=str(db.DB_PATH.relative_to(ROOT_DIR)).replace("\\", "/"),
        tables=db.list_tables() if ready else [],
        multiWorkspace=True,
        workspaceHeader=WORKSPACE_HEADER,
        workspaceCount=db.count_workspaces() if ready else 0,
        pdfSupported=_module_available("pypdf"),
        docxSupported=_module_available("docx"),
        textSupported=True,
        maxUploadMB=MAX_UPLOAD_BYTES // (1024 * 1024),
        llmConfigured=llm.is_configured(),
        llmModel=llm.model_name(),
        llmBaseUrlHost=llm.base_url_host(),
        serverTime=db.now_iso(),
    )


# --------------------------------------------------------------------------- #
# 工作台数据持久化（按 X-Workspace-Id 隔离）
# --------------------------------------------------------------------------- #

# 标识匿名工作区的请求头名称（前端在 localStorage 中随机生成并持久化后自动携带）
WORKSPACE_HEADER = "X-Workspace-Id"


def _ensure_section(section: str) -> None:
    if section not in db.SECTIONS:
        raise HTTPException(
            status_code=404,
            detail=f"未知的 section：{section}；可选值：{', '.join(db.SECTIONS)}",
        )


def _workspace_id(request: Request) -> str:
    """从请求头解析匿名工作区 ID。

    - 合法（[a-zA-Z0-9_-]{4,64}）：按该 ID 隔离读写；
    - 未提供 / 空串：回退为共享的 `default`；
    - 格式非法：同样回退为 `default`（不抛错，避免旧客户端或探活脚本 400）。
    """
    raw = request.headers.get(WORKSPACE_HEADER)
    if raw is None:
        return db.DEFAULT_WORKSPACE_ID
    if db.is_valid_workspace_id(raw.strip()):
        return raw.strip()
    return db.DEFAULT_WORKSPACE_ID


@app.get("/api/workspace", tags=["工作台数据"])
def get_workspace(request: Request) -> dict[str, Any]:
    """一次汇总拉取当前工作区下全部模块数据（profile / plan / planning / calendar / assistant / archives / projects）。"""
    return db.read_all(_workspace_id(request))


@app.get("/api/workspace/{section}", tags=["工作台数据"])
def get_section(section: str, request: Request) -> dict[str, Any]:
    """读取当前工作区下单个模块的数据。"""
    _ensure_section(section)
    return db.read_section(_workspace_id(request), section)


@app.put("/api/workspace/{section}", tags=["工作台数据"])
def put_section(
    section: str, request: Request, payload: Any = Body(...)
) -> dict[str, Any]:
    """整体保存当前工作区下单个模块的数据（事务内整段替换，并记录 updated_at）。"""
    _ensure_section(section)
    return db.write_section(_workspace_id(request), section, payload)


@app.delete("/api/workspace/{section}", tags=["工作台数据"])
def delete_section(section: str, request: Request) -> dict[str, Any]:
    """清空当前工作区下单个模块的数据（仅影响该工作区）。"""
    _ensure_section(section)
    return db.clear_section(_workspace_id(request), section)


@app.delete("/api/workspace", tags=["工作台数据"])
def delete_workspace(request: Request) -> dict[str, Any]:
    """清空当前工作区的全部模块数据（仅影响该工作区）。"""
    return db.clear_workspace(_workspace_id(request))


# --------------------------------------------------------------------------- #
# 文档解析
# --------------------------------------------------------------------------- #


def _decode_text(raw: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise HTTPException(
        status_code=400,
        detail="文本文件编码无法识别，请将文件另存为 UTF-8 后重试。",
    )


def _extract_pdf(raw: bytes) -> tuple[str, int, int, list[dict[str, Any]], list[str]]:
    try:
        from pypdf import PdfReader
    except ImportError as exc:  # pragma: no cover - 依赖缺失时的兜底
        raise HTTPException(
            status_code=500, detail="后端未安装 pypdf，无法解析 PDF。"
        ) from exc

    try:
        reader = PdfReader(io.BytesIO(raw))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception as exc:
                raise HTTPException(
                    status_code=400,
                    detail="该 PDF 已加密，请先解除密码保护后再上传。",
                ) from exc
        pages: list[dict[str, Any]] = []
        for index, page in enumerate(reader.pages, start=1):
            try:
                page_text = page.extract_text() or ""
            except Exception:
                page_text = ""
            pages.append({"page": index, "text": page_text.strip()})
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"PDF 文件无法读取或已损坏：{exc}"
        ) from exc

    warnings: list[str] = []
    empty_pages = [item["page"] for item in pages if not item["text"]]
    if pages and len(empty_pages) == len(pages):
        raise HTTPException(
            status_code=422,
            detail=(
                "未从该 PDF 中提取到任何文字，疑似扫描件或图片型 PDF。"
                "请上传文字版 PDF，或先转换为 .txt / .md 后再试。"
            ),
        )
    if empty_pages:
        warnings.append(f"第 {'、'.join(map(str, empty_pages[:10]))} 页未提取到文字（可能为图片页）。")

    blocks = [
        f"【第 {item['page']} 页】\n{item['text']}" for item in pages if item["text"]
    ]
    text = "\n\n".join(blocks)
    paragraph_count = sum(
        1
        for item in pages
        for line in item["text"].splitlines()
        if line.strip()
    )
    return text, len(pages), paragraph_count, pages, warnings


def _extract_docx(raw: bytes) -> tuple[str, int, list[str]]:
    try:
        from docx import Document
    except ImportError as exc:  # pragma: no cover - 依赖缺失时的兜底
        raise HTTPException(
            status_code=500, detail="后端未安装 python-docx，无法解析 Word 文档。"
        ) from exc

    try:
        document = Document(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Word 文件无法读取：{exc}。请确认上传的是 .docx 格式"
                "（旧版 .doc 需先另存为 .docx）。"
            ),
        ) from exc

    lines: list[str] = []
    for paragraph in document.paragraphs:
        content = paragraph.text.strip()
        if content:
            lines.append(content)

    warnings: list[str] = []
    for table_index, table in enumerate(document.tables, start=1):
        table_lines: list[str] = []
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            line = " | ".join(cell for cell in cells if cell)
            if line:
                table_lines.append(line)
        if table_lines:
            lines.append(f"【表格 {table_index}】")
            lines.extend(table_lines)

    if not lines:
        raise HTTPException(
            status_code=422,
            detail="未从该 Word 文档中提取到任何文字，请确认文档内容不为空且非纯图片。",
        )

    return "\n".join(lines), len(lines), warnings


@app.post("/api/documents/extract", response_model=ExtractResponse, tags=["文档解析"])
async def extract_document(file: UploadFile = File(...)) -> ExtractResponse:
    """上传 .pdf / .docx / .txt / .md 文件，返回提取后的纯文本。"""
    filename = file.filename or "未命名文件"
    suffix = Path(filename).suffix.lower()

    if suffix not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                f"不支持的文件格式「{suffix or '未知'}」，"
                f"目前支持：{'、'.join(SUPPORTED_EXTENSIONS)}。"
            ),
        )

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="上传的文件内容为空。")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=(
                f"文件过大（{len(raw) / 1024 / 1024:.1f} MB），"
                f"单文件上限为 {MAX_UPLOAD_BYTES // 1024 // 1024} MB。"
            ),
        )

    pages: list[dict[str, Any]] | None = None
    page_count: int | None = None
    warnings: list[str] = []

    if suffix == ".pdf":
        text, page_count, paragraph_count, pages, warnings = _extract_pdf(raw)
        file_type = "pdf"
    elif suffix == ".docx":
        text, paragraph_count, warnings = _extract_docx(raw)
        file_type = "docx"
    else:
        text = _decode_text(raw)
        file_type = suffix.lstrip(".")
        paragraph_count = sum(1 for line in text.splitlines() if line.strip())

    if not text.strip():
        raise HTTPException(
            status_code=422,
            detail="未提取到任何文字内容，请确认文件不是空白文档或纯图片。",
        )

    return ExtractResponse(
        filename=filename,
        fileType=file_type,
        text=text,
        charCount=len(text),
        pageCount=page_count,
        paragraphCount=paragraph_count,
        pages=pages,
        warnings=warnings,
    )


# --------------------------------------------------------------------------- #
# 多智能体大模型接口（第四阶段）
# --------------------------------------------------------------------------- #
#
# 统一约定：
# - 成功：HTTP 200，返回 {"ok": true, "generator": "llm", "model": ..., ...}
# - 失败：HTTP 400（请求本身不合法）/ 503（未配置密钥、超时、接口异常、输出不合法），
#         返回 {"ok": false, "error": {"code": ..., "message": ...}}
# - 前端收到任何非 200 响应都会无感降级到本地规则引擎，演示永不崩溃。
# - 任何情况下都不会返回或记录 LLM_API_KEY。


class ParseNoticeRequest(BaseModel):
    text: str = Field(description="竞赛通知全文")
    isSample: bool = Field(default=False, description="是否为内置脱敏虚构示例")


class NoticeFieldPayload(BaseModel):
    key: str
    label: str = ""
    items: list[str] = Field(default_factory=list)
    found: bool = False
    evidence: list[dict[str, Any]] = Field(default_factory=list)


class NoticePayload(BaseModel):
    title: str = ""
    fields: list[NoticeFieldPayload] = Field(default_factory=list)
    paragraphs: list[str] = Field(default_factory=list)


class CheckComplianceRequest(BaseModel):
    notice: NoticePayload = Field(description="智能体 1 的通知解析结果（作为检查基准）")
    workText: str = Field(description="作品说明书全文")
    workTitle: str = Field(default="", description="作品说明书标题")


class AdvisorRequest(BaseModel):
    question: str
    context: dict[str, Any] = Field(
        default_factory=dict, description="学生画像 / 备赛计划 / 已解析通知的精简上下文"
    )


class GeneratePlanRequest(BaseModel):
    competition: dict[str, Any]
    profile: dict[str, Any] = Field(default_factory=dict)
    targetDate: str = Field(description="用户自定义目标完成日期 YYYY-MM-DD（非官方时间）")
    weeklyHours: float = Field(default=8)
    level: str = Field(default="basic")
    today: str = Field(description="生成基准日 YYYY-MM-DD")


def _llm_error(error: llm.LLMError) -> JSONResponse:
    status = 400 if error.code == "bad_request" else 503
    return JSONResponse(
        status_code=status,
        content={"ok": False, "generator": "llm", "error": error.to_dict()},
    )


# --------------------------------------------------------------------------- #
# AI 接口防刷：内存滑动窗口限流（第五阶段）
# --------------------------------------------------------------------------- #
#
# - 按客户端 IP 统计最近 60 秒内的请求次数，超过上限返回 HTTP 429 与清晰 JSON 提示；
# - 上限可通过环境变量 AI_RATE_LIMIT_PER_MIN 配置（默认 20），设为 0 表示不限流；
# - 纯内存实现，单进程有效；多进程部署时每个 worker 各自计数（对防刷仍然有效）；
# - 前端收到任何非 200 响应都会自动平滑降级到本地规则引擎，演示不会中断。

AI_RATE_LIMIT_PER_MIN = max(0, int(os.getenv("AI_RATE_LIMIT_PER_MIN", "20") or 20))
AI_RATE_WINDOW_SECONDS = 60
# 防止恶意伪造大量 IP 导致内存增长：超过该数量时清理过期记录
AI_RATE_MAX_CLIENTS = 5000

_ai_rate_buckets: dict[str, deque[float]] = {}


def _client_key(request: Request) -> str:
    """优先取反代透传的真实客户端 IP，否则取直连 IP。"""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "unknown"


def _prune_buckets(now: float) -> None:
    if len(_ai_rate_buckets) <= AI_RATE_MAX_CLIENTS:
        return
    for key in [
        key
        for key, bucket in _ai_rate_buckets.items()
        if not bucket or now - bucket[-1] >= AI_RATE_WINDOW_SECONDS
    ]:
        _ai_rate_buckets.pop(key, None)


def _enforce_ai_rate_limit(request: Request) -> JSONResponse | None:
    """未超限返回 None；超限时返回 429 响应。"""
    if AI_RATE_LIMIT_PER_MIN <= 0:
        return None

    now = time.monotonic()
    _prune_buckets(now)

    key = _client_key(request)
    bucket = _ai_rate_buckets.get(key)
    if bucket is None:
        bucket = deque()
        _ai_rate_buckets[key] = bucket

    while bucket and now - bucket[0] >= AI_RATE_WINDOW_SECONDS:
        bucket.popleft()

    if len(bucket) >= AI_RATE_LIMIT_PER_MIN:
        retry_after = max(
            1, int(AI_RATE_WINDOW_SECONDS - (now - bucket[0])) + 1
        )
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": str(retry_after)},
            content={
                "ok": False,
                "generator": "llm",
                "error": {
                    "code": "rate_limited",
                    "message": (
                        f"AI 接口请求过于频繁：每分钟最多 {AI_RATE_LIMIT_PER_MIN} 次，"
                        f"请约 {retry_after} 秒后重试；期间可继续使用本地规则引擎。"
                    ),
                },
            },
        )

    bucket.append(now)
    return None


@app.post("/api/ai/parse-notice", tags=["多智能体大模型"])
async def ai_parse_notice(payload: ParseNoticeRequest, request: Request) -> Any:
    """智能体 1 · 文档解析：提取 8 个核心字段 + 段落编号 + 原文逐字摘录（二次防幻觉校验）。"""
    limited = _enforce_ai_rate_limit(request)
    if limited is not None:
        return limited
    try:
        result = await llm.parse_notice(payload.text)
    except llm.LLMError as error:
        return _llm_error(error)
    return {"ok": True, **result}


@app.post("/api/ai/check-compliance", tags=["多智能体大模型"])
async def ai_check_compliance(payload: CheckComplianceRequest, request: Request) -> Any:
    """智能体 2 · 作品评估：对照通知解析结果逐项评估 pass / partial / missing。"""
    limited = _enforce_ai_rate_limit(request)
    if limited is not None:
        return limited
    try:
        result = await llm.check_compliance(
            payload.notice.model_dump(), payload.workText, payload.workTitle
        )
    except llm.LLMError as error:
        return _llm_error(error)
    return {"ok": True, **result}


@app.post("/api/ai/advisor", tags=["多智能体大模型"])
async def ai_advisor(payload: AdvisorRequest, request: Request) -> Any:
    """智能体 3 · 备赛顾问：结合画像 / 计划 / 通知上下文回答自由提问。"""
    limited = _enforce_ai_rate_limit(request)
    if limited is not None:
        return limited
    try:
        result = await llm.ask_advisor(payload.question, payload.context)
    except llm.LLMError as error:
        return _llm_error(error)
    return {"ok": True, **result}


@app.post("/api/ai/generate-plan", tags=["多智能体大模型"])
async def ai_generate_plan(payload: GeneratePlanRequest, request: Request) -> Any:
    """智能体 4 · 项目规划：生成四阶段个性化任务清单与建议截止日期（严格基于目标日期）。"""
    limited = _enforce_ai_rate_limit(request)
    if limited is not None:
        return limited
    try:
        result = await llm.generate_plan(payload.model_dump())
    except llm.LLMError as error:
        return _llm_error(error)
    return {"ok": True, **result}


# --------------------------------------------------------------------------- #
# 生产静态托管 + SPA 路由回退
# --------------------------------------------------------------------------- #

if DIST_DIR.is_dir():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        """托管 dist/ 静态资源；未命中的非 API 路径回退到 index.html。"""
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        candidate = (DIST_DIR / full_path).resolve()
        if (
            full_path
            and str(candidate).startswith(str(DIST_DIR.resolve()))
            and candidate.is_file()
        ):
            return FileResponse(candidate)
        index_file = DIST_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)
        return JSONResponse(status_code=404, content={"detail": "前端构建产物缺失"})


# 直接 `python main.py` 启动：监听 0.0.0.0，端口取环境变量 PORT（默认 8000）
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=PORT)
