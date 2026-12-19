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
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  const bottom = pageHeight - 54;
  let y = 54;
  const brief = analysis.brief || {};
  const findings = analysis.findings || [];
  const questions = analysis.questions || [];
  const confirmed = findings.filter((f) => f.classification === 'confirmed');
  const open = findings.filter((f) => f.classification !== 'confirmed');
  const isTbc = (value) => !value || /to be confirmed|^none\b/i.test(String(value).trim());
  const display = (value) => isTbc(value) ? 'To be confirmed' : String(value);

  const newPage = () => { doc.addPage(); y = 54; };
  const ensureSpace = (height = 24) => { if (y + height > bottom) newPage(); };
  const writeLines = (text, { size = 9.5, color = [48, 48, 45], bold = false, indent = 0, leading = 13 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text ?? ''), contentWidth - indent);
    for (const line of lines) { ensureSpace(leading); doc.text(line, margin + indent, y); y += leading; }
  };
  const section = (title, subtitle = '') => {
    ensureSpace(subtitle ? 54 : 38);
    y += 7;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20, 20, 19);
    doc.text(title, margin, y); y += 7;
    doc.setDrawColor(218, 218, 212); doc.setLineWidth(0.7); doc.line(margin, y, pageWidth - margin, y); y += 13;
    if (subtitle) { writeLines(subtitle, { size: 8.5, color: [105, 105, 98], leading: 11 }); y += 3; }
  };
  const field = (label, value) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(105, 105, 98);
    doc.text(label.toUpperCase(), margin, y); y += 11;
    writeLines(display(value), { size: 9.5, color: [35, 35, 32], leading: 13 }); y += 5;
  };
  const card = ({ title, status, detail, quote, source, priority }) => {
    const statusColor = status === 'confirmed' ? [22, 101, 52] : status === 'unclear' ? [154, 52, 18] : [75, 85, 99];
    const wrappedTitle = doc.splitTextToSize(String(title || 'Requirement'), contentWidth - 100);
    const wrappedDetail = detail ? doc.splitTextToSize(String(detail), contentWidth - 20) : [];
    const wrappedQuote = quote ? doc.splitTextToSize(`Evidence: "${quote}"`, contentWidth - 20) : [];
    const wrappedSource = source ? doc.splitTextToSize(`Source: ${source}`, contentWidth - 20) : [];
    const height = 20 + wrappedTitle.length * 12 + wrappedDetail.length * 11 + wrappedQuote.length * 11 + wrappedSource.length * 10 + 12;
    ensureSpace(Math.min(height, bottom - 54));
    doc.setFillColor(250, 250, 248); doc.setDrawColor(229, 229, 224); doc.roundedRect(margin, y - 9, contentWidth, height, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...statusColor);
    doc.text([status || 'scope', priority].filter(Boolean).join(' · ').toUpperCase(), pageWidth - margin - 8, y + 1, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.2); doc.setTextColor(28, 28, 26);
    doc.text(wrappedTitle, margin + 9, y + 1); y += wrappedTitle.length * 12 + 5;
    if (wrappedDetail.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.4); doc.setTextColor(75, 75, 70); doc.text(wrappedDetail, margin + 9, y); y += wrappedDetail.length * 11 + 3; }
    if (wrappedQuote.length) { doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(75, 75, 70); doc.text(wrappedQuote, margin + 9, y); y += wrappedQuote.length * 11 + 2; }
    if (wrappedSource.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120, 120, 113); doc.text(wrappedSource, margin + 9, y); y += wrappedSource.length * 10 + 2; }
    y = Math.max(y, y - 1) + 8;
  };

  // Title page header and document control
  doc.setFillColor(20, 20, 19); doc.rect(0, 0, pageWidth, 12, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor(20, 20, 19);
  const titleLines = doc.splitTextToSize(String(brief.title || 'Project Scope'), contentWidth);
  doc.text(titleLines, margin, y); y += titleLines.length * 23 + 4;
  writeLines('PROJECT SCOPE & DELIVERY PLAN', { size: 8, bold: true, color: [100, 100, 93], leading: 11 });
  y += 8;
  const generated = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const metaRows = [
    ['Project type', `${analysis.projectType?.label || 'To be confirmed'} (AI interpretation)`],
    ['Scope status', 'Human-reviewed working scope'],
    ['Completeness', `${analysis.metrics?.completenessScore ?? 0}%`],
    ['Prepared by', reviewerName || 'Not specified'],
    ['Generated', generated],
  ];
  const metaHeight = metaRows.length * 27 + 14;
  doc.setFillColor(247, 247, 244); doc.setDrawColor(229, 229, 224); doc.roundedRect(margin, y, contentWidth, metaHeight, 4, 4, 'FD');
  let metaY = y + 17;
  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(100, 100, 93); doc.text(label.toUpperCase(), margin + 12, metaY);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(35, 35, 32); doc.text(String(value), margin + 116, metaY);
    metaY += 25;
  }
  y += metaHeight + 20;

  section('1. Executive Scope Summary');
  writeLines(display(brief.overview), { size: 10, color: [35, 35, 32], leading: 15 });
  y += 7;
  writeLines(`This scope separates ${confirmed.length} confirmed requirement(s) from ${open.length} unresolved item(s). Unconfirmed items are not treated as committed project work.`, { size: 9, color: [90, 90, 84], leading: 13 });

  section('2. Project Context & Delivery Parameters');
  field('Project type', `${analysis.projectType?.label || 'To be confirmed'} (AI interpretation)`);
  field('Target users and roles', brief.targetUsers);
  field('Timeline / deadline', brief.timeline);
  field('Responsibilities', brief.responsibilities);
  field('Budget and payment', findings.find((f) => /budget|payment/i.test(`${f.title} ${f.category}`) && f.classification === 'confirmed')?.title || 'To be confirmed');

  section('3. Confirmed Scope & Deliverables', 'Items below are based on confirmed findings or the reviewed brief. Each item includes available traceability evidence.');
  const uniqueDeliverables = (brief.confirmedDeliverables || []).filter((d) => !isTbc(d));
  if (!uniqueDeliverables.length && !confirmed.length) writeLines('No deliverables are confirmed yet.', { color: [105, 105, 98] });
  uniqueDeliverables.forEach((deliverable) => {
    const related = confirmed.find((f) => f.title === deliverable || deliverable.includes(f.title));
    card({ title: deliverable, status: 'confirmed', detail: related?.category, quote: related?.quote, source: related?.sourceLabel });
  });
  confirmed.filter((f) => !uniqueDeliverables.some((d) => d === f.title || d.includes(f.title))).forEach((f) => card({ title: f.title, status: 'confirmed', detail: f.category, quote: f.quote, source: f.sourceLabel }));

  section('4. Developer Task Breakdown', 'Tasks are listed only when the related requirement is confirmed. Open decisions are listed separately in Section 5.');
  const confirmedChecklist = (brief.checklist || []).filter((item) => item.confirmed && !isTbc(item.text));
  const tasks = confirmedChecklist.length ? confirmedChecklist.map((item) => item.text) : uniqueDeliverables;
  if (!tasks.length) writeLines('No confirmed developer tasks yet.', { color: [105, 105, 98] });
  tasks.forEach((task, index) => {
    ensureSpace(22);
    doc.setDrawColor(130, 130, 122); doc.rect(margin + 1, y - 8, 9, 9);
    writeLines(`${index + 1}. ${task}`, { size: 9.2, indent: 17, leading: 13 }); y += 2;
  });

  section('5. Open Scope, Dependencies & Client Decisions', 'These items require clarification before they can be treated as committed scope.');
  if (!open.length) writeLines('No unresolved findings.', { color: [22, 101, 52] });
  open.forEach((f) => card({ title: f.title, status: f.classification, detail: f.explanation, quote: f.quote, source: f.sourceLabel }));
  if (questions.length) {
    y += 3;
    writeLines('Questions requiring client input', { size: 9, bold: true, color: [40, 40, 38] }); y += 3;
    questions.forEach((q, index) => writeLines(`${index + 1}. [${String(q.priority || 'medium').toUpperCase()} - ${q.impactArea || 'Scope'}] ${q.question}`, { size: 8.8, indent: 8, leading: 12 }));
  }

  section('6. Acceptance & Sign-off');
  field('Confirmed acceptance criteria', brief.acceptanceCriteria);
  const acceptanceOpen = open.filter((f) => /accept|sign.?off|definition of done/i.test(`${f.title} ${f.category}`));
  if (acceptanceOpen.length) writeLines(`Pending: ${acceptanceOpen.map((f) => f.title).join('; ')}`, { size: 8.8, color: [154, 52, 18] });
  writeLines('Final sign-off method and any additional acceptance measures: To be confirmed unless stated above.', { size: 8.8, color: [90, 90, 84] });

  section('7. Risks & Conflicts');
  const risks = analysis.risks || [];
  if (!risks.length && !(analysis.contradictions || []).length) writeLines('No additional risk notes or conflicts were identified by the current analysis.', { color: [105, 105, 98] });
  risks.forEach((risk) => writeLines(`[${String(risk.severity || 'medium').toUpperCase()} - ${risk.type}] ${risk.title}: ${risk.description}`, { size: 8.8, leading: 12 }));
  (analysis.contradictions || []).forEach((item) => {
    writeLines(`Potential conflict: "${item.phraseA}" vs "${item.phraseB}". ${item.description}`, { size: 8.8, leading: 12 });
    if (item.sourceLabelA || item.sourceLabelB) writeLines(`Sources: ${item.sourceLabelA || 'Original request'}; ${item.sourceLabelB || 'Original request'}`, { size: 7.8, color: [105, 105, 98] });
  });

  section('8. Scope Boundaries & Notes');
  writeLines('Items not explicitly confirmed in this document remain outside the committed scope until the client and delivery team agree on them. No additional features, integrations, platforms, quantities, or delivery dates have been assumed.', { size: 9, leading: 13 });
  writeLines(`Source analysis coverage: ${analysis.metrics?.evidenceVerification?.verifiedQuotes ?? 0} of ${analysis.metrics?.evidenceVerification?.totalQuotedFindings ?? 0} quoted findings verified against the submitted source.`, { size: 8.5, color: [90, 90, 84] });

  section('Appendix A. Original Client Request', 'Preserved as submitted for traceability.');
  writeLines(originalText || 'No source text available.', { size: 8.5, color: [60, 60, 56], leading: 12 });

  // Consistent running footer and page numbers across the complete scope document.
  const pageCount = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    doc.setDrawColor(229, 229, 224); doc.setLineWidth(0.5); doc.line(margin, pageHeight - 37, pageWidth - margin, pageHeight - 37);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(125, 125, 118);
    doc.text('BriefReady | Project Scope & Delivery Plan', margin, pageHeight - 23);
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 23, { align: 'right' });
  }

  const slug = analysis.brief.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  doc.save(`${slug || 'briefready-brief'}.pdf`);
}
