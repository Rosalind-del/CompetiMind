/**
 * 本地文本文件读取（模块 2.3）。
 * 当前仅支持 .txt / .md；.pdf / .docx 的解析将在第三阶段接入后端后提供。
 */

export const SUPPORTED_TEXT_EXTENSIONS = ['.txt', '.md'] as const

export const UNSUPPORTED_FILE_NOTE =
  '当前仅支持 .txt / .md 文本文件；.pdf / .docx 的解析将在第三阶段接入后端后提供，现阶段可先粘贴文本内容。'

export function isSupportedTextFile(filename: string): boolean {
  const lower = filename.toLowerCase()
  return SUPPORTED_TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

/** 读取文本文件内容（UTF-8） */
export async function readTextFile(file: File): Promise<string> {
  return await file.text()
}
