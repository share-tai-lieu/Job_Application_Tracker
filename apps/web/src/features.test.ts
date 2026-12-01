import { describe, expect, it } from 'vitest';
import { Building2, Cpu, FileCheck, FileText, Mail, Scale, Users } from 'lucide-react';
import { allFeatures, featureFromHash, featureTitles, mobileFeatureShortcuts } from './features';

const visible = [
  ['contacts', 'Mạng lưới kết nối', Users],
  ['email', 'Hộp thư thông minh', Mail],
  ['decision', 'So sánh cơ hội', Scale],
  ['company', 'Hồ sơ công ty', Building2],
  ['resume', 'Thư viện CV', FileText],
  ['resumeOptimizer', 'Đối chiếu CV & JD', FileCheck],
  ['simulation', 'Luyện phỏng vấn', Cpu],
] as const;

describe('feature route compatibility', () => {
  it('preserves the exact visible order, labels, icons and recognized routes', () => {
    expect(allFeatures.map(item => [item.key, item.label, item.icon])).toEqual(visible);
    for (const [key, label] of visible) {
      expect(featureTitles[key]).toBe(label);
      expect(featureFromHash(key)).toBe(key);
    }
  });

  it('recognizes legacy dossier without exposing it in visible feature entries', () => {
    expect(featureFromHash('dossier')).toBe('dossier');
    expect(featureTitles.dossier).toBe('Liên kết chia sẻ cũ');
    expect(allFeatures.some(item => item.key === 'dossier')).toBe(false);
    for (const unknown of ['', 'unknown', 'toString', '__proto__', 'Dossier']) expect(featureFromHash(unknown)).toBeNull();
  });

  it('keeps mobile shortcuts tied to visible production metadata', () => {
    expect(mobileFeatureShortcuts.map(item => item.key)).toEqual(['contacts', 'email', 'resumeOptimizer', 'simulation']);
    for (const item of mobileFeatureShortcuts) expect(allFeatures).toContain(item);
  });
});
