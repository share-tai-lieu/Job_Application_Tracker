import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog } from '../../src/components/ui';

function Fixture() {
  const mode = new URLSearchParams(location.search).get('mode') ?? 'normal';
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState(false);
  const [nested, setNested] = useState(false);
  const [busy, setBusy] = useState(mode === 'empty');
  return <>
    <button onClick={() => setOpen(true)}>Open fixture</button>
    <button>Outside before</button>
    {open && <Dialog title="Keyboard fixture" onClose={() => setOpen(false)} busy={busy} inline={mode === 'inline'} page={mode === 'page'}>
      {!['single', 'empty'].includes(mode) && <>
        {mode === 'positive' ? <><input aria-label="Positive two" tabIndex={2} /><input aria-label="Positive one" tabIndex={1} /></> : <input aria-label="First field" />}
        {mode === 'radio' && <><input type="radio" name="choice" aria-label="Radio first" /><input type="radio" name="choice" aria-label="Radio checked" defaultChecked /><input type="radio" name="choice" aria-label="Radio last" /></>}
        {mode === 'normal' && <>
          <details><summary>Details</summary><button>Details control</button></details>
          <div tabIndex={0} aria-label="Scrollable region">Scrollable region</div>
          <button onClick={() => setExtra(value => !value)}>Toggle final</button>
        </>}
        {mode === 'busy' && <button onClick={() => setBusy(value => !value)}>Toggle busy</button>}
        {mode === 'nested' && <button onClick={() => setNested(true)}>Open nested</button>}
        <button onKeyDown={event => { if (mode === 'consumed' && event.key === 'Tab') event.preventDefault(); }}>Last control</button>
        {extra && <button>Dynamic final</button>}
        <button disabled>Disabled final</button>
        <fieldset disabled><button>Disabled fieldset final</button></fieldset>
        <div hidden><button>Hidden final</button></div>
        <button style={{ visibility: 'hidden' }}>Invisible final</button>
        <div inert><button>Inert final</button></div>
        <button tabIndex={-1}>Programmatic final</button>
      </>}
      {nested && <Dialog title="Nested fixture" onClose={() => setNested(false)}><input aria-label="Nested field" /><button>Nested final</button></Dialog>}
    </Dialog>}
    <button>Outside after</button>
  </>;
}

createRoot(document.getElementById('fixture')!).render(<Fixture />);
