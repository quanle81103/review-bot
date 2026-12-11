import { basename } from 'node:path';

export interface PrFile {
    filename: string;
    status: 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';
    patch?: string;
}

export interface FilterResult<T extends PrFile> {
    kept: T[];
    skipped: SkippedFile[];
}

const IGNORED_DIRS = new Set([
  'dist',
  'build',
  'node_modules',
  'coverage',
]);

const IGNORED_FILENAMES = new Set([
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
]);

const IGNORED_SUFFIXES = [
  '.min.js',
  '.map',
  '.min.css',
];

export interface SkippedFile {
    filename: string,
    reason: string
}
function checkIgnoredFile(fileName: string): SkippedFile | null {
  const normalize = fileName.toLowerCase();

  const dirSegs = normalize.split('/').slice(0, -1);
  if (dirSegs.some((dir) => IGNORED_DIRS.has(dir))) {
    return { filename: fileName, reason: 'build output' };
  }

  const baseName = basename(normalize);
  if (IGNORED_FILENAMES.has(baseName)) {
    return { filename: fileName, reason: 'lockfile' };
  }

  if (IGNORED_SUFFIXES.some((suffix) => baseName.endsWith(suffix))) {
    return { filename: fileName, reason: 'generated' };
  }

  return null;
}

export function filterReviewableFiles<T extends PrFile>(files: T[]): FilterResult<T> {
    // initialize an array
    const kept: T[] = [];
    const skipped: SkippedFile[] = [];

    for (const file of files) {
        if (file.status === 'removed') {
            skipped.push({ filename: file.filename, reason: 'removed'});
            continue;
        }

        if (file.patch === undefined) {
            skipped.push({ filename: file.filename, reason: 'no patch'});
            continue;
        }
        
        const ignored = checkIgnoredFile(file.filename);
        if (ignored) {
            skipped.push(ignored);
            continue;
        }

        kept.push(file);
    }

    return {kept, skipped};
}