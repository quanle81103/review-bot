import { existsSync, readFileSync } from 'node:fs';
import { dirname, parse, resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Chạy từ apps/api (pnpm --filter) hay từ root đều tìm được .env.
// __dirname khi chạy = apps/api/dist/config → lùi 4 cấp là root repo.
for (const p of [resolve(process.cwd(), '.env'), resolve(__dirname, '../../../../.env')]) {
  if (existsSync(p)) {
    loadDotenv({ path: p });
    break;
  }
}

const EnvSchema = z.object({
  GITHUB_APP_ID: z.coerce.number().int().positive(),
  GITHUB_PRIVATE_KEY_PATH: z.string().default('./github-app.pem'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  GITHUB_WEBHOOK_SECRET: z.string().min(8, 'GITHUB_WEBHOOK_SECRET is required'),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
});

export type Env = z.infer<typeof EnvSchema>;

/** Fail fast at boot instead of failing on the first webhook. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${issues}`);
  }
  return parsed.data;
}

/*
  Trong code:
    - Tìm thư mục gốc repo (nơi có .env).
    - Ghép: resolve(thư_mục_gốc, GITHUB_PRIVATE_KEY_PATH).
    - Đọc file đó. Nếu không có thì báo lỗi kèm đường dẫn đầy đủ.
*/
function findRepoRoot(startDir = process.cwd()) : string {
  let currentDir = resolve(startDir);
  const { root } = parse(currentDir);

  while (currentDir !== root) {
    if (existsSync(resolve(currentDir, '.env'))) {
      return currentDir;
    }
    currentDir = dirname(currentDir);
  }

  // Fallback to folder which run command without .env
  return process.cwd();
}

export function loadPrivateKey(path: string): string {
  const repoRoot = findRepoRoot();

  const fullPath = resolve(repoRoot, path);

  if (!existsSync(fullPath)) {
    throw new Error(`Unable to found GitHub App private key in path ${fullPath}`);
  }

  try {
    return readFileSync(fullPath, 'utf8');
  } catch (error) {
    throw new Error(
      `Unable to read file GitHub App private key in "${fullPath}": ${(error as Error).message}`,
    );
  }
  
}


export const ENV = Symbol('ENV');
