const scripts = new Map();
function load(name) {
  if (!scripts.has(name))
    scripts.set(
      name,
      new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = './vendor/' + name + '.js';
        el.onload = resolve;
        el.onerror = () => {
          scripts.delete(name);
          reject(
            Error('Could not load the document engine. Reload and try again.')
          );
        };
        document.head.append(el);
      })
    );
  return scripts.get(name);
}
async function renderer(bytes) {
  const pdf = await import('./vendor/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    './vendor/pdf.worker.mjs',
    import.meta.url
  ).href;
  return pdf.getDocument({
    data: bytes.slice(),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
}
async function lines(doc, n) {
  const page = await doc.getPage(n),
    content = await page.getTextContent();
  let line = '';
  const out = [];
  for (const item of content.items) {
    if (typeof item.str !== 'string') continue;
    line += ' ' + item.str;
    if (item.hasEOL) {
      if (line.trim()) out.push(line.trim());
      line = '';
    }
  }
  if (line.trim()) out.push(line.trim());
  return out;
}
async function subset(doc, ids) {
  const out = await PDFLib.PDFDocument.create();
  for (const page of await out.copyPages(doc, ids)) out.addPage(page);
  return out.save();
}
async function groups(doc, bytes, mode, setting) {
  await load('zip');
  const zip = new JSZip(),
    count = doc.getPageCount();
  let parts = 0;
  const add = (data) =>
    zip.file('part-' + String(++parts).padStart(3, '0') + '.pdf', data);
  if (mode === 'size') {
    const limit = Number(setting) * 1048576;
    if (!(limit > 0 && Number.isFinite(limit)))
      throw Error('Enter a positive file size.');
    for (let start = 0; start < count; ) {
      let low = start + 1,
        high = count,
        bestEnd = start,
        best;
      while (low <= high) {
        const end = Math.floor((low + high) / 2),
          ids = Array.from({ length: end - start }, (_, i) => start + i),
          data = await subset(doc, ids);
        if (data.length <= limit) {
          best = data;
          bestEnd = end;
          low = end + 1;
        } else high = end - 1;
      }
      if (!best)
        throw Error(
          'Page ' +
            (start + 1) +
            ' exceeds the size limit. Increase the limit or compress the document.'
        );
      add(best);
      start = bestEnd;
    }
  } else {
    const label = setting.trim().toLowerCase();
    if (!label) throw Error('Enter a line label.');
    const reader = await renderer(bytes);
    let ids = [],
      last,
      found = false;
    try {
      for (let i = 0; i < count; i++) {
        const match = (await lines(reader, i + 1)).find((s) =>
          s.toLowerCase().startsWith(label)
        );
        const value = match?.slice(label.length).trim();
        if (value) {
          if (last !== undefined && value !== last) {
            add(await subset(doc, ids));
            ids = [];
          }
          last = value;
          found = true;
        }
        ids.push(i);
      }
      if (!found)
        throw Error('The label was not found with a value on the same line.');
      add(await subset(doc, ids));
    } finally {
      await reader.destroy();
    }
  }
  return [await zip.generateAsync({ type: 'blob' }), 'parts.zip'];
}
export async function processFile(input, mode, setting, onProgress) {
  const bytes = new Uint8Array(await input.arrayBuffer());
  if (mode === 'pptx' || mode === 'rename') {
    const doc = await renderer(bytes);
    try {
      if (mode === 'rename') {
        const title = (await lines(doc, 1))[0]
          ?.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
          .trim()
          .slice(0, 100);
        if (!title)
          throw Error('No text found on the first page. Run OCR first.');
        return [input, title + '.pdf'];
      }
      await load('pptx');
      const deck = new PptxGenJS();
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      const W = 10,
        H = (W * first.height) / first.width;
      deck.defineLayout({ name: 'PDF', width: W, height: H });
      deck.layout = 'PDF';
      for (let n = 1; n <= doc.numPages; n++) {
        onProgress('Rendering page ' + n + ' of ' + doc.numPages);
        const page = await doc.getPage(n),
          v = page.getViewport({ scale: 1 }),
          view = page.getViewport({
            scale: 1600 / Math.max(v.width, v.height),
          });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(view.width);
        canvas.height = Math.ceil(view.height);
        await page.render({ canvas, viewport: view }).promise;
        const s = Math.min(W / v.width, H / v.height),
          w = v.width * s,
          h = v.height * s;
        deck.addSlide().addImage({
          data: canvas.toDataURL('image/png'),
          x: (W - w) / 2,
          y: (H - h) / 2,
          w,
          h,
        });
        canvas.width = 0;
        page.cleanup();
      }
      return [await deck.write({ outputType: 'blob' }), 'slides.pptx'];
    } finally {
      await doc.destroy();
    }
  }
  await load('pdf-lib');
  const doc = await PDFLib.PDFDocument.load(bytes);
  if (mode !== 'flip') return groups(doc, bytes, mode, setting);
  const horizontal = setting.trim().toLowerCase() === 'horizontal';
  if (!horizontal && setting.trim().toLowerCase() !== 'vertical')
    throw Error('Choose horizontal or vertical.');
  const out = await PDFLib.PDFDocument.create();
  for (const source of doc.getPages()) {
    const { x, y, width: w, height: h } = source.getCropBox(),
      page = out.addPage([w, h]);
    page.setRotation(source.getRotation());
    if (!source.node.Contents()) continue;
    const embedded = await out.embedPage(source, {
      left: x,
      bottom: y,
      right: x + w,
      top: y + h,
    });
    const swap = Math.abs(source.getRotation().angle) % 180 === 90,
      flipX = horizontal !== swap;
    page.drawPage(embedded, {
      x: flipX ? w : 0,
      y: flipX ? 0 : h,
      xScale: flipX ? -1 : 1,
      yScale: flipX ? 1 : -1,
    });
  }
  return [
    new Blob([await out.save()], { type: 'application/pdf' }),
    'mirrored.pdf',
  ];
}
