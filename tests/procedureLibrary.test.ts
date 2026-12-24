import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Packer } from 'docx';
import {
  buildServiceWorkerSource,
  generateServiceWorkerFromDist,
} from '../scripts/generateSw.ts';
import {
  createSwHarness,
  FakeCacheStorage,
  FakeResponse,
} from './swVmHarness.ts';
import {
  DEFAULT_PREFERENCES,
  DEMO_PCM_SNAPSHOT,
  SCHEMA_VERSION,
  SEED_DOCUMENTS,
  SEED_TEMPLATES,
} from '../src/data/seedData.ts';
import {
  evaluateDocumentWritePolicy,
  formatPersistenceError,
} from '../src/db/indexedDb.ts';
import type {
  AppPreferences,
  ProcedureDocument,
  ProcedureTemplate,
} from '../src/types/procedure.ts';
import {
  assertExportableDocument,
  buildDocxDocument,
  buildMarkdownContent,
  buildPdfDocument,
  safeFilename,
} from '../src/utils/exporters.ts';
import {
  buildDraftFromPcmResource,
  filterPcmCatalog,
  PCM_CATALOG,
} from '../src/data/pcmCatalog.ts';
import {
  analyzeBackupAgainstLocal,
  createBackupPayload,
  mapPcmItemToDocument,
  MAX_IMPORT_BYTES,
  mergeBackupWithLocal,
  parseAndValidateBackup,
  parseAndValidatePcmSnapshot,
  validateBackupForExport,
  validatePcmItemsAgainstDocs,
} from '../src/utils/importBackup.ts';
import {
  archiveDocument,
  computeDocumentDiff,
  createDocumentFromTemplate,
  createNewRevisionFromPublished,
  detectVersionConflict,
  duplicateDocument,
  filterDocuments,
  findComparisonPair,
  generateNextCode,
  isChecklistActive,
  isSafeReferenceUrl,
  publishDocumentLocally,
  recordLocalApproval,
  reorderSteps,
  restoreSnapshotAsNewRevision,
  revertDocumentToDraft,
  saveDraftDocument,
  stripUnsafeControlChars,
} from '../src/utils/procedureLogic.ts';
import {
  buildPrecacheList,
  getObsoleteCacheNames,
  shouldHandleFetch,
  SW_CACHE_PREFIX,
  validateWebAppManifest,
} from '../src/utils/swPolicy.ts';

function makeIsolatedFixtures(): {
  templates: ProcedureTemplate[];
  documents: ProcedureDocument[];
  preferences: AppPreferences;
} {
  const templates: ProcedureTemplate[] = [
    {
      id: 'MOD-FIX-01',
      codePrefix: 'FIX-EQP',
      category: 'ficha',
      title: 'Modelo Fixture Isolado',
      description: 'Fixture isolado para testes automatizados.',
      blockLabel: '3 blocos padrão',
      safetySummary: 'Desenergizar e bloquear antes de inspecionar.',
      params: [{ id: 'p-1', label: 'Pressão', value: '6 bar' }],
      safetyItems: [{ id: 's-1', label: 'EPI', text: 'Óculos e luvas' }],
      steps: [
        { id: 'st-1', title: '1. Isolar fonte', detail: 'Aplicar LOTO.' },
        { id: 'st-2', title: '2. Medir tensão', detail: 'Confirmar zero energia.' },
      ],
    },
  ];

  const publishedV1Steps = [
    { id: 'st-1', title: '1. Isolar alimentação', detail: 'Bloqueio principal.' },
    { id: 'st-2', title: '2. Testar zero energia', detail: 'Multímetro CAT III.' },
  ];

  const documents: ProcedureDocument[] = [
    {
      id: 'FIX-EQP-001',
      category: 'ficha',
      status: 'Em revisão',
      version: 'v1.1-rev',
      title: 'Procedimento Fixture Compressor',
      author: 'Eng. Fixture QA',
      originTemplate: 'MOD-FIX-01',
      originUrl: 'pcm-direto.local/acervo/fix-eqp-001',
      createdAt: '2026-01-10T10:00:00.000Z',
      updatedAt: '2026-01-12T14:00:00.000Z',
      revisionToken: 2,
      isDemoData: true,
      safetySummary: 'Desenergizar painel principal antes de abrir a tampa.',
      params: [{ id: 'p-1', label: 'Pressão nominal', value: '8 bar' }],
      safetyItems: [{ id: 's-1', label: 'EPI', text: 'Luva isolante classe 0' }],
      steps: [
        { id: 'st-1', title: '1. Isolar alimentação', detail: 'Bloqueio principal.' },
        { id: 'st-2', title: '2. Testar zero energia', detail: 'Multímetro CAT IV.' },
      ],
      history: [
        {
          version: 'v1.1-rev',
          status: 'Em revisão',
          title: 'Procedimento Fixture Compressor',
          author: 'Eng. Fixture QA',
          category: 'ficha',
          updatedAt: '2026-01-12T14:00:00.000Z',
          safetySummary: 'Desenergizar painel principal antes de abrir a tampa.',
          params: [{ id: 'p-1', label: 'Pressão nominal', value: '8 bar' }],
          safetyItems: [{ id: 's-1', label: 'EPI', text: 'Luva isolante classe 0' }],
          steps: [
            { id: 'st-1', title: '1. Isolar alimentação', detail: 'Bloqueio principal.' },
            { id: 'st-2', title: '2. Testar zero energia', detail: 'Multímetro CAT IV.' },
          ],
          changeSummary: 'Revisão aberta no fixture.',
          immutable: false,
        },
        {
          version: 'v1.0',
          status: 'Publicado',
          title: 'Procedimento Fixture Compressor',
          author: 'Eng. Fixture QA',
          category: 'ficha',
          updatedAt: '2026-01-10T10:00:00.000Z',
          safetySummary: 'Desenergizar painel principal antes de abrir a tampa.',
          params: [{ id: 'p-1', label: 'Pressão nominal', value: '8 bar' }],
          safetyItems: [{ id: 's-1', label: 'EPI', text: 'Luva isolante classe 0' }],
          steps: publishedV1Steps,
          changeSummary: 'Publicação inicial imutável.',
          immutable: true,
        },
      ],
    },
  ];

  const preferences: AppPreferences = {
    id: 'default',
    defaultAuthor: 'Eng. Fixture QA',
    language: 'pt-BR',
    defaultExportFormat: 'pdf',
    theme: 'system',
    updatedAt: '2026-01-10T10:00:00.000Z',
  };

  return { templates, documents, preferences };
}

test('Edição: criação a partir de modelo, duplicação e reordenação de etapas', () => {
  const tpl = SEED_TEMPLATES[0];
  const created = createDocumentFromTemplate(tpl, SEED_DOCUMENTS, 'Teste Local');
  assert.equal(created.id, 'PROC-EQP-043');
  assert.equal(created.status, 'Rascunho');
  assert.equal(created.originTemplate, tpl.id);
  assert.equal(created.history.length, 1);

  const dup = duplicateDocument(created, [...SEED_DOCUMENTS, created], 'Outro Autor');
  assert.equal(dup.id, 'PROC-EQP-044');
  assert.equal(dup.originTemplate, created.id);
  assert.match(dup.title, /\(Cópia\)/);

  const origFirst = created.steps[0].id;
  const origSecond = created.steps[1].id;
  const movedDown = reorderSteps(created.steps, 0, 1);
  assert.equal(movedDown[0].id, origSecond);
  assert.equal(movedDown[1].id, origFirst);

  const unchanged = reorderSteps(created.steps, 0, -1);
  assert.equal(unchanged, created.steps);
});

test('Versionamento: rascunho -> publicação imutável -> nova revisão -> reverter -> arquivar', () => {
  const base = SEED_DOCUMENTS.find((d) => d.id === 'CHK-INS-031')!;
  const saved = saveDraftDocument(
    { ...base, title: 'Checklist Atualizado Teste' },
    'Ajuste de título'
  );
  assert.equal(saved.revisionToken, base.revisionToken + 1);
  assert.equal(saved.title, 'Checklist Atualizado Teste');

  const published = publishDocumentLocally(saved, 'Publicação de teste');
  assert.equal(published.status, 'Publicado');
  assert.equal(published.version, 'v1.2');
  assert.equal(published.history[0].immutable, true);

  const rev = createNewRevisionFromPublished(published, 'Revisor QA');
  assert.equal(rev.status, 'Em revisão');
  assert.equal(rev.version, 'v1.3-rev');
  assert.ok(rev.history.some((h) => h.version === 'v1.2' && h.immutable));

  const reverted = revertDocumentToDraft(published);
  assert.equal(reverted.status, 'Rascunho');
  assert.equal(reverted.version, 'v1.3-draft');

  const archived = archiveDocument(published);
  assert.equal(archived.status, 'Arquivado');
});

test('Busca e filtros: código, equipamento, categoria e status', () => {
  const byCode = filterDocuments(SEED_DOCUMENTS, { query: 'proc-eqp-042' });
  assert.equal(byCode.length, 1);
  assert.equal(byCode[0].id, 'PROC-EQP-042');

  const byStep = filterDocuments(SEED_DOCUMENTS, { query: 'refratômetro' });
  assert.equal(byStep.length, 1);
  assert.equal(byStep[0].id, 'CHK-MNT-019');

  const byCatAndStatus = filterDocuments(SEED_DOCUMENTS, {
    category: 'checklist',
    status: 'Rascunho',
  });
  assert.equal(byCatAndStatus.length, 1);
  assert.equal(byCatAndStatus[0].id, 'CHK-INS-031');

  const empty = filterDocuments(SEED_DOCUMENTS, { query: 'termo-inexistente-xyz' });
  assert.equal(empty.length, 0);
});

