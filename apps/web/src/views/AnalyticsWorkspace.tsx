import type { Application } from '../domain';
import { AnalyticsView } from './AnalyticsView';
import { CareerRoadmapView } from './CareerRoadmapView';
import type { RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';

export function AnalyticsWorkspace({ skills, apps, onOpen, notify, registerGuard }: { skills: boolean; apps: Application[]; onOpen: (app: Application) => void; notify: (message: string, error?: boolean) => void; registerGuard?: RegisterWorkspaceGuard }) {
  return <section aria-label="Phân tích và kế hoạch kỹ năng"><nav className="feature-tabs" aria-label="Nội dung phân tích"><a className={`feature-tab ${!skills ? 'active' : ''}`} aria-current={!skills ? 'page' : undefined} href="#analytics">Hiệu suất</a><a className={`feature-tab ${skills ? 'active' : ''}`} aria-current={skills ? 'page' : undefined} href="#analytics/skills">Kế hoạch kỹ năng</a></nav>{skills ? <CareerRoadmapView apps={apps} onOpen={onOpen} notify={notify} registerGuard={registerGuard} /> : <AnalyticsView apps={apps} onOpen={onOpen} notify={notify} />}</section>;
}
