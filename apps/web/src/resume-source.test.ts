import { describe, expect, it } from 'vitest';
import type { ResumeVariantDTO } from '@jobtrack/contract';
import { escapeResumeHtml, formatResumeSource, getResumeSourceKey, isResumeSourceStale, transitionToSavedResumeSource } from './resume-source';

describe('Saved CV source transitions', () => {
  const currentSource = () => ({
    applicationId: 'application-1',
    jobTitle: 'Senior Engineer',
    company: 'Example Co',
    resumeText: 'Current resume',
    jobDescription: 'Existing job description'
  });

  it('selects a saved CV while preserving the linked application and job context', () => {
    const source = currentSource();
    const savedResume: ResumeVariantDTO = {
      id: 'saved-resume',
      name: 'Saved CV',
      targetRole: 'Senior Engineer',
      summary: 'Five years of experience.',
      experiences: [],
      skillGroups: [],
      isMaster: false,
      createdAt: '',
      updatedAt: ''
    };
    const replacement = formatResumeSource(savedResume);
    const analyzedSource = getResumeSourceKey(source);

    expect(transitionToSavedResumeSource(source, replacement)).toEqual({ status: 'confirmation-required' });
    const transition = transitionToSavedResumeSource(source, replacement, true);

    expect(transition).toEqual({ status: 'selected', source: { ...source, resumeText: replacement } });
    if (transition.status !== 'selected') throw new Error('Expected saved source selection.');
    expect(transition.source.applicationId).toBe(source.applicationId);
    expect(transition.source.jobTitle).toBe(source.jobTitle);
    expect(transition.source.company).toBe(source.company);
    expect(transition.source.jobDescription).toBe(source.jobDescription);
    expect(isResumeSourceStale(analyzedSource, getResumeSourceKey(transition.source))).toBe(true);
  });

  it('cancels replacement without changing the draft or requiring reanalysis', () => {
    const source = currentSource();
    const snapshot = structuredClone(source);
    const analyzedSource = getResumeSourceKey(source);

    expect(transitionToSavedResumeSource(source, '# Saved CV\nSaved resume text.', false)).toEqual({ status: 'cancelled' });
    expect(source).toEqual(snapshot);
    expect(isResumeSourceStale(analyzedSource, getResumeSourceKey(source))).toBe(false);
  });

  it('clears the stale state after the selected source is reanalyzed', () => {
    const source = currentSource();
    const transition = transitionToSavedResumeSource(source, '# Saved CV\nSaved resume text.', true);
    if (transition.status !== 'selected') throw new Error('Expected saved source selection.');
    const currentSourceKey = getResumeSourceKey(transition.source);

    expect(isResumeSourceStale(getResumeSourceKey(source), currentSourceKey)).toBe(true);
    expect(isResumeSourceStale(currentSourceKey, currentSourceKey)).toBe(false);
  });
});

describe('Saved CV source', () => {
  it('preserves every supplied fact without mutating the source', () => {
    const resume: ResumeVariantDTO = {
      id: 'source', name: 'Sales CV', targetRole: 'Account Executive', summary: 'Three years in sales.',
      experiences: [{ id: 'experience', company: 'Example Co', role: 'Sales specialist', period: '2023–2025', bulletPoints: ['Managed 200 customers.', 'Exceeded KPI by 15%.'], technologies: ['Excel'] }],
      skillGroups: [{ category: 'Skills', skills: ['Negotiation', 'CRM'] }], isMaster: true, createdAt: '', updatedAt: ''
    };
    const snapshot = structuredClone(resume);
    const result = formatResumeSource(resume);
    for (const fact of ['Sales CV', 'Account Executive', 'Three years in sales.', 'Example Co', 'Sales specialist', '2023–2025', 'Managed 200 customers.', 'Exceeded KPI by 15%.', 'Excel', 'Skills', 'Negotiation', 'CRM']) expect(result).toContain(fact);
    expect(resume).toEqual(snapshot);
    expect(result).not.toContain('Kubernetes');
  });

  it('does not invent absent optional details', () => {
    const result = formatResumeSource({ id: 'empty', name: 'My CV', summary: '', experiences: [], skillGroups: [], isMaster: false, createdAt: '', updatedAt: '' });
    expect(result).toBe('# My CV');
    expect(result).not.toMatch(/undefined|null|Chưa thiết lập/);
  });

  it('keeps title-breaking, script, and event handler markup inert in print output', () => {
    const payload = '</title><script>window.opener.location="https://example.invalid"</script><img src=x onerror=alert(1)> & \'quoted\'';
    const escaped = escapeResumeHtml(payload);
    expect(escaped).not.toMatch(/[<>"']/);
    expect(escaped).toContain('&lt;/title&gt;');
    expect(escaped).toContain('&lt;script&gt;');
    expect(escaped).toContain('&amp;');
    expect(escapeResumeHtml('Kinh nghiệm & kỹ năng')).toBe('Kinh nghiệm &amp; kỹ năng');
  });
});
