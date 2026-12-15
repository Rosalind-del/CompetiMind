import { CompetitionExplorer } from '@/components/home/CompetitionExplorer'
import { DataSourceSection } from '@/components/home/DataSourceSection'
import { FaqSection } from '@/components/home/FaqSection'
import { HeroSection } from '@/components/home/HeroSection'
import { ModuleTabs } from '@/components/home/ModuleTabs'
import { CtaSection, RoadmapSection } from '@/components/home/RoadmapSection'
import { WorkflowSection } from '@/components/home/WorkflowSection'

/** 首页：品牌主张 + 六大模块 + 竞赛目录 + 流程 + 数据来源 + 路线图 + FAQ */
export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ModuleTabs />
      <CompetitionExplorer />
      <WorkflowSection />
      <DataSourceSection />
      <RoadmapSection />
      <FaqSection />
      <CtaSection />
    </>
  )
}
