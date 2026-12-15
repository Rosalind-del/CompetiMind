import {
  FileText,
  Flag,
  FolderKanban,
  ListChecks,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DocsPanel } from '@/components/projects/DocsPanel'
import { MembersPanel } from '@/components/projects/MembersPanel'
import { MilestonesPanel } from '@/components/projects/MilestonesPanel'
import { ProjectEditorDialog } from '@/components/projects/ProjectEditorDialog'
import { TaskBoardPanel } from '@/components/projects/TaskBoardPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SAMPLE_PROJECT_NOTE } from '@/data/sampleProjects'
import { useProjects, type ProjectDraft } from '@/hooks/useProjects'
import { cn } from '@/lib/cn'
import { getTodayISO } from '@/lib/date'
import {
  DEFAULT_DOC_TEMPLATES,
  PROJECT_PHASE_LABELS,
  PROJECT_PHASES,
} from '@/lib/projects'
import type { CompetitionProject, ProjectPhase } from '@/types'

type TabKey = 'members' | 'tasks' | 'docs' | 'milestones'

const TABS: { key: TabKey; label: string; icon: typeof Users }[] = [
  { key: 'members', label: '成员与分工', icon: Users },
  { key: 'tasks', label: '项目任务看板', icon: ListChecks },
  { key: 'docs', label: '文档与材料清单', icon: FileText },
  { key: 'milestones', label: '阶段成果与归档', icon: Flag },
]

/**
 * 模块 2.4：竞赛项目管理。
 * 多项目切换 + 单项目协作空间（成员与分工 / 任务看板 / 文档材料 / 阶段成果与归档）。
 */
