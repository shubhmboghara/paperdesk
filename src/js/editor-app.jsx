import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { PageActions } from './page-actions';
import '../css/editor-app.css';

const base = import.meta.env.BASE_URL;
function EditorApp() {
  const picker = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  async function open(files) {
    if (opening) return;
    setOpening(true);
    setError('');
    try {
      if (!files) {
        const { PDFDocument } = await import('pdf-lib');
        const pdf = await PDFDocument.create();
        pdf.addPage([595, 842]);
        files = [
          new File([await pdf.save()], 'Untitled.pdf', {
            type: 'application/pdf',
          }),
        ];
      }
      const { launchEditor } = await import('./logic/edit-pdf-text-page');
      await launchEditor(files[0]);
    } catch (err) {
      setError(err.message || 'Could not open the document.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      <header className="ed-nav">
        <a className="ed-brand" href={base + 'edit-pdf.html'}>
          <span className="ed-mark" aria-hidden="true">
            P
          </span>
          Paperdesk
        </a>
        <nav aria-label="PDF tools">
          <a href={base + '#grid-view'}>All tools</a>
          <a href={base + 'merge-pdf.html'}>Merge</a>
          <a href={base + 'compress-pdf.html'}>Compress</a>
        </nav>
      </header>
      <main
        className="ed-main"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) open(e.dataTransfer.files);
        }}
      >
        <input
          ref={picker}
          type="file"
          id="editor-file"
          hidden
          accept="application/pdf,.pdf"
          onChange={(e) => {
            if (e.target.files.length) open(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
        <section className={'ed-start' + (dragging ? ' ed-drag' : '')}>
          <h1>Online PDF editor</h1>
          <p className="ed-description">
            Click existing text or images to edit them. Add, replace or remove
            pages.
          </p>
          <button
            className="ed-upload"
            disabled={opening}
            onClick={() => picker.current.click()}
          >
            <span aria-hidden="true">↑</span> Open PDF file
          </button>
          <button
            className="ed-blank"
            disabled={opening}
            onClick={() => open()}
          >
            Start with a blank document
          </button>
          <p className="ed-note">
            {opening
              ? 'Opening your document…'
              : 'Drop a PDF here. Your file stays on this device.'}
          </p>
          <a
            className="ed-textlink"
            href={base + 'edit-pdf.html?mode=annotate'}
          >
            Highlight, draw or annotate
          </a>
        </section>
        {error && <p role="alert">{error}</p>}
        {createPortal(
          <PageActions />,
          document.getElementById('page-actions-root')
        )}
      </main>
      <footer className="ed-footer">
        <span>Paperdesk</span>
        <a href="https://github.com/shubhmboghara/paperdesk">Source code</a>
      </footer>
    </>
  );
}
if (new URLSearchParams(location.search).get('mode') === 'annotate') {
  document.getElementById('text-editor-app').remove();
  import('./annotation-app');
} else {
  createRoot(document.getElementById('editor-app')).render(<EditorApp />);
}
