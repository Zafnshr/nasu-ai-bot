/**
 * Zero-dependency binary PDF and Word (RTF) generators for Cloudflare Workers.
 * Ensures Telegram previews and mobile viewers (iOS/Android/Desktop) open cleanly
 * without "file cannot be previewed / corrupted" errors.
 */

const ARABIC_RE = /[\u0600-\u06FF]/;

export function hasArabicChars(text: string): boolean {
  return ARABIC_RE.test(text || '');
}

interface ParsedLine {
  kind: 'title' | 'h1' | 'h2' | 'bullet' | 'body' | 'blank';
  text: string;
}

function parseMarkdownLines(title: string, markdownText: string): ParsedLine[] {
  const out: ParsedLine[] = [];
  if (title.trim()) {
    out.push({ kind: 'title', text: title.trim() });
    out.push({ kind: 'blank', text: '' });
  }
  const rawLines = String(markdownText || '').replace(/\r\n/g, '\n').split('\n');
  for (const raw of rawLines) {
    const t = raw.trimEnd();
    if (!t.trim()) {
      out.push({ kind: 'blank', text: '' });
      continue;
    }
    const cleanMarks = (s: string) =>
      s
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
        .trim();

    if (/^#\s+/.test(t)) {
      out.push({ kind: 'h1', text: cleanMarks(t.replace(/^#+\s+/, '')) });
    } else if (/^#{2,6}\s+/.test(t)) {
      out.push({ kind: 'h2', text: cleanMarks(t.replace(/^#+\s+/, '')) });
    } else if (/^\s*[-*•]\s+/.test(t)) {
      out.push({ kind: 'bullet', text: cleanMarks(t.replace(/^\s*[-*•]\s+/, '')) });
    } else if (/^\s*\d+\.\s+/.test(t)) {
      out.push({ kind: 'body', text: cleanMarks(t.trim()) });
    } else if (/^\s*\|.*\|\s*$/.test(t)) {
      if (/^\s*\|[\s:-]+\|\s*$/.test(t)) continue;
      const cells = t
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => cleanMarks(c))
        .filter(Boolean);
      if (cells.length) out.push({ kind: 'bullet', text: cells.join('  |  ') });
    } else {
      out.push({ kind: 'body', text: cleanMarks(t.trim()) });
    }
  }
  return out;
}

function toAsciiPdfSafe(s: string): string {
  return String(s || '')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/±/g, '+/-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≈/g, '~')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteral(s: string): string {
  return toAsciiPdfSafe(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w.length > maxChars ? `${w.slice(0, maxChars - 1)}-` : w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w.length > maxChars ? w.slice(0, maxChars) : w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Generates a valid multi-page A4 PDF (v1.4) using built-in Helvetica / Helvetica-Bold fonts.
 */
export function generatePdfBytes(title: string, markdownText: string): Uint8Array {
  const parsed = parseMarkdownLines(title, markdownText);

  interface DrawLine {
    font: 'F1' | 'F2'; // F1 = Helvetica, F2 = Helvetica-Bold
    size: number;
    x: number;
    y: number;
    text: string;
  }

  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 48;
  const topY = pageHeight - 54;
  const bottomY = 48;

  const pages: DrawLine[][] = [[]];
  let curY = topY;

  const newPageIfNeeded = (neededHeight: number) => {
    if (curY - neededHeight < bottomY) {
      pages.push([]);
      curY = topY;
    }
  };

  for (const item of parsed) {
    if (item.kind === 'blank') {
      curY -= 8;
      continue;
    }
    const isBold = item.kind === 'title' || item.kind === 'h1' || item.kind === 'h2';
    const size = item.kind === 'title' ? 16 : item.kind === 'h1' ? 13 : item.kind === 'h2' ? 11.5 : 10.5;
    const lineH = size + 5;
    const indent = item.kind === 'bullet' ? 14 : 0;
    const maxChars = item.kind === 'title' ? 56 : item.kind === 'h1' ? 68 : item.kind === 'h2' ? 74 : 84;
    const prefix = item.kind === 'bullet' ? '- ' : '';
    const wrapped = wrapText(toAsciiPdfSafe(prefix + item.text), maxChars);

    if (item.kind === 'h1' || item.kind === 'h2') curY -= 4;
    for (let i = 0; i < wrapped.length; i++) {
      newPageIfNeeded(lineH);
      pages[pages.length - 1].push({
        font: isBold ? 'F2' : 'F1',
        size,
        x: marginX + (i > 0 && indent ? indent + 8 : indent),
        y: curY,
        text: wrapped[i],
      });
      curY -= lineH;
    }
    if (item.kind === 'title') curY -= 4;
  }

  // Build PDF objects:
  // 1 = Catalog, 2 = Pages, 3 = F1 (Helvetica), 4 = F2 (Helvetica-Bold)
  // Then for each page i: (5 + 2*i) = Page object, (6 + 2*i) = Content stream
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.byteLength;
  };

  pushStr('%PDF-1.4\n');

  const writeObj = (objNum: number, body: string) => {
    offsets[objNum] = bytePos;
    pushStr(`${objNum} 0 obj\n${body}\nendobj\n`);
  };

  const pageKids: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageKids.push(`${5 + i * 2} 0 R`);
  }

  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObj(2, `<< /Type /Pages /Kids [${pageKids.join(' ')}] /Count ${pages.length} >>`);
  writeObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  pages.forEach((lines, idx) => {
    const pageObjNum = 5 + idx * 2;
    const contentObjNum = 6 + idx * 2;
    const ops: string[] = [];
    for (const ln of lines) {
      ops.push(`BT /${ln.font} ${ln.size} Tf 1 0 0 1 ${ln.x} ${ln.y} Tm (${escapePdfLiteral(ln.text)}) Tj ET`);
    }
    // Page footer
    ops.push(
      `BT /F1 8.5 Tf 1 0 0 1 ${marginX} 26 Tm (NASU AI - Page ${idx + 1} of ${pages.length}) Tj ET`
    );
    const stream = ops.join('\n');
    const streamByteLen = encoder.encode(stream).byteLength;

    writeObj(
      pageObjNum,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
    writeObj(contentObjNum, `<< /Length ${streamByteLen} >>\nstream\n${stream}\nendstream`);
  });

  const totalObjs = 5 + pages.length * 2;
  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    const off = String(offsets[i] || 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.byteLength;
  }
  return out;
}

function escapeRtfUnicode(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (s[i] === '\\' || s[i] === '{' || s[i] === '}') {
      out += `\\${s[i]}`;
    } else if (code >= 32 && code <= 126) {
      out += s[i];
    } else if (code === 9) {
      out += '\\tab ';
    } else if (code < 65536) {
      // Signed 16-bit integer per RTF spec + '?' ANSI replacement
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    }
  }
  return out;
}

/**
 * Generates a valid Rich Text Format (.rtf) Word document supporting both English and Arabic.
 * Opens cleanly in Microsoft Word, Apple Pages, iOS QuickLook, Android Office, and Google Docs.
 */
export function generateWordRtfBytes(title: string, markdownText: string): Uint8Array {
  const parsed = parseMarkdownLines(title, markdownText);
  const parts: string[] = [
    '{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fswiss\\fcharset0 Arial;}{\\f1\\fswiss\\fcharset178 Arial;}}\\viewkind4\\uc1',
  ];

  for (const item of parsed) {
    if (item.kind === 'blank') {
      parts.push('\\pard\\par');
      continue;
    }
    const dir = ARABIC_RE.test(item.text) ? '\\rtlpar\\qr' : '\\ltrpar\\ql';
    const font = ARABIC_RE.test(item.text) ? '\\f1' : '\\f0';
    if (item.kind === 'title') {
      parts.push(`\\pard${dir}\\sa180\\b\\fs32${font} ${escapeRtfUnicode(item.text)}\\b0\\par`);
    } else if (item.kind === 'h1') {
      parts.push(`\\pard${dir}\\sb140\\sa100\\b\\fs26${font} ${escapeRtfUnicode(item.text)}\\b0\\par`);
    } else if (item.kind === 'h2') {
      parts.push(`\\pard${dir}\\sb100\\sa60\\b\\fs24${font} ${escapeRtfUnicode(item.text)}\\b0\\par`);
    } else if (item.kind === 'bullet') {
      parts.push(`\\pard${dir}\\li360\\sa60\\fs22${font} \\u8226?  ${escapeRtfUnicode(item.text)}\\par`);
    } else {
      parts.push(`\\pard${dir}\\sa80\\fs22${font} ${escapeRtfUnicode(item.text)}\\par`);
    }
  }

  parts.push('}');
  return new TextEncoder().encode(parts.join('\n'));
}
