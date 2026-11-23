import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = path.resolve(ROOT_DIR, '../bot/.env');
const D1_DB_ID = 'a9999ae2-9cfc-47ec-8d48-6667f121a886';
const CVS_FOLDER_ID = '1rYeOd9saGuVgIQUud72OcQZYOaRbR1fh';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

function loadEnv() {
  const out = {};
  if (!fs.existsSync(ENV_PATH)) throw new Error(`Missing .env at ${ENV_PATH}`);
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}

function gdriveLs(folderId) {
  const res = spawnSync('gdrive', ['readonly', 'ls', folderId, '--json'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 10 * 1024 * 1024,
  });
  if (res.status !== 0) {
    throw new Error(`gdrive ls ${folderId} failed: ${res.stderr || res.stdout}`);
  }
  const parsed = JSON.parse(res.stdout || '[]');
  return Array.isArray(parsed) ? parsed : parsed.files || [];
}

function buildDriveUrl(id, mimeType) {
  if (mimeType === 'application/vnd.google-apps.document') {
    return `https://docs.google.com/document/d/${id}/view`;
  }
  if (mimeType === 'application/vnd.google-apps.presentation') {
    return `https://docs.google.com/presentation/d/${id}/view`;
  }
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return `https://docs.google.com/spreadsheets/d/${id}/view`;
  }
  if (mimeType === FOLDER_MIME) {
    return `https://drive.google.com/drive/folders/${id}`;
  }
  return `https://drive.google.com/file/d/${id}/view`;
}

function cleanFileTitle(name) {
  return String(name || '').replace(/\.(pdf|pptx?|docx?|xlsx?)$/i, '').replace(/\s+/g, ' ').trim();
}

function classifyDirectWeekFile(name) {
  const low = String(name || '').toLowerCase();
  if (/practical|checklist/.test(low)) return 'practical';
  if (/\bsgd\b|\bcbl\b/.test(low)) return 'sgd';
  return 'lecture';
}

function walkSubtreeFiles(folderId) {
  const out = [];
  const items = gdriveLs(folderId);
  for (const item of items) {
    if (item.mimeType === FOLDER_MIME) {
      out.push(...walkSubtreeFiles(item.id));
    } else {
      out.push(item);
    }
  }
  return out;
}

function collectCvsDriveRows() {
  const rows = [];
  const topItems = gdriveLs(CVS_FOLDER_ID);

  for (const top of topItems) {
    const topName = String(top.name || '').trim();
    if (top.mimeType !== FOLDER_MIME) {
      rows.push({
        module_code: 'CVS',
        section: 'general',
        week_num: 0,
        subject: 'Overview',
        kind: 'other',
        title: cleanFileTitle(topName),
        drive_id: top.id,
        drive_url: buildDriveUrl(top.id, top.mimeType),
        mime_type: top.mimeType || 'application/pdf',
      });
      continue;
    }

    if (/formative/i.test(topName)) {
      for (const f of walkSubtreeFiles(top.id)) {
        rows.push({
          module_code: 'CVS',
          section: 'formative',
          week_num: 0,
          subject: 'Formative Quizzes',
          kind: 'formative',
          title: cleanFileTitle(f.name),
          drive_id: f.id,
          drive_url: buildDriveUrl(f.id, f.mimeType),
          mime_type: f.mimeType || 'application/pdf',
        });
      }
      continue;
    }

    if (/^practical$/i.test(topName)) {
      const pItems = gdriveLs(top.id);
      for (const pItem of pItems) {
        const pName = String(pItem.name || '').trim();
        if (pItem.mimeType !== FOLDER_MIME) {
          rows.push({
            module_code: 'CVS',
            section: 'practical',
            week_num: 0,
            subject: 'General Practical',
            kind: 'practical',
            title: cleanFileTitle(pName),
            drive_id: pItem.id,
            drive_url: buildDriveUrl(pItem.id, pItem.mimeType),
            mime_type: pItem.mimeType || 'application/pdf',
          });
        } else {
          for (const pf of walkSubtreeFiles(pItem.id)) {
            rows.push({
              module_code: 'CVS',
              section: 'practical',
              week_num: 0,
              subject: pName,
              kind: 'practical',
              title: cleanFileTitle(pf.name),
              drive_id: pf.id,
              drive_url: buildDriveUrl(pf.id, pf.mimeType),
              mime_type: pf.mimeType || 'application/pdf',
            });
          }
        }
      }
      continue;
    }

    // Subject folder (Anatomy & Embryology, Biochemistry, Cardiology, Histology, Microbiology, Pathology, Pharmacology, Physiology)
    const subject = topName;
    const weekFolders = gdriveLs(top.id);
    for (const wf of weekFolders) {
      const wfName = String(wf.name || '').trim();
      const wkMatch = wfName.match(/week\s*(\d+)/i);
      if (wf.mimeType !== FOLDER_MIME) {
        rows.push({
          module_code: 'CVS',
          section: 'week',
          week_num: wkMatch ? Number(wkMatch[1]) : 0,
          subject,
          kind: classifyDirectWeekFile(wfName),
          title: cleanFileTitle(wfName),
          drive_id: wf.id,
          drive_url: buildDriveUrl(wf.id, wf.mimeType),
          mime_type: wf.mimeType || 'application/pdf',
        });
        continue;
      }

      const weekNum = wkMatch ? Number(wkMatch[1]) : 0;
      const children = gdriveLs(wf.id);
      for (const child of children) {
        const cName = String(child.name || '').trim();
        if (child.mimeType !== FOLDER_MIME) {
          rows.push({
            module_code: 'CVS',
            section: 'week',
            week_num: weekNum,
            subject,
            kind: classifyDirectWeekFile(cName),
            title: cleanFileTitle(cName),
            drive_id: child.id,
            drive_url: buildDriveUrl(child.id, child.mimeType),
            mime_type: child.mimeType || 'application/pdf',
          });
        } else {
          let kind = 'lecture';
          if (/sgd/i.test(cName)) kind = 'sgd';
          else if (/practical/i.test(cName)) kind = 'practical';
          for (const cf of walkSubtreeFiles(child.id)) {
            rows.push({
              module_code: 'CVS',
              section: 'week',
              week_num: weekNum,
              subject,
              kind,
              title: cleanFileTitle(cf.name),
              drive_id: cf.id,
              drive_url: buildDriveUrl(cf.id, cf.mimeType),
              mime_type: cf.mimeType || 'application/pdf',
            });
          }
        }
      }
    }
  }

  return rows;
}

