import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_RESUME_FILE_BYTES, RESUME_FILE_ACCEPT, validateResumeFile } from './resume-file';
import { resumeOptimizerRepository } from './repositories/resume';

afterEach(() => vi.unstubAllGlobals());

describe('CV upload validation', () => {
  it.each(['cv.pdf', 'cv.DOCX', 'cv.txt', 'cv.md'])('accepts a 120 KiB %s file', name => {
    expect(() => validateResumeFile({ name, size: 120 * 1024 })).not.toThrow();
  });

  it('supports exactly 1 MiB and rejects one more byte', () => {
    expect(() => validateResumeFile({ name: 'cv.pdf', size: MAX_RESUME_FILE_BYTES })).not.toThrow();
    expect(() => validateResumeFile({ name: 'cv.pdf', size: MAX_RESUME_FILE_BYTES + 1 })).toThrow(/1 MiB/);
  });

  it.each([0, -1, NaN, Infinity, 1.5])('rejects empty or invalid size %s', size => {
    expect(() => validateResumeFile({ name: 'cv.pdf', size })).toThrow(/trống|không hợp lệ/);
  });

  it('matches the picker formats and explains the unsupported legacy Word format', () => {
    expect(RESUME_FILE_ACCEPT.split(',')).toEqual(['.pdf', '.docx', '.txt', '.md']);
    expect(() => validateResumeFile({ name: 'cv.doc', size: 120 * 1024 })).toThrow(/\.docx hoặc PDF/);
    expect(() => validateResumeFile({ name: 'cv.exe', size: 120 * 1024 })).toThrow(/Chỉ hỗ trợ/);
  });

  it('rejects excessive uploads before FileReader runs', async () => {
    const reader = vi.fn();
    vi.stubGlobal('FileReader', reader);
    const file = { name: 'cv.pdf', size: MAX_RESUME_FILE_BYTES + 1 } as File;
    await expect(resumeOptimizerRepository.parseFile(file)).rejects.toThrow(/1 MiB/);
    expect(reader).not.toHaveBeenCalled();
  });

  it('clears the pending file read by rejecting an aborted FileReader', async () => {
    vi.stubGlobal('FileReader', class {
      onabort: (() => void) | null = null;
      readAsDataURL() { queueMicrotask(() => this.onabort?.()); }
    });
    const file = { name: 'cv.pdf', size: 120 * 1024 } as File;
    await expect(resumeOptimizerRepository.parseFile(file)).rejects.toThrow(/Đã hủy/);
  });
});
