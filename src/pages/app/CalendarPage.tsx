import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MonthGrid } from '@/components/calendar/MonthGrid'
import { NodeEditorDialog } from '@/components/calendar/NodeEditorDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePlanning } from '@/hooks/usePlanning'
import { cn } from '@/lib/cn'
import {
  buildICS,
  downloadICS,
  NODE_SOURCE_LABELS,
  NODE_TYPE_LABELS,
  NODE_TYPE_OPTIONS,
  NODE_TYPE_STYLES,
  sortNodes,
} from '@/lib/calendar'
import {
  describeDistance,
  formatFullDate,
  formatMonthDay,
  getMonth,
  getTodayISO,
  getYear,
  weekdayLabel,
} from '@/lib/date'
import type { CalendarNode, CalendarNodeType } from '@/types'

/**
 * 模块 2.2：竞赛日历。
 * 月历视图 + 近期节点清单双视图联动；节点来自规划同步、用户自定义或脱敏示例，
 * 平台不录入、不推测任何主办方官方时间。
 */
export default function CalendarPage() {
  const { nodes, addNode, updateNode, deleteNode, toggleNodeDone } =
    usePlanning()

  const [today] = useState(() => getTodayISO())
  const [cursor, setCursor] = useState(() => ({
    year: getYear(today),
    month: getMonth(today),
  }))
  const [selectedDate, setSelectedDate] = useState(today)
  const [competitionFilter, setCompetitionFilter] = useState('全部')
  const [typeFilter, setTypeFilter] = useState<CalendarNodeType | '全部'>('全部')
  const [hideDone, setHideDone] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingNode, setEditingNode] = useState<CalendarNode | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const competitionNames = useMemo(
    () => Array.from(new Set(nodes.map((node) => node.competitionName))).sort(),
    [nodes],
  )

  const filtered = useMemo(() => {
    return sortNodes(
      nodes.filter((node) => {
        if (competitionFilter !== '全部' && node.competitionName !== competitionFilter)
          return false
        if (typeFilter !== '全部' && node.type !== typeFilter) return false
        if (hideDone && node.done) return false
        return true
      }),
    )
  }, [nodes, competitionFilter, typeFilter, hideDone])

  const selectedNodes = useMemo(
    () => filtered.filter((node) => node.date === selectedDate),
    [filtered, selectedDate],
  )

  const upcoming = useMemo(
    () => filtered.filter((node) => node.date >= today),
    [filtered, today],
  )

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const date = new Date(prev.year, prev.month - 1 + delta, 1)
      return { year: date.getFullYear(), month: date.getMonth() + 1 }
    })
  }

  const backToToday = () => {
    setCursor({ year: getYear(today), month: getMonth(today) })
    setSelectedDate(today)
  }

  const handleExport = () => {
    if (filtered.length === 0) {
      setMessage('当前筛选条件下没有节点可导出。')
      return
    }
    const content = buildICS(filtered, new Date())
    downloadICS(`competimind-calendar-${today}.ics`, content)
    setMessage(`已导出 ${filtered.length} 条节点到 .ics 文件，可导入到系统日历。`)
  }

  const openCreate = () => {
    setEditingNode(null)
    setEditorOpen(true)
  }

  const openEdit = (node: CalendarNode) => {
    setEditingNode(node)
    setEditorOpen(true)
  }

  const handleSave = (draft: Omit<CalendarNode, 'id'>, nodeId?: string) => {
    if (nodeId) {
      updateNode(nodeId, draft)
      setMessage('已更新自定义节点。')
    } else {
      addNode(draft)
      setMessage('已添加自定义节点。')
    }
  }

  return (
    <div className="space-y-6">
      {/* 页面说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">竞赛日历</h2>
              <Badge variant="default">节点 {nodes.length} 条</Badge>
              <Badge variant="neutral">近期 {upcoming.length} 条</Badge>
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              月历视图与近期节点清单联动。节点来自「AI 竞赛规划」同步、用户自定义或脱敏示例，
              <span className="font-medium text-slate-900">
                所有日期均为用户自定义或规划建议日期，平台不录入、不推测主办方官方报名或比赛时间
              </span>
              。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              导出 .ics 日历文件
            </Button>
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              新增节点
            </Button>
          </div>
        </div>
      </section>

      {message && (
        <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs leading-relaxed text-brand-800">
          {message}
        </p>
      )}

      {/* 筛选 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="calendar-competition"
              className="block text-xs font-medium text-slate-600"
            >
              按竞赛名称筛选
            </label>
            <select
              id="calendar-competition"
              value={competitionFilter}
              onChange={(e) => setCompetitionFilter(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
            >
              <option value="全部">全部竞赛</option>
              {competitionNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="calendar-type"
              className="block text-xs font-medium text-slate-600"
            >
              按节点类型筛选
            </label>
            <select
              id="calendar-type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as CalendarNodeType | '全部')
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
            >
              <option value="全部">全部类型</option>
              {NODE_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {NODE_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={hideDone}
                onChange={(e) => setHideDone(e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              隐藏已完成节点
            </label>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          当前筛选共 <span className="font-semibold text-slate-900">{filtered.length}</span> 条节点
          {nodes.length === 0 && (
            <>
              。还没有节点？可前往{' '}
              <Link
                to="/app/planning"
                className="font-semibold text-brand-600 hover:text-brand-700"
              >
                AI 竞赛规划
              </Link>{' '}
              一键同步，或点击右上角新增自定义节点。
            </>
          )}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 月历 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <CalendarIcon className="h-4 w-4 text-brand-600" />
              {cursor.year} 年 {cursor.month} 月
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="上个月"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <Button type="button" variant="outline" size="sm" onClick={backToToday}>
                回到今天
              </Button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="下个月"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4">
            <MonthGrid
              year={cursor.year}
              month={cursor.month}
              nodes={filtered}
              selectedDate={selectedDate}
              today={today}
              onSelect={setSelectedDate}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            {NODE_TYPE_OPTIONS.map((type) => (
              <span key={type} className="inline-flex items-center gap-1">
                <span
                  className={cn(
                    'inline-block h-2.5 w-2.5 rounded-sm border',
                    NODE_TYPE_STYLES[type],
                  )}
                />
                {NODE_TYPE_LABELS[type]}
              </span>
            ))}
          </div>
        </section>

        {/* 右侧：选中日期详情 + 近期节点清单 */}
        <div className="space-y-4 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              {formatFullDate(selectedDate)} · {weekdayLabel(selectedDate)}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {describeDistance(today, selectedDate)}
            </p>

            {selectedNodes.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                当天没有节点，可点击「新增节点」添加自定义提醒。
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {selectedNodes.map((node) => (
                  <NodeRow
                    key={node.id}
                    node={node}
                    today={today}
                    showDate={false}
                    onToggle={() => toggleNodeDone(node.id)}
                    onEdit={() => openEdit(node)}
                    onDelete={() => deleteNode(node.id)}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">近期节点清单</h3>
              <Badge variant="neutral">{upcoming.length} 条</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              按时间排序，勾选即可标记完成；与规划页任务状态双向同步。
            </p>

            {upcoming.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                暂无近期节点。
              </p>
            ) : (
              <ul className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {upcoming.map((node) => (
                  <NodeRow
                    key={node.id}
                    node={node}
                    today={today}
                    showDate
                    onToggle={() => toggleNodeDone(node.id)}
                    onEdit={() => openEdit(node)}
                    onDelete={() => deleteNode(node.id)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <NodeEditorDialog
        key={editingNode?.id ?? 'new-node'}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        node={editingNode}
        defaultDate={selectedDate}
        today={today}
        competitionNames={competitionNames}
        onSave={handleSave}
      />
    </div>
  )
}

interface NodeRowProps {
  node: CalendarNode
  today: string
  showDate: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

function NodeRow({
  node,
  today,
  showDate,
  onToggle,
  onEdit,
  onDelete,
}: NodeRowProps) {
  const isCustom = node.source === 'user'
  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={node.done}
          onChange={onToggle}
          aria-label={`标记完成：${node.title}`}
          className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-sm font-medium',
              node.done ? 'text-slate-400 line-through' : 'text-slate-900',
            )}
          >
            {node.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {node.competitionName}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                NODE_TYPE_STYLES[node.type],
              )}
            >
              {NODE_TYPE_LABELS[node.type]}
            </span>
            <Badge variant="outline">{NODE_SOURCE_LABELS[node.source]}</Badge>
            {showDate && (
              <span className="text-[11px] text-slate-500">
                {formatMonthDay(node.date)} · {describeDistance(today, node.date)}
              </span>
            )}
          </div>
          {node.note && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              备注：{node.note}
            </p>
          )}
          {node.linkedTaskId && (
            <p className="mt-1 text-[11px] text-slate-400">
              关联规划任务，状态与规划页双向同步
            </p>
          )}
        </div>
        {isCustom && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label={`编辑节点 ${node.title}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
              aria-label={`删除节点 ${node.title}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
