import type { D1NasuDatabase, ScheduleEntry } from './db.js';

const Y2S1_FOLDER_ID = '1mVl26JpyIT92TGX82CFygXyQOQ5RJv8e';
const FULL_TREE_REFRESH_MS = 12 * 60 * 60 * 1000; // Refresh folder tree cache every 12h
const CONCURRENCY = 7;

export interface FolderQueueItem {
  folderId: string;
  moduleCode: string;
  section: 'module_root' | 'formative' | 'practical' | 'subject' | 'week';
  weekNum: number;
  subject: string;
  kind: string;
}

export interface AddedDriveFile {
  module_code: string;
  subject: string;
  week_num: number;
  kind: string;
  title: string;
  drive_url: string;
}

interface DriveLeafCache {
  updatedAt: number;
  rsFolderId: string;
  subjectRoots: Array<{ subject: string; folderId: string; section: 'subject' | 'formative' | 'practical' }>;
  leaves: FolderQueueItem[];
}

interface DriveSyncState {
  queue: FolderQueueItem[];
  discoveredLeaves: FolderQueueItem[];
  subjectRoots: Array<{ subject: string; folderId: string; section: 'subject' | 'formative' | 'practical' }>;
  seenIds: string[];
  addedFiles: AddedDriveFile[];
  updatedFiles: number;
  totalFiles: number;
  retiredPlaceholders: number;
  errors: number;
  startedAt: number;
  rsFolderId: string;
}

export interface DriveSyncOptions {
  mode?: 'auto' | 'cron' | 'full' | 'week' | 'subject' | 'formative';
  weekNum?: number;
  subjectQuery?: string;
  currentWeekNum?: number | null;
  maxFetches?: number;
}

export interface DriveSyncResult {
  modeUsed: string;
  targetLabel: string;
  skipped?: boolean;
  completed: boolean;
  fetchesUsed: number;
  remainingFolders: number;
  totalSynced: number;
  addedFiles: AddedDriveFile[];
  updatedFiles: number;
  removedFiles: number;
  retiredPlaceholders: number;
  errors: number;
}

interface PublicDriveEntry {
  id: string;
  isFolder: boolean;
  title: string;
  href: string;
  mimeType: string;
}

