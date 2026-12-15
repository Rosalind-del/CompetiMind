import { Search } from 'lucide-react'
import { useState } from 'react'
import { CompetitionPickerDialog } from '@/components/planning/CompetitionPickerDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getCompetitionById } from '@/data/competitions'
import type { ProjectDraft } from '@/hooks/useProjects'
import { PROJECT_PHASES } from '@/lib/projects'
import type { CompetitionProject, PlanItem, ProjectPhase } from '@/types'

interface ProjectEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 传入项目为编辑模式，null 为新建 */
  project: CompetitionProject | null
  /** 我的备赛计划（用于快速导入竞赛） */
  planItems: PlanItem[]
  onSave: (
    draft: ProjectDraft,
    projectId: string | undefined,
    options: { withDefaultDocs: boolean },
  ) => void
}

/** 新建 / 编辑竞赛项目 */
export function ProjectEditorDialog({
  open,
  onOpenChange,
  project,
  planItems,
  onSave,
}: ProjectEditorDialogProps) {
  const [name, setName] = useState(project?.name ?? '')
  const [competitionId, setCompetitionId] = useState<string | null>(
    project?.competitionId ?? null,
  )
  const [competitionName, setCompetitionName] = useState(
    project?.competitionName ?? '',
  )
  const [summary, setSummary] = useState(project?.summary ?? '')
  const [phase, setPhase] = useState<ProjectPhase>(project?.phase ?? 'kickoff')
  const [withDefaultDocs, setWithDefaultDocs] = useState(!project)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const planCompetitions = planItems
    .map((item) => getCompetitionById(item.competitionId))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))

  const applyCompetition = (id: string) => {
    const competition = getCompetitionById(id)
    setCompetitionId(id)
    setCompetitionName(competition?.name ?? '')
    setError(null)
  }

  const handleSubmit = () => {
    if (name.trim() === '') {
      setError('请填写项目名称')
      return
    }
    onSave(
      {
        name: name.trim(),
        competitionId,
        competitionName: competitionName.trim(),
        summary: summary.trim(),
        phase,
      },
      project?.id,
      { withDefaultDocs: project ? false : withDefaultDocs },
    )
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>{project ? '编辑项目' : '新建竞赛项目'}</DialogTitle>
            <DialogDescription>
              可关联 84 项竞赛目录中的赛事，也可直接从「我的备赛计划」导入；未关联竞赛时项目仍可正常使用。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto px-6 pt-4 pb-6">
            <div>
              <label
                htmlFor="project-name"
                className="block text-xs font-medium text-slate-700"
              >
                项目名称
              </label>
              <input
                id="project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：校园二手书循环小程序"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            {/* 关联竞赛 */}
            <div>
              <span className="block text-xs font-medium text-slate-700">
                关联竞赛
              </span>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPickerOpen(true)}
                >
                  <Search className="h-3.5 w-3.5" />
                  从 84 项目录选择
                </Button>
                {competitionId && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompetitionId(null)
                      setCompetitionName('')
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-700"
                  >
                    取消关联
                  </button>
                )}
              </div>

              {planCompetitions.length > 0 && (
                <div className="mt-2">
                  <p className="text-[11px] text-slate-500">
                    从「我的备赛计划」导入：
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {planCompetitions.map((competition) => (
                      <button
                        key={competition.id}
                        type="button"
                        onClick={() => {
                          applyCompetition(competition.id)
                          if (name.trim() === '') {
                            setName(`${competition.name} 参赛项目`)
                          }
                        }}
                        className={`rounded-md border px-2 py-1 text-xs transition-colors ${
                          competitionId === competition.id
                            ? 'border-brand-300 bg-brand-50 text-brand-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200'
                        }`}
                      >
                        {competition.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {competitionName && (
                <p className="mt-2 text-xs text-slate-600">
                  已关联：<span className="font-medium">{competitionName}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="project-phase"
                className="block text-xs font-medium text-slate-700"
              >
                当前阶段
              </label>
              <select
                id="project-phase"
                value={phase}
                onChange={(e) => setPhase(e.target.value as ProjectPhase)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
              >
                {PROJECT_PHASES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}（{item.hint}）
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="project-summary"
                className="block text-xs font-medium text-slate-700"
              >
                项目简介
              </label>
              <textarea
                id="project-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="一句话说明项目要解决的问题与当前进展"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            {!project && (
              <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={withDefaultDocs}
                  onChange={(e) => setWithDefaultDocs(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600"
                />
                <span>
                  同时生成默认材料清单（需求说明 / 技术方案 / 作品说明书 / 演示地址 / 协作记录）
                  <Badge variant="outline" className="ml-1">
                    可按团队习惯调整
                  </Badge>
                </span>
              </label>
            )}

            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button type="button" onClick={handleSubmit}>
                {project ? '保存修改' : '创建项目'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CompetitionPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedId={competitionId}
        onSelect={applyCompetition}
      />
    </>
  )
}