test('Importação PCM Direto: validação, conflitos, duplicidade e mapeamento isolado', () => {
  const raw = JSON.stringify(DEMO_PCM_SNAPSHOT);
  const parsed = parseAndValidatePcmSnapshot(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.snapshot?.items.length, 3);

  const badJson = parseAndValidatePcmSnapshot('{json inválido');
  assert.equal(badJson.ok, false);

  const checks = validatePcmItemsAgainstDocs(
    parsed.snapshot!.items,
    SEED_DOCUMENTS
  );
  assert.equal(checks[0].status, 'compatible');
  assert.equal(checks[1].status, 'compatible');
  assert.equal(checks[2].status, 'conflict');
  assert.equal(checks[2].item.id, 'PROC-EQP-042');

  // Test duplicate detection inside same snapshot
  const dupChecks = validatePcmItemsAgainstDocs(
    [parsed.snapshot!.items[0], parsed.snapshot!.items[0]],
    SEED_DOCUMENTS
  );
  assert.equal(dupChecks[1].status, 'duplicate');

  // Map conflict as isolated copy preserves originUrl and allocates new code
  const copyDoc = mapPcmItemToDocument(
    { ...checks[2], resolution: 'copy' },
    SEED_DOCUMENTS
  );
  assert.ok(copyDoc);
  assert.equal(copyDoc.id, 'PROC-EQP-043');
  for (const [key, prefix] of [
    ['params', 'p'],
    ['safetyItems', 's'],
    ['steps', 'st'],
  ] as const) {
    const original = checks[2].item[key];
    assert.deepEqual(
      copyDoc[key],
      original.map((entry, i): unknown => ({ ...entry, id: copyDoc.id + '-' + prefix + '-' + (i + 1) }))
    );
    original.forEach((entry, i) => assert.notEqual(copyDoc[key][i], entry));
  }
  assert.equal(copyDoc.status, 'Rascunho');
  assert.equal(copyDoc.originUrl, 'pcm-direto.local/acervo/proc-eqp-042');
});

test('Exportação: geração real de Markdown, PDF (jsPDF) e DOCX (docx)', async () => {
  const doc = SEED_DOCUMENTS[0];
  assert.equal(safeFilename(doc, 'md'), 'PROC-EQP-042_v1.0.md');

  const md = buildMarkdownContent(doc);
  assert.match(md, /PROC-EQP-042/);
  assert.match(md, /Aviso de revisão técnica/);

  const pdf = buildPdfDocument(doc);
  const pdfOut = pdf.output('arraybuffer');
  assert.ok(pdfOut.byteLength > 500);

  const docxDoc = buildDocxDocument(doc);
  const buf = await Packer.toBuffer(docxDoc);
  assert.ok(buf.byteLength > 1000);
});

test('Backup e recuperação JSON: validação de schema e integridade', () => {
  const payload = createBackupPayload({
    documents: SEED_DOCUMENTS,
    templates: SEED_TEMPLATES,
    preferences: DEFAULT_PREFERENCES,
  });
  assert.equal(payload.counts.documents, 5);
  assert.equal(payload.counts.templates, SEED_TEMPLATES.length);
  assert.ok(payload.counts.revisions >= 5);

  const valid = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(valid.ok, true);
  assert.equal(valid.payload?.documents.length, 5);

  const wrongApp = parseAndValidateBackup(
    JSON.stringify({ ...payload, app: 'Outro App' })
  );
  assert.equal(wrongApp.ok, false);

  const futureSchema = parseAndValidateBackup(
    JSON.stringify({ ...payload, schemaVersion: 99 })
  );
  assert.equal(futureSchema.ok, false);

  const corrupt = parseAndValidateBackup('not-json');
  assert.equal(corrupt.ok, false);
});

test('Conflitos e comparação lado a lado (diff)', () => {
  assert.equal(detectVersionConflict(1, 2), true);
  assert.equal(detectVersionConflict(2, 2), false);
  assert.equal(detectVersionConflict(3, 2), false);

  const chk19 = SEED_DOCUMENTS.find((d) => d.id === 'CHK-MNT-019')!;
  const { baseline, current } = findComparisonPair(chk19);
  assert.ok(baseline);
  assert.equal(baseline.version, 'v1.0');
  const diff = computeDocumentDiff(baseline, current);
  assert.ok(diff.steps.some((s) => s.kind === 'modified'));
  assert.ok(diff.steps.some((s) => s.kind === 'added'));

  const nextCode = generateNextCode('CHK-MNT', SEED_DOCUMENTS);
  assert.equal(nextCode, 'CHK-MNT-020');
});

test('Restauração não destrutiva de revisão preserva versões publicadas e histórico anterior', () => {
  const chk19 = SEED_DOCUMENTS.find((d) => d.id === 'CHK-MNT-019')!;
  const oldSnapshot = chk19.history.find((h) => h.version === 'v1.0')!;
  assert.ok(oldSnapshot);

  const restored = restoreSnapshotAsNewRevision(
    chk19,
    oldSnapshot,
    'Eng. Responsável'
  );
  assert.equal(restored.status, 'Em revisão');
  assert.equal(restored.version, 'v1.2-rev');
  assert.equal(restored.author, 'Eng. Responsável');
  assert.equal(restored.revisionToken, chk19.revisionToken + 1);
  assert.equal(restored.steps.length, oldSnapshot.steps.length);
  assert.equal(restored.steps[0].title, oldSnapshot.steps[0].title);
  // Prior immutable v1.0 and previous head v1.1-rev must both stay intact in history
  assert.ok(restored.history.some((h) => h.version === 'v1.0' && h.immutable));
  assert.ok(restored.history.some((h) => h.version === 'v1.1-rev'));

  // Even when current head was mutated without matching history entry, it is preserved cleanly
  const mutatedHead = {
    ...chk19,
    version: 'v2.0',
    status: 'Publicado' as const,
    updatedAt: '2026-12-20T00:00:00.000Z',
  };
  const restoredAfterHead = restoreSnapshotAsNewRevision(
    mutatedHead,
    oldSnapshot
  );
  assert.equal(restoredAfterHead.version, 'v2.1-rev');
  assert.equal(restoredAfterHead.author, oldSnapshot.author);
  assert.ok(
    restoredAfterHead.history.some(
      (h) => h.version === 'v2.0' && h.immutable === true
    )
  );
});

test('Filtros combinados e limpeza preservam consistência do acervo', () => {
  const all = filterDocuments(SEED_DOCUMENTS, {
    query: '   ',
    category: 'all',
    status: 'all',
  });
  assert.equal(all.length, SEED_DOCUMENTS.length);

  const byParamValue = filterDocuments(SEED_DOCUMENTS, {
    query: 'qdg-b-01',
    category: 'seguranca',
    status: 'Publicado',
  });
  assert.equal(byParamValue.length, 1);
  assert.equal(byParamValue[0].id, 'PROC-SEG-007');

  const mismatchedCategory = filterDocuments(SEED_DOCUMENTS, {
    query: 'qdg-b-01',
    category: 'ficha',
    status: 'Publicado',
  });
  assert.equal(mismatchedCategory.length, 0);
});

test('Confiabilidade (fixture isolada): round-trip de backup versionado e restauração não destrutiva', () => {
  const fixture = makeIsolatedFixtures();
  const payload = createBackupPayload(fixture);
  assert.equal(payload.schemaVersion, SCHEMA_VERSION);
  assert.equal(payload.counts.documents, 1);
  assert.equal(payload.counts.templates, 1);
  assert.equal(payload.counts.revisions, 2);

  const roundTrip = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(roundTrip.ok, true);
  assert.ok(roundTrip.payload);
  assert.deepEqual(roundTrip.payload.preferences, fixture.preferences);
  assert.deepEqual(roundTrip.payload.templates, fixture.templates);
  assert.deepEqual(roundTrip.payload.documents, fixture.documents);

  const restoredDoc = roundTrip.payload.documents[0];
  const immutableV1 = restoredDoc.history.find((h) => h.version === 'v1.0')!;
  const nonDestructive = restoreSnapshotAsNewRevision(
    restoredDoc,
    immutableV1,
    'Revisor Isolado'
  );
  assert.equal(nonDestructive.version, 'v1.2-rev');
  assert.equal(nonDestructive.status, 'Em revisão');
  assert.equal(nonDestructive.steps[1].detail, 'Multímetro CAT III.');
  assert.ok(
    nonDestructive.history.some((h) => h.version === 'v1.0' && h.immutable)
  );
  assert.ok(nonDestructive.history.some((h) => h.version === 'v1.1-rev'));
});

test('Confiabilidade (fixture isolada): validação de tamanho, JSON inválido e versões desconhecidas', () => {
  const fixture = makeIsolatedFixtures();
  const baseBackup = createBackupPayload(fixture);

  // Oversized backup & PCM payloads rejected prior to parsing
  const oversizedText = 'x'.repeat(MAX_IMPORT_BYTES + 128);
  const oversizedBackup = parseAndValidateBackup(oversizedText);
  assert.equal(oversizedBackup.ok, false);
  assert.match(oversizedBackup.error ?? '', /5 MB/);

  const oversizedPcm = parseAndValidatePcmSnapshot(oversizedText);
  assert.equal(oversizedPcm.ok, false);
  assert.match(oversizedPcm.error ?? '', /5 MB/);

  // Empty & non-plain-object JSON roots
  assert.equal(parseAndValidateBackup('   ').ok, false);
  assert.equal(parseAndValidateBackup('[]').ok, false);
  assert.equal(parseAndValidatePcmSnapshot('[]').ok, false);

  // Invalid / unknown schema versions
  for (const badVersion of [0, -2, 1.5, 99, null, '1']) {
    const res = parseAndValidateBackup(
      JSON.stringify({ ...baseBackup, schemaVersion: badVersion })
    );
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /schema/i);
  }

  const badPcmSchema = parseAndValidatePcmSnapshot(
    JSON.stringify({
      snapshotName: 'fixture.json',
      schemaVersion: 42,
      items: [{ id: 'FIX-1', title: 'Teste' }],
    })
  );
  assert.equal(badPcmSchema.ok, false);
  assert.match(badPcmSchema.error ?? '', /schema/i);

  // Invalid preference enum values rejected cleanly
  const badPrefs = parseAndValidateBackup(
    JSON.stringify({
      ...baseBackup,
      preferences: { ...fixture.preferences, theme: 'neon-invalido' },
    })
  );
  assert.equal(badPrefs.ok, false);
});

