// Makes one locked file with everything Portal can't rebuild: the database rows, the sign-ins and the uploaded files.
//   node --env-file=.env.backup scripts/backup.mjs
// READINESS.md explains the four values and where to keep the file.
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const { BACKUP_DB_URL: db, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, BACKUP_PASSWORD: password } = process.env;
if (!db || !url || !key || !password || password.length < 16) {
  console.error('Set BACKUP_DB_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and a BACKUP_PASSWORD of 16 or more characters.');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'portal-backup-'));
try {
  const data = join(work, 'data.sql');
  execFileSync('pnpm', ['exec', 'supabase', 'db', 'dump', `--remote=${db}`, '--data-only', '--use-copy', '--schema', 'auth,public,private', '--file', data], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (!readFileSync(data, 'utf8').includes('COPY "auth"."users"')) throw new Error('The database copy has no accounts table in it.');

  const { storage } = createClient(url, key, { auth: { persistSession: false } });
  const files = [];
  for (const bucket of ['photos', 'videos', 'identity', 'papers']) await look(bucket, '');
  async function look(bucket, folder) {
    for (let offset = 0; ; offset += 100) {
      const { data: found, error } = await storage.from(bucket).list(folder, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw error;
      for (const item of found) {
        const path = folder ? `${folder}/${item.name}` : item.name;
        if (item.id) files.push({ bucket, path, type: item.metadata.mimetype });
        else await look(bucket, path);
      }
      if (found.length < 100) return;
    }
  }
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async ({ bucket, path }) => {
      const { data: body, error } = await storage.from(bucket).download(path);
      if (error) throw new Error(`${bucket}/${path} could not be copied.`);
      const to = join(work, 'files', bucket, path);
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, Buffer.from(await body.arrayBuffer()));
    }));
  }
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  writeFileSync(join(work, 'about.json'), JSON.stringify({ made: new Date().toISOString(), commit, files }));

  const name = `portal-${new Date().toISOString().slice(0, 16).replace(':', '')}.tar.gpg`;
  const out = join(process.cwd(), 'backups', name);
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('bash', ['-o', 'pipefail', '-c', 'tar -C "$1" -cf - . | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$2" 3<<<"$BACKUP_PASSWORD"', '-', work, out], { stdio: 'inherit' });
  chmodSync(out, 0o600);
  console.log(`backups/${name}: ${files.length} files and the database, ${Math.ceil(statSync(out).size / 1024)} KB. Now copy it off this computer.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