export default function ProjectsPage() {
  const {
    projects,
    activeProject,
    plans,
    planItems,
    selectProject,
    createProject,
    updateProject,
    deleteProject,
    addMember,
    updateMember,
    removeMember,
    addTask,
    updateTask,
    deleteTask,
    syncTasksFromPlan,
    addDoc,
    updateDoc,
    removeDoc,
    addMilestone,
    updateMilestone,
    removeMilestone,
    archiveToProfile,
    loadSampleProjects,
    isArchived,
  } = useProjects()

  const [today] = useState(() => getTodayISO())
  const [tab, setTab] = useState<TabKey>('members')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<CompetitionProject | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const handleSave = (
    draft: ProjectDraft,
    projectId: string | undefined,
    options: { withDefaultDocs: boolean },
  ) => {
    if (projectId) {
      updateProject(projectId, draft)
      setMessage(`已保存项目「${draft.name}」的修改。`)
      return
    }

    const id = createProject(draft)
    if (options.withDefaultDocs) {
      for (const template of DEFAULT_DOC_TEMPLATES) {
        addDoc(id, {
          kind: template.kind,
          title: template.title,
          status: 'todo',
          link: '',
          note: '',
        })
      }
    }
    setMessage(
      `已创建项目「${draft.name}」${
        options.withDefaultDocs ? '，并生成默认材料清单' : ''
      }。`,
    )
  }

  const handleLoadSample = () => {
    const added = loadSampleProjects()
    setMessage(
      added > 0
        ? `已加载 ${added} 个脱敏虚构示例项目（成员均为虚构代称）。`
        : '脱敏虚构示例项目已存在，未重复加载。',
    )
  }

  return (
    <div className="space-y-6">
      {/* 页面说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">竞赛项目管理</h2>
          <Badge variant="default">协作空间</Badge>
          <Badge variant="neutral">本机保存</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          为每个竞赛创建项目空间，管理成员与分工、任务看板、文档材料与阶段成果；
          阶段成果可一键归档到个人竞赛档案。成员一律使用代称，
          <span className="font-medium text-slate-900">
            请勿填写真实师生信息
          </span>
          。数据保存在本机浏览器，第三阶段迁移到后端数据库。
        </p>
      </section>

      {message && (
        <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs leading-relaxed text-brand-800">
          {message}
        </p>
      )}

      {projects.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <span className="bg-brand-gradient mx-auto grid h-12 w-12 place-items-center rounded-xl text-white">
            <FolderKanban className="h-6 w-6" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            还没有竞赛项目
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            可以新建一个竞赛项目（关联 84 项目录赛事或从「我的备赛计划」导入），
            也可以先加载脱敏虚构示例项目查看协作空间的效果。
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                setEditing(null)
                setEditorOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              新建竞赛项目
            </Button>
            <Button type="button" variant="secondary" onClick={handleLoadSample}>
              <Sparkles className="h-4 w-4" />
              一键加载脱敏虚构示例项目
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link to="/app/planning">前往 AI 竞赛规划</Link>
            </Button>
          </div>
          <p className="mx-auto mt-5 max-w-2xl text-[11px] leading-relaxed text-slate-400">
            {SAMPLE_PROJECT_NOTE}
          </p>
        </section>
      ) : (
        <>
          {/* 项目切换 */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">
                我的项目（{projects.length}）
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditing(null)
                    setEditorOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  新建项目
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLoadSample}
                >
                  <Sparkles className="h-4 w-4" />
                  加载脱敏虚构示例项目
                </Button>
              </div>
            </div>

            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const active = project.id === activeProject?.id
                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => {
                        selectProject(project.id)
                        setConfirmDeleteId(null)
                      }}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors',
                        active
                          ? 'border-brand-300 bg-brand-50/70'
                          : 'border-slate-200 hover:border-brand-200 hover:bg-slate-50',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-slate-900">
                          {project.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {project.competitionName || '未关联竞赛'}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <Badge variant="neutral">
                          {PROJECT_PHASE_LABELS[project.phase]}
                        </Badge>
                        {project.isSample && (
                          <Badge variant="warning">脱敏示例</Badge>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {activeProject && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              {/* 项目头部 */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {activeProject.name}
                    </h3>
                    {activeProject.isSample && (
                      <Badge variant="warning">脱敏虚构示例</Badge>
                    )}
                    {isArchived(activeProject.id) && (
                      <Badge variant="success">已归档到档案</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {activeProject.competitionName || '未关联竞赛'} · 成员{' '}
                    {activeProject.members.length} 人 · 任务{' '}
                    {activeProject.tasks.length} 项 · 材料{' '}
                    {activeProject.docs.length} 项 · 阶段成果{' '}
                    {activeProject.milestones.length} 个
                  </p>
                  {activeProject.summary && (
                    <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-600">
                      {activeProject.summary}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeProject.phase}
                    onChange={(e) =>
                      updateProject(activeProject.id, {
                        phase: e.target.value as ProjectPhase,
                      })
                    }
                    aria-label="当前阶段"
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
                  >
                    {PROJECT_PHASES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditing(activeProject)
                      setEditorOpen(true)
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    编辑项目
                  </Button>
                  {confirmDeleteId === activeProject.id ? (
                    <>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          deleteProject(activeProject.id)
                          setConfirmDeleteId(null)
                          setMessage(`已删除项目「${activeProject.name}」。`)
                        }}
                      >
                        确认删除
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        取消
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteId(activeProject.id)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除项目
                    </Button>
                  )}
                </div>
              </div>

              {activeProject.isSample && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                  {SAMPLE_PROJECT_NOTE}
                </p>
              )}

              {/* 标签页 */}
              <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
                {TABS.map((item) => {
                  const Icon = item.icon
                  const active = tab === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                        active
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-5">
                {tab === 'members' && (
                  <MembersPanel
                    key={activeProject.id}
                    project={activeProject}
                    onAdd={(member) => addMember(activeProject.id, member)}
                    onUpdate={(memberId, patch) =>
                      updateMember(activeProject.id, memberId, patch)
                    }
                    onRemove={(memberId) =>
                      removeMember(activeProject.id, memberId)
                    }
                  />
                )}

                {tab === 'tasks' && (
                  <TaskBoardPanel
                    key={activeProject.id}
                    project={activeProject}
                    plans={plans}
                    onAddTask={(task) => addTask(activeProject.id, task)}
                    onUpdateTask={(taskId, patch) =>
                      updateTask(activeProject.id, taskId, patch)
                    }
                    onDeleteTask={(taskId) =>
                      deleteTask(activeProject.id, taskId)
                    }
                    onSyncFromPlan={(competitionId) =>
                      syncTasksFromPlan(activeProject.id, competitionId)
                    }
                  />
                )}

                {tab === 'docs' && (
                  <DocsPanel
                    key={activeProject.id}
                    project={activeProject}
                    onAdd={(doc) => addDoc(activeProject.id, doc)}
                    onUpdate={(docId, patch) =>
                      updateDoc(activeProject.id, docId, patch)
                    }
                    onRemove={(docId) => removeDoc(activeProject.id, docId)}
                  />
                )}

                {tab === 'milestones' && (
                  <MilestonesPanel
                    key={activeProject.id}
                    project={activeProject}
                    today={today}
                    archived={isArchived(activeProject.id)}
                    onAdd={(milestone) =>
                      addMilestone(activeProject.id, milestone)
                    }
                    onUpdate={(milestoneId, patch) =>
                      updateMilestone(activeProject.id, milestoneId, patch)
                    }
                    onRemove={(milestoneId) =>
                      removeMilestone(activeProject.id, milestoneId)
                    }
                    onArchive={() => archiveToProfile(activeProject.id)}
                  />
                )}
              </div>
            </section>
          )}
        </>
      )}

      {editorOpen && (
        <ProjectEditorDialog
          key={editing?.id ?? 'new-project'}
          open={editorOpen}
          onOpenChange={setEditorOpen}
          project={editing}
          planItems={planItems}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
