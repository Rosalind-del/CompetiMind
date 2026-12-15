/**
 * 文档读取与文本提取（第三阶段）。
 *
 * - .txt / .md：浏览器本地直接读取；
 * - .pdf / .docx：交由后端 POST /api/documents/extract 提取（pypdf / python-docx）；
 * - 后端未启动时，.pdf / .docx 给出友好提示，不影响 .txt / .md 的本地读取。
 */

import { extractDocument } from '@/lib/api'

export const SUPPORTED_TEXT_EXTENSIONS = ['.txt', '.md'] as const
export const SUPPORTED_DOCUMENT_EXTENSIONS = ['.pdf', '.docx'] as const

/** 文件选择器 accept 属性 */
export const FILE_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown'

export const UNSUPPORTED_FILE_NOTE =
  '支持 .pdf / .docx / .txt / .md（单文件不超过 10MB）；其中 .pdf / .docx 由后端提取文本，需先启动后端服务。'

function hasExtension(filename: string, extensions: readonly string[]): boolean {
  const lower = filename.toLowerCase()
  return extensions.some((ext) => lower.endsWith(ext))
}

/** 是否为浏览器可直接读取的纯文本文件 */
export function isSupportedTextFile(filename: string): boolean {
  return hasExtension(filename, SUPPORTED_TEXT_EXTENSIONS)
}

/** 是否为需要后端解析的文档（.pdf / .docx） */
export function isBackendDocumentFile(filename: string): boolean {
  return hasExtension(filename, SUPPORTED_DOCUMENT_EXTENSIONS)
}

/** 是否为受支持的文件格式 */
export function isSupportedFile(filename: string): boolean {
  return isSupportedTextFile(filename) || isBackendDocumentFile(filename)
}

/** 读取文本文件内容（UTF-8） */
export async function readTextFile(file: File): Promise<string> {
  return await file.text()
}

export interface LoadedDocument {
  text: string
  /** 用于界面提示的说明（文件名 + 页数 / 段落数 / 字数） */
  message: string
}

/**
 * 读取上传文件并返回文本：
 * - .txt / .md 本地读取；
 * - .pdf / .docx 调用后端提取，失败时抛出带友好提示的 Error。
 */
export async function loadDocumentText(file: File): Promise<LoadedDocument> {
  if (isSupportedTextFile(file.name)) {
    const text = await readTextFile(file)
    return {
      text,
      message: `已读取文件「${file.name}」，共 ${text.length} 字。`,
    }
  }

  const result = await extractDocument(file)
  const detail =
    result.fileType === 'pdf'
      ? `共 ${result.pageCount ?? 0} 页`
      : `共 ${result.paragraphCount} 个段落`
  const warning = result.warnings.length > 0 ? `；提示：${result.warnings.join(' ')}` : ''
  return {
    text: result.text,
    message: `已提取「${file.name}」：${detail} · ${result.charCount} 字${warning}`,
  }
}
