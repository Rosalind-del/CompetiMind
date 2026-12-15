import { useCallback, useRef, useState } from 'react'
import type { DragEvent } from 'react'

/**
 * 第四阶段体验优化：文本输入区的「拖拽文件上传」。
 *
 * - 拖入 .pdf / .docx / .txt / .md 时高亮提示；
 * - 松手时拦截浏览器默认行为（默认会把文件名当作文本插入输入框），
 *   改为触发文件上传与文本提取；
 * - 只处理文件类型的拖拽，拖拽选中文字等行为不受影响。
 */
export function useFileDrop(onFile: (file: File) => void) {
  const [dragging, setDragging] = useState(false)
  /** 进入/离开子元素也会触发事件，用计数器避免高亮闪烁 */
  const depth = useRef(0)

  const hasFiles = (event: DragEvent): boolean =>
    Array.from(event.dataTransfer?.types ?? []).includes('Files')

  const onDragEnter = useCallback((event: DragEvent) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    depth.current += 1
    setDragging(true)
  }, [])

  const onDragOver = useCallback((event: DragEvent) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  }, [])

  const onDragLeave = useCallback((event: DragEvent) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setDragging(false)
  }, [])

  const onDrop = useCallback(
    (event: DragEvent) => {
      // 关键：阻止默认行为，避免把文件名作为文本写进输入框
      event.preventDefault()
      depth.current = 0
      setDragging(false)
      if (!hasFiles(event)) return
      const file = event.dataTransfer?.files?.[0]
      if (file) onFile(file)
    },
    [onFile],
  )

  return {
    dragging,
    dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop },
  }
}
