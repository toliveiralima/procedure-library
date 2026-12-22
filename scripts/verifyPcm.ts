import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PCM_CATALOG } from '../src/data/pcmCatalog.ts';

const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PCM_DIR = path.join(ROOT_DIR, 'biblioteca-v2');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets');
const SW_PATH = path.join(DIST_DIR, 'sw.js');

function sha256(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function main() {
  if (!fs.existsSync(PCM_DIR)) {
    throw new Error(`Diretório biblioteca-v2 ausente: ${PCM_DIR}`);
  }
  const sourceFiles = fs
    .readdirSync(PCM_DIR)
    .filter((f) => f.endsWith('.xlsx') || f.endsWith('.docx'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  const catalogFiles = PCM_CATALOG.map((item) => item.file).sort((a, b) => a.localeCompare(b, 'en'));
  if (sourceFiles.length !== 20 || catalogFiles.length !== 20) {
    throw new Error(
      `Contagem esperada de 20 arquivos PCM: biblioteca-v2=${sourceFiles.length}, catálogo=${catalogFiles.length}`
    );
  }

  for (let i = 0; i < sourceFiles.length; i++) {
    if (sourceFiles[i] !== catalogFiles[i]) {
      throw new Error(
        `Divergência entre biblioteca-v2 e PCM_CATALOG: "${sourceFiles[i]}" vs "${catalogFiles[i]}"`
      );
    }
  }

  const distAssetFiles = fs.existsSync(DIST_ASSETS_DIR)
    ? fs.readdirSync(DIST_ASSETS_DIR)
    : [];
  if (distAssetFiles.length === 0) {
    throw new Error('dist/assets está vazio ou ausente. Execute npm run build antes.');
  }

  if (!fs.existsSync(SW_PATH)) {
    throw new Error('dist/sw.js ausente. Execute npm run build antes.');
  }
  const swSource = fs.readFileSync(SW_PATH, 'utf8');

  let totalBytes = 0;
  let verifiedInDist = 0;
  let verifiedInSw = 0;

  for (const item of PCM_CATALOG) {
    const srcPath = path.join(PCM_DIR, item.file);
    const srcSize = fs.statSync(srcPath).size;
    const srcHash = sha256(srcPath);
    totalBytes += srcSize;

    const ext = path.extname(item.file);
    const baseName = path.basename(item.file, ext);
    // Vite emits hashed asset names like BaseName-HASH.ext (or identical name)
    const candidates = distAssetFiles.filter(
      (f) => f === item.file || (f.startsWith(`${baseName}-`) && f.endsWith(ext))
    );

    const matched = candidates.find((candidate) => {
      const distPath = path.join(DIST_ASSETS_DIR, candidate);
      return fs.statSync(distPath).size === srcSize && sha256(distPath) === srcHash;
    });

    if (!matched) {
      throw new Error(
        `Arquivo PCM sem correspondência íntegra (SHA-256/tamanho) em dist/assets: ${item.file}`
      );
    }
    verifiedInDist += 1;

    const expectedUrl = `/assets/${matched}`;
    if (!swSource.includes(JSON.stringify(expectedUrl))) {
      throw new Error(
        `Arquivo PCM ausente do precache de dist/sw.js: ${expectedUrl}`
      );
    }
    verifiedInSw += 1;
  }

  // Confirm manifest.webmanifest is in precache too
  if (!swSource.includes('"/manifest.webmanifest"')) {
    throw new Error('"/manifest.webmanifest" ausente do precache de dist/sw.js.');
  }

  console.log(
    `[PCM] Integridade confirmada: ${verifiedInDist}/20 em dist/assets, ${verifiedInSw}/20 no precache SW, ${totalBytes} bytes totais.`
  );
}

main();
