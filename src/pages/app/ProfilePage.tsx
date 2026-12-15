import {
  Download,
  FolderKanban,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArchiveImportDialog } from '@/components/profile/ArchiveImportDialog'
import { ProfileCharts } from '@/components/profile/ProfileCharts'
import { RecordEditorDialog } from '@/components/profile/RecordEditorDialog'
import { RecordList } from '@/components/profile/RecordList'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SAMPLE_PROFILE_NOTE } from '@/data/sampleProfile'
import { useProfile, type RecordDraft } from '@/hooks/useProfile'
import { getTodayISO } from '@/lib/date'
import {
  buildProfileMarkdown,
  computeProfileStats,
  downloadTextFile,
  RECORD_STATUS_LABELS,
  RECORD_STATUS_OPTIONS,
  sortRecords,
} from '@/lib/profile'
import type { ProfileRecord, RecordStatus } from '@/types'

/**
 * 模块 2.4：个人竞赛档案。
 * 成长概览 + 轻量化可视化 + 参赛记录管理（时间线 / 卡片），
 * 支持从备赛计划与项目管理一键归档导入、加载脱敏虚构示例、导出 Markdown。
 */
export default function ProfilePage() {
  const {
    records,
    plans,
    planItems,
    projects,
    profile,
    addRecord,
    updateRecord,
    deleteRecord,
    clearRecords,
    importRecords,
    loadSampleRecords,
  } = useProfile()

  const [today] = useState(() => getTodayISO())
  const [view, setView] = useState<'timeline' | 'cards'>('timeline')
  const [statusFilter, setStatusFilter] = useState<'all' | RecordStatus>('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ProfileRecord | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const stats = useMemo(
    () => computeProfileStats(records, plans, profile),
    [records, plans, profile],
  )
  const sorted = useMemo(() => sortRecords(records), [records])
  const visible = useMemo(
    () =>
      statusFilter === 'all'
        ? sorted
        : sorted.filter((record) => record.status === statusFilter),
    [sorted, statusFilter],
  )
  const existingKeys = useMemo(
    () =>
      records
        .map((record) => record.sourceKey)
        .filter((key): key is string => Boolean(key)),
    [records],
  )
  const hasSample = records.some((record) => record.isSample)

  const handleSave = (draft: RecordDraft, recordId?: string) => {
    if (recordId) {
      updateRecord(recordId, draft)
      setMessage('已保存参赛记录修改。')
    } else {
      addRecord(draft)
      setMessage('已新增一条参赛记录。')
    }
  }

  const handleLoadSample = () => {
    const result = loadSampleRecords()
    setMessage(
      result.added > 0
        ? `已加载 ${result.added} 条脱敏虚构示例参赛记录（林小智，虚构人物）。`
        : '脱敏虚构示例记录已存在，未重复加载。',
    )
  }

  const handleExport = () => {
    const content = buildProfileMarkdown(records, stats, today)
    downloadTextFile(`个人竞赛成长档案-${today}.md`, content)
    setMessage('已生成 Markdown 文件并触发浏览器下载。')
  }

  const statCards = [
    {
      label: '累计参赛记录',
      value: String(stats.total),
      hint: `备赛中 ${stats.preparing} · 已提交 ${stats.submitted}`,
    },
    {
      label: '已结项 / 已完成',
      value: String(stats.finished),
      hint:
        stats.total === 0
          ? '暂无记录'
          : `占全部记录 ${Math.round((stats.finished / stats.total) * 100)}%`,
    },
    {
      label: '规划已完成任务',
      value: String(stats.planDoneTasks),
      hint:
        stats.planTotalTasks === 0
          ? '尚未生成备赛规划'
          : `共 ${stats.planTotalTasks} 项，来自 AI 竞赛规划`,
    },
    {
      label: '沉淀能力标签',
      value: String(stats.tagCount),
      hint: '来自参赛记录与学生画像',
    },
  ]

  return (
    <div className="space-y-6">
      {/* 页面说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">个人竞赛档案</h2>
          <Badge variant="default">成长档案</Badge>
          <Badge variant="neutral">本机保存</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          记录每一次参赛的项目、角色、阶段成果与复盘，形成可展示的个人能力成长档案。
          参赛时间、成果与结果备注均由你本人填写，
          <span className="font-medium text-slate-900">
            平台不录入、不推测主办方官方时间与获奖结果
          </span>
          。数据保存在本机浏览器，第三阶段迁移到后端数据库。
        </p>
      </section>

      {message && (
        <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs leading-relaxed text-brand-800">
          {message}
        </p>
      )}

      {hasSample && (
        <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-800">
          {SAMPLE_PROFILE_NOTE}
        </p>
      )}

      {/* 成长概览 */}
      <section>
        <h3 className="text-sm font-semibold text-slate-900">成长概览</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <dt className="text-xs text-slate-500">{item.label}</dt>
              <dd className="mt-1 text-2xl font-bold text-slate-900">
                {item.value}
              </dd>
              <p className="mt-1 text-[11px] text-slate-400">{item.hint}</p>
            </div>
          ))}
        </dl>
      </section>

      {/* 可视化 */}
      <ProfileCharts records={records} profile={profile} />

      {/* 操作区 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">
              竞赛成长档案管理
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              支持从 84 项竞赛目录快速选择赛事；也可从备赛计划或项目管理一键归档导入。
            </p>
          </div>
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
              新增参赛记录
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              <ListChecks className="h-4 w-4" />
              从计划 / 项目归档导入
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadSample}
            >
              <Sparkles className="h-4 w-4" />
              一键加载脱敏虚构示例档案
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={records.length === 0}
              onClick={handleExport}
            >
              <Download className="h-4 w-4" />
              导出个人成长档案（Markdown）
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">视图</span>
            <button
              type="button"
              onClick={() => setView('timeline')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                view === 'timeline'
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              时间线
            </button>
            <button
              type="button"
              onClick={() => setView('cards')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                view === 'cards'
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              卡片列表
            </button>

            <span className="ml-2 text-xs text-slate-500">状态</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | RecordStatus)
              }
              aria-label="按状态筛选"
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
            >
              <option value="all">全部（{records.length}）</option>
              {RECORD_STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {RECORD_STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {confirmClear ? (
              <>
                <span className="text-xs text-rose-600">
                  确认清空全部记录？
                </span>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    clearRecords()
                    setConfirmClear(false)
                    setMessage('已清空本机保存的全部参赛记录。')
                  }}
                >
                  确认清空
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmClear(false)}
                >
                  取消
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={records.length === 0}
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空档案
              </Button>
            )}
          </div>
        </div>

        {/* 记录列表 */}
        <div className="mt-5">
          {records.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
              <span className="bg-brand-gradient mx-auto grid h-12 w-12 place-items-center rounded-xl text-white">
                <FolderKanban className="h-6 w-6" />
              </span>
              <h4 className="mt-4 text-base font-semibold text-slate-900">
                还没有参赛记录
              </h4>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                可以直接新增一条记录，从备赛计划或项目管理一键归档导入，
                或加载脱敏虚构示例档案查看页面效果。
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    setEditing(null)
                    setEditorOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  新增参赛记录
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setImportOpen(true)}
                >
                  从计划 / 项目归档导入
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleLoadSample}
                >
                  <Sparkles className="h-4 w-4" />
                  加载脱敏虚构示例档案
                </Button>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                还没有备赛计划？可前往{' '}
                <Link
                  to="/app/recommend"
                  className="font-semibold text-brand-600 hover:text-brand-700"
                >
                  智能竞赛推荐
                </Link>{' '}
                挑选赛事，或到{' '}
                <Link
                  to="/app/projects"
                  className="font-semibold text-brand-600 hover:text-brand-700"
                >
                  竞赛项目管理
                </Link>{' '}
                创建项目。
              </p>
            </div>
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              当前状态筛选下没有记录。
            </p>
          ) : (
            <RecordList
              records={visible}
              view={view}
              onEdit={(record) => {
                setEditing(record)
                setEditorOpen(true)
              }}
              onDelete={(recordId) => {
                deleteRecord(recordId)
                setMessage('已删除一条参赛记录。')
              }}
            />
          )}
        </div>
      </section>

      {editorOpen && (
        <RecordEditorDialog
          key={editing?.id ?? 'new-record'}
          open={editorOpen}
          onOpenChange={setEditorOpen}
          record={editing}
          today={today}
          onSave={handleSave}
        />
      )}

      {importOpen && (
        <ArchiveImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          planItems={planItems}
          plans={plans}
          projects={projects}
          existingKeys={existingKeys}
          today={today}
          onImport={importRecords}
        />
      )}
    </div>
  )
}
