import { RotateCcw, Sparkles } from 'lucide-react'
import {
  DISCIPLINES,
  GRADES,
  INTERESTS,
  SKILLS,
} from '@/data/options'
import { cn } from '@/lib/cn'
import type { Discipline, Grade, StudentProfile } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface ProfileFormProps {
  profile: StudentProfile
  onChange: (profile: StudentProfile) => void
  onLoadSample: () => void
  onReset: () => void
  /** 当前是否为示例画像 */
  isSample: boolean
}

function toggleItem(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}

/** 学生画像表单：填写后推荐结果实时更新 */
export function ProfileForm({
  profile,
  onChange,
  onLoadSample,
  onReset,
  isSample,
}: ProfileFormProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">学生画像</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            信息仅保存在本机浏览器，用于计算匹配度
          </p>
        </div>
        {isSample && <Badge variant="warning">虚构示例</Badge>}
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="profile-major-name"
            className="block text-xs font-medium text-slate-700"
          >
            专业名称（选填，仅用于展示）
          </label>
          <input
            id="profile-major-name"
            type="text"
            value={profile.majorName}
            onChange={(e) => onChange({ ...profile, majorName: e.target.value })}
            placeholder="如：计算机科学与技术"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-major"
              className="block text-xs font-medium text-slate-700"
            >
              专业方向
            </label>
            <select
              id="profile-major"
              value={profile.major}
              onChange={(e) =>
                onChange({ ...profile, major: e.target.value as Discipline })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-grade"
              className="block text-xs font-medium text-slate-700"
            >
              年级
            </label>
            <select
              id="profile-grade"
              value={profile.grade}
              onChange={(e) =>
                onChange({ ...profile, grade: e.target.value as Grade })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="profile-hours"
              className="text-xs font-medium text-slate-700"
            >
              每周可投入时间
            </label>
            <span className="text-xs font-semibold text-brand-700">
              {profile.weeklyHours} 小时/周
            </span>
          </div>
          <input
            id="profile-hours"
            type="range"
            min={2}
            max={30}
            step={1}
            value={profile.weeklyHours}
            onChange={(e) =>
              onChange({ ...profile, weeklyHours: Number(e.target.value) })
            }
            className="mt-2 w-full accent-brand-600"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>2</span>
            <span>30</span>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700">
            技能标签（可多选）
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SKILLS.map((skill) => {
              const active = profile.skills.includes(skill)
              return (
                <button
                  key={skill}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({
                      ...profile,
                      skills: toggleItem(profile.skills, skill),
                    })
                  }
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs transition-colors',
                    active
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
                  )}
                >
                  {skill}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700">
            兴趣标签（可多选）
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {INTERESTS.map((interest) => {
              const active = profile.interests.includes(interest)
              return (
                <button
                  key={interest}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({
                      ...profile,
                      interests: toggleItem(profile.interests, interest),
                    })
                  }
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs transition-colors',
                    active
                      ? 'border-violet-600 bg-violet-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700',
                  )}
                >
                  {interest}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <Button type="button" variant="secondary" size="sm" onClick={onLoadSample}>
          <Sparkles className="h-3.5 w-3.5" />
          加载虚构示例画像
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" />
          清空
        </Button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        示例画像中的「林小智」为虚构人物，不对应任何真实学生，仅用于演示推荐流程。
      </p>
    </section>
  )
}