function decodeHtmlEntities(str: string): string {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function inferMimeFromHrefAndTitle(href: string, title: string, isFolder: boolean): string {
  if (isFolder) return 'application/vnd.google-apps.folder';
  const h = href.toLowerCase();
  if (h.includes('/document/')) return 'application/vnd.google-apps.document';
  if (h.includes('/presentation/')) return 'application/vnd.google-apps.presentation';
  if (h.includes('/spreadsheets/')) return 'application/vnd.google-apps.spreadsheet';
  const t = title.toLowerCase();
  if (t.endsWith('.pptx') || t.endsWith('.ppt')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (t.endsWith('.docx') || t.endsWith('.doc')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (t.endsWith('.xlsx') || t.endsWith('.xls')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (/\.(mp4|mov|mkv|webm|avi)$/i.test(t)) return 'video/mp4';
  if (/\.(mp3|m4a|wav|ogg)$/i.test(t)) return 'audio/mpeg';
  return 'application/pdf';
}

function buildPublicDriveUrl(id: string, href: string, isFolder: boolean): string {
  if (isFolder) return `https://drive.google.com/drive/folders/${id}`;
  const h = href.toLowerCase();
  if (h.includes('/document/')) return `https://docs.google.com/document/d/${id}/view`;
  if (h.includes('/presentation/')) return `https://docs.google.com/presentation/d/${id}/view`;
  if (h.includes('/spreadsheets/')) return `https://docs.google.com/spreadsheets/d/${id}/view`;
  return `https://drive.google.com/file/d/${id}/view`;
}

export function cleanDriveFileTitle(name: string): string {
  return String(name || '')
    .replace(/\.(pdf|pptx?|docx?|xlsx?)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyDriveFolderKind(name: string, fallback: string): string {
  const low = String(name || '').toLowerCase();
  if (/\bformatives?\b|\bquiz(?:zes)?\b/.test(low)) return 'formative';
  if (/\bpracticals?\b|\bchecklists?\b|\bmuseums?\b|\blabs?\b|\bospe\b|\bskill\s*labs?\b/.test(low)) return 'practical';
  if (/\bsgds?\b|\bcbls?\b|\bcases?\b|\btutorials?\b|\bsmall\s*group/.test(low)) return 'sgd';
  if (/\blectures?\b|\blecs?\b/.test(low)) return 'lecture';
  return fallback;
}

export function detectExplicitDriveFileKind(name: string): string | null {
  const low = String(name || '').toLowerCase();
  if (/\bsgds?\b|\bcbls?\b|\btutorials?\b|\bsmall\s*group|^sgd[\s_-]|^cbl[\s_-]/.test(low)) return 'sgd';
  if (/\bpracticals?\b|\bchecklists?\b|\bmuseums?\b|\bospe\b|\bskill\s*labs?\b|^practical|^checklist/.test(low)) return 'practical';
  if (/\bformatives?\b|\bquiz(?:zes)?\b|^formative/.test(low)) return 'formative';
  return null;
}

const WEEK_STOPWORDS = new Set([
  'the', 'and', 'part', 'nasu', 'respiratory', 'system', 'practical',
  'checklist', 'lecture', 'lectures', 'sgd', 'sgds', 'of', 'in', 'dr', 'prof', 'session',
]);

function normWeekToks(s: string): string[] {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !WEEK_STOPWORDS.has(t));
}

function inferRsWeekNum(title: string, subject: string, rsSchedule: ScheduleEntry[], defaultWk: number): number {
  const fToks = new Set(normWeekToks(title));
  let bestWk = defaultWk;
  let bestScore = 0;
  const subjLow = subject.trim().toLowerCase();
  for (const s of rsSchedule) {
    const mWk = String(s.week_label || '').match(/(\d+)/);
    if (!mWk) continue;
    const wkNum = Number(mWk[1]);
    if (wkNum < 11 || wkNum > 15) continue;
    const sToks = normWeekToks(s.course);
    const subjBonus = subjLow && String(s.course || '').toLowerCase().includes(subjLow) ? 2 : 0;
    const overlap = sToks.filter((t) => fToks.has(t)).length;
    if (overlap >= 1) {
      const score = overlap * 3 + subjBonus;
      if (score > bestScore) {
        bestScore = score;
        bestWk = wkNum;
      }
    }
  }
  return bestWk;
}

async function fetchPublicFolderEntries(folderId: string): Promise<PublicDriveEntry[]> {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NASU-AI-Bot/2.0)' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    throw new Error(`Drive HTTP ${res.status} on folder ${folderId}`);
  }
  const html = await res.text();
  const entries: PublicDriveEntry[] = [];
  const re = /id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const id = m[1].trim();
    const href = decodeHtmlEntities(m[2].trim());
    const title = decodeHtmlEntities(m[3]).replace(/\s+/g, ' ').trim();
    if (!id || !title) continue;
    const isFolder = href.includes('/drive/folders/') || href.includes('/folders/');
    entries.push({
      id,
      isFolder,
      title,
      href,
      mimeType: inferMimeFromHrefAndTitle(href, title, isFolder),
    });
  }
  return entries;
}

function classifyDiscoveredFile(
  cur: FolderQueueItem,
  item: PublicDriveEntry,
  rsSchedule: ScheduleEntry[],
  defaultWeekNum: number
) {
  const cleanName = item.title.trim();
  let fileTitle = cleanDriveFileTitle(cleanName);
  if (!fileTitle) return null;

  const wkFromName = cleanName.match(/week\s*(\d+)/i);
  const explicitWk = cur.weekNum > 0 ? cur.weekNum : wkFromName ? Number(wkFromName[1]) : 0;
  const explicitFileKind = detectExplicitDriveFileKind(cleanName);

  let section: string = cur.section === 'module_root' ? 'general' : cur.section;
  let weekNum = explicitWk;
  let subject = (cur.subject || 'Overview').trim();
  let kind = cur.kind && cur.kind !== 'lecture' ? cur.kind : explicitFileKind || cur.kind || 'lecture';

  if (cur.section === 'formative' || kind === 'formative') {
    section = 'formative';
    weekNum = 0;
    subject = 'Formative Quizzes';
    kind = 'formative';
    if (explicitWk > 0 && !/week\s*\d+/i.test(fileTitle)) {
      fileTitle = `Week ${explicitWk} · ${fileTitle}`;
    }
  } else if (cur.section === 'practical' && explicitWk === 0) {
    section = 'practical';
    weekNum = 0;
    kind = 'practical';
  } else if (weekNum > 0) {
    section = 'week';
  } else if (cur.section === 'subject') {
    weekNum = inferRsWeekNum(fileTitle, subject, rsSchedule, defaultWeekNum);
    section = 'week';
  }

  return {
    module_code: cur.moduleCode,
    section,
    week_num: weekNum,
    subject,
    kind,
    title: fileTitle,
    drive_id: item.id,
    drive_url: buildPublicDriveUrl(item.id, item.href, false),
    mime_type: item.mimeType,
  };
}

function expandChildFolder(cur: FolderQueueItem, item: PublicDriveEntry): FolderQueueItem {
  const cleanName = item.title.trim();
  const wkMatch = cleanName.match(/week\s*(\d+)/i);

  if (cur.section === 'module_root') {
    if (/\bformatives?\b|\bquiz(?:zes)?\b/i.test(cleanName)) {
      return {
        folderId: item.id,
        moduleCode: cur.moduleCode,
        section: 'formative',
        weekNum: 0,
        subject: 'Formative Quizzes',
        kind: 'formative',
      };
    }
    if (/^practicals?\b/i.test(cleanName)) {
      return {
        folderId: item.id,
        moduleCode: cur.moduleCode,
        section: 'practical',
        weekNum: 0,
        subject: 'General Practical',
        kind: 'practical',
      };
    }
    return {
      folderId: item.id,
      moduleCode: cur.moduleCode,
      section: 'subject',
      weekNum: 0,
      subject: cleanName,
      kind: 'lecture',
    };
  }

  if (cur.section === 'formative') {
    return {
      folderId: item.id,
      moduleCode: cur.moduleCode,
      section: 'formative',
      weekNum: wkMatch ? Number(wkMatch[1]) : cur.weekNum,
      subject: 'Formative Quizzes',
      kind: 'formative',
    };
  }

  if (cur.section === 'practical') {
    return {
      folderId: item.id,
      moduleCode: cur.moduleCode,
      section: 'practical',
      weekNum: wkMatch ? Number(wkMatch[1]) : cur.weekNum,
      subject: cur.subject === 'General Practical' && !wkMatch ? cleanName : cur.subject,
      kind: 'practical',
    };
  }

  if (wkMatch) {
    return {
      folderId: item.id,
      moduleCode: cur.moduleCode,
      section: 'week',
      weekNum: Number(wkMatch[1]),
      subject: cur.subject,
      kind: cur.kind,
    };
  }

  return {
    folderId: item.id,
    moduleCode: cur.moduleCode,
    section: cur.weekNum > 0 ? 'week' : 'subject',
    weekNum: cur.weekNum,
    subject: cur.subject,
    kind: classifyDriveFolderKind(cleanName, cur.kind),
  };
}

function sortQueueByPriority(queue: FolderQueueItem[], currentWk: number): FolderQueueItem[] {
  const scoreFolder = (f: FolderQueueItem): number => {
    // Non-week parent folders must expand first so we reach week folders quickly
    if (f.section === 'module_root') return 0;
    if (f.weekNum === 0 && f.section === 'subject') return 1;
    if (f.weekNum === currentWk) return 2;
    if (f.weekNum === currentWk - 1) return 3;
    if (f.weekNum === currentWk + 1) return 4;
    if (f.section === 'formative') return 5;
    return 6 + Math.abs(f.weekNum - currentWk);
  };
  return [...queue].sort((a, b) => scoreFolder(a) - scoreFolder(b));
}

async function scanStaticFolderList(
  folders: FolderQueueItem[],
  db: D1NasuDatabase,
  rsSchedule: ScheduleEntry[],
  defaultWeekNum: number,
  maxFetches: number
) {
  const slice = folders.slice(0, maxFetches);
  let fetchesUsed = 0;
  let errors = 0;
  const seenIds = new Set<string>();
  const rows: Array<{
    module_code: string;
    section: string;
    week_num: number;
    subject: string;
    kind: string;
    title: string;
    drive_id: string;
    drive_url: string;
    mime_type: string;
  }> = [];

  // Also expand up to 1 nested folder level if a leaf folder had a subfolder inside it
  const queue = [...slice];
  while (queue.length > 0 && fetchesUsed < maxFetches) {
    const wave = queue.splice(0, Math.min(CONCURRENCY, maxFetches - fetchesUsed));
    fetchesUsed += wave.length;
    const settled = await Promise.allSettled(
      wave.map(async (cur) => ({ cur, entries: await fetchPublicFolderEntries(cur.folderId) }))
    );
    for (const r of settled) {
      if (r.status === 'rejected') {
        errors++;
        continue;
      }
      const { cur, entries } = r.value;
      for (const item of entries) {
        if (item.isFolder) {
          if (fetchesUsed + queue.length < maxFetches) {
            queue.push(expandChildFolder(cur, item));
          }
          continue;
        }
        if (seenIds.has(item.id)) continue;
        const mapped = classifyDiscoveredFile(cur, item, rsSchedule, defaultWeekNum);
        if (mapped) {
          seenIds.add(item.id);
          rows.push(mapped);
        }
      }
    }
  }

  let addedFiles: AddedDriveFile[] = [];
  let updatedFiles = 0;
  let retiredPlaceholders = 0;
  if (rows.length > 0) {
    const up = await db.upsertDriveFilesBatch(rows);
    addedFiles = up.addedFiles;
    updatedFiles = up.updatedFiles;
    retiredPlaceholders = up.retiredPlaceholders;
  }

  return {
    fetchesUsed,
    errors,
    seenIds: Array.from(seenIds),
    seenWeekIds: rows.filter((x) => x.section === 'week').map((x) => x.drive_id),
    rowsCount: rows.length,
    addedFiles,
    updatedFiles,
    retiredPlaceholders,
  };
}

export async function runAutonomousDriveSync(
  db: D1NasuDatabase,
  opts?: DriveSyncOptions
): Promise<DriveSyncResult> {
  const maxFetches = Math.max(8, Math.min(42, opts?.maxFetches ?? 40));
  const now = Date.now();
  const currentWk = opts?.currentWeekNum && opts.currentWeekNum >= 11 && opts.currentWeekNum <= 15 ? opts.currentWeekNum : 12;

  const [stateRaw, cacheRaw, cursorRaw, rsSchedule] = await Promise.all([
    db.getSetting('drive_sync_state'),
    db.getSetting('drive_leaf_cache'),
    db.getSetting('drive_fast_cursor'),
    db.listSchedule({ module: 'RS' }),
  ]);

  let leafCache: DriveLeafCache | null = null;
  if (cacheRaw) {
    try {
      const parsed = JSON.parse(cacheRaw) as DriveLeafCache;
      if (parsed && Array.isArray(parsed.leaves) && parsed.leaves.length > 0) {
        leafCache = parsed;
      }
    } catch {
      leafCache = null;
    }
  }

  let state: DriveSyncState | null = null;
  if (stateRaw) {
    try {
      const parsed = JSON.parse(stateRaw) as DriveSyncState;
      if (parsed && Array.isArray(parsed.queue) && parsed.queue.length > 0) {
        state = parsed;
      }
    } catch {
      state = null;
    }
  }

  const reqMode = opts?.mode || 'auto';

  // 1. Targeted Single-Week Instant Sync (<= 36 fetches, completes in 1 call / ~2s!)
  if (reqMode === 'week' && opts?.weekNum && leafCache) {
    const wk = opts.weekNum;
    const wkLeaves = leafCache.leaves.filter((l) => l.weekNum === wk);
    if (wkLeaves.length > 0) {
      const scan = await scanStaticFolderList(wkLeaves, db, rsSchedule, wk, maxFetches);
      let removedFiles = 0;
      if (scan.errors === 0) {
        const scannedSubjects = Array.from(new Set(wkLeaves.map((l) => l.subject).filter(Boolean)));
        removedFiles = await db.pruneRemovedRealDriveFiles('RS', scan.seenWeekIds, {
          weekNum: wk,
          section: 'week',
          ...(scannedSubjects.length > 0 ? { subjects: scannedSubjects } : {}),
          allowEmpty: true,
        });
      }
      await db.setSetting('drive_last_sync_at', String(now));
      return {
        modeUsed: 'week',
        targetLabel: `Week ${wk}`,
        completed: true,
        fetchesUsed: scan.fetchesUsed,
        remainingFolders: 0,
        totalSynced: scan.seenIds.length,
        addedFiles: scan.addedFiles,
        updatedFiles: scan.updatedFiles,
        removedFiles,
        retiredPlaceholders: scan.retiredPlaceholders,
        errors: scan.errors,
      };
    }
  }

  // 1b. Targeted Formative Quizzes Instant Sync (~15-19 fetches, completes in 1 call / ~1.5s!)
  if (reqMode === 'formative' && leafCache) {
    const formLeaves = leafCache.leaves.filter((l) => l.section === 'formative');
    if (formLeaves.length > 0) {
      const scan = await scanStaticFolderList(formLeaves, db, rsSchedule, currentWk, maxFetches);
      let removedFiles = 0;
      if (scan.errors === 0) {
        removedFiles = await db.pruneRemovedRealDriveFiles('RS', scan.seenIds, {
          section: 'formative',
          allowEmpty: true,
        });
      }
      await db.setSetting('drive_last_sync_at', String(now));
      return {
        modeUsed: 'formative',
        targetLabel: 'Formative Quizzes',
        completed: true,
        fetchesUsed: scan.fetchesUsed,
        remainingFolders: 0,
        totalSynced: scan.seenIds.length,
        addedFiles: scan.addedFiles,
        updatedFiles: scan.updatedFiles,
        removedFiles,
        retiredPlaceholders: scan.retiredPlaceholders,
        errors: scan.errors,
      };
    }
  }

  // 2. Targeted Single-Subject Instant Sync (~19 fetches, completes in 1 call / ~1.5s!)
  if (reqMode === 'subject' && opts?.subjectQuery && leafCache) {
    const qLow = opts.subjectQuery.trim().toLowerCase();
    const rootMatch = leafCache.subjectRoots.find((s) => s.subject.toLowerCase().includes(qLow));
    if (rootMatch) {
      const queue: FolderQueueItem[] = [
        {
          folderId: rootMatch.folderId,
          moduleCode: 'RS',
          section: rootMatch.section,
          weekNum: 0,
          subject: rootMatch.subject,
          kind: rootMatch.section === 'formative' ? 'formative' : rootMatch.section === 'practical' ? 'practical' : 'lecture',
        },
      ];
      let fetchesUsed = 0;
      let errors = 0;
      const seenIds = new Set<string>();
      const rows: Array<ReturnType<typeof classifyDiscoveredFile> & object> = [];

      while (queue.length > 0 && fetchesUsed < maxFetches) {
        const wave = queue.splice(0, Math.min(CONCURRENCY, maxFetches - fetchesUsed));
        fetchesUsed += wave.length;
        const settled = await Promise.allSettled(
          wave.map(async (cur) => ({ cur, entries: await fetchPublicFolderEntries(cur.folderId) }))
        );
        for (const r of settled) {
          if (r.status === 'rejected') {
            errors++;
            continue;
          }
          for (const item of r.value.entries) {
            if (item.isFolder) {
              queue.push(expandChildFolder(r.value.cur, item));
            } else if (!seenIds.has(item.id)) {
              const mapped = classifyDiscoveredFile(r.value.cur, item, rsSchedule, currentWk);
              if (mapped) {
                seenIds.add(item.id);
                rows.push(mapped);
              }
            }
          }
        }
      }

      let addedFiles: AddedDriveFile[] = [];
      let updatedFiles = 0;
      let retiredPlaceholders = 0;
      if (rows.length > 0) {
        const up = await db.upsertDriveFilesBatch(rows);
        addedFiles = up.addedFiles;
        updatedFiles = up.updatedFiles;
        retiredPlaceholders = up.retiredPlaceholders;
      }
      let removedFiles = 0;
      if (errors === 0 && queue.length === 0) {
        removedFiles = await db.pruneRemovedRealDriveFiles('RS', Array.from(seenIds), {
          subject: rootMatch.subject,
          allowEmpty: true,
        });
      }
      await db.setSetting('drive_last_sync_at', String(now));
      return {
        modeUsed: 'subject',
        targetLabel: rootMatch.subject,
        completed: queue.length === 0,
        fetchesUsed,
        remainingFolders: queue.length,
        totalSynced: seenIds.size,
        addedFiles,
        updatedFiles,
        removedFiles,
        retiredPlaceholders,
        errors,
      };
    }
  }

  // 3a. Instant Admin Default Sync ('auto'): when leafCache is warm and no full crawl is mid-flight, sync Current Week immediately in ~2s!
  const cacheFresh = Boolean(leafCache && now - leafCache.updatedAt < FULL_TREE_REFRESH_MS);
  if (reqMode === 'auto' && !state && leafCache) {
    return runAutonomousDriveSync(db, {
      mode: 'week',
      weekNum: currentWk,
      currentWeekNum: currentWk,
      maxFetches,
    });
  }

  // 3b. Fast Rotating Cron Sync ('cron'): when leafCache is warm & no full crawl is mid-flight
  if (reqMode === 'cron' && !state && cacheFresh && leafCache) {
    const rotation: Array<{ type: 'week'; wk: number } | { type: 'formative' } | { type: 'structure' }> = [
      { type: 'week', wk: currentWk },
      { type: 'week', wk: 11 },
      { type: 'week', wk: 12 },
      { type: 'week', wk: currentWk },
      { type: 'week', wk: 13 },
      { type: 'week', wk: 14 },
      { type: 'week', wk: 15 },
      { type: 'formative' },
      { type: 'structure' },
    ];
    const cursor = Math.max(0, Number(cursorRaw || 0)) % rotation.length;
    await db.setSetting('drive_fast_cursor', String((cursor + 1) % rotation.length));
    const slot = rotation[cursor];

    if (slot.type === 'week') {
      return runAutonomousDriveSync(db, {
        mode: 'week',
        weekNum: slot.wk,
        currentWeekNum: currentWk,
        maxFetches,
      });
    } else if (slot.type === 'formative') {
      return runAutonomousDriveSync(db, {
        mode: 'formative',
        currentWeekNum: currentWk,
        maxFetches,
      });
    } else {
      // Structure check: scan RS root + subject roots (~13 fetches) to catch loose root files or newly created subject folders
      const rootItems: FolderQueueItem[] = [
        {
          folderId: leafCache.rsFolderId,
          moduleCode: 'RS',
          section: 'module_root',
          weekNum: 0,
          subject: '',
          kind: 'lecture',
        },
        ...leafCache.subjectRoots.map((sr) => ({
          folderId: sr.folderId,
          moduleCode: 'RS',
          section: sr.section,
          weekNum: 0,
          subject: sr.subject,
          kind: sr.section === 'formative' ? 'formative' : sr.section === 'practical' ? 'practical' : 'lecture',
        })),
      ];
      let fetchesUsed = 0;
      let errors = 0;
      let newSubjectDetected = false;
      const knownSubjIds = new Set(leafCache.subjectRoots.map((s) => s.folderId));
      const looseRows: Array<ReturnType<typeof classifyDiscoveredFile> & object> = [];
      const settled = await Promise.allSettled(
        rootItems.slice(0, maxFetches).map(async (cur) => {
          fetchesUsed++;
          return { cur, entries: await fetchPublicFolderEntries(cur.folderId) };
        })
      );
      for (const r of settled) {
        if (r.status === 'rejected') {
          errors++;
          continue;
        }
        for (const item of r.value.entries) {
          if (item.isFolder) {
            if (r.value.cur.section === 'module_root' && !knownSubjIds.has(item.id)) {
              newSubjectDetected = true;
            }
          } else {
            const mapped = classifyDiscoveredFile(r.value.cur, item, rsSchedule, currentWk);
            if (mapped) looseRows.push(mapped);
          }
        }
      }
      let addedFiles: AddedDriveFile[] = [];
      let updatedFiles = 0;
      let retiredPlaceholders = 0;
      if (looseRows.length > 0) {
        const up = await db.upsertDriveFilesBatch(looseRows);
        addedFiles = up.addedFiles;
        updatedFiles = up.updatedFiles;
        retiredPlaceholders = up.retiredPlaceholders;
      }
      if (newSubjectDetected) {
        // Trigger fresh full tree discovery on next cron tick
        await db.setSetting('drive_leaf_cache', '');
      }
      await db.setSetting('drive_last_sync_at', String(now));
      return {
        modeUsed: 'structure',
        targetLabel: 'RS Root & Subject Folders',
        completed: true,
        fetchesUsed,
        remainingFolders: 0,
        totalSynced: looseRows.length,
        addedFiles,
        updatedFiles,
        removedFiles: 0,
        retiredPlaceholders,
        errors,
      };
    }
  }

  // 4. Full Module Crawl (parallel waves of CONCURRENCY, builds/refreshes leafCache)
  let fetchesUsed = 0;
  if (reqMode === 'full' && !state) {
    // Starting fresh full crawl explicitly
  }

  if (!state) {
    const topItems = await fetchPublicFolderEntries(Y2S1_FOLDER_ID);
    fetchesUsed++;
    const rsFolder = topItems.find((e) => e.isFolder && /respiratory/i.test(e.title));
    if (!rsFolder) {
      throw new Error('Could not locate Respiratory system folder inside Y2S1 Drive root');
    }
    state = {
      queue: [
        {
          folderId: rsFolder.id,
          moduleCode: 'RS',
          section: 'module_root',
          weekNum: 0,
          subject: '',
          kind: 'lecture',
        },
      ],
      discoveredLeaves: [],
      subjectRoots: [],
      seenIds: [],
      addedFiles: [],
      updatedFiles: 0,
      totalFiles: 0,
      retiredPlaceholders: 0,
      errors: 0,
      startedAt: now,
      rsFolderId: rsFolder.id,
    };
  }

  const seenSet = new Set(state.seenIds);
  const batchRows: Array<ReturnType<typeof classifyDiscoveredFile> & object> = [];

  while (state.queue.length > 0 && fetchesUsed < maxFetches) {
    state.queue = sortQueueByPriority(state.queue, currentWk);
    const wave = state.queue.splice(0, Math.min(CONCURRENCY, maxFetches - fetchesUsed));
    fetchesUsed += wave.length;

    const settled = await Promise.allSettled(
      wave.map(async (cur) => ({ cur, entries: await fetchPublicFolderEntries(cur.folderId) }))
    );

    for (const r of settled) {
      if (r.status === 'rejected') {
        state.errors++;
        continue;
      }
      const { cur, entries } = r.value;
      let hasSubfolder = false;
      for (const item of entries) {
        if (item.isFolder) {
          hasSubfolder = true;
          const child = expandChildFolder(cur, item);
          if (cur.section === 'module_root') {
            state.subjectRoots.push({
              subject: child.subject,
              folderId: child.folderId,
              section: child.section === 'formative' ? 'formative' : child.section === 'practical' ? 'practical' : 'subject',
            });
          }
          state.queue.push(child);
        } else if (!seenSet.has(item.id)) {
          const mapped = classifyDiscoveredFile(cur, item, rsSchedule, currentWk);
          if (mapped) {
            seenSet.add(item.id);
            batchRows.push(mapped);
          }
        }
      }
      // Record leaf folders (Week X folders or terminal folders without child folders) for instant single-tick syncs
      if (!hasSubfolder || cur.section === 'week') {
        if (cur.section !== 'module_root') {
          state.discoveredLeaves.push(cur);
        }
      }
    }
  }

  state.seenIds = Array.from(seenSet);
  if (batchRows.length > 0) {
    const upRes = await db.upsertDriveFilesBatch(batchRows);
    state.totalFiles += batchRows.length;
    state.updatedFiles = (state.updatedFiles || 0) + upRes.updatedFiles;
    state.retiredPlaceholders += upRes.retiredPlaceholders;
    state.addedFiles.push(...upRes.addedFiles);
  }

  const completed = state.queue.length === 0;
  let removedFiles = 0;

  if (completed) {
    if (state.errors === 0 && state.seenIds.length > 0) {
      removedFiles = await db.pruneRemovedRealDriveFiles('RS', state.seenIds);
    }
    const newCache: DriveLeafCache = {
      updatedAt: now,
      rsFolderId: state.rsFolderId,
      subjectRoots: state.subjectRoots,
      leaves: state.discoveredLeaves,
    };
    await Promise.all([
      db.setSetting('drive_sync_state', ''),
      db.setSetting('drive_leaf_cache', JSON.stringify(newCache)),
      db.setSetting('drive_last_sync_at', String(now)),
      db.setSetting(
        'drive_last_sync_summary',
        JSON.stringify({
          at: new Date(now).toISOString(),
          totalSynced: state.seenIds.length,
          leavesCached: state.discoveredLeaves.length,
          added: state.addedFiles.length,
          removed: removedFiles,
          retiredPlaceholders: state.retiredPlaceholders,
          errors: state.errors,
        })
      ),
    ]);
  } else {
    await db.setSetting('drive_sync_state', JSON.stringify(state));
  }

  return {
    modeUsed: 'full',
    targetLabel: 'All RS Folders',
    completed,
    fetchesUsed,
    remainingFolders: state.queue.length,
    totalSynced: state.seenIds.length,
    addedFiles: state.addedFiles,
    updatedFiles: state.updatedFiles || 0,
    removedFiles,
    retiredPlaceholders: state.retiredPlaceholders,
    errors: state.errors,
  };
}
