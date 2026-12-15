import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MEMBER_ROLE_SUGGESTIONS } from '@/lib/projects'
import type { CompetitionProject, ProjectMember } from '@/types'

interface MembersPanelProps {
  project: CompetitionProject
  onAdd: (member: Omit<ProjectMember, 'id'>) => void
  onUpdate: (memberId: string, patch: Partial<ProjectMember>) => void
  onRemove: (memberId: string) => void
}

const EMPTY_DRAFT = { alias: '', role: '', duties: '', module: '' }

/** 成员与分工：仅记录代称与分工，不收集真实师生信息 */
export function MembersPanel({
  project,
  onAdd,
  onUpdate,
  onRemove,
}: MembersPanelProps) {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT)
  const [error, setError] = useState<string | null>(null)

  const handleAdd = () => {
    if (draft.alias.trim() === '') {
      setError('请填写成员代称')
      return
    }
    onAdd({
      alias: draft.alias.trim(),
      role: draft.role.trim(),
      duties: draft.duties.trim(),
      module: draft.module.trim(),
    })
    setDraft(EMPTY_DRAFT)
    setError(null)
  }

  const startEdit = (member: ProjectMember) => {
    setEditingId(member.id)
    setEditDraft({
      alias: member.alias,
      role: member.role,
      duties: member.duties,
      module: member.module,
    })
  }

  const saveEdit = (memberId: string) => {
    if (editDraft.alias.trim() === '') return
    onUpdate(memberId, {
      alias: editDraft.alias.trim(),
      role: editDraft.role.trim(),
      duties: editDraft.duties.trim(),
      module: editDraft.module.trim(),
    })
    setEditingId(null)
  }

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-500">
        成员一律使用代称（如「成员甲」「队长·小智」），请勿填写真实姓名、学号或联系方式。
      </p>

      {project.members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center">
          <Users className="mx-auto h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            还没有成员
          </p>
          <p className="mt-1 text-xs text-slate-500">
            在下方添加成员代称、角色、主要职责与负责模块。
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {project.members.map((member) => (
            <li
              key={member.id}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              {editingId === member.id ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editDraft.alias}
                    onChange={(e) =>
                      setEditDraft((prev) => ({ ...prev, alias: e.target.value }))
                    }
                    placeholder="成员代称"
                    aria-label="成员代称"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-500"
                  />
                  <input
                    type="text"
                    list="member-role-options"
                    value={editDraft.role}
                    onChange={(e) =>
                      setEditDraft((prev) => ({ ...prev, role: e.target.value }))
                    }
                    placeholder="角色"
                    aria-label="角色"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-500"
                  />
                  <input
                    type="text"
                    value={editDraft.duties}
                    onChange={(e) =>
                      setEditDraft((prev) => ({
                        ...prev,
                        duties: e.target.value,
                      }))
                    }
                    placeholder="主要职责"
                    aria-label="主要职责"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-500"
                  />
                  <input
                    type="text"
                    value={editDraft.module}
                    onChange={(e) =>
                      setEditDraft((prev) => ({
                        ...prev,
                        module: e.target.value,
                      }))
                    }
                    placeholder="负责模块"
                    aria-label="负责模块"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-500"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingId(null)}
                    >
                      取消
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => saveEdit(member.id)}
                    >
                      保存
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {member.alias}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {member.role && (
                          <Badge variant="default">{member.role}</Badge>
                        )}
                        {member.module && (
                          <Badge variant="outline">{member.module}</Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => startEdit(member)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        编辑
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemove(member.id)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        删除
                      </Button>
                    </div>
                  </div>
                  {member.duties && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      主要职责：{member.duties}
                    </p>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* 新增成员 */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <h4 className="text-xs font-semibold text-slate-700">添加成员</h4>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={draft.alias}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, alias: e.target.value }))
            }
            placeholder="成员代称（如：成员甲）"
            aria-label="成员代称"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            list="member-role-options"
            value={draft.role}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, role: e.target.value }))
            }
            placeholder="角色（如：技术负责人）"
            aria-label="角色"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            value={draft.duties}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, duties: e.target.value }))
            }
            placeholder="主要职责"
            aria-label="主要职责"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            value={draft.module}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, module: e.target.value }))
            }
            placeholder="负责模块"
            aria-label="负责模块"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
        </div>
        <datalist id="member-role-options">
          {MEMBER_ROLE_SUGGESTIONS.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
        {error && (
          <p className="mt-2 text-xs text-rose-600">{error}</p>
        )}
        <div className="mt-3">
          <Button type="button" size="sm" onClick={handleAdd}>
            <Plus className="h-3.5 w-3.5" />
            添加成员
          </Button>
        </div>
      </div>
    </div>
  )
}