test('Segurança (fixture isolada): bloqueio de URLs perigosas, controle ASCII/XML e sanitização em exportação', async () => {
  assert.equal(isSafeReferenceUrl('pcm-direto.local/acervo/fix-01'), true);
  assert.equal(isSafeReferenceUrl('https://intranet.local/docs/01'), true);
  assert.equal(isSafeReferenceUrl('javascript:alert(1)'), false);
  assert.equal(isSafeReferenceUrl('  JaVaScRiPt:alert(1)'), false);
  assert.equal(isSafeReferenceUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeReferenceUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeReferenceUrl('file:///etc/passwd'), false);
  assert.equal(stripUnsafeControlChars('A\u0000B\u0007C\nD'), 'ABC\nD');

  const fixture = makeIsolatedFixtures();
  const unsafeBackup = createBackupPayload({
    ...fixture,
    documents: [
      {
        ...fixture.documents[0],
        originUrl: 'javascript:alert("xss")',
      },
    ],
  });
  const backupRes = parseAndValidateBackup(JSON.stringify(unsafeBackup));
  assert.equal(backupRes.ok, false);
  assert.match(backupRes.error ?? '', /URL de origem não confiável/i);

  const unsafePcm = parseAndValidatePcmSnapshot(
    JSON.stringify({
      snapshotName: 'untrusted.json',
      items: [
        {
          id: 'FIX-SEC-01',
          title: 'Item com URL perigosa',
          originUrl: 'data:text/html,<svg onload=alert(1)>',
        },
      ],
    })
  );
  assert.equal(unsafePcm.ok, false);
  assert.match(unsafePcm.error ?? '', /URL de origem não confiável/i);

  // Untrusted document title/fields with quotes, pipes, newlines, control chars, path traversal
  const trickyDoc: ProcedureDocument = {
    ...fixture.documents[0],
    id: '../../FIX-001',
    version: '..v1.0..draft',
    title: 'Válvula "Principal" \u0000| Linha A\nTeste',
    author: 'Operador "QA"\u0007',
    params: [
      {
        id: 'p-sec',
        label: 'Faixa | Nominal',
        value: '10 bar | "Máx"',
      },
    ],
  };

  assert.equal(safeFilename({ ...trickyDoc, id: '--__A-B___', version: 'v1.0' }, 'md'), 'A-B_v1.0.md');
  assert.equal(safeFilename({ ...trickyDoc, id: '_'.repeat(10000), version: 'v1.0' }, 'md'), 'documento_v1.0.md');
  const fname = safeFilename(trickyDoc, 'docx');
  assert.equal(fname.includes('..'), false);
  assert.equal(fname.includes('/'), false);
  assert.ok(fname.endsWith('.docx'));

  const md = buildMarkdownContent(trickyDoc);
  assert.equal(md.includes('\u0000'), false);
  assert.match(md, /id: "\.\.\/\.\.\/FIX-001"/);
  assert.match(md, /responsavel_declarado: "Operador \\"QA\\""/);
  assert.match(md, /\| Faixa \\\| Nominal \| 10 bar \\\| "Máx" \|/);

  const pdfBytes = buildPdfDocument(trickyDoc).output('arraybuffer');
  assert.ok(pdfBytes.byteLength > 400);

  const docxBuf = await Packer.toBuffer(buildDocxDocument(trickyDoc));
  assert.ok(docxBuf.byteLength > 1000);
});

test('Integridade (fixture isolada): IDs duplicados e referências órfãs bloqueados', () => {
  const fixture = makeIsolatedFixtures();
  const doc = fixture.documents[0];

  const dupDocsBackup = createBackupPayload({
    ...fixture,
    documents: [doc, { ...doc }],
  });
  const dupDocRes = parseAndValidateBackup(JSON.stringify(dupDocsBackup));
  assert.equal(dupDocRes.ok, false);
  assert.match(dupDocRes.error ?? '', /ID de documento duplicado/i);

  const dupStepsBackup = createBackupPayload({
    ...fixture,
    documents: [
      {
        ...doc,
        steps: [doc.steps[0], { ...doc.steps[0] }],
      },
    ],
  });
  const dupStepsRes = parseAndValidateBackup(JSON.stringify(dupStepsBackup));
  assert.equal(dupStepsRes.ok, false);
  assert.match(dupStepsRes.error ?? '', /ID de etapa duplicado/i);

  const orphanTemplateBackup = createBackupPayload({
    ...fixture,
    documents: [
      {
        ...doc,
        originTemplate: 'MOD-ORFAO-999',
      },
    ],
  });
  const orphanRes = parseAndValidateBackup(JSON.stringify(orphanTemplateBackup));
  assert.equal(orphanRes.ok, false);
  assert.match(orphanRes.error ?? '', /Referência órfã/i);

  // Isolated PCM Direto duplicate + conflict resolution does not overwrite fixture doc
  const parsedPcm = parseAndValidatePcmSnapshot(
    JSON.stringify({
      snapshotName: 'pcm-isolado.json',
      schemaVersion: 1,
      items: [
        {
          id: 'FIX-EQP-001',
          version: 'v1.0',
          title: 'Importação em conflito isolado',
          category: 'ficha',
          originUrl: 'pcm-direto.local/acervo/fix-eqp-001',
          formats: ['MD', 'PDF'],
          author: 'Acervo PCM',
          safetySummary: 'Validar antes do uso.',
          params: [],
          safetyItems: [],
          steps: [],
        },
        {
          id: 'FIX-EQP-001',
          version: 'v1.0',
          title: 'Duplicata no snapshot',
          category: 'ficha',
          originUrl: 'pcm-direto.local/acervo/fix-eqp-001',
          formats: ['MD'],
          author: 'Acervo PCM',
          safetySummary: 'Validar antes do uso.',
          params: [],
          safetyItems: [],
          steps: [],
        },
      ],
    })
  );
  assert.equal(parsedPcm.ok, true);
  const validations = validatePcmItemsAgainstDocs(
    parsedPcm.snapshot!.items,
    fixture.documents
  );
  assert.equal(validations[0].status, 'conflict');
  assert.equal(validations[1].status, 'duplicate');

  const isolatedCopy = mapPcmItemToDocument(
    { ...validations[0], resolution: 'copy' },
    fixture.documents
  );
  assert.ok(isolatedCopy);
  assert.notEqual(isolatedCopy.id, 'FIX-EQP-001');
  assert.equal(isolatedCopy.status, 'Rascunho');
  assert.equal(fixture.documents[0].version, 'v1.1-rev');
});

test('Persistência e Exportação (fixture isolada): falha de cota IndexedDB e documento vazio/inválido', async () => {
  // Storage quota & persistence error translations (pt-BR)
  const quotaErr = formatPersistenceError(
    Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' })
  );
  assert.match(quotaErr.message, /Limite de armazenamento local atingido/);

  const securityErr = formatPersistenceError(
    Object.assign(new Error('Blocked'), { name: 'SecurityError' })
  );
  assert.match(securityErr.message, /bloqueado pelas permissões/i);

  const abortErr = formatPersistenceError(
    Object.assign(new Error('Aborted'), { name: 'AbortError' })
  );
  assert.match(abortErr.message, /interrompida antes da conclusão/i);

  const fixture = makeIsolatedFixtures();
  const base = fixture.documents[0];

  // Missing title / empty content rejected cleanly in pt-BR across MD / PDF / DOCX
  const untitledDoc: ProcedureDocument = { ...base, title: '   ' };
  assert.throws(
    () => assertExportableDocument(untitledDoc),
    /código e título preenchidos/
  );
  assert.throws(() => buildMarkdownContent(untitledDoc), /código e título/);
  assert.throws(() => buildPdfDocument(untitledDoc), /código e título/);
  assert.throws(() => buildDocxDocument(untitledDoc), /código e título/);

  const emptyContentDoc: ProcedureDocument = {
    ...base,
    safetySummary: '   ',
    params: [],
    safetyItems: [],
    steps: [],
  };
  assert.throws(
    () => buildMarkdownContent(emptyContentDoc),
    /conteúdo suficiente para exportar/
  );
  assert.throws(
    () => buildPdfDocument(emptyContentDoc),
    /conteúdo suficiente para exportar/
  );
  assert.throws(
    () => buildDocxDocument(emptyContentDoc),
    /conteúdo suficiente para exportar/
  );

  // Document with safety summary only (empty subsections) renders pt-BR fallbacks cleanly
  const minimalDoc: ProcedureDocument = {
    ...base,
    params: [],
    safetyItems: [],
    steps: [],
  };
  const minimalMd = buildMarkdownContent(minimalDoc);
  assert.match(minimalMd, /Nenhum parâmetro nominal cadastrado/);
  assert.match(minimalMd, /Nenhuma etapa ou item de verificação cadastrado/);
  const minimalPdf = buildPdfDocument(minimalDoc).output('arraybuffer');
  assert.ok(minimalPdf.byteLength > 400);
  const minimalDocx = await Packer.toBuffer(buildDocxDocument(minimalDoc));
  assert.ok(minimalDocx.byteLength > 1000);
});

