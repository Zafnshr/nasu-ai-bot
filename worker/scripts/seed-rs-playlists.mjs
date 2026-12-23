import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = path.resolve(ROOT_DIR, '../bot/.env');
const BUNDLE_PATH = path.resolve(ROOT_DIR, 'scripts/data/rs_seed_bundle.json');
const D1_DB_ID = 'a9999ae2-9cfc-47ec-8d48-6667f121a886';

function loadEnv() {
  const out = {};
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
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
  const bundle = JSON.parse(fs.readFileSync(BUNDLE_PATH, 'utf8'));
  const playlists = bundle.playlists || [];
  const lectureVideos = bundle.lecture_videos || [];
  const now = Date.now();

  console.log(`[RSSeed] Seeding ${playlists.length} playlists and ${lectureVideos.length} lecture-video rows...`);

  // Replace only RS rows in study_playlists (keep CVS untouched!)
  await d1Query(env, "DELETE FROM study_playlists WHERE module_name = 'RS'");

  for (const pl of playlists) {
    const videosJson = JSON.stringify(
      (pl.videos || []).map((v) => ({
        title: v.title,
        duration: v.duration || '',
        url: v.url || '',
      }))
    );
    await d1Query(
      env,
      `INSERT INTO study_playlists (subject, title, instructor, url, videos_json, module_name, created_at)
       VALUES (?, ?, ?, ?, ?, 'RS', ?)`,
      [pl.subject, pl.title, pl.instructor || '', pl.url, videosJson, now]
    );
  }

  // Replace RS rows in lecture_videos
  await d1Query(env, "DELETE FROM lecture_videos WHERE module_code = 'RS'");

  const BATCH = 6; // 6 * 14 = 84 params (< 100 SQLite bind limit)
  for (let i = 0; i < lectureVideos.length; i += BATCH) {
    const slice = lectureVideos.slice(i, i + BATCH);
    const placeholders = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = [];
    for (const v of slice) {
      params.push(
        v.module_code || 'RS',
        v.subject || '',
        v.week_label || '',
        v.lecture_title || '',
        v.match_keywords || '',
        v.video_title || '',
        v.video_url || '',
        v.duration || '',
        v.timestamp_hint || '',
        v.playlist_title || '',
        v.channel_name || '',
        v.tier || 'MAIN',
        v.is_playlist_fallback ? 1 : 0,
        now
      );
    }
    await d1Query(
      env,
      `INSERT INTO lecture_videos (
        module_code, subject, week_label, lecture_title, match_keywords,
        video_title, video_url, duration, timestamp_hint, playlist_title,
        channel_name, tier, is_playlist_fallback, created_at
      ) VALUES ${placeholders}`,
      params
    );
  }

  const plCheck = await d1Query(
    env,
    'SELECT module_name, COUNT(*) as cnt FROM study_playlists GROUP BY module_name'
  );
  const lvCheck = await d1Query(
    env,
    'SELECT is_playlist_fallback, COUNT(*) as cnt FROM lecture_videos WHERE module_code = ? GROUP BY is_playlist_fallback',
    ['RS']
  );
  console.log('[RSSeed] study_playlists:', JSON.stringify(plCheck.results || []));
  console.log('[RSSeed] lecture_videos:', JSON.stringify(lvCheck.results || []));

  // Sync missing Weeks 11-15 lectures into drive_files as video-only items (drive_url = '')
  await d1Query(env, "DELETE FROM drive_files WHERE drive_id LIKE 'video_only:rs:%'");
  const existingDriveRes = await d1Query(
    env,
    "SELECT id, week_num, subject, kind, title FROM drive_files WHERE module_code = 'RS' AND drive_url != ''"
  );
  const existingFiles = existingDriveRes.results || [];

  const normStr = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const toks = (s) => {
    const stop = new Set(['the', 'and', 'for', 'with', 'of', 'in', 'to', 'a', 'an', 'part', 'nasu', 'respiratory', 'system', 'lecture', 'lectures']);
    return normStr(s)
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !stop.has(t));
  };

  function hasMatchingDriveFile(subject, lecTitle) {
    const sLow = normStr(subject);
    const lNorm = normStr(lecTitle);
    const lToks = new Set(toks(lecTitle));
    const lIsCond = lNorm.includes('conducting');
    const lIsRespPart = lNorm.includes('respiratory portion') || lNorm.includes('respiratory part');
    const lNum = lecTitle.match(/\b(?:part|pt|-)\s*([123])\b/i)?.[1];

    for (const f of existingFiles) {
      if (f.kind !== 'lecture') continue;
      if (normStr(f.subject) !== sLow) continue;
      const fNorm = normStr(f.title);
      const fIsCond = fNorm.includes('conducting');
      const fIsRespPart = fNorm.includes('respiratory part') || fNorm.includes('respiratory portion');
      if ((lIsRespPart && fIsCond && !fIsRespPart) || (lIsCond && fIsRespPart && !fIsCond)) continue;
      const fNum = f.title.match(/\b(?:part|pt)\s*([123])\b/i)?.[1];
      if (lNum && fNum && lNum !== fNum) continue;

      const fToks = toks(f.title);
      let overlap = 0;
      for (const t of fToks) {
        if (lToks.has(t) || (t.length >= 4 && lNorm.includes(t))) overlap++;
      }
      if (overlap >= 2 || (fToks.length <= 2 && overlap >= 1) || (lIsCond && fIsCond) || (lIsRespPart && fIsRespPart)) {
        return true;
      }
    }
    return false;
  }

  // Distinct F2F lectures across Weeks 11-15
  const distinctLectures = new Map();
  for (const v of lectureVideos) {
    const mWk = String(v.week_label || '').match(/(\d+)/);
    const weekNum = mWk ? Number(mWk[1]) : 0;
    if (weekNum < 11 || weekNum > 15) continue;
    const key = `${weekNum}::${v.subject}::${v.lecture_title}`;
    if (!distinctLectures.has(key)) {
      distinctLectures.set(key, { weekNum, subject: v.subject, title: v.lecture_title });
    }
  }

  const videoOnlyRows = [];
  let seq = 0;
  for (const lec of distinctLectures.values()) {
    if (hasMatchingDriveFile(lec.subject, lec.title)) continue;
    seq++;
    const slug = normStr(lec.title).replace(/\s+/g, '_').slice(0, 40);
    videoOnlyRows.push({
      module_code: 'RS',
      section: 'week',
      week_num: lec.weekNum,
      subject: lec.subject,
      kind: 'lecture',
      title: lec.title,
      drive_id: `video_only:rs:w${lec.weekNum}:${seq}_${slug}`,
      drive_url: '',
      mime_type: 'video/youtube',
    });
  }

  console.log(`[RSSeed] Inserting ${videoOnlyRows.length} video-only Week 11-15 lectures into drive_files...`);
  const VO_BATCH = 8;
  for (let i = 0; i < videoOnlyRows.length; i += VO_BATCH) {
    const slice = videoOnlyRows.slice(i, i + VO_BATCH);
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
       VALUES ${placeholders}`,
      params
    );
  }

  const wkSummary = await d1Query(
    env,
    "SELECT week_num, COUNT(*) as total, SUM(CASE WHEN drive_url != '' THEN 1 ELSE 0 END) as with_drive, SUM(CASE WHEN drive_url = '' THEN 1 ELSE 0 END) as video_only FROM drive_files WHERE module_code = 'RS' AND section = 'week' GROUP BY week_num ORDER BY week_num ASC"
  );
  console.log('[RSSeed] RS drive_files by week:', JSON.stringify(wkSummary.results || []));
}

main().catch((err) => {
  console.error('RS PLAYLIST SEED FAILED:', err);
  process.exit(1);
});
