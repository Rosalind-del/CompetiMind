@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

rem ============================================================
rem  CompetiMind 一键启动脚本（Windows）
rem  同时启动：后端 FastAPI (http://127.0.0.1:8000) + 前端 Vite (http://127.0.0.1:5173)
rem  演示提示：未配置 backend\.env 时智能体自动降级为本地规则引擎，功能不中断。
rem ============================================================

cd /d "%~dp0"

echo.
echo  [CompetiMind] 正在启动前后端...
echo.

rem ---------- 1. 后端 ----------
if not exist "backend\.venv\Scripts\python.exe" (
    echo  [1/3] 未发现后端虚拟环境，正在创建 backend\.venv ...
    where python >nul 2>nul
    if errorlevel 1 (
        echo  [错误] 未找到 python，请先安装 Python 3.13 并加入 PATH。
        pause
        exit /b 1
    )
    python -m venv "backend\.venv"
)

echo  [1/3] 检查后端依赖...
"backend\.venv\Scripts\python.exe" -m pip install -i https://mirrors.cloud.tencent.com/pypi/simple -r "backend\requirements.txt" >nul 2>nul
if errorlevel 1 (
    echo  [提示] 后端依赖安装失败，将尝试直接启动；若启动报错请手动安装依赖。
)

if not exist "backend\.env" (
    echo  [提示] 未发现 backend\.env，大模型未配置：智能体将使用本地规则引擎保底。
    echo         如需真实大模型效果，请复制 backend\.env.example 为 backend\.env 并填写 LLM_API_KEY。
)

echo  [2/3] 启动后端 http://127.0.0.1:8000 ...
start "CompetiMind Backend" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"

rem ---------- 2. 前端 ----------
if not exist "node_modules" (
    echo  [3/3] 未发现 node_modules，正在安装前端依赖...
    call npm install
)

echo  [3/3] 启动前端 http://127.0.0.1:5173 ...
start "CompetiMind Frontend" cmd /k "cd /d "%~dp0" && npm run dev -- --host 127.0.0.1 --port 5173"

echo.
echo  启动完成：
echo    前端（开发）：http://127.0.0.1:5173
echo    后端接口文档：http://127.0.0.1:8000/docs
echo    健康检查：    http://127.0.0.1:8000/api/health
echo.
echo  关闭对应命令行窗口即可停止服务。
echo.
pause
