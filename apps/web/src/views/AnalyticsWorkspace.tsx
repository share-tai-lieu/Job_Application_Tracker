import type { Application } from '../domain';
import { AnalyticsView } from './AnalyticsView';
import { CareerRoadmapView } from './CareerRoadmapView';

export function AnalyticsWorkspace({ skills, apps, onOpen, notify }: { skills: boolean; apps: Application[]; onOpen: (app: Application) => void; notify: (message: string, error?: boolean) => void }) {
  return <section aria-label="Phân tích và kế hoạch kỹ năng"><nav className="feature-tabs" aria-label="Nội dung phân tích"><a className={`feature-tab ${!skills ? 'active' : ''}`} aria-current={!skills ? 'page' : undefined} href="#analytics">Hiệu suất</a><a className={`feature-tab ${skills ? 'active' : ''}`} aria-current={skills ? 'page' : undefined} href="#analytics/skills">Kế hoạch kỹ năng</a></nav>{skills ? <CareerRoadmapView apps={apps} onOpen={onOpen} notify={notify} /> : <AnalyticsView apps={apps} onOpen={onOpen} notify={notify} />}</section>;
}
