import type { ResumeVariantDTO } from '@jobtrack/contract';

export function formatResumeSource(resume: ResumeVariantDTO): string {
  return [
    resume.name ? `# ${resume.name}` : '',
    resume.targetRole || '',
    resume.summary || '',
    ...resume.experiences.map(experience => [
      [experience.role, experience.company, experience.period].filter(Boolean).join(' — '),
      ...experience.bulletPoints.map(bullet => `- ${bullet}`),
      experience.technologies?.join(', ') || ''
    ].filter(Boolean).join('\n')),
    ...resume.skillGroups.map(group => [group.category, group.skills.join(', ')].filter(Boolean).join(': '))
  ].filter(Boolean).join('\n\n');
}

export interface ResumeSourceContext {
  applicationId: string;
  jobTitle: string;
  company: string;
  resumeText: string;
  jobDescription: string;
}

export type SavedResumeSourceTransition =
  | { status: 'confirmation-required' }
  | { status: 'cancelled' }
  | { status: 'selected'; source: ResumeSourceContext };

export function getResumeSourceKey(source: ResumeSourceContext): string {
  return JSON.stringify([
    source.applicationId,
    source.jobTitle,
    source.company,
    source.resumeText,
    source.jobDescription
  ]);
}

export function transitionToSavedResumeSource(
  source: ResumeSourceContext,
  resumeText: string,
  confirmedReplacement?: boolean
): SavedResumeSourceTransition {
  const replacementNeedsConfirmation = Boolean(source.resumeText.trim()) && source.resumeText !== resumeText;
  if (replacementNeedsConfirmation && confirmedReplacement === undefined) {
    return { status: 'confirmation-required' };
  }
  if (replacementNeedsConfirmation && confirmedReplacement === false) {
    return { status: 'cancelled' };
  }
  return { status: 'selected', source: { ...source, resumeText } };
}

export function isResumeSourceStale(analyzedSource: string, currentSource: string): boolean {
  return analyzedSource !== currentSource;
}

export function escapeResumeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}