async function d1Query(env, sql, params = []) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${D1_DB_ID}/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
    }
  );
  const j = await res.json();
  if (!j.success) throw new Error(`D1 error: ${JSON.stringify(j.errors || j)}`);
  return j.result?.[0] || {};
}

async function main() {
  const env = loadEnv();
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
    throw new Error('Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN in bot/.env');
  }

  console.log('[DriveSync] Scanning CVS Google Drive folder tree...');
  const rawRows = collectCvsDriveRows();
  const dedupMap = new Map();
  for (const r of rawRows) dedupMap.set(r.drive_id, r);
  const rows = Array.from(dedupMap.values());
  console.log(`[DriveSync] Discovered ${rows.length} unique Drive files.`);

  await d1Query(
    env,
    `CREATE TABLE IF NOT EXISTS drive_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_code TEXT NOT NULL DEFAULT 'CVS',
      section TEXT NOT NULL DEFAULT 'week',
      week_num INTEGER NOT NULL DEFAULT 0,
      subject TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'lecture',
      title TEXT NOT NULL,
      drive_id TEXT NOT NULL UNIQUE,
      drive_url TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'application/pdf',
      created_at INTEGER NOT NULL
    )`
  );
  await d1Query(
    env,
    'CREATE INDEX IF NOT EXISTS idx_drive_files_nav ON drive_files(module_code, section, week_num, subject, kind)'
  );
  await d1Query(env, "DELETE FROM drive_files WHERE module_code = 'CVS'");

  const now = Date.now();
  const BATCH = 8; // 8 * 10 = 80 params (well below SQLite 100 bind limit)
  for (let i = 0; i < rows.length; i += BATCH) {
    const slice = rows.slice(i, i + BATCH);
    const placeholders = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = [];
    for (const r of slice) {
      params.push(
        r.module_code,
        r.section,
        r.week_num,
        r.subject,
        r.kind,
        r.title,
        r.drive_id,
        r.drive_url,
        r.mime_type,
        now
      );
    }
    await d1Query(
      env,
      `INSERT INTO drive_files (module_code, section, week_num, subject, kind, title, drive_id, drive_url, mime_type, created_at)
       VALUES ${placeholders}
       ON CONFLICT(drive_id) DO UPDATE SET
         module_code = excluded.module_code,
         section = excluded.section,
         week_num = excluded.week_num,
         subject = excluded.subject,
         kind = excluded.kind,
         title = excluded.title,
         drive_url = excluded.drive_url,
         mime_type = excluded.mime_type`,
      params
    );
  }

  const summary = await d1Query(
    env,
    "SELECT section, week_num, kind, COUNT(*) as cnt FROM drive_files WHERE module_code = 'CVS' GROUP BY section, week_num, kind ORDER BY section, week_num, kind"
  );
  console.log('[DriveSync] D1 summary:', JSON.stringify(summary.results || []));
}

main().catch((err) => {
  console.error('DRIVE SYNC FAILED:', err);
  process.exit(1);
});
