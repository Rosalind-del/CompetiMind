import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

/** 404 页面 */
export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-brand-gradient text-5xl font-bold">404</p>
      <h1 className="mt-4 text-xl font-bold text-slate-900">页面不存在</h1>
      <p className="mt-2 text-sm text-slate-600">
        你访问的地址不在当前版本中，可以返回首页或进入工作台。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="bg-brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Link>
        <Link
          to="/app"
          className="inline-flex items-center rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700"
        >
          进入工作台
        </Link>
      </div>
    </div>
  )
}
