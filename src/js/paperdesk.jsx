import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

const base = import.meta.env.BASE_URL;
const extraTools = [
  ['pptx', 'PDF to PowerPoint'],
  ['rename', 'Rename by text'],
  ['text', 'Split by text'],
  ['size', 'Split by size'],
  ['flip', 'Mirror pages'],
  ['html', 'HTML to PDF'],
];

function WorkspaceHeader() {
  return (
    <>
      <div className="paper-copy">
        <h1>
          Your PDF
          <br />
          <em>workbench.</em>
        </h1>
        <p>Merge, edit, convert and sign documents right in your browser.</p>
        <div className="paper-actions">
          <a href={base + 'edit-pdf.html'}>Open PDF editor</a>
          <a href="#grid-view">Browse tools</a>
        </div>
      </div>
      <div className="paper-art" aria-hidden="true">
        <div className="back-sheet" />
        <div className="mid-sheet" />
        <div className="front-sheet">
          <strong>PDF</strong>
          <b />
          <b />
          <b />
        </div>
      </div>
    </>
  );
}

function ToolFinder() {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const matches = extraTools.filter(([, label]) =>
    label.toLowerCase().includes(needle)
  );
  return (
    <>
      {matches.length > 0 && (
        <details
          className="paper-more"
          key={needle ? 'search' : 'browse'}
          open={needle ? true : undefined}
        >
          <summary>More document tools</summary>
          <nav aria-label="Additional document tools">
            {matches.map(([id, name]) => (
              <a key={id} href={base + 'workbench/index.html#' + id}>
                {name}
              </a>
            ))}
          </nav>
        </details>
      )}
      <div className="mb-8 max-w-lg mx-auto">
        <div className="relative">
          <span
            className="absolute inset-y-0 left-0 flex items-center pl-3"
            aria-hidden="true"
          >
            <i data-lucide="search" className="w-5 h-5 text-gray-400" />
          </span>
          <input
            id="search-bar"
            type="text"
            aria-label="Search PDF tools"
            className="w-full pl-10 pr-4 py-3 bg-gray-700 text-white border border-gray-600 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="Search for a tool (e.g., 'split', 'organize'...)"
            data-i18n-placeholder="tools.searchPlaceholder"
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
          <span className="absolute inset-y-0 right-0 flex items-center rounded-lg pr-2 gap-2">
            <kbd
              id="shortcut"
              className="bg-gray-800 px-2.5 py-1.5 rounded-md text-xs font-semibold text-gray-300 border border-gray-700 shadow-sm"
            />
            <button
              id="open-shortcuts-btn"
              aria-label="Keyboard shortcuts"
              title="Keyboard Shortcuts"
              className="p-1 hover:bg-gray-600 rounded-md text-gray-400 hover:text-white transition-colors"
            >
              <i data-lucide="settings" className="w-4 h-4" />
            </button>
          </span>
        </div>
      </div>
    </>
  );
}

// The PDF catalog binds its search and shortcut handlers during startup.
flushSync(() => {
  createRoot(document.getElementById('tools-header')).render(
    <WorkspaceHeader />
  );
  createRoot(document.getElementById('paperdesk-finder')).render(
    <ToolFinder />
  );
});