test('Offline PWA: validação do manifest nativo com ícone oficial aprovado', () => {
  const manifestPath = path.resolve(
    process.cwd(),
    'public/manifest.webmanifest'
  );
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const res = validateWebAppManifest(parsed);
  assert.equal(res.ok, true, `Erros no manifest: ${res.errors.join(', ')}`);
  assert.equal(parsed.name, 'Procedure Library');
  assert.equal(parsed.start_url, '/');
  assert.equal(parsed.scope, '/');
  assert.equal(parsed.display, 'standalone');
  assert.deepEqual(parsed.icons, [
    { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ]);
  assert.equal(res.hasInstallableIcons, true);

  const badManifest = validateWebAppManifest({
    ...parsed,
    short_name: 'NomeMuitoLongoParaAtalho',
  });
  assert.equal(badManifest.ok, false);
});

test('Offline SW (fixture isolada): precache de chunks lazy, hash por conteúdo e atualização aguardando confirmação', () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'proc-lib-sw-'));
  try {
    const assetsDir = path.join(tmpDist, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpDist, 'index.html'),
      '<!doctype html><html><body>Procedure Library</body></html>',
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpDist, 'manifest.webmanifest'),
      '{"name":"Procedure Library"}',
      'utf8'
    );
    fs.writeFileSync(
      path.join(assetsDir, 'index-main111.js'),
      'console.log("main");',
      'utf8'
    );
    fs.writeFileSync(
      path.join(assetsDir, 'EditorPage-lazy222.js'),
      'console.log("editor");',
      'utf8'
    );
    fs.writeFileSync(
      path.join(assetsDir, 'exporters-lazy333.js'),
      'console.log("docx-jspdf");',
      'utf8'
    );
    fs.writeFileSync(
      path.join(assetsDir, 'style-444.css'),
      'body{margin:0}',
      'utf8'
    );
    fs.writeFileSync(
      path.join(assetsDir, 'index-main111.js.map'),
      '{"version":3}',
      'utf8'
    );

    const first = generateServiceWorkerFromDist(tmpDist);
    assert.ok(fs.existsSync(first.swPath));
    assert.ok(first.cacheName.startsWith(SW_CACHE_PREFIX));
    assert.ok(first.precacheUrls.includes('/index.html'));
    assert.ok(first.precacheUrls.includes('/manifest.webmanifest'));
    assert.ok(first.precacheUrls.includes('/assets/index-main111.js'));
    assert.ok(first.precacheUrls.includes('/assets/EditorPage-lazy222.js'));
    assert.ok(first.precacheUrls.includes('/assets/exporters-lazy333.js'));
    assert.ok(first.precacheUrls.includes('/assets/style-444.css'));
    assert.equal(first.precacheUrls.includes('/sw.js'), false);
    assert.equal(
      first.precacheUrls.includes('/assets/index-main111.js.map'),
      false
    );

    const swSource = fs.readFileSync(first.swPath, 'utf8');
    assert.match(swSource, /VERIFY_PRECACHE/);
    assert.match(swSource, /SKIP_WAITING/);
    assert.match(swSource, /credentials:\s*'same-origin'/);
    // Ensure skipWaiting only happens on explicit SKIP_WAITING message, never automatically in install
    const installSection = swSource.split("addEventListener('activate'")[0];
    assert.equal(installSection.includes('skipWaiting'), false);

    // Changing any lazy chunk must rotate cacheVersion & cacheName automatically
    fs.writeFileSync(
      path.join(assetsDir, 'EditorPage-lazy222.js'),
      'console.log("editor-v2");',
      'utf8'
    );
    const second = generateServiceWorkerFromDist(tmpDist);
    assert.notEqual(second.cacheVersion, first.cacheVersion);
    assert.notEqual(second.cacheName, first.cacheName);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('Offline SW: política de cache same-origin, bloqueio de URLs externas/APIs e limpeza seletiva de versões', () => {
  const origin = 'https://app.procedure.local';
  const precacheUrls = buildPrecacheList([
    'index.html',
    'manifest.webmanifest',
    'assets/index-123.js',
    'assets/EditorPage-456.js',
    'sw.js',
    'assets/index-123.js.map',
  ]);
  const precacheSet = new Set(precacheUrls);
  assert.equal(precacheSet.has('/sw.js'), false);
  assert.equal(precacheSet.has('/assets/index-123.js.map'), false);

  // Precached same-origin asset
  assert.deepEqual(
    shouldHandleFetch(
      `${origin}/assets/EditorPage-456.js`,
      origin,
      'GET',
      'cors',
      precacheSet
    ),
    {
      handle: true,
      strategy: 'precache',
      cacheKey: '/assets/EditorPage-456.js',
    }
  );

  // App navigation fallback strictly to /index.html
  assert.deepEqual(
    shouldHandleFetch(`${origin}/biblioteca`, origin, 'GET', 'navigate', precacheSet),
    {
      handle: true,
      strategy: 'navigation-fallback',
      cacheKey: '/index.html',
    }
  );

  // Never intercept APIs, auth, external fonts, external documents, missing assets, or POST
  for (const blockedUrl of [
    `${origin}/api/procedures`,
    `${origin}/auth/callback`,
    `${origin}/oauth/token`,
    `${origin}/sw.js`,
    `${origin}/assets/nao-existe.js`,
    'https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700',
    'https://fonts.gstatic.com/s/manrope/v15/font.woff2',
    'https://pcm-direto.externo/documentos/PROC-EQP-042.pdf',
  ]) {
    const decision = shouldHandleFetch(
      blockedUrl,
      origin,
      'GET',
      blockedUrl.includes('navigate') ? 'navigate' : 'cors',
      precacheSet
    );
    assert.equal(decision.handle, false, `Não deveria interceptar ${blockedUrl}`);
    assert.equal(decision.strategy, 'bypass');
  }

  assert.equal(
    shouldHandleFetch(
      `${origin}/api/procedures`,
      origin,
      'GET',
      'navigate',
      precacheSet
    ).handle,
    false
  );
  assert.equal(
    shouldHandleFetch(`${origin}/`, origin, 'POST', 'same-origin', precacheSet)
      .handle,
    false
  );

  // Cache cleanup only removes older caches belonging to this app prefix
  const obsolete = getObsoleteCacheNames(
    [
      `${SW_CACHE_PREFIX}v1-old111`,
      `${SW_CACHE_PREFIX}v1-cur222`,
      'unrelated-app-cache',
    ],
    `${SW_CACHE_PREFIX}v1-cur222`
  );
  assert.deepEqual(obsolete, [`${SW_CACHE_PREFIX}v1-old111`]);
});

function buildSwTestFixtureDir(): {
  tmpDist: string;
  files: Record<string, string>;
} {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'proc-lib-sw-'));
  const assetsDir = path.join(tmpDist, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  const files: Record<string, string> = {
    '/index.html': '<!doctype html><html><body>Procedure Library Shell</body></html>',
    '/manifest.webmanifest': '{"name":"Procedure Library","icons":[]}',
    '/assets/index-111.js': 'console.log("app-main");',
    '/assets/index-111.css': 'body{color:#1b1b1d}',
    '/assets/EditorPage-222.js': 'export const editor = true;',
    '/assets/RevisionsPage-333.js': 'export const revisions = true;',
    '/assets/exporters-444.js': 'export const exporters = ["pdf","docx","md"];',
  };
  for (const [urlPath, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(tmpDist, urlPath.slice(1)), content, 'utf8');
  }
  return { tmpDist, files };
}

function verifiedWorkerFixture(tmpDist: string) {
  const generated = generateServiceWorkerFromDist(tmpDist);
  const { cacheName, cacheVersion, precacheUrls } = generated;
  assert.equal(
    fs.readFileSync(generated.swPath, 'utf8'),
    buildServiceWorkerSource(cacheName, cacheVersion, precacheUrls)
  );
  return generated;
}

