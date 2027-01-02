// Puts a backup into a NEW, empty Supabase project that already has the migrations on it.
//   node --env-file=.env.restore scripts/restore.mjs backups/portal-….tar.gpg
// It stops if the project already has people in it, so it can't write over a working site.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const { BACKUP_DB_URL: db, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, BACKUP_PASSWORD: password } = process.env;
const file = process.argv[2];
if (!db || !url || !key || !password || !file) {
  console.error('Set BACKUP_DB_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and BACKUP_PASSWORD for the NEW project, and name the backup file.');
  process.exit(1);
}
const sql = (...args) => execFileSync('psql', [db, '-v', 'ON_ERROR_STOP=1', '-qAt', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
if (sql('-c', "select to_regclass('private.left_people') is not null") !== 't') throw new Error('Run the migrations on the new project first.');
if (sql('-c', 'select count(*) from auth.users') !== '0') throw new Error('This project already has people in it. Nothing was changed.');

const work = mkdtempSync(join(tmpdir(), 'portal-restore-'));
try {
  execFileSync('bash', ['-o', 'pipefail', '-c', 'gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$1" 3<<<"$BACKUP_PASSWORD" | tar -C "$2" -xf -', '-', file, work], { stdio: 'inherit' });
  const { made, files } = JSON.parse(readFileSync(join(work, 'about.json'), 'utf8'));

  // One transaction: all of it goes in, or none. The migrations' own starting rows make way for the saved ones, and every
  // old sign-in and emailed link is dropped, so a stolen backup or cookie opens nothing.
  sql('--single-transaction',
    '-c', `do $$ declare names text; begin
      select string_agg(format('%I.%I', schemaname, tablename), ', ') into names from pg_tables where schemaname in ('public', 'private');
      execute 'truncate ' || names;
    end $$`,
    '-f', join(work, 'data.sql'),
    '-c', 'delete from auth.sessions; delete from auth.one_time_tokens; delete from auth.flow_state;');

  const { storage } = createClient(url, key, { auth: { persistSession: false } });
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async ({ bucket, path, type }) => {
      const { error } = await storage.from(bucket).upload(path, readFileSync(join(work, 'files', bucket, path)), { contentType: type, upsert: true });
      if (error) throw new Error(`${bucket}/${path}: ${error.message}`);
    }));
  }
  console.log(`Restored the backup of ${made}: ${sql('-c', 'select count(*) from auth.users')} accounts and ${files.length} files. Everyone signs in again with their old password.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
