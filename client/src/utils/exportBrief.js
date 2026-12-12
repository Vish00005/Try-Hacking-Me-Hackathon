import { jsPDF } from 'jspdf';

export function formatQuestionsText(questions) {
  if (!questions?.length) return 'No clarification questions.';
  return questions
    .map((q, i) => `${i + 1}. [${q.priority.toUpperCase()} — ${q.impactArea}] ${q.question}`)
    .join('\n');
}

export function formatBriefAsMarkdown(analysis, originalText, reviewerName = '') {
  const { brief, projectType, findings, questions, risks, contradictions } = analysis;
  const confirmed = findings.filter((f) => f.classification === 'confirmed');
  const unclear = findings.filter((f) => f.classification === 'unclear');
  const missing = findings.filter((f) => f.classification === 'missing');

  const lines = [
    `# ${brief.title}`,
    '',
    `**Project Type (AI Interpretation):** ${projectType.label}`,
    `**Status:** Human-Reviewed Draft`,
    reviewerName ? `**Reviewed By:** ${reviewerName}` : null,
    `**Generated:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`,
    '',
    '---',
    '',
    '## 1. Project Overview',
    brief.overview,
    '',
    `- **Target Users:** ${brief.targetUsers}`,
    `- **Timeline / Deadline:** ${brief.timeline}`,
    `- **Responsibilities:** ${brief.responsibilities}`,
    `- **Acceptance Criteria:** ${brief.acceptanceCriteria}`,
    '',
    '## 2. Confirmed Deliverables',
    ...brief.confirmedDeliverables.map((d) => `- ${d}`),
    '',
    '## 3. Open Scope Decisions (To Be Confirmed)',
    ...brief.openDecisions.map((d) => `- ${d}`),
    '',
    '## 4. Readiness & Deliverables Checklist',
    ...brief.checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`),
    '',
    '## 5. Evidence-Backed Findings',
    `### Confirmed (${confirmed.length})`,
    ...(confirmed.length
      ? confirmed.map((f) => `- **${f.title}** — Quote: "${f.quote}"`)
      : ['- None']),
    '',
    `### Unclear / Vague (${unclear.length})`,
    ...(unclear.length
      ? unclear.map((f) => `- **${f.title}** — Quote: "${f.quote}" (${f.explanation})`)
      : ['- None']),
    '',
    `### Missing Decisions (${missing.length})`,
    ...(missing.length
      ? missing.map((f) => `- **${f.title}** — ${f.explanation}`)
      : ['- None']),
    '',
  ];

  if (contradictions?.length) {
    lines.push('## 6. Potential Contradictions');
    contradictions.forEach((c) => {
      lines.push(`- "${c.phraseA}" vs "${c.phraseB}" — ${c.description}`);
    });
    lines.push('');
  }

  lines.push('## Prioritised Client Questions');
  questions.forEach((q, i) => {
    lines.push(`${i + 1}. **[${q.priority.toUpperCase()}]** (${q.impactArea}) ${q.question}`);
  });
  lines.push('');

  if (risks?.length) {
    lines.push('## Project Risk Notes');
    risks.forEach((r) => {
      lines.push(`- **[${r.severity.toUpperCase()} · ${r.type}] ${r.title}:** ${r.description}`);
    });
    lines.push('');
  }

  lines.push('---', '', '## Original Client Request (Preserved Verbatim)', `> ${originalText}`);

  return lines.filter((l) => l !== null).join('\n');
}

export function exportBriefAsPdf(analysis, originalText, reviewerName = '') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text, size = 12) => {
    ensureSpace(32);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(20, 20, 19);
    doc.text(text, margin, y);
    y += 6;
    doc.setDrawColor(229, 229, 224);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addParagraph = (text, { bold = false, size = 10, color = [40, 40, 38], indent = 0 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(String(text || ''), maxWidth - indent);
    for (const line of wrapped) {
      ensureSpace(16);
      doc.text(line, margin + indent, y);
      y += 14;
    }
  };

  // Document Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 19);
  doc.text(analysis.brief.title, margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(92, 92, 87);
  const meta = [
    `Project Type (AI Interpretation): ${analysis.projectType.label}`,
    `Completeness: ${analysis.metrics.completenessScore}%`,
    reviewerName ? `Approved by: ${reviewerName}` : 'Human-Reviewed Brief',
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
  ].join('  |  ');
  doc.text(meta, margin, y);
  y += 20;

  // Overview
  addHeading('1. Scope & Timeline Overview');
  addParagraph(analysis.brief.overview);
  y += 4;
  addParagraph(`Target Users: ${analysis.brief.targetUsers}`, { size: 9.5 });
  addParagraph(`Timeline / Deadline: ${analysis.brief.timeline}`, { size: 9.5 });
  addParagraph(`Responsibilities: ${analysis.brief.responsibilities}`, { size: 9.5 });
  addParagraph(`Acceptance Criteria: ${analysis.brief.acceptanceCriteria}`, { size: 9.5 });

  // Deliverables
  addHeading('2. Confirmed Deliverables');
  analysis.brief.confirmedDeliverables.forEach((d) => {
    addParagraph(`• ${d}`, { indent: 8 });
  });

  // Open Decisions
  addHeading('3. Open Decisions (To Be Confirmed)');
  analysis.brief.openDecisions.forEach((d) => {
    addParagraph(`• ${d}`, { indent: 8 });
  });

  // Checklist
  addHeading('4. Deliverables & Readiness Checklist');
  analysis.brief.checklist.forEach((c) => {
    const box = c.done ? '[x]' : '[ ]';
    addParagraph(`${box} ${c.text}`, { indent: 8 });
  });

  // Prioritised Questions
  addHeading('5. Prioritised Client Questions');
  analysis.questions.forEach((q, idx) => {
    addParagraph(`${idx + 1}. [${q.priority.toUpperCase()} · ${q.impactArea}] ${q.question}`, {
      indent: 4,
    });
  });

  // Findings Summary
  addHeading('6. Evidence-Backed Findings');
  analysis.findings.forEach((f) => {
    const label = f.classification.toUpperCase();
    const quotePart = f.quote ? ` — Quote: "${f.quote}"` : '';
    addParagraph(`[${label}] ${f.title}${quotePart}`, { bold: true, size: 9.5 });
    addParagraph(f.explanation, { size: 9, color: [92, 92, 87], indent: 10 });
    y += 2;
  });

  // Original Request
  addHeading('7. Original Request (Preserved Verbatim)');
  addParagraph(originalText, { size: 9.5, color: [60, 60, 56] });

  const slug = analysis.brief.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  doc.save(`${slug || 'briefready-brief'}.pdf`);
}
