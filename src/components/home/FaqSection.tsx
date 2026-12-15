import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { FAQS } from '@/data/faqs'
import { cn } from '@/lib/cn'
import { SectionHeading } from '@/components/ui/SectionHeading'

/** 常见问题：手风琴折叠 */
export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section id="faq" className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="FAQ"
          title="常见问题"
          description="关于数据真实性、当前版本能力与后续节奏的说明。"
        />

        <div className="mt-10 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {FAQS.map((item, index) => {
            const isOpen = openIndex === index
            return (
              <div key={item.question}>
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${index}`}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-slate-900 hover:bg-slate-50 sm:px-6 sm:text-base"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-slate-400 transition-transform',
                        isOpen && 'rotate-180 text-brand-600',
                      )}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={`faq-panel-${index}`}
                    className="px-5 pb-5 text-sm leading-relaxed text-slate-600 sm:px-6"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
