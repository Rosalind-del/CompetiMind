import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { MODULES } from '@/data/modules'
import AppOverviewPage from '@/pages/app/AppOverviewPage'
import AssistantPage from '@/pages/app/AssistantPage'
import CalendarPage from '@/pages/app/CalendarPage'
import ModulePage from '@/pages/app/ModulePage'
import PlanningPage from '@/pages/app/PlanningPage'
import RecommendPage from '@/pages/app/RecommendPage'
import HomePage from '@/pages/HomePage'
import NotFoundPage from '@/pages/NotFoundPage'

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

/**
 * 路由表：
 * - 公共布局：首页、404
 * - 工作台布局：概览 + 六大模块骨架页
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
          <Route index element={<AppOverviewPage />} />
          {/* 模块 2.1：智能竞赛推荐已实现 */}
          <Route path="recommend" element={<RecommendPage />} />
          {/* 模块 2.2：AI 竞赛规划 + 竞赛日历已实现 */}
          <Route path="planning" element={<PlanningPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          {/* 模块 2.3：AI 备赛助手（多智能体协作工作台）已实现 */}
          <Route path="assistant" element={<AssistantPage />} />
          {MODULES.filter(
            (m) => !['recommend', 'planning', 'calendar', 'assistant'].includes(m.id),
          ).map((m) => (
            <Route
              key={m.id}
              path={m.id}
              element={<ModulePage moduleId={m.id} />}
            />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
