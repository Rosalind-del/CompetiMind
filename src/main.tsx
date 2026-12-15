import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { bootstrapWorkspace } from '@/lib/api'

/**
 * 渲染前先完成一次后端探测与数据同步：
 * - 后端在线：与 SQLite 对齐数据（数据库为空时自动迁移本地数据）；
 * - 后端未启动：自动降级为纯浏览器 localStorage 模式，不阻塞、不报错。
 */
void bootstrapWorkspace().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
