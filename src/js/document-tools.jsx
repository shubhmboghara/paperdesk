import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

const modes = {
  pptx: [
    'PDF to PowerPoint',
    'Each page becomes one image slide. Text and layout keep their appearance.',
  ],
  rename: [
    'Rename from page text',
    'Use the first nonempty text line on page one as the filename.',
  ],
  text: [
    'Split by page text',
    'Start a new PDF when the text after a chosen label changes. Pages without the label stay with the preceding group.',
    'Line label (for example Invoice number)',
    '',
  ],
  size: [
    'Split by file size',
    'Pack consecutive pages into PDFs under your size limit. A single page larger than the limit is reported.',
    'Maximum size in MiB',
    '5',
  ],
  flip: [
    'Mirror pages',
    'Reflect each page horizontally or vertically. Interactive fields and links are omitted from the new pages.',
    'Direction (horizontal or vertical)',
    'horizontal',
  ],
  html: [
    'HTML to PDF',
    'Open a local HTML document, then choose Save as PDF in the print dialog. External assets and scripts are disabled.',
  ],
};
const engineUrl = import.meta.env.BASE_URL + 'workbench/tools.js';
const printPolicy =
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src data:; form-action &apos;none&apos;; base-uri &apos;none&apos;">';

function DocumentTools() {
  const hash = location.hash.slice(1);
  const [mode, setMode] = useState(Object.hasOwn(modes, hash) ? hash : 'pptx');
  const [setting, setSetting] = useState(modes[mode][3] || '');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [printReady, setPrintReady] = useState(false);
  const frame = useRef(null);
  const input = useRef(null);
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );
  function reset() {
    setStatus('');
    setResult(null);
    setPreview(null);
    setPrintReady(false);
  }
  async function submit(event) {
    event.preventDefault();
    if (busy || !input.current.files[0]) return;
    if (printReady) {
      frame.current.contentWindow.focus();
      frame.current.contentWindow.print();
      return;
    }
    reset();
    setBusy(true);
    try {
      const file = input.current.files[0];
      if (mode === 'html') {
        setPreview(printPolicy + (await file.text()));
        return;
      }
      const { processFile } = await import(/* @vite-ignore */ engineUrl);
      const [blob, name] = await processFile(file, mode, setting, setStatus);
      setResult({ url: URL.createObjectURL(blob), name });
      setStatus('Your file is ready.');
    } catch (error) {
      setStatus(error.message || 'Unable to process the document.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form onSubmit={submit}>
        <label htmlFor="tool">Choose a tool</label>
        <select
          id="tool"
          value={mode}
          disabled={busy}
          onChange={(e) => {
            const next = e.target.value;
            reset();
            setMode(next);
            setSetting(modes[next][3] || '');
            input.current.value = '';
          }}
        >
          {Object.entries(modes).map(([key, [name]]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
        <p>{modes[mode][1]}</p>
        <label htmlFor="file">Document</label>
        <input
          type="file"
          id="file"
          ref={input}
          disabled={busy}
          accept={mode === 'html' ? '.html,.htm' : 'application/pdf,.pdf'}
          required
          onChange={reset}
        />
        {modes[mode][2] && (
          <div>
            <label htmlFor="option">{modes[mode][2]}</label>
            <input
              id="option"
              value={setting}
              disabled={busy}
              required
              onChange={(e) => {
                reset();
                setSetting(e.target.value);
              }}
            />
          </div>
        )}
        <p>
          <button id="run" disabled={busy || (preview !== null && !printReady)}>
            {printReady
              ? 'Print or save as PDF'
              : mode === 'html'
                ? 'Prepare print preview'
                : 'Process document'}
          </button>
        </p>
        <p id="status" role="status">
          {status}
        </p>
        {result && (
          <a id="download" href={result.url} download={result.name}>
            Download result
          </a>
        )}
      </form>
      {preview !== null && (
        <iframe
          title="Print preview"
          ref={frame}
          sandbox="allow-same-origin allow-modals"
          srcDoc={preview}
          onLoad={() => setPrintReady(true)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById('workbench-app')).render(<DocumentTools />);