test('Offline SW (shared runtime): ciclo completo, navegação offline com query, chunks lazy e preservação de outros caches', async () => {
  const { tmpDist, files } = buildSwTestFixtureDir();
  try {
    const generated = verifiedWorkerFixture(tmpDist);
    const origin = 'https://app.procedure.local';
    const cacheStorage = new FakeCacheStorage(origin);

    const oldAppCache = await cacheStorage.open(`${SW_CACHE_PREFIX}v1-antiga`);
    await oldAppCache.put('/index.html', new FakeResponse('old-shell'));
    const otherAppCache = await cacheStorage.open('outro-app-cache-v1');
    await otherAppCache.put('/dados.json', new FakeResponse('{"ok":true}'));
    cacheStorage.clearPutLog();

    let isOffline = false;
    const harness = createSwHarness(generated, {
      origin,
      initialCaches: cacheStorage,
      fetchHandler: (req) => {
        if (isOffline) {
          throw new Error(`Rede indisponível para ${req.url}`);
        }
        const pathname = new URL(req.url).pathname;
        const body = files[pathname];
        if (body !== undefined) {
          return new FakeResponse(body, { status: 200, type: 'basic' });
        }
        return new FakeResponse('Not Found', { status: 404, type: 'basic' });
      },
    });

    await harness.dispatchInstall();
    assert.equal(harness.getSkipWaitingCount(), 0);
    assert.equal(harness.fetchCalls.length, Object.keys(files).length);
    for (const call of harness.fetchCalls) {
      assert.equal(call.cache, 'reload');
      assert.equal(call.credentials, 'same-origin');
    }

    await harness.dispatchActivate();
    assert.equal(harness.getClaimCount(), 1);
    assert.equal(await cacheStorage.has(generated.cacheName), true);
    assert.equal(await cacheStorage.has(`${SW_CACHE_PREFIX}v1-antiga`), false);
    assert.equal(await cacheStorage.has('outro-app-cache-v1'), true);

    // Offline mode: verify full precache + query navigation + lazy chunks without network or cache.put
    isOffline = true;
    harness.fetchCalls.length = 0;
    cacheStorage.clearPutLog();

    const verifyReply = (await harness.dispatchMessage({
      type: 'VERIFY_PRECACHE',
    })) as { ok: boolean; cached: number; total: number; version: string };
    assert.equal(verifyReply.ok, true);
    assert.equal(verifyReply.cached, 7);
    assert.equal(verifyReply.total, 7);
    assert.equal(verifyReply.version, generated.cacheVersion);

    for (const navUrl of [
      `${origin}/?doc=PROC-EQP-042&tab=revisoes`,
      `${origin}/biblioteca?q=valvula&status=Publicado`,
      `${origin}/index.html?v=2`,
    ]) {
      const res = await harness.dispatchFetch(navUrl, {
        method: 'GET',
        mode: 'navigate',
      });
      assert.equal(res.handled, true, `Navegação offline falhou para ${navUrl}`);
      assert.equal(res.response?.status, 200);
      assert.equal(await res.response?.text(), files['/index.html']);
    }

    for (const lazyUrl of [
      `${origin}/assets/EditorPage-222.js`,
      `${origin}/assets/RevisionsPage-333.js`,
      `${origin}/assets/exporters-444.js`,
      `${origin}/manifest.webmanifest`,
    ]) {
      const res = await harness.dispatchFetch(lazyUrl, {
        method: 'GET',
        mode: 'cors',
      });
      assert.equal(res.handled, true);
      assert.equal(res.response?.status, 200);
      assert.equal(
        await res.response?.text(),
        files[new URL(lazyUrl).pathname]
      );
    }

    assert.equal(harness.fetchCalls.length, 0);
    assert.equal(cacheStorage.putLog.length, 0);

    await harness.dispatchMessage({ type: 'SKIP_WAITING' });
    assert.equal(harness.getSkipWaitingCount(), 1);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('Offline SW (shared runtime): falha parcial de instalação preserva versão anterior e limpa cache incompleto', async () => {
  const { tmpDist, files } = buildSwTestFixtureDir();
  try {
    const generated = verifiedWorkerFixture(tmpDist);
    const origin = 'https://app.procedure.local';

    for (const failMode of ['http-500', 'opaque-response'] as const) {
      const cacheStorage = new FakeCacheStorage(origin);
      const prevCacheName = `${SW_CACHE_PREFIX}v1-anterior`;
      const prevCache = await cacheStorage.open(prevCacheName);
      await prevCache.put(
        '/index.html',
        new FakeResponse('<html>Versão Anterior Íntegra</html>')
      );
      const unrelated = await cacheStorage.open('cache-nao-relacionado');
      await unrelated.put('/ref', new FakeResponse('ok'));

      const harness = createSwHarness(generated, {
        origin,
        initialCaches: cacheStorage,
        fetchHandler: (req) => {
          const pathname = new URL(req.url).pathname;
          if (pathname === '/assets/exporters-444.js') {
            if (failMode === 'http-500') {
              return new FakeResponse('Server Error', {
                status: 500,
                type: 'basic',
              });
            }
            return new FakeResponse('', { status: 200, type: 'opaque' });
          }
          const body = files[pathname];
          if (body !== undefined) {
            return new FakeResponse(body, { status: 200, type: 'basic' });
          }
          return new FakeResponse('Not Found', { status: 404, type: 'basic' });
        },
      });

      await assert.rejects(
        () => harness.dispatchInstall(),
        /Falha no precache do recurso: \/assets\/exporters-444\.js/
      );

      // Failed install must never keep partial new cache nor delete previous or unrelated caches
      assert.equal(await cacheStorage.has(generated.cacheName), false);
      assert.equal(await cacheStorage.has(prevCacheName), true);
      assert.equal(await cacheStorage.has('cache-nao-relacionado'), true);
      const prevEntry = await (await cacheStorage.open(prevCacheName)).match(
        '/index.html'
      );
      assert.equal(
        await prevEntry?.text(),
        '<html>Versão Anterior Íntegra</html>'
      );
    }
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('Offline SW (shared runtime): bloqueia prontidão falsa se faltar recurso e exclui APIs, terceiros e não-GET', async () => {
  const { tmpDist, files } = buildSwTestFixtureDir();
  try {
    const generated = verifiedWorkerFixture(tmpDist);
    const origin = 'https://app.procedure.local';
    const cacheStorage = new FakeCacheStorage(origin);

    const harness = createSwHarness(generated, {
      origin,
      initialCaches: cacheStorage,
      fetchHandler: (req) => {
        const pathname = new URL(req.url).pathname;
        const body = files[pathname];
        if (body !== undefined) {
          return new FakeResponse(body, { status: 200, type: 'basic' });
        }
        return new FakeResponse('Not Found', { status: 404, type: 'basic' });
      },
    });

    await harness.dispatchInstall();
    await harness.dispatchActivate();
    cacheStorage.clearPutLog();

    // Missing 1 lazy chunk must fail VERIFY_PRECACHE (no false offline readiness)
    const activeCache = await cacheStorage.open(generated.cacheName);
    await activeCache.delete('/assets/exporters-444.js');
    const missingOneReply = (await harness.dispatchMessage({
      type: 'VERIFY_PRECACHE',
    })) as { ok: boolean; cached: number; total: number };
    assert.equal(missingOneReply.ok, false);
    assert.equal(missingOneReply.cached, 6);
    assert.equal(missingOneReply.total, 7);

    // Corrupted non-ok cached entry must fail VERIFY_PRECACHE and must NOT be served from cache
    await activeCache.put(
      '/assets/exporters-444.js',
      new FakeResponse('bad', { status: 503, type: 'basic' })
    );
    const corruptReply = (await harness.dispatchMessage({
      type: 'VERIFY_PRECACHE',
    })) as { ok: boolean; cached: number; total: number };
    assert.equal(corruptReply.ok, false);
    assert.equal(corruptReply.cached, 6);

    harness.fetchCalls.length = 0;
    const corruptFetch = await harness.dispatchFetch(
      `${origin}/assets/exporters-444.js`,
      { method: 'GET', mode: 'cors' }
    );
    assert.equal(corruptFetch.handled, true);
    assert.equal(corruptFetch.response?.status, 200);
    assert.equal(harness.fetchCalls.length, 1);

    // Non-basic (cors) cached entry must also fail VERIFY_PRECACHE
    await activeCache.put(
      '/assets/exporters-444.js',
      new FakeResponse('cross-origin', { status: 200, type: 'cors' })
    );
    const nonBasicReply = (await harness.dispatchMessage({
      type: 'VERIFY_PRECACHE',
    })) as { ok: boolean; cached: number; total: number };
    assert.equal(nonBasicReply.ok, false);
    assert.equal(nonBasicReply.cached, 6);

    // Completely removed cache must fail VERIFY_PRECACHE and fetch must NOT recreate empty cache
    await cacheStorage.delete(generated.cacheName);
    const noCacheReply = (await harness.dispatchMessage({
      type: 'VERIFY_PRECACHE',
    })) as { ok: boolean; cached: number; total: number };
    assert.equal(noCacheReply.ok, false);
    assert.equal(noCacheReply.cached, 0);
    await harness.dispatchFetch(`${origin}/biblioteca?q=1`, {
      method: 'GET',
      mode: 'navigate',
    });
    assert.equal(await cacheStorage.has(generated.cacheName), false);

    // Strict exclusions: APIs, auth/oauth, third-party URLs, unprecached assets, and non-GET methods
    const excludedRequests: Array<{
      url: string;
      method?: string;
      mode?: string;
    }> = [
      { url: `${origin}/api/procedures`, method: 'GET', mode: 'cors' },
      { url: `${origin}/api?health=1`, method: 'GET', mode: 'navigate' },
      { url: `${origin}/auth`, method: 'GET', mode: 'navigate' },
      { url: `${origin}/auth/callback?code=123`, method: 'GET', mode: 'navigate' },
      { url: `${origin}/oauth/token`, method: 'GET', mode: 'cors' },
      { url: `${origin}/graphql`, method: 'GET', mode: 'cors' },
      { url: `${origin}/sw.js`, method: 'GET', mode: 'same-origin' },
      { url: `${origin}/assets/nao-existe.js`, method: 'GET', mode: 'cors' },
      {
        url: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700',
        method: 'GET',
        mode: 'no-cors',
      },
      {
        url: 'https://fonts.gstatic.com/s/manrope/v15/font.woff2',
        method: 'GET',
        mode: 'cors',
      },
      {
        url: 'https://externo.exemplo.invalid/assets/index-111.js',
        method: 'GET',
        mode: 'cors',
      },
      { url: `${origin}/`, method: 'POST', mode: 'same-origin' },
      { url: `${origin}/index.html`, method: 'PUT', mode: 'same-origin' },
      { url: `${origin}/index.html`, method: 'DELETE', mode: 'same-origin' },
      { url: `${origin}/index.html`, method: 'HEAD', mode: 'same-origin' },
    ];

    cacheStorage.clearPutLog();
    for (const reqCase of excludedRequests) {
      const res = await harness.dispatchFetch(reqCase.url, {
        method: reqCase.method,
        mode: reqCase.mode,
      });
      assert.equal(
        res.handled,
        false,
        `SW não deveria interceptar ${reqCase.method} ${reqCase.url}`
      );
    }
    assert.equal(cacheStorage.putLog.length, 0);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('Offline SW (shared runtime): verifica dist/sw.js do Vite e testa a lógica offline compartilhada', async (t) => {
  const distDir = path.resolve(process.cwd(), 'dist');
  const swPath = path.join(distDir, 'sw.js');
  if (!fs.existsSync(swPath)) {
    t.skip('dist/sw.js ausente antes do build de produção.');
    return;
  }

  const swSource = fs.readFileSync(swPath, 'utf8');
  const matchVersion = swSource.match(/const CACHE_VERSION = "([^"]+)";/);
  const matchCache = swSource.match(/const CACHE_NAME = "([^"]+)";/);
  const matchUrls = swSource.match(/const PRECACHE_URLS = (\[[\s\S]*?\]);/);
  assert.ok(matchVersion && matchCache && matchUrls);
  const cacheVersion = matchVersion[1];
  const cacheName = matchCache[1];
  const precacheUrls = JSON.parse(matchUrls[1]) as string[];

  // Confirm dist/sw.js matches the current dist/ directory files, SHA-256 hash, and generator source
  const collectRelFiles = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...collectRelFiles(full));
      } else if (entry.isFile()) {
        out.push(path.relative(distDir, full).replace(/\\/g, '/'));
      }
    }
    return out;
  };
  const expectedUrls = buildPrecacheList(collectRelFiles(distDir));
  assert.deepEqual(precacheUrls, expectedUrls);

  const hasher = crypto.createHash('sha256');
  for (const urlPath of expectedUrls) {
    hasher.update(urlPath);
    hasher.update('\0');
    hasher.update(fs.readFileSync(path.join(distDir, urlPath.slice(1))));
    hasher.update('\0');
  }
  const expectedVersion = `v1-${hasher.digest('hex').slice(0, 12)}`;
  const expectedCacheName = `${SW_CACHE_PREFIX}${expectedVersion}`;
  assert.equal(cacheVersion, expectedVersion);
  assert.equal(cacheName, expectedCacheName);
  assert.equal(
    swSource,
    buildServiceWorkerSource(expectedCacheName, expectedVersion, expectedUrls),
    'dist/sw.js está desatualizado em relação ao scripts/generateSw.ts atual.'
  );

  // Confirm dist/manifest.webmanifest matches public/manifest.webmanifest with official icon
  const pubManifestRaw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/manifest.webmanifest'),
    'utf8'
  );
  const distManifestRaw = fs.readFileSync(
    path.join(distDir, 'manifest.webmanifest'),
    'utf8'
  );
  assert.equal(distManifestRaw, pubManifestRaw);
  const manifestValidation = validateWebAppManifest(JSON.parse(distManifestRaw));
  assert.equal(manifestValidation.ok, true);
  assert.equal(manifestValidation.hasInstallableIcons, true);

  assert.ok(precacheUrls.includes('/index.html'));
  assert.ok(precacheUrls.includes('/manifest.webmanifest'));
  assert.ok(precacheUrls.some((u) => /\/assets\/EditorPage-.*\.js$/.test(u)));
  assert.ok(precacheUrls.some((u) => /\/assets\/RevisionsPage-.*\.js$/.test(u)));
  assert.ok(precacheUrls.some((u) => /\/assets\/exporters-.*\.js$/.test(u)));

  const origin = 'https://app.procedure.local';
  const cacheStorage = new FakeCacheStorage(origin);
  let offline = false;
  const harness = createSwHarness({
    cacheName: expectedCacheName,
    cacheVersion: expectedVersion,
    precacheUrls: expectedUrls,
  }, {
    origin,
    initialCaches: cacheStorage,
    fetchHandler: (req) => {
      if (offline) {
        throw new Error(`Offline: ${req.url}`);
      }
      const pathname = new URL(req.url).pathname;
      const fileOnDisk = path.join(distDir, pathname.slice(1));
      assert.ok(
        fs.existsSync(fileOnDisk),
        `Recurso listado em dist/sw.js não existe em dist/: ${pathname}`
      );
      return new FakeResponse(fs.readFileSync(fileOnDisk, 'utf8'), {
        status: 200,
        type: 'basic',
      });
    },
  });

  await harness.dispatchInstall();
  await harness.dispatchActivate();
  offline = true;
  harness.fetchCalls.length = 0;

  const verify = (await harness.dispatchMessage({
    type: 'VERIFY_PRECACHE',
  })) as { ok: boolean; cached: number; total: number };
  assert.equal(verify.ok, true);
  assert.equal(verify.cached, precacheUrls.length);
  assert.equal(verify.total, precacheUrls.length);

  const navRes = await harness.dispatchFetch(
    `${origin}/?doc=PROC-EQP-042&mode=offline`,
    { method: 'GET', mode: 'navigate' }
  );
  assert.equal(navRes.handled, true);
  assert.equal(navRes.response?.status, 200);

  const exporterUrl = precacheUrls.find((u) => /\/assets\/exporters-.*\.js$/.test(u))!;
  const exporterRes = await harness.dispatchFetch(`${origin}${exporterUrl}`, {
    method: 'GET',
    mode: 'cors',
  });
  assert.equal(exporterRes.handled, true);
  assert.equal(exporterRes.response?.status, 200);
  assert.equal(harness.fetchCalls.length, 0);

  // All PCM downloads must be served by the production worker with the network down.
  const pcmFiles = precacheUrls.filter(url => /\.(xlsx|docx)$/i.test(url));
  assert.equal(pcmFiles.length, PCM_CATALOG.length);
  for (const file of pcmFiles) {
    const download = await harness.dispatchFetch(origin + file, {method: 'GET', mode: 'navigate'});
    assert.equal(download.handled, true, file);
    assert.equal(download.response?.status, 200, file);
  }
  assert.equal(harness.fetchCalls.length, 0);

  // Evicting one real exporter chunk drops VERIFY_PRECACHE to false
  await (await cacheStorage.open(cacheName)).delete(exporterUrl);
  const degraded = (await harness.dispatchMessage({
    type: 'VERIFY_PRECACHE',
  })) as { ok: boolean; cached: number; total: number };
  assert.equal(degraded.ok, false);
  assert.equal(degraded.cached, precacheUrls.length - 1);
});

test('Catálogo PCM tem 20 arquivos únicos, busca por código/acento/formato e cria rascunho compatível com backup', () => {
  assert.equal(PCM_CATALOG.length, 20);
  const ids = new Set(PCM_CATALOG.map((item) => item.id));
  assert.equal(ids.size, 20);
  const xlsx = PCM_CATALOG.filter((i) => i.format === 'xlsx');
  const docx = PCM_CATALOG.filter((i) => i.format === 'docx');
  assert.equal(xlsx.length, 16);
  assert.equal(docx.length, 4);

  // Confirma que ambas variantes PCM-MAN-017 possuem IDs distintos e rótulo
  const man017 = PCM_CATALOG.filter((i) => i.code === 'PCM-MAN-017');
  assert.equal(man017.length, 2);
  assert.notEqual(man017[0].id, man017[1].id);
  assert.ok(man017.every((i) => Boolean(i.variantLabel)));

  // Confirma existência física no repositório biblioteca-v2
  for (const item of PCM_CATALOG) {
    const filePath = path.resolve(process.cwd(), 'biblioteca-v2', item.file);
    assert.ok(fs.existsSync(filePath), `Arquivo PCM ausente: ${item.file}`);
  }

  // Busca sem acento, por código compacto e por formato/área
  assert.ok(filterPcmCatalog(PCM_CATALOG, { query: 'auditoria' }).length >= 2);
  assert.equal(filterPcmCatalog(PCM_CATALOG, { query: 'PCM005' }).length, 1);
  assert.equal(filterPcmCatalog(PCM_CATALOG, { format: 'docx' }).length, 4);
  assert.ok(
    filterPcmCatalog(PCM_CATALOG, { area: 'Segurança e qualidade' }).length >= 1
  );

  // Rascunho gerado passa pela validação de backup
  const { templates, documents, preferences } = makeIsolatedFixtures();
  const draft = buildDraftFromPcmResource(
    PCM_CATALOG.find((i) => i.id === 'PCM-MAN-005')!,
    documents,
    'Equipe Demo'
  );
  assert.equal(draft.originTemplate, 'PCM-MAN-005');
  assert.equal(draft.checklistEnabled, true);
  const payload = createBackupPayload({
    documents: [...documents, draft],
    templates,
    preferences,
  });
  const parsed = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
});

test('recordLocalApproval preserva imutabilidade, atualiza lastApproval e transiciona para Em revisão em ajustes', () => {
  const { documents } = makeIsolatedFixtures();
  const draftDoc = documents.find((d) => d.status !== 'Publicado')!;
  const origLen = draftDoc.history.length;

  const adjusted = recordLocalApproval(draftDoc, {
    reviewer: 'Revisor Teste',
    decision: 'Ajustes solicitados',
    comment: 'Confirmar torque de aperto.',
  });
  assert.equal(adjusted.status, 'Em revisão');
  assert.equal(adjusted.history.length, origLen + 1);
  assert.equal(adjusted.lastApproval?.reviewer, 'Revisor Teste');
  assert.equal(adjusted.lastApproval?.decision, 'Ajustes solicitados');
  assert.equal(adjusted.history[0].approval?.comment, 'Confirmar torque de aperto.');
  // Não muta original
  assert.equal(draftDoc.history.length, origLen);

  // Em documento publicado, status permanece Publicado e snapshot é imutável
  const pubDoc = publishDocumentLocally(draftDoc, 'Publicação de teste');
  const reviewedPub = recordLocalApproval(pubDoc, {
    reviewer: 'Auditor Local',
    decision: 'Ajustes solicitados',
    comment: 'Sugestão para próxima revisão.',
  });
  assert.equal(reviewedPub.status, 'Publicado');
  assert.equal(reviewedPub.history[0].immutable, true);
});

test('computeDocumentDiff detecta alterações em params, safetyItems e step.note', () => {
  const { documents } = makeIsolatedFixtures();
  const baseDoc = documents[0];
  const baseSnap = baseDoc.history[0];
  const modifiedDoc: ProcedureDocument = {
    ...baseDoc,
    version: 'v1.1-draft',
    params: [
      { ...baseDoc.params[0], value: 'NOVO-VALOR' },
      { id: 'p-extra', label: 'Temp', value: '45 C' },
    ],
    safetyItems: baseDoc.safetyItems.slice(1),
    steps: baseDoc.steps.map((s, idx) =>
      idx === 0 ? { ...s, note: 'Leitura: 3,4 bar' } : s
    ),
  };
  const nextSnap = {
    ...baseSnap,
    version: modifiedDoc.version,
    params: modifiedDoc.params,
    safetyItems: modifiedDoc.safetyItems,
    steps: modifiedDoc.steps,
  };
  const diff = computeDocumentDiff(baseSnap, nextSnap);
  assert.equal(diff.paramsChanged, true);
  assert.equal(diff.safetyItemsChanged, true);
  assert.ok(diff.params?.some((p) => p.kind === 'modified'));
  assert.ok(diff.params?.some((p) => p.kind === 'added'));
  assert.ok(diff.safetyItems?.some((s) => s.kind === 'removed'));
  assert.ok(diff.steps.some((st) => st.kind === 'modified'));
});

test('isChecklistActive e exportadores (MD/PDF/DOCX) emitem checkboxes, step.note e lastApproval', async () => {
  const { documents } = makeIsolatedFixtures();
  const baseFicha = documents.find((d) => d.category === 'ficha')!;
  assert.equal(isChecklistActive(baseFicha), false);

  const enriched: ProcedureDocument = recordLocalApproval(
    {
      ...baseFicha,
      checklistEnabled: true,
      steps: baseFicha.steps.map((s, idx) => ({
        ...s,
        checked: idx === 0,
        note: idx === 0 ? 'Leitura nominal 12,1 V' : '',
      })),
    },
    {
      reviewer: 'Inspetor Demo',
      decision: 'Aprovado localmente',
      comment: 'Verificado em bancada.',
    }
  );
  assert.equal(isChecklistActive(enriched), true);

  const md = buildMarkdownContent(enriched);
  assert.match(md, /\[x\]/);
  assert.match(md, /Leitura nominal 12,1 V/);
  assert.match(md, /Inspetor Demo/);

  const pdf = buildPdfDocument(enriched);
  assert.ok(pdf.getNumberOfPages() >= 1);

  const docx = buildDocxDocument(enriched);
  const docxBuf = await Packer.toBuffer(docx);
  assert.ok(docxBuf.byteLength > 0);
});

test('analyzeBackupAgainstLocal e mergeBackupWithLocal preservam locais, criam cópia isolada opcional e fazem round-trip de novos campos', () => {
  const { templates, documents, preferences } = makeIsolatedFixtures();
  const localDoc = documents[0];
  const incomingSameId: ProcedureDocument = {
    ...localDoc,
    title: `${localDoc.title} (Versão Externa)`,
    checklistEnabled: true,
    steps: localDoc.steps.map((s, idx) =>
      idx === 0 ? { ...s, note: 'Nota do backup' } : s
    ),
  };
  const incomingNew = recordLocalApproval(
    {
      ...localDoc,
      id: 'PROC-EQP-999',
      title: 'Novo Procedimento do Backup',
      checklistEnabled: true,
    },
    {
      reviewer: 'Origem Backup',
      decision: 'Aprovado localmente',
      comment: 'Registro preservado.',
    }
  );
  const backupPayload = createBackupPayload({
    documents: [incomingSameId, incomingNew],
    templates: [
      ...templates,
      {
        ...templates[0],
        id: 'MOD-BACKUP-01',
        title: 'Modelo vindo do backup',
      },
    ],
    preferences,
  });

  // Round-trip de checklistEnabled, step.note e lastApproval
  const validated = parseAndValidateBackup(JSON.stringify(backupPayload));
  assert.equal(validated.ok, true);
  assert.equal(
    validated.payload!.documents.find((d) => d.id === 'PROC-EQP-999')
      ?.lastApproval?.reviewer,
    'Origem Backup'
  );
  assert.equal(
    validated.payload!.documents.find((d) => d.id === localDoc.id)
      ?.checklistEnabled,
    true
  );

  const summary = analyzeBackupAgainstLocal(
    validated.payload!,
    documents,
    templates
  );
  assert.equal(summary.newDocs, 1);
  assert.equal(summary.matchingDocs, 1);
  assert.equal(summary.localOnlyDocs, documents.length - 1);
  assert.equal(summary.newTemplates, 1);

  const mergedSkip = mergeBackupWithLocal({
    payload: validated.payload!,
    localDocs: documents,
    localTemplates: templates,
    localPreferences: preferences,
    duplicateConflicts: false,
  });
  assert.equal(mergedSkip.addedDocs, 1);
  assert.equal(mergedSkip.copiedConflicts, 0);
  assert.equal(mergedSkip.addedTemplates, 1);
  assert.equal(
    mergedSkip.merged.documents.find((d) => d.id === localDoc.id)?.title,
    localDoc.title
  );

  const mergedCopy = mergeBackupWithLocal({
    payload: validated.payload!,
    localDocs: documents,
    localTemplates: templates,
    localPreferences: preferences,
    duplicateConflicts: true,
  });
  assert.equal(mergedCopy.addedDocs, 1);
  assert.equal(mergedCopy.copiedConflicts, 1);
  assert.equal(mergedCopy.merged.documents.length, documents.length + 2);
});







test('Backup: rejeita divergências nos totais antes da restauração', () => {
  const data = createBackupPayload(makeIsolatedFixtures());
  for (const key of ['documents', 'templates', 'revisions'] as const) {
    const counts = { ...data.counts, [key]: data.counts[key] + 1 };
    const result = parseAndValidateBackup(JSON.stringify({ ...data, counts }));
    assert.equal(result.ok, false);
    assert.match(result.error ?? '', /totais do backup/);
    assert.equal(result.payload, undefined);
  }
  assert.equal(parseAndValidateBackup(JSON.stringify({ ...data, documents: [] })).ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ ...data, counts: null })).ok, false);
});

