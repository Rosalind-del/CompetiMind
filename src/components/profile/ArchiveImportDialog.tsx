import { FolderKanban, ListChecks } from 'lucide-react'
import { useMemo, useState } from 'react'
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
import { buildRecordFromPlan, buildRecordFromProject } from '@/lib/profile'
import type {
  CompetitionPlan,
  CompetitionProject,
  PlanItem,
  ProfileRecord,
} from '@/types'

interface ArchiveImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  planItems: PlanItem[]
  plans: Record<string, CompetitionPlan>
  projects: CompetitionProject[]
  /** 档案中已存在的 sourceKey，用于标记「已归档」 */
  existingKeys: string[]
  today: string
  onImport: (records: ProfileRecord[]) => { added: number; skipped: number }
}

interface Candidate {
  key: string
  kind: 'plan' | 'project'
  id: string
  label: string
  hint: string
  imported: boolean
}

/** 从「我的备赛计划」与「竞赛项目管理」一键归档导入到个人竞赛档案 */
export function ArchiveImportDialog({
  open,
  onOpenChange,
  planItems,
  plans,
  projects,
  existingKeys,
  today,
  onImport,
}: ArchiveImportDialogProps) {
  const [selected, setSelected] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)

  const candidates = useMemo<Candidate[]>(() => {
    const list: Candidate[] = []

    for (const item of planItems) {
      const competition = getCompetitionById(item.competitionId)
      if (!competition) continue
      const plan = plans[item.competitionId]
      const total = plan?.tasks.length ?? 0
      const done = plan
        ? plan.tasks.filter((task) => task.status === 'done').length
        : 0
      const key = `plan:${competition.id}`
      list.push({
        key,
        kind: 'plan',
        id: competition.id,
        label: competition.name,
        hint:
          total === 0
            ? '尚未生成备赛规划'
            : `规划完成度 ${done}/${total}`,
        imported: existingKeys.includes(key),
      })
    }

    for (const project of projects) {
      const key = `project:${project.id}`
      list.push({
        key,
        kind: 'project',
        id: project.id,
        label: project.name,
        hint: `${project.competitionName || '未关联竞赛'} · 任务 ${
          project.tasks.length
        } 项 · 里程碑 ${project.milestones.length} 个`,
        imported: existingKeys.includes(key),
      })
    }

    return list
  }, [planItems, plans, projects, existingKeys])

  const planCandidates = candidates.filter((item) => item.kind === 'plan')
  const projectCandidates = candidates.filter((item) => item.kind === 'project')
  const pending = candidates.filter((item) => !item.imported)

  const toggle = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    )
  }

  const handleImport = () => {
    const records: ProfileRecord[] = []
    for (const key of selected) {
      const candidate = candidates.find((item) => item.key === key)
      if (!candidate || candidate.imported) continue
      if (candidate.kind === 'plan') {
        records.push(buildRecordFromPlan(candidate.id, plans[candidate.id], today))
      } else {
        const project = projects.find((item) => item.id === candidate.id)
        if (project) records.push(buildRecordFromProject(project, today))
      }
    }

    const result = onImport(records)
    setSelected([])
    setMessage(
      result.added > 0
        ? `已归档导入 ${result.added} 条记录${
            result.skipped > 0 ? `，跳过 ${result.skipped} 条已归档条目` : ''
          }。导入后可在档案中补充项目名称、角色与能力标签。`
        : '所选条目此前已归档，未重复导入。',
    )
  }

  const renderGroup = (
    title: string,
    icon: typeof ListChecks,
    items: Candidate[],
    emptyHint: string,
  ) => {
    const Icon = icon
    return (
      <div>
        <h4 className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Icon className="h-4 w-4 text-brand-600" />
          {title}
          <Badge variant="neutral">{items.length}</Badge>
        </h4>
        {items.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500">
            {emptyHint}
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {items.map((item) => (
              <li key={item.key}>
                <label
                  className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                    item.imported
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : 'cursor-pointer border-slate-200 hover:border-brand-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(item.key)}
                    disabled={item.imported}
                    onChange={() => toggle(item.key)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium text-slate-900">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {item.hint}
                    </span>
                  </span>
                  {item.imported && (
                    <span className="ml-auto shrink-0">
                      <Badge variant="success">已归档</Badge>
                    </span>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>从备赛计划 / 项目管理归档导入</DialogTitle>
          <DialogDescription>
            打通「选赛 → 规划 → 备赛 → 项目协作 → 成长档案」闭环。按来源去重，已归档的条目不会重复导入。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto px-6 pt-4 pb-6">
          {renderGroup(
            '我的备赛计划',
            ListChecks,
            planCandidates,
            '备赛计划为空。可前往智能竞赛推荐挑选竞赛，或在 AI 竞赛规划页添加。',
          )}
          {renderGroup(
            '竞赛项目管理',
            FolderKanban,
            projectCandidates,
            '还没有竞赛项目。可前往竞赛项目管理页新建项目。',
          )}

          {message && (
            <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs leading-relaxed text-brand-800">
              {message}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending.length === 0}
                onClick={() => setSelected(pending.map((item) => item.key))}
              >
                全选未归档（{pending.length}）
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={selected.length === 0}
                onClick={() => setSelected([])}
              >
                清空选择
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                关闭
              </Button>
              <Button
                type="button"
                disabled={selected.length === 0}
                onClick={handleImport}
              >
                归档导入所选（{selected.length}）
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
