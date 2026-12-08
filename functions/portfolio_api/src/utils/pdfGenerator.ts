/**
 * Generates a clean, valid single-page PDF (%PDF-1.4) using only verified
 * portfolio data stored in Catalyst Data Store (never fabricated fields).
 */
function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 84): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildPortfolioPdfBuffer(params: {
  fullName: string;
  targetRole: string;
  email: string;
  phone?: string;
  summary: string;
  skills: string[];
  projects: Array<{ title: string; summary: string }>;
  education: string;
}): Buffer {
  const ops: string[] = [];
  let y = 752;

  const drawLine = (text: string, size: number, bold = false, indent = 48) => {
    if (y < 48) return;
    const font = bold ? 'F2' : 'F1';
    ops.push(`BT /${font} ${size} Tf ${indent} ${y} Td (${escapePdfText(text)}) Tj ET`);
    y -= size + 5;
  };

  const drawParagraph = (text: string, size = 10, indent = 48, maxChars = 86) => {
    for (const line of wrapLine(text, maxChars)) {
      drawLine(line, size, false, indent);
    }
  };

  drawLine(params.fullName || 'Hariharan', 18, true);
  drawLine(params.targetRole, 12, true);
  const contactLine = [params.email, params.phone].filter(Boolean).join('  |  ');
  if (contactLine) drawLine(contactLine, 10, false);
  y -= 8;

  drawLine('PROFESSIONAL SUMMARY', 11, true);
  drawParagraph(params.summary, 10);
  y -= 8;

  drawLine('EDUCATION', 11, true);
  drawParagraph(params.education, 10);
  y -= 8;

  if (params.skills.length > 0) {
    drawLine('KEY SKILLS', 11, true);
    drawParagraph(params.skills.join('  •  '), 10);
    y -= 8;
  }

  if (params.projects.length > 0) {
    drawLine('PROJECTS', 11, true);
    for (const proj of params.projects) {
      drawLine(proj.title, 10, true);
      drawParagraph(proj.summary, 9.5, 56, 82);
      y -= 4;
    }
  }

  const streamContent = ops.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