test('Backup: mantém compatibilidade com arquivo sem totais', () => {
  const data = createBackupPayload(makeIsolatedFixtures());
  const result = parseAndValidateBackup(JSON.stringify({ ...data, counts: undefined }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.payload?.counts, data.counts);
});

test('Política de escrita IndexedDB: bloqueia duplicata, ausência, geração divergente, CAS e mutação direta de publicado', () => {
  const { documents } = makeIsolatedFixtures();
  const baseDraft = {
    ...(documents.find((d) => d.status !== 'Publicado') ?? documents[0]),
    status: 'Rascunho' as const,
  };
  const published = publishDocumentLocally(baseDraft, 'Publicado para teste');

  // Create duplicate rejected
  const dup = evaluateDocumentWritePolicy(baseDraft, baseDraft, 2, {
    mode: 'create',
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.code, 'DUPLICATE');

  // Update missing rejected
  const missing = evaluateDocumentWritePolicy(undefined, baseDraft, 2, {
    mode: 'update',
  });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, 'NOT_FOUND');

  // Stale dataset generation rejected
  const staleGen = evaluateDocumentWritePolicy(baseDraft, baseDraft, 3, {
    mode: 'update',
    expectedGeneration: 2,
  });
  assert.equal(staleGen.ok, false);
  if (!staleGen.ok) assert.equal(staleGen.code, 'CONFLICT');

  // CAS revision token mismatch rejected
  const casFail = evaluateDocumentWritePolicy(
    { ...baseDraft, revisionToken: baseDraft.revisionToken + 2 },
    baseDraft,
    2,
    { mode: 'update', expectedRevisionToken: baseDraft.revisionToken }
  );
  assert.equal(casFail.ok, false);
  if (!casFail.ok) assert.equal(casFail.code, 'CONFLICT');

  // Direct content edit on Published blocked without allowImmutableTransition
  const immutFail = evaluateDocumentWritePolicy(
    published,
    { ...published, title: 'Alterado sem nova revisão' },
    2,
    { mode: 'update', expectedRevisionToken: published.revisionToken }
  );
  assert.equal(immutFail.ok, false);
  if (!immutFail.ok) assert.equal(immutFail.code, 'IMMUTABLE');

  // Explicit immutable transition allowed when revisionToken matches
  const immutOk = evaluateDocumentWritePolicy(
    published,
    createNewRevisionFromPublished(published),
    2,
    {
      mode: 'update',
      expectedRevisionToken: published.revisionToken,
      allowImmutableTransition: true,
    }
  );
  assert.equal(immutOk.ok, true);
});

test('Backup: remove BOM UTF-8, bloqueia chaves inseguras, preserva favoritos/recentes e distingue idênticos de divergentes', () => {
  const { documents, templates, preferences } = makeIsolatedFixtures();
  const payload = createBackupPayload({
    documents,
    templates,
    preferences: {
      ...preferences,
      favorites: [`doc:${documents[0].id}`, 'pcm:PCM-MAN-005'],
      recents: [{ key: `doc:${documents[0].id}`, openedAt: new Date().toISOString() }],
    },
  });

  const exportCheck = validateBackupForExport(payload);
  assert.equal(exportCheck.ok, true);
  if (!exportCheck.ok) return;

  // BOM UTF-8 stripping
  const withBom = `\uFEFF${exportCheck.json}`;
  const parsedBom = parseAndValidateBackup(withBom);
  assert.equal(parsedBom.ok, true);
  assert.deepEqual(parsedBom.payload?.preferences.favorites, [
    `doc:${documents[0].id}`,
    'pcm:PCM-MAN-005',
  ]);
  assert.equal(parsedBom.payload?.preferences.recents?.length, 1);

  // Prototype pollution key blocked
  const maliciousJson = exportCheck.json.replace(
    '"app":"Procedure Library"',
    '"app":"Procedure Library","__proto__":{"polluted":true}'
  );
  const parsedMalicious = parseAndValidateBackup(maliciousJson);
  assert.equal(parsedMalicious.ok, false);

  // Comparison distinguishes identical vs divergent docs
  const alteredDocs = documents.map((d, i) =>
    i === 0 ? { ...d, title: `${d.title} (Editado)` } : d
  );
  const comparison = analyzeBackupAgainstLocal(
    parsedBom.payload!,
    alteredDocs,
    templates
  );
  assert.equal(comparison.divergentDocs, 1);
  assert.equal(comparison.identicalDocs, documents.length - 1);
  assert.equal(comparison.matchingTemplates, templates.length);
});

test('Aprovação local é limpa em duplicações, cópias de conflito e novas revisões preservando histórico', () => {
  const { documents, templates, preferences } = makeIsolatedFixtures();
  const base = recordLocalApproval(
    publishDocumentLocally(documents[0], 'Publicação inicial'),
    {
      reviewer: 'Revisor Base',
      decision: 'Aprovado localmente',
      comment: 'Ok para versão publicada.',
    }
  );
  assert.ok(base.lastApproval);

  const dup = duplicateDocument(base, documents, 'Outro Autor');
  assert.equal(dup.lastApproval, undefined);

  const rev = createNewRevisionFromPublished(base, 'Revisor 2');
  assert.equal(rev.lastApproval, undefined);
  assert.equal(rev.history.some((h) => Boolean(h.approval)), true);

  const reverted = revertDocumentToDraft(base);
  assert.equal(reverted.lastApproval, undefined);

  const mergedCopy = mergeBackupWithLocal({
    payload: createBackupPayload({ documents: [base], templates, preferences }),
    localDocs: [base],
    localTemplates: templates,
    localPreferences: preferences,
    duplicateConflicts: true,
  });
  const createdCopy = mergedCopy.merged.documents.find((d) => d.id !== base.id);
  assert.ok(createdCopy);
  assert.equal(createdCopy?.lastApproval, undefined);
});

test('computeDocumentDiff detecta reordenação de etapas', () => {
  const { documents } = makeIsolatedFixtures();
  const baseDoc = documents.find((d) => d.steps.length >= 2)!;
  const baseSnap = baseDoc.history[0];
  const reordered = [...baseSnap.steps];
  [reordered[0], reordered[1]] = [reordered[1], reordered[0]];
  const diff = computeDocumentDiff(baseSnap, {
    ...baseSnap,
    version: 'v1.1-draft',
    steps: reordered,
  });
  assert.equal(diff.stepOrderChanged, true);
  assert.ok(diff.steps.some((s) => s.movedFrom === 1 && s.movedTo === 2));
});

test('SEED_TEMPLATES preserva os 3 modelos originais e garante integridade dos modelos genéricos', async () => {
  const ids = SEED_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'IDs de modelos devem ser únicos');
  for (const originalId of ['MOD-EQP-01', 'MOD-CHK-02', 'MOD-SEG-01']) {
    assert.ok(ids.includes(originalId), `Modelo original ausente: ${originalId}`);
  }
  assert.ok(SEED_TEMPLATES.length >= 13, 'Esperados ao menos 13 modelos estruturados');
  const checklists = new Set(['MOD-CHK-02', 'MOD-INS-01', 'MOD-LUB-01', 'MOD-PM-01', 'MOD-TRN-01']);
  for (const tpl of SEED_TEMPLATES) {
    tpl.params.forEach((param, i) => assert.equal(param.id, `p-${i + 1}`));
    tpl.safetyItems.forEach((item, i) => assert.equal(item.id, `s-${i + 1}`));
    tpl.steps.forEach((step, i) => {
      assert.equal(step.id, `st-${i + 1}`);
      assert.equal(Object.hasOwn(step, 'checked'), checklists.has(tpl.id), tpl.id);
      if (checklists.has(tpl.id)) assert.equal(step.checked, false);
    });
    assert.ok(tpl.title.trim().length > 0, `Título vazio em ${tpl.id}`);
    assert.ok(tpl.description.trim().length > 0, `Descrição vazia em ${tpl.id}`);
    assert.ok(tpl.safetySummary.trim().length > 0, `Aviso vazio em ${tpl.id}`);
    assert.ok(tpl.steps.length >= 1, `Sem etapas em ${tpl.id}`);
  }

  // Valida geração e exportação MD/PDF/DOCX a partir de um modelo genérico
  const sampleTpl = SEED_TEMPLATES.find((t) => t.id === 'MOD-POP-01')!;
  const draft = createDocumentFromTemplate(sampleTpl, [], 'Autor Teste');
  const md = buildMarkdownContent(draft);
  assert.match(md, /MOD-POP-01/);
  const pdf = buildPdfDocument(draft);
  assert.ok(pdf.getNumberOfPages() >= 1);
  const docx = buildDocxDocument(draft);
  const buf = await Packer.toBuffer(docx);
  assert.ok(buf.byteLength > 0);
});

