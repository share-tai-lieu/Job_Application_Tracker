import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, Field } from '../../src/components/ui';
import { ApplicationForm } from '../../src/components/forms';
import '../../src/jobtrack.css';

function Fixture() {
  const query = new URLSearchParams(location.search);
  const mode = query.get('mode') ?? 'standard';
  document.documentElement.dataset.theme = query.get('theme') ?? 'light';
  const [open, setOpen] = useState(false);
  if (mode === 'crm' || mode === 'simulation') return <div className="crm-nested-modal-backdrop">
    <div className="crm-nested-modal" role="dialog" aria-label="Related form layout">
      <form className={mode === 'crm' ? 'crm-form' : 'simulation-config-form'}>
        <div className={mode === 'crm' ? 'crm-form-row' : 'simulation-form-grid'}>
          <div className={mode === 'crm' ? 'crm-form-group' : 'form-group'}><label htmlFor="related-name">Họ và tên</label><input id="related-name" className={mode === 'simulation' ? 'form-input' : ''} placeholder="Nguyễn Văn A" /></div>
          <div className={mode === 'crm' ? 'crm-form-group' : 'form-group'}><label htmlFor="related-date">Ngày liên hệ</label><input id="related-date" className={mode === 'simulation' ? 'form-input' : ''} type="date" /></div>
          <div className={mode === 'crm' ? 'crm-form-group' : 'form-group'}><label htmlFor="related-kind">Loại liên hệ</label><select id="related-kind" className={mode === 'simulation' ? 'form-select' : ''}><option>Nhà tuyển dụng nhân sự</option></select></div>
          {mode === 'simulation' && <div className="form-group"><label>Độ khó</label><div className="simulation-segmented-control">{['Dễ', 'Trung bình', 'Khó', 'Chuyên gia'].map(label => <button className="segmented-item" key={label} type="button">{label}</button>)}</div></div>}
        </div>
      </form>
    </div>
  </div>;
  return <div className="feature-page" style={{ padding: 24 }}>
    <button onClick={() => setOpen(true)}>Open layout</button>
    <p>Background content</p>
    {open && (mode === 'application'
      ? <ApplicationForm apps={[]} onClose={() => setOpen(false)} onSaved={() => {}} onReload={() => {}} />
      : <Dialog title="Layout fixture" onClose={() => setOpen(false)} wide={mode === 'wide'} inline={mode === 'inline'} page={mode === 'page'}>
        <div className="dialog-body"><div className={mode === 'paired' ? 'form-row' : 'form-grid'}>
          <Field label="First field"><input /></Field>
          <Field label="Second field"><input /></Field>
          <div className="full-width"><Field label="Full width"><input /></Field></div>
        </div></div>
        <footer className="dialog-actions"><button className="button" onClick={() => setOpen(false)}>Finish</button></footer>
      </Dialog>)}
  </div>;
}

createRoot(document.getElementById('fixture')!).render(<Fixture />);
