import { describe, expect, it } from 'vitest';
import { filterReviewableFiles, type PrFile } from '../src/review/review.diff-filter';

// Default = a normal reviewable file. Each case overrides only what it tests.
const makeFile = (overrides: Partial<PrFile> = {}): PrFile => ({
  filename: 'src/app.ts',
  status: 'modified',
  patch: '@@ -1,1 +1,1 @@\n-a\n+b',
  ...overrides,
});

const names = (files: PrFile[]) => files.map((f) => f.filename);

describe('filterReviewableFiles', () => {
  it('skips removed files', () => {
    const result = filterReviewableFiles([
      makeFile(),
      makeFile({ filename: 'src/old.ts', status: 'removed' }),
    ]);

    expect(names(result.kept)).toEqual(['src/app.ts']);
    expect(result.skipped).toEqual([{ filename: 'src/old.ts', reason: 'removed' }]);
  });

  it('skips files without a patch (binary, too large)', () => {
    const result = filterReviewableFiles([
      makeFile(),
      makeFile({ filename: 'logo.png', patch: undefined }),
    ]);

    expect(names(result.kept)).toEqual(['src/app.ts']);
    expect(result.skipped).toEqual([{ filename: 'logo.png', reason: 'no patch' }]);
  });

  it('skips lockfiles by basename, in any folder', () => {
    const result = filterReviewableFiles([
      makeFile({ filename: 'pnpm-lock.yaml' }),
      makeFile({ filename: 'packages/web/package-lock.json' }),
      makeFile({ filename: 'yarn.lock' }),
      makeFile({ filename: 'src/lockfile.ts' }), // has "lock" in its name, but is real code
    ]);

    expect(names(result.kept)).toEqual(['src/lockfile.ts']);
    expect(result.skipped).toEqual([
      { filename: 'pnpm-lock.yaml', reason: 'lockfile' },
      { filename: 'packages/web/package-lock.json', reason: 'lockfile' },
      { filename: 'yarn.lock', reason: 'lockfile' },
    ]);
  });

  it('skips anything under dist/, at any depth', () => {
    const result = filterReviewableFiles([
      makeFile({ filename: 'dist/main.js' }),
      makeFile({ filename: 'apps/api/dist/index.js' }),
      makeFile({ filename: 'src/distance.ts' }), // starts with "dist", but is not a dist/ folder
    ]);

    expect(names(result.kept)).toEqual(['src/distance.ts']);
    expect(result.skipped).toEqual([
      { filename: 'dist/main.js', reason: 'build output' },
      { filename: 'apps/api/dist/index.js', reason: 'build output' },
    ]);
  });

  it('skips .min.js and .map files', () => {
    const result = filterReviewableFiles([
      makeFile({ filename: 'public/app.min.js' }),
      makeFile({ filename: 'public/app.js.map' }),
      makeFile({ filename: 'src/admin.js' }), // contains "min", but is not minified
    ]);

    expect(names(result.kept)).toEqual(['src/admin.js']);
    expect(result.skipped).toEqual([
      { filename: 'public/app.min.js', reason: 'generated' },
      { filename: 'public/app.js.map', reason: 'generated' },
    ]);
  });

  it('keeps normal source files, in input order', () => {
    const result = filterReviewableFiles([
      makeFile(),
      makeFile({ filename: 'src/new.ts', status: 'added' }),
      makeFile({ filename: 'src/b.ts', status: 'renamed' }),
    ]);

    expect(names(result.kept)).toEqual(['src/app.ts', 'src/new.ts', 'src/b.ts']);
    expect(result.skipped).toEqual([]);
  });

  it('returns empty lists for an empty PR', () => {
    expect(filterReviewableFiles([])).toEqual({ kept: [], skipped: [] });
  });

  it('reports the first matching rule: removed wins over lockfile', () => {
    const result = filterReviewableFiles([
      makeFile({ filename: 'pnpm-lock.yaml', status: 'removed' }),
    ]);

    expect(result.skipped).toEqual([{ filename: 'pnpm-lock.yaml', reason: 'removed' }]);
  });
});