test('Backup v1/v2 preserva e sanitiza preferências savedFilters sem quebrar backups antigos', () => {
  const fixture = makeIsolatedFixtures();
  const withFilters = createBackupPayload({
    ...fixture,
    preferences: {
      ...fixture.preferences,
      savedFilters: [
        {
          id: 'flt-1',
          name: 'Checklists em revisão',
          category: 'checklist',
          status: 'Em revisão',
          origin: 'real',
          onlyFavorites: true,
          sortBy: 'code-asc',
          query: 'bomba',
        },
        {
          id: 'flt-bad',
          name: '   ',
          category: 'invalid' as 'all',
          status: 'Publicado',
          origin: 'all',
          onlyFavorites: false,
          sortBy: 'updated-desc',
        },
        {
          id: 'flt-2',
          name: 'Favoritos gerais',
          category: 'invalid' as 'all',
          status: 'invalid' as 'all',
          origin: 'invalid' as 'all',
          onlyFavorites: false,
          sortBy: 'invalid' as 'updated-desc',
        },
      ],
    },
  });

  const parsed = parseAndValidateBackup(JSON.stringify(withFilters));
  assert.equal(parsed.ok, true);
  assert.ok(parsed.payload);
  const saved = parsed.payload.preferences.savedFilters ?? [];
  assert.equal(saved.length, 1, 'Entradas sem nome ou com enum inválido devem ser descartadas');
  assert.equal(saved[0].id, 'flt-1');
  assert.equal(saved[0].category, 'checklist');
  assert.equal(saved[0].status, 'Em revisão');
  assert.equal(saved[0].origin, 'real');
  assert.equal(saved[0].onlyFavorites, true);
  assert.equal(saved[0].sortBy, 'code-asc');
  assert.equal(saved[0].query, 'bomba');

  // Legacy backup without savedFilters stays valid
  const legacyPayload = createBackupPayload(fixture);
  delete (legacyPayload.preferences as { savedFilters?: unknown }).savedFilters;
  const legacyParsed = parseAndValidateBackup(JSON.stringify(legacyPayload));
  assert.equal(legacyParsed.ok, true);
  assert.equal(legacyParsed.payload?.preferences.savedFilters, undefined);
});

