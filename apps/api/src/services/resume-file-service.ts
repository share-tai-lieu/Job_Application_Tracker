import { DomainError } from './jobtrack-service.ts';

export const MAX_RESUME_FILE_BYTES = 1024 * 1024;
const MAX_RESUME_BASE64_LENGTH = Math.ceil(MAX_RESUME_FILE_BYTES / 3) * 4;
const supportedExtensions = new Set(['pdf', 'docx', 'txt', 'md']);

export function decodeResumeFile(input: unknown): { buffer: Buffer; extension: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new DomainError(400, 'Vui lòng cung cấp tên và dữ liệu file CV.', 'validation_error');
  }
  const { filename, base64 } = input as Record<string, unknown>;
  if (typeof filename !== 'string' || !filename.trim() || filename.length > 255) {
    throw new DomainError(400, 'Tên file CV chưa hợp lệ.', 'validation_error');
  }
  const extension = filename.trim().split('.').pop()?.toLowerCase() ?? '';
  if (!supportedExtensions.has(extension)) {
    throw new DomainError(422, extension === 'doc'
      ? 'Định dạng .doc chưa được hỗ trợ. Hãy lưu lại thành .docx hoặc PDF có văn bản.'
      : 'Chỉ hỗ trợ file .pdf, .docx, .txt hoặc .md.', 'unsupported_resume_file');
  }
  if (typeof base64 !== 'string' || !base64) {
    throw new DomainError(400, 'Vui lòng cung cấp dữ liệu file (base64).', 'validation_error');
  }
  const encoded = base64.replace(/^data:[^,]*;base64,/i, '');
  if (encoded.length > MAX_RESUME_BASE64_LENGTH) {
    throw new DomainError(413, 'File CV vượt quá dung lượng tối đa 1 MiB.', 'payload_too_large');
  }
  if (!encoded || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new DomainError(400, 'Dữ liệu file CV (base64) không hợp lệ.', 'validation_error');
  }
  const buffer = Buffer.from(encoded, 'base64');
  if (!buffer.length || buffer.toString('base64') !== encoded) {
    throw new DomainError(400, 'Dữ liệu file CV (base64) không hợp lệ.', 'validation_error');
  }
  if (buffer.length > MAX_RESUME_FILE_BYTES) {
    throw new DomainError(413, 'File CV vượt quá dung lượng tối đa 1 MiB.', 'payload_too_large');
  }
  return { buffer, extension };
}

export async function parseResumeFile(input: unknown): Promise<string> {
  const { buffer, extension } = decodeResumeFile(input);
  let text: string;
  try {
    if (extension === 'docx') {
      const mammoth = await import('mammoth');
      text = (await mammoth.extractRawText({ buffer })).value;
    } else if (extension === 'pdf') {
      const { PDFParse } = await import('pdf-parse');
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        text = (await parser.getText()).text;
      } finally {
        await parser.destroy();
      }
    } else {
      text = buffer.toString('utf8');
    }
  } catch {
    throw new DomainError(422, 'Không thể đọc file CV. Hãy kiểm tra file hoặc xuất lại thành PDF có văn bản, DOCX, TXT hay MD.', 'invalid_resume_file');
  }
  const result = text.trim();
  if (!result) {
    throw new DomainError(422, 'File CV không có văn bản để trích xuất. PDF quét ảnh cần được nhận dạng chữ (OCR) trước khi tải lên.', 'empty_resume_file');
  }
  return result;
}
