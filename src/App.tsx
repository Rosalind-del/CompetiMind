import { Suspense, lazy, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import HomePage from '@/pages/HomePage'
import NotFoundPage from '@/pages/NotFoundPage'

/**
 * 第五阶段：路由级代码拆分。
 * 工作台各页面体积较大且互不共享运行时逻辑，改为按需加载，
 * 首屏只需下载首页与公共布局，显著降低首屏 JS 体积。
 */
const AppOverviewPage = lazy(() => import('@/pages/app/AppOverviewPage'))
const RecommendPage = lazy(() => import('@/pages/app/RecommendPage'))
const PlanningPage = lazy(() => import('@/pages/app/PlanningPage'))
const CalendarPage = lazy(() => import('@/pages/app/CalendarPage'))
const AssistantPage = lazy(() => import('@/pages/app/AssistantPage'))
const ProfilePage = lazy(() => import('@/pages/app/ProfilePage'))
const ProjectsPage = lazy(() => import('@/pages/app/ProjectsPage'))

/** 路由切换时的滚动行为：默认回到顶部，带锚点时滚动到目标区块 */
function ScrollManager() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash])

  return null
}

/** 懒加载过渡占位：轻量骨架，避免路由切换时出现空白跳动 */
function PageFallback() {
  return (
    <div
      className="space-y-4"
      role="status"
      aria-live="polite"
      aria-label="页面加载中"
    >
      <div className="h-6 w-40 animate-pulse rounded-lg bg-slate-100" />
      <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
      </div>
      <span className="sr-only">页面加载中…</span>
    </div>
  )
}

/** 用 Suspense 包裹懒加载页面：侧边栏与顶栏保持可见，仅内容区显示骨架 */
function withFallback(node: ReactNode) {
  return <Suspense fallback={<PageFallback />}>{node}</Suspense>
}

/**
 * 路由表：
 * - 公共布局：首页、404
 * - 工作台布局：概览 + 六大核心模块（页面组件全部懒加载）
 */
export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/app" element={<AppLayout />}>
          <Route index element={withFallback(<AppOverviewPage />)} />
          {/* 模块 2.1：智能竞赛推荐 */}
          <Route path="recommend" element={withFallback(<RecommendPage />)} />
          {/* 模块 2.2：AI 竞赛规划 + 竞赛日历 */}
          <Route path="planning" element={withFallback(<PlanningPage />)} />
          <Route path="calendar" element={withFallback(<CalendarPage />)} />
          {/* 模块 2.3：AI 备赛助手（多智能体协作工作台） */}
          <Route path="assistant" element={withFallback(<AssistantPage />)} />
          {/* 模块 2.4：个人竞赛档案 + 竞赛项目管理 */}
          <Route path="profile" element={withFallback(<ProfilePage />)} />
          <Route path="projects" element={withFallback(<ProjectsPage />)} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
