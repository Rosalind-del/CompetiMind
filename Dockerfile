# syntax=docker/dockerfile:1

# =========================================================================== #
# 阶段 1：构建前端静态资源（Node 22）
# =========================================================================== #
FROM node:22-alpine AS frontend-build

WORKDIR /frontend

# 先只复制依赖清单，利用 Docker 层缓存（依赖未变时跳过 npm ci）
COPY package.json package-lock.json ./
RUN npm ci

# 再复制前端源码与构建配置
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json components.json ./
COPY public/ ./public/
COPY src/ ./src/

# npm run build = tsc -b && vite build，产物位于 /frontend/dist
RUN npm run build


# =========================================================================== #
# 阶段 2：运行后端并托管前端（Python 3.12）
# =========================================================================== #
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

# 安装后端依赖（.dockerignore 已确保不会把 .env / .venv / 数据库带进构建上下文）
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# 后端代码 -> /app/backend；前端产物 -> /app/dist
# 保持 main.py 中 DIST_DIR = ROOT_DIR / "dist" 的相对路径关系不变
COPY backend/ ./backend/
COPY --from=frontend-build /frontend/dist/ ./dist/

# 云平台注入 PORT（默认 8000），main.py 以 0.0.0.0 监听并托管 dist/ 单端口运行
ENV PORT=8000
EXPOSE 8000

WORKDIR /app/backend
CMD ["python", "main.py"]
