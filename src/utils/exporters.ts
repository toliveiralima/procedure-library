import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { ProcedureDocument } from '../types/procedure.ts';
import { downloadJson, triggerDownload } from './download.ts';
import {
  formatPtBrDate,
  getCategoryLabel,
  isChecklistActive,
  stripUnsafeControlChars,
} from './procedureLogic.ts';

function cleanText(text: string | undefined, fallback = ''): string {
  const cleaned = stripUnsafeControlChars(text ?? '').trim();
  return cleaned || fallback;
}

function escapeYamlScalar(value: string): string {
  return stripUnsafeControlChars(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

function escapeMdTableCell(value: string): string {
  return stripUnsafeControlChars(value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

export function assertExportableDocument(doc: ProcedureDocument): void {
  if (!doc || !cleanText(doc.id) || !cleanText(doc.title)) {
    throw new Error(
      'Não é possível exportar: o documento precisa ter código e título preenchidos.'
    );
  }
  const hasAnyContent =
    doc.steps.length > 0 ||
    doc.params.length > 0 ||
    doc.safetyItems.length > 0 ||
    cleanText(doc.safetySummary).length > 0;
  if (!hasAnyContent) {
    throw new Error(
      'Não há conteúdo suficiente para exportar (adicione parâmetros, segurança ou etapas).'
    );
  }
}

export function safeFilename(doc: ProcedureDocument, ext: string): string {
  const normalizedId = stripUnsafeControlChars(doc.id)
    .replace(/[^a-zA-Z0-9_-]+/g, '_');
  let start = 0;
  let end = normalizedId.length;
  while (start < end && '_-'.includes(normalizedId.charAt(start))) start++;
  while (end > start && '_-'.includes(normalizedId.charAt(end - 1))) end--;
  const cleanId = normalizedId.slice(start, end);
  const cleanVer = stripUnsafeControlChars(doc.version)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .replace(/\.{2,}/g, '.');
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '') || 'txt';
  return `${cleanId || 'documento'}_${cleanVer || 'v1'}.${cleanExt}`;
}

export function buildMarkdownContent(doc: ProcedureDocument): string {
  assertExportableDocument(doc);
  const title = cleanText(doc.title);
  const safetySummary = cleanText(
    doc.safetySummary,
    'Sem aviso técnico adicional registrado.'
  );
  const lines: string[] = [
    '---',
    `id: "${escapeYamlScalar(doc.id)}"`,
    `versao: "${escapeYamlScalar(doc.version)}"`,
    `status: "${escapeYamlScalar(doc.status)}"`,
    `categoria: "${escapeYamlScalar(getCategoryLabel(doc.category))}"`,
    `responsavel_declarado: "${escapeYamlScalar(cleanText(doc.author, 'Não informado'))}"`,
    `modelo_origem: "${escapeYamlScalar(cleanText(doc.originTemplate, 'N/A'))}"`,
    ...(doc.originUrl
      ? [`url_origem: "${escapeYamlScalar(doc.originUrl)}"`]
      : []),
    `atualizado_em: "${escapeYamlScalar(formatPtBrDate(doc.updatedAt))}"`,
    ...(doc.lastApproval
      ? [
          `revisao_local: "${escapeYamlScalar(`${doc.lastApproval.decision} por ${doc.lastApproval.reviewer} em ${formatPtBrDate(doc.lastApproval.decidedAt)}`)}"`,
        ]
      : []),
    `dados_demo: ${Boolean(doc.isDemoData)}`,
    '---',
    '',
    `# ${title.replace(/\r?\n/g, ' ')}`,
    '',
    `> **Aviso de revisão técnica:** ${safetySummary.replace(/\r?\n/g, ' ')}`,
    ...(doc.lastApproval
      ? [
          '',
          `> **Registro de revisão local (não autenticado):** ${cleanText(doc.lastApproval.decision)} por ${cleanText(doc.lastApproval.reviewer)} em ${formatPtBrDate(doc.lastApproval.decidedAt)}${cleanText(doc.lastApproval.comment) ? ` — ${cleanText(doc.lastApproval.comment)}` : ''}`,
        ]
      : []),
    '',
    '## 1. Identificação e Parâmetros Nominais',
    '',
    ...(doc.params.length > 0
      ? [
          '| Parâmetro | Valor |',
          '| --- | --- |',
          ...doc.params.map(
            (p) =>
              `| ${escapeMdTableCell(p.label)} | ${escapeMdTableCell(p.value)} |`
          ),
        ]
      : ['*Nenhum parâmetro nominal cadastrado.*']),
    '',
    '## 2. Pré-requisitos, Riscos e EPIs',
    '',
    ...(doc.safetyItems.length > 0
      ? doc.safetyItems.map(
          (s) =>
            `- **${cleanText(s.label, 'Segurança')}:** ${cleanText(s.text)}`
        )
      : ['- *Nenhum item adicional de EPI ou risco cadastrado.*']),
    '',
    '## 3. Etapas e Itens de Verificação',
    '',
    ...(doc.steps.length > 0
      ? doc.steps.map((st, idx) => {
          const checkPrefix = isChecklistActive(doc)
            ? `[${st.checked ? 'x' : ' '}] `
            : '';
          const stTitle = cleanText(st.title, `Etapa ${idx + 1}`).replace(
            /\r?\n/g,
            ' '
          );
          const stDetail = cleanText(st.detail, 'Sem detalhamento adicional.');
          const stNote = cleanText(st.note);
          return stNote
            ? `${idx + 1}. ${checkPrefix}**${stTitle}**\n   - ${stDetail}\n   - *Observação de inspeção:* ${stNote}`
            : `${idx + 1}. ${checkPrefix}**${stTitle}**\n   - ${stDetail}`;
        })
      : ['*Nenhuma etapa ou item de verificação cadastrado.*']),
    '',
    '---',
    '*Exportado localmente pelo Procedure Library. Registro de autoria declarada, sem assinatura digital autenticada.*',
    '',
  ];
  return lines.join('\n');
}

export function exportDocumentAsMarkdown(doc: ProcedureDocument): string {
  const md = buildMarkdownContent(doc);
  const filename = safeFilename(doc, 'md');
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, filename);
  return filename;
}

export function buildPdfDocument(doc: ProcedureDocument): jsPDF {
  assertExportableDocument(doc);
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pdf.internal.pageSize.getHeight() - 56) {
      pdf.addPage();
      y = 52;
    }
  };

  // Top Header Band
  const headerText = `Procedure Library  |  ${cleanText(doc.id)}  ·  ${cleanText(doc.version)}  ·  ${cleanText(doc.status)}`;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  const headerLines = pdf.splitTextToSize(headerText, contentWidth - 24);
  const headerH = Math.max(32, headerLines.length * 14 + 14);
  pdf.setFillColor(0, 74, 198);
  pdf.rect(margin, y - 16, contentWidth, headerH, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.text(headerLines, margin + 12, y + 2);
  y += headerH + 10;

  // Title
  pdf.setTextColor(23, 23, 23);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  const titleLines = pdf.splitTextToSize(cleanText(doc.title), contentWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 20 + 8;

  // Metadata
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(82, 82, 82);
  const metaLines = pdf.splitTextToSize(
    `Responsável declarado: ${cleanText(doc.author, 'Não informado')}   |   Atualizado: ${formatPtBrDate(doc.updatedAt)}   |   Origem: ${cleanText(doc.originTemplate, 'N/A')}`,
    contentWidth
  );
  pdf.text(metaLines, margin, y);
  y += metaLines.length * 13 + 8;

  // Warning Box
  pdf.setFillColor(254, 243, 199);
  pdf.setDrawColor(217, 119, 6);
  const warnLines = pdf.splitTextToSize(
    `Aviso de revisão técnica: ${cleanText(doc.safetySummary, 'Requer validação por responsável técnico qualificado.')}`,
    contentWidth - 20
  );
  const warnHeight = warnLines.length * 13 + 16;
  pdf.rect(margin, y, contentWidth, warnHeight, 'FD');
  pdf.setTextColor(120, 53, 15);
  pdf.setFontSize(9);
  pdf.text(warnLines, margin + 10, y + 15);
  y += warnHeight + 20;

  // Section 1: Parameters
  ensureSpace(40);
  pdf.setTextColor(0, 74, 198);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('1. Identificação e Parâmetros Nominais', margin, y);
  y += 14;

  pdf.setFontSize(9.5);
  pdf.setTextColor(23, 23, 23);
  if (doc.params.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.text('Nenhum parâmetro nominal cadastrado.', margin, y);
    y += 16;
  } else {
    doc.params.forEach((param, idx) => {
      const labelLines = pdf.splitTextToSize(cleanText(param.label, 'Parâmetro'), 140);
      const valLines = pdf.splitTextToSize(
        cleanText(param.value, '—'),
        contentWidth - 166
      );
      const rowH = Math.max(labelLines.length, valLines.length) * 13 + 10;
      ensureSpace(rowH + 2);
      if (idx % 2 === 0) {
        pdf.setFillColor(247, 248, 250);
        pdf.rect(margin, y - 4, contentWidth, rowH, 'F');
      }
      pdf.setDrawColor(226, 229, 233);
      pdf.rect(margin, y - 4, contentWidth, rowH, 'S');
      pdf.setFont('helvetica', 'bold');
      pdf.text(labelLines, margin + 8, y + 9);
      pdf.setFont('helvetica', 'normal');
      pdf.text(valLines, margin + 156, y + 9);
      y += rowH;
    });
  }
  y += 14;

  // Section 2: Safety
  ensureSpace(40);
  pdf.setTextColor(0, 74, 198);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('2. Pré-requisitos, Riscos e EPIs', margin, y);
  y += 16;

  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  if (doc.safetyItems.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.text('Nenhum item adicional de EPI ou risco cadastrado.', margin, y);
    y += 16;
  } else {
    for (const item of doc.safetyItems) {
      const line = `${cleanText(item.label, 'Segurança')}: ${cleanText(item.text)}`;
      const wrapped = pdf.splitTextToSize(line, contentWidth - 10);
      ensureSpace(wrapped.length * 14 + 6);
      pdf.setFont('helvetica', 'normal');
      pdf.text(wrapped, margin + 6, y);
      y += wrapped.length * 14 + 6;
    }
  }
  y += 10;

  // Section 3: Steps
  ensureSpace(40);
  pdf.setTextColor(0, 74, 198);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('3. Etapas e Itens de Verificação', margin, y);
  y += 16;

  if (doc.steps.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(10);
    pdf.setTextColor(67, 70, 85);
    pdf.text('Nenhuma etapa ou item de verificação cadastrado.', margin, y);
    y += 18;
  } else {
    doc.steps.forEach((step, idx) => {
      const prefix = isChecklistActive(doc)
        ? `[${step.checked ? 'X' : ' '}] `
        : '';
      const headLines = pdf.splitTextToSize(
        `${idx + 1}. ${prefix}${cleanText(step.title, `Etapa ${idx + 1}`)}`,
        contentWidth - 12
      );
      const detailLines = pdf.splitTextToSize(
        cleanText(step.detail, 'Sem detalhamento adicional.'),
        contentWidth - 18
      );
      const noteText = cleanText(step.note);
      const noteLines = noteText
        ? pdf.splitTextToSize(
            `Observação de inspeção: ${noteText}`,
            contentWidth - 18
          )
        : [];
      const blockH =
        headLines.length * 14 +
        detailLines.length * 13 +
        (noteLines.length > 0 ? noteLines.length * 12 + 4 : 0) +
        16;
      ensureSpace(blockH);

      pdf.setDrawColor(195, 198, 215);
      pdf.rect(margin, y - 4, contentWidth, blockH - 4);
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.text(headLines, margin + 8, y + 10);
      y += headLines.length * 14 + 10;

      pdf.setTextColor(67, 70, 85);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.text(detailLines, margin + 12, y);
      y += detailLines.length * 13 + 4;

      if (noteLines.length > 0) {
        pdf.setTextColor(30, 58, 138);
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(9);
        pdf.text(noteLines, margin + 12, y);
        y += noteLines.length * 12;
      }
      y += 8;
    });
  }

  if (doc.lastApproval) {
    ensureSpace(44);
    const approvalLines = pdf.splitTextToSize(
      `Registro de revisão local (não autenticado): ${cleanText(doc.lastApproval.decision)} por ${cleanText(doc.lastApproval.reviewer)} em ${formatPtBrDate(doc.lastApproval.decidedAt)}${cleanText(doc.lastApproval.comment) ? ` — ${cleanText(doc.lastApproval.comment)}` : ''}`,
      contentWidth - 16
    );
    pdf.setDrawColor(195, 198, 215);
    pdf.rect(margin, y, contentWidth, approvalLines.length * 13 + 14);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(approvalLines, margin + 8, y + 14);
    y += approvalLines.length * 13 + 22;
  }

  // Footer
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(8.5);
    pdf.setTextColor(115, 118, 134);
    pdf.text(
      `Procedure Library · Acervo local · ${cleanText(doc.id)} (${cleanText(doc.version)}) · Página ${p}/${pages}`,
      margin,
      pdf.internal.pageSize.getHeight() - 28
    );
  }

  return pdf;
}

export function exportDocumentAsPdf(doc: ProcedureDocument): string {
  const pdf = buildPdfDocument(doc);
  const filename = safeFilename(doc, 'pdf');
  pdf.save(filename);
  return filename;
}

export function buildDocxDocument(doc: ProcedureDocument): Document {
  assertExportableDocument(doc);
  const paramRows = doc.params.map(
    (p) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: cleanText(p.label, 'Parâmetro'), bold: true }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            children: [new Paragraph(cleanText(p.value, '—'))],
          }),
        ],
      })
  );

  return new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: cleanText(doc.title),
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Código: ${cleanText(doc.id)}   |   Versão: ${cleanText(doc.version)}   |   Status: ${cleanText(doc.status)}`,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            text: `Responsável declarado: ${cleanText(doc.author, 'Não informado')} | Atualização: ${formatPtBrDate(doc.updatedAt)} | Origem: ${cleanText(doc.originTemplate, 'N/A')}`,
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Aviso de revisão técnica: ',
                bold: true,
              }),
              new TextRun(
                cleanText(
                  doc.safetySummary,
                  'Requer validação por responsável técnico qualificado.'
                )
              ),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            text: '1. Identificação e Parâmetros Nominais',
            heading: HeadingLevel.HEADING_2,
          }),
          ...(paramRows.length > 0
            ? [
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: paramRows,
                }),
              ]
            : [new Paragraph('Nenhum parâmetro nominal cadastrado.')]),
          new Paragraph({ text: '' }),
          new Paragraph({
            text: '2. Pré-requisitos, Riscos e EPIs',
            heading: HeadingLevel.HEADING_2,
          }),
          ...(doc.safetyItems.length > 0
            ? doc.safetyItems.map(
                (s) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [
                      new TextRun({
                        text: `${cleanText(s.label, 'Segurança')}: `,
                        bold: true,
                      }),
                      new TextRun(cleanText(s.text)),
                    ],
                  })
              )
            : [new Paragraph('Nenhum item adicional de EPI ou risco cadastrado.')]),
          new Paragraph({ text: '' }),
          new Paragraph({
            text: '3. Etapas e Itens de Verificação',
            heading: HeadingLevel.HEADING_2,
          }),
          ...(doc.steps.length > 0
            ? doc.steps.flatMap((st, idx) => {
                const checkPrefix = isChecklistActive(doc)
                  ? `[${st.checked ? 'X' : ' '}] `
                  : '';
                const noteText = cleanText(st.note);
                return [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${idx + 1}. ${checkPrefix}${cleanText(st.title, `Etapa ${idx + 1}`)}`,
                        bold: true,
                      }),
                    ],
                  }),
                  new Paragraph({
                    text: cleanText(st.detail, 'Sem detalhamento adicional.'),
                  }),
                  ...(noteText
                    ? [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: `Observação de inspeção: ${noteText}`,
                              italics: true,
                            }),
                          ],
                        }),
                      ]
                    : []),
                ];
              })
            : [new Paragraph('Nenhuma etapa ou item de verificação cadastrado.')]),
          ...(doc.lastApproval
            ? [
                new Paragraph({ text: '' }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: 'Registro de revisão local (não autenticado): ',
                      bold: true,
                    }),
                    new TextRun(
                      `${cleanText(doc.lastApproval.decision)} por ${cleanText(doc.lastApproval.reviewer)} em ${formatPtBrDate(doc.lastApproval.decidedAt)}${cleanText(doc.lastApproval.comment) ? ` — ${cleanText(doc.lastApproval.comment)}` : ''}`
                    ),
                  ],
                }),
              ]
            : []),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Exportado localmente pelo Procedure Library. Registro de autoria declarada, sem assinatura digital autenticada.',
                italics: true,
              }),
            ],
          }),
        ],
      },
    ],
  });
}

export async function exportDocumentAsDocx(
  doc: ProcedureDocument
): Promise<string> {
  const docxDoc = buildDocxDocument(doc);
  const blob = await Packer.toBlob(docxDoc);
  const filename = safeFilename(doc, 'docx');
  triggerDownload(blob, filename);
  return filename;
}

export { downloadJson };