test('buildPrecacheList exclui assets/aistudio/, branding/, sw.js e mapas de código', () => {
  const list = buildPrecacheList([
    'index.html',
    'manifest.webmanifest',
    'assets/index-abc123.js',
    'assets/aistudio/PROTOCOL_INTERNAL.md',
    'branding/procedure-library-symbol.svg',
    'branding/candidates/icon-192.png',
    'sw.js',
    'assets/index-abc123.js.map',
  ]);
  assert.deepEqual(list, [
    '/assets/index-abc123.js',
    '/index.html',
    '/manifest.webmanifest',
  ]);
});


test('Revisões de exemplo mantêm blocos independentes e preservam diferenças históricas', () => {
  for (const doc of SEED_DOCUMENTS) {
    if (doc.status !== 'Arquivado') {
      const current = doc.history[0];
      assert.equal(current.version, doc.version);
      assert.equal(current.status, doc.status);
      assert.equal(current.immutable, doc.status === 'Publicado');
      assert.ok(current.changeSummary.trim());
      assert.deepEqual(current.steps, doc.steps);
      assert.deepEqual(current.params, doc.params);
      assert.deepEqual(current.safetyItems, doc.safetyItems);
    }
    for (const revision of doc.history) {
      for (const key of ['params', 'safetyItems', 'steps'] as const) {
        assert.notEqual(revision[key], doc[key]);
        const current = new Set<unknown>(doc[key]);
        for (const block of revision[key]) assert.ok(!current.has(block));
      }
    }
  }
  const archived = SEED_DOCUMENTS.find((doc) => doc.id === 'PROC-EQP-011');
  assert.ok(archived);
  assert.notDeepEqual(archived.history[0].safetyItems, archived.safetyItems);
});

test('Leitura de JSON mantém erros específicos de snapshot e backup', () => {
  const cases = [
    ['\uFEFF  ', 'O arquivo de snapshot está vazio.', 'O arquivo de backup está vazio.'],
    ['{', 'O arquivo não contém JSON válido. Verifique a codificação e tente novamente.', 'Arquivo JSON inválido ou corrompido.'],
    ['{"item":{"__proto__":{}}}', 'Estrutura inválida: esperado objeto JSON seguro de snapshot.', 'Estrutura de backup inválida ou com chaves não permitidas.'],
    ['á'.repeat(3 * 1024 * 1024), 'O snapshot excede o limite máximo de 5 MB para importação local.', 'O arquivo de backup excede o limite máximo de 5 MB para restauração local.'],
  ];
  for (const [raw, snapshotError, backupError] of cases) {
    assert.deepEqual(parseAndValidatePcmSnapshot(raw), { ok: false, error: snapshotError });
    assert.deepEqual(parseAndValidateBackup(raw), { ok: false, error: backupError });
  }
});

test('IDs dos blocos permanecem estáveis nos exemplos e nas revisões anteriores', () => {
  for (const doc of SEED_DOCUMENTS) {
    for (const row of [doc, ...doc.history]) {
      row.params.forEach((param, i) => assert.equal(param.id, `p-${i + 1}`));
      row.safetyItems.forEach((item, i) => assert.equal(item.id, `s-${i + 1}`));
    }
    const previous = doc.history.at(-1)!;
    assert.deepEqual(previous.steps.map(step => step.id), doc.steps.slice(0, previous.steps.length).map(step => step.id));
  }
});
