import React, { useRef, useState } from 'react';

export function PageActions() {
  const file = useRef(null);
  const [action, setAction] = useState('insert');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const menu = useRef(null);
  async function apply(kind, selected) {
    setBusy(true);
    setMessage('');
    try {
      const { changePage } = await import('./editcore/app');
      await changePage(kind, selected);
      menu.current.open = false;
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  function choose(kind) {
    setAction(kind);
    file.current.click();
  }
  return (
    <div className="content-actions">
      <span className="content-wordmark">Paperdesk</span>
      <span className="content-tip">
        Select text or an image on the page to edit it.
      </span>
      <details ref={menu}>
        <summary>Pages ▾</summary>
        <div className="page-menu">
          <fieldset disabled={busy}>
            <button onClick={() => apply('blank')}>
              Add blank page after this page
            </button>
            <button onClick={() => choose('insert')}>
              Insert pages from PDF…
            </button>
            <button onClick={() => choose('replace')}>
              Replace this page with PDF…
            </button>
            <button onClick={() => apply('rotate')}>
              Rotate this page clockwise
            </button>
            <button onClick={() => apply('delete')}>Delete this page</button>
          </fieldset>
          <p role="status">{busy ? 'Updating pages…' : message}</p>
        </div>
      </details>
      <input
        ref={file}
        hidden
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => {
          const f = e.target.files[0];
          e.target.value = '';
          if (f) apply(action, f);
        }}
      />
    </div>
  );
}
