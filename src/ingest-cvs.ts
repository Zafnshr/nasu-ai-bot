import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { BOT_ROOT, TMP_DIR } from './config.js';
import { NasuDatabase, resolveRoomForGroup } from './db.js';

const execFileAsync = promisify(execFile);

interface ExtractedScheduleItem {
  week_label: string;
  session_date: string | null;
  day_of_week: string;
  start_time: string;
  end_time: string;
  course: string;
  session_type: string;
  location: string;
  instructor: string;
  group_section: string;
  target_groups: string;
  group_rooms: Record<string, string>;
  exam_date: string | null;
  notes: string;
}

interface ExtractedPlaylistItem {
  subject: string;
  title: string;
  instructor: string;
  url: string;
  videos: Array<{ title: string; duration: string }>;
}

interface ExtractedDocItem {
  subject: string;
  resource_type: string;
  lecture_no: string;
  title: string;
  instructor: string;
  file_name: string;
  file_path: string;
  text: string;
}

interface ExtractedPayload {
  schedule: ExtractedScheduleItem[];
  playlists: ExtractedPlaylistItem[];
  documents: ExtractedDocItem[];
}

export async function runCvsIngestion(): Promise<void> {
  const scriptPath = path.join(BOT_ROOT, 'scripts', 'extract_cvs.py');
  const jsonOut = path.join(TMP_DIR, 'cvs_ingest.json');

  console.log('[Ingest] Extracting schedule, playlists, lectures & textbooks from CVS - Copy...');
  const { stdout } = await execFileAsync('python', [scriptPath, jsonOut], {
    cwd: BOT_ROOT,
    timeout: 180_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (stdout.trim()) console.log('[Ingest] Python extract:', stdout.trim());

  const payload = JSON.parse(await fs.readFile(jsonOut, 'utf8')) as ExtractedPayload;
  const db = new NasuDatabase();

  try {
    const schedCount = db.bulkReplaceSchedule(
      payload.schedule.map((s) => ({
        day_of_week: s.day_of_week,
        session_date: s.session_date,
        week_label: s.week_label,
        start_time: s.start_time,
        end_time: s.end_time,
        course: s.course,
        session_type: s.session_type,
        location: s.location,
        instructor: s.instructor,
        group_section: s.group_section,
        target_groups: s.target_groups,
        group_rooms_json: JSON.stringify(s.group_rooms || {}),
        exam_date: s.exam_date,
        notes: s.notes,
        module_name: 'CVS',
      }))
    );

    const playlistCount = db.replaceAllPlaylists(
      payload.playlists.map((p) => ({
        subject: p.subject,
        title: p.title,
        instructor: p.instructor,
        url: p.url,
        videos: p.videos,
        module_name: 'CVS',
      }))
    );

    let lecCount = 0;
    let tbCount = 0;
    for (const d of payload.documents) {
      const id = `cvs_${createHash('sha1').update(d.file_name).digest('hex').slice(0, 12)}`;
      db.addLectureWithChunks(
        {
          id,
          subject: d.subject,
          lecture_no: d.lecture_no,
          title: d.title,
          instructor: d.instructor,
          file_name: d.file_name,
          file_path: d.file_path,
          resource_type: d.resource_type,
          module_name: 'CVS',
        },
        d.text
      );
      if (d.resource_type === 'textbook') tbCount++;
      else lecCount++;
    }

    // Set owner telegram account to Group 2
    db.setUserGroup('tg:1492771946', 2);

    const stats = db.getStats();
    console.log('[Ingest] Complete:', {
      scheduleEntries: schedCount,
      playlists: playlistCount,
      lecturesIndexed: lecCount,
      textbooksIndexed: tbCount,
      stats,
    });

    console.log('\n[Verify] Group 2 key dates:');
    for (const d of ['2026-10-18', '2026-10-19', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-28']) {
      const rows = db.listSchedule({ date: d, groupNumber: 2 });
      console.log(`  Date ${d} (${rows.length} sessions):`);
      for (const r of rows) {
        const room = resolveRoomForGroup(r.location, r.group_rooms_json, 2);
        console.log(`    - ${r.start_time}-${r.end_time} | ${r.course} (${r.session_type}) @ ${room || 'TBA'} [${r.target_groups}]`);
      }
    }
  } finally {
    db.close();
    await fs.unlink(jsonOut).catch(() => {});
  }
}

runCvsIngestion().catch((err) => {
  console.error('INGEST FAILED:', err);
  process.exit(1);
});
