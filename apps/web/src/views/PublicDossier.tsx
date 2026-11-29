import { useEffect, useState } from 'react';
import { FileText, LoaderCircle, ShieldQuestion } from 'lucide-react';
import type { PublicDossierViewDTO } from '@jobtrack/contract';
import { portfolioRepository } from '../data';

interface Props {
  token: string;
}

export default function PublicDossier({ token }: Props) {
  const [dossier, setDossier] = useState<PublicDossierViewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    portfolioRepository
      .getPublicDossier(token)
      .then(result => {
        if (cancelled) return;
        if (result) {
          setDossier(result);
        } else {
          setError('Liên kết không tồn tại, đã bị thu hồi hoặc đã hết hạn.');
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message || 'Không tải được hồ sơ.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="public-dossier-shell">
        <div className="public-dossier-state" role="status">
          <LoaderCircle className="spin" size={26} />
          <p>Đang tải hồ sơ…</p>
        </div>
      </div>
    );
  }

  if (error || !dossier) {
    return (
      <div className="public-dossier-shell">
        <div className="public-dossier-state">
          <ShieldQuestion size={30} />
          <h1>Không mở được hồ sơ</h1>
          <p>{error || 'Liên kết này không còn hiệu lực.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="public-dossier-shell">
      <article className="public-dossier-card">
        <header className="public-dossier-head">
          <div className="public-dossier-stamp">
            <FileText size={18} />
            <span>HỒ SƠ CÔNG KHAI</span>
          </div>
          <h1>{dossier.candidateName}</h1>
          <p className="public-dossier-title">{dossier.title}</p>
          {dossier.location && <p className="public-dossier-meta">{dossier.location}</p>}
          {dossier.targetRoles.length > 0 && (
            <div className="public-dossier-roles">
              {dossier.targetRoles.map(role => (
                <span key={role} className="public-dossier-role">{role}</span>
              ))}
            </div>
          )}
        </header>

        {dossier.bio && <p className="public-dossier-bio">{dossier.bio}</p>}

        {dossier.topSkills.length > 0 && (
          <section className="public-dossier-section">
            <h2>Kỹ năng</h2>
            <div className="public-dossier-skills">
              {dossier.topSkills.map(skill => (
                <span key={`${skill.category}-${skill.name}`} className="public-dossier-skill">
                  {skill.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {dossier.salaryExpectation && (
          <section className="public-dossier-section">
            <h2>Mức lương mong muốn</h2>
            <p>{dossier.salaryExpectation}</p>
          </section>
        )}
      </article>
    </div>
  );
}
