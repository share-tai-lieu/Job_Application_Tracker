export const MAX_RESUME_FILE_BYTES = 1024 * 1024;
export const RESUME_FILE_ACCEPT = '.pdf,.docx,.txt,.md';
const supportedExtensions = new Set(['pdf', 'docx', 'txt', 'md']);

export function validateResumeFile(file: Pick<File, 'name' | 'size'>): void {
  const extension = file.name.trim().split('.').pop()?.toLowerCase() ?? '';
  if (!supportedExtensions.has(extension)) {
    throw new Error(extension === 'doc'
      ? 'Định dạng .doc chưa được hỗ trợ. Hãy lưu lại thành .docx hoặc PDF có văn bản.'
      : 'Chỉ hỗ trợ file .pdf, .docx, .txt hoặc .md.');
  }
  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    throw new Error('File CV đang trống hoặc dung lượng không hợp lệ.');
  }
  if (file.size > MAX_RESUME_FILE_BYTES) {
    throw new Error('File CV vượt quá dung lượng tối đa 1 MiB.');
  }
}
