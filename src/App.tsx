import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import AppOverviewPage from '@/pages/app/AppOverviewPage'
import AssistantPage from '@/pages/app/AssistantPage'
import CalendarPage from '@/pages/app/CalendarPage'
import PlanningPage from '@/pages/app/PlanningPage'
import ProfilePage from '@/pages/app/ProfilePage'
import ProjectsPage from '@/pages/app/ProjectsPage'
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
 * - 工作台布局：概览 + 六大核心模块（第二阶段已全部实现）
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
          {/* 模块 2.1：智能竞赛推荐 */}
          <Route path="recommend" element={<RecommendPage />} />
          {/* 模块 2.2：AI 竞赛规划 + 竞赛日历 */}
          <Route path="planning" element={<PlanningPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          {/* 模块 2.3：AI 备赛助手（多智能体协作工作台） */}
          <Route path="assistant" element={<AssistantPage />} />
          {/* 模块 2.4：个人竞赛档案 + 竞赛项目管理 */}
          <Route path="profile" element={<ProfilePage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
