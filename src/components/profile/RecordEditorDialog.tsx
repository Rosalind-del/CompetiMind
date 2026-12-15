import { Plus, Search, X } from 'lucide-react'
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
import { SKILLS } from '@/data/options'
import type { RecordDraft } from '@/hooks/useProfile'
import { cn } from '@/lib/cn'
import {
  OTHER_CATEGORY,
  RECORD_STATUS_LABELS,
  RECORD_STATUS_OPTIONS,
  ROLE_SUGGESTIONS,
} from '@/lib/profile'
import type {
  ProfileRecord,
  RecordCategory,
  RecordStatus,
} from '@/types'

interface RecordEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 传入记录为编辑模式，null 为新增 */
  record: ProfileRecord | null
  today: string
  onSave: (draft: RecordDraft, recordId?: string) => void
}

/** 新增 / 编辑个人参赛记录 */
export function RecordEditorDialog({
  open,
  onOpenChange,
  record,
  today,
  onSave,
}: RecordEditorDialogProps) {
  const [competitionId, setCompetitionId] = useState<string | null>(
    record?.competitionId ?? null,
  )
  const [competitionName, setCompetitionName] = useState(
    record?.competitionName ?? '',
  )
  const [category, setCategory] = useState<RecordCategory>(
    record?.category ?? OTHER_CATEGORY,
  )
  const [projectName, setProjectName] = useState(record?.projectName ?? '')
  const [role, setRole] = useState(record?.role ?? '')
  const [status, setStatus] = useState<RecordStatus>(
    record?.status ?? 'preparing',
  )
  const [date, setDate] = useState(record?.date ?? today)
  const [responsibility, setResponsibility] = useState(
    record?.responsibility ?? '',
  )
  const [abilityTags, setAbilityTags] = useState<string[]>(
    record?.abilityTags ?? [],
  )
  const [customTag, setCustomTag] = useState('')
  const [stageResult, setStageResult] = useState(record?.stageResult ?? '')
  const [reflection, setReflection] = useState(record?.reflection ?? '')
  const [resultNote, setResultNote] = useState(record?.resultNote ?? '')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedCompetition = competitionId
    ? getCompetitionById(competitionId)
    : undefined

  const toggleTag = (tag: string) => {
    setAbilityTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    )
  }

  const addCustomTag = () => {
    const tag = customTag.trim()
    if (tag === '') return
    if (!abilityTags.includes(tag)) setAbilityTags((prev) => [...prev, tag])
    setCustomTag('')
  }

  const handleSubmit = () => {
    if (competitionName.trim() === '') {
      setError('请选择目录竞赛或填写竞赛名称')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('请选择参赛时间')
      return
    }

    onSave(
      {
        competitionId,
        competitionName: competitionName.trim(),
        category,
        projectName: projectName.trim(),
        role: role.trim(),
        status,
        date,
        responsibility: responsibility.trim(),
        abilityTags,
        stageResult: stageResult.trim(),
        reflection: reflection.trim(),
        resultNote: resultNote.trim() === '' ? undefined : resultNote.trim(),
        source: record?.source ?? 'manual',
        sourceKey: record?.sourceKey,
        isSample: record?.isSample ?? false,
      },
      record?.id,
    )
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>
              {record ? '编辑参赛记录' : '新增参赛记录'}
            </DialogTitle>
            <DialogDescription>
              参赛时间、成果与结果备注均由你自行填写；平台不录入、不推测主办方官方时间与获奖结果。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto px-6 pt-4 pb-6">
            {/* 竞赛 */}
            <div>
              <span className="block text-xs font-medium text-slate-700">
                竞赛
              </span>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPickerOpen(true)}
                >
                  <Search className="h-3.5 w-3.5" />
                  从 84 项目录快速选择
                </Button>
                {selectedCompetition && (
                  <Badge variant="default">
                    {selectedCompetition.category} · 目录 #
                    {selectedCompetition.catalogIndex}
                  </Badge>
                )}
                {competitionId && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompetitionId(null)
                      setCategory(OTHER_CATEGORY)
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-700"
                  >
                    改为自定义赛事
                  </button>
                )}
              </div>
              <input
                type="text"
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
                placeholder="竞赛名称（可从目录选择，也可自行填写）"
                aria-label="竞赛名称"
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="record-project"
                  className="block text-xs font-medium text-slate-700"
                >
                  项目名称
                </label>
                <input
                  id="record-project"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="如：校园共享单车调度优化模型"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
                />
              </div>

              <div>
                <label
                  htmlFor="record-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  担任角色
                </label>
                <input
                  id="record-role"
                  list="record-role-options"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="如：队长 / 队员 / 独立完成"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
                />
                <datalist id="record-role-options">
                  {ROLE_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="record-status"
                  className="block text-xs font-medium text-slate-700"
                >
                  状态
                </label>
                <select
                  id="record-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RecordStatus)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
                >
                  {RECORD_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {RECORD_STATUS_LABELS[option]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="record-date"
                  className="block text-xs font-medium text-slate-700"
                >
                  参赛时间（本人填写，非官方时间）
                </label>
                <input
                  id="record-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="record-responsibility"
                className="block text-xs font-medium text-slate-700"
              >
                个人负责内容
              </label>
              <textarea
                id="record-responsibility"
                rows={2}
                value={responsibility}
                onChange={(e) => setResponsibility(e.target.value)}
                placeholder="如：负责模型建立与求解代码编写，参与论文第三、四节撰写"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            {/* 能力标签 */}
            <div>
              <span className="block text-xs font-medium text-slate-700">
                能力标签
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SKILLS.map((skill) => {
                  const active = abilityTags.includes(skill)
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleTag(skill)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-xs transition-colors',
                        active
                          ? 'border-brand-300 bg-brand-50 text-brand-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200',
                      )}
                    >
                      {skill}
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={customTag}
                  onChange={(e) => setCustomTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addCustomTag()
                    }
                  }}
                  placeholder="自定义标签，回车添加"
                  aria-label="自定义能力标签"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addCustomTag}
                >
                  <Plus className="h-3.5 w-3.5" />
                  添加
                </Button>
              </div>
              {abilityTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {abilityTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => toggleTag(tag)}
                        aria-label={`移除标签 ${tag}`}
                        className="text-brand-500 hover:text-brand-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="record-result"
                className="block text-xs font-medium text-slate-700"
              >
                阶段成果
              </label>
              <textarea
                id="record-result"
                rows={2}
                value={stageResult}
                onChange={(e) => setStageResult(e.target.value)}
                placeholder="如：完成论文 1 篇、求解代码 1 套"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            <div>
              <label
                htmlFor="record-reflection"
                className="block text-xs font-medium text-slate-700"
              >
                复盘总结
              </label>
              <textarea
                id="record-reflection"
                rows={3}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="如：选题阶段耗时过长，下次先确定问题边界与评价指标"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

            <div>
              <label
                htmlFor="record-note"
                className="block text-xs font-medium text-slate-700"
              >
                结果备注（选填）
              </label>
              <input
                id="record-note"
                type="text"
                value={resultNote}
                onChange={(e) => setResultNote(e.target.value)}
                placeholder="如：官方公示链接、个人备注；请勿填写他人真实信息"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
              />
            </div>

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
                {record ? '保存修改' : '添加记录'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CompetitionPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedId={competitionId}
        onSelect={(id) => {
          const competition = getCompetitionById(id)
          setCompetitionId(id)
          setCompetitionName(competition?.name ?? '')
          setCategory(competition?.category ?? OTHER_CATEGORY)
          setError(null)
        }}
      />
    </>
  )
}
