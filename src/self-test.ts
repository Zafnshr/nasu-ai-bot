import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig, TMP_DIR } from './config.js';
import { NasuDatabase } from './db.js';
import { humanizeText, splitIntoWhatsAppBubbles } from './persona.js';
import { FreeModelRouter } from './router.js';
import { synthesizeMultiVoiceNote, synthesizeVoiceNote } from './media/tts.js';
import { createStyledPdf, extractPdfText } from './media/pdf.js';
import { imageToWhatsAppSticker, webpStickerToPng } from './media/sticker.js';
import { readWebpageMarkdown, renderHtmlToPng, smartWebSearch } from './browser.js';

import { executeAdminTool } from './admin-tools.js';
import { executeTool } from './tools.js';
import type { TelegramBridge } from './telegram.js';

async function runTests(): Promise<void> {
  const artifactsToClean: string[] = [];
  const testDbPath = path.join(TMP_DIR, `test_${Date.now()}.sqlite`);
  artifactsToClean.push(testDbPath, `${testDbPath}-wal`, `${testDbPath}-shm`);

  try {
    console.log('1) Testing SQLite database & blank-slate reset...');
    const db = new NasuDatabase(testDbPath);
    db.addMessage('cloud:12345', 'user', 'Hello');
    db.addMessage('cloud:12345', 'assistant', 'Hey, what are we working on?');
    assert.equal(db.getRecentMessages('cloud:12345', 10).length, 2);

    db.upsertFact('style', 'Prefers short replies', 0.95);
    assert.equal(db.listFacts(10)[0].fact, 'Prefers short replies');
    assert.equal(db.deleteFactByMatch('short'), 1);
    assert.equal(db.listFacts(10).length, 0);

    db.upsertCallback('test_cb', 'Test detail', 'playful');
    db.upsertJob({
      id: 'j1',
      chat_jid: 'cloud:12345',
      name: 'Test Task',
      kind: 'agent_task',
      cron_expr: '30 6 * * *',
      run_at: null,
      payload_json: '{}',
      enabled: 1,
    });
    db.resetAllMemory();
    assert.equal(db.listJobs(false).length, 0);
    assert.equal(db.listCallbacks(false).length, 0);
    db.close();
    console.log('   PASS: SQLite');

    console.log('2) Testing humanizer & WhatsApp bubble splitter...');
    const messy = 'Great question! Here is the “answer” — clean and clear.\n\n<<<SPLIT>>>\n\nWant me to tweak it?\nI hope this helps!';
    const cleaned = humanizeText(messy);
    assert(!cleaned.includes('Great question!'));
    assert(!cleaned.includes('I hope this helps!'));
    assert(!cleaned.includes('—'));
    assert(cleaned.includes('"answer"'));
    assert.equal(splitIntoWhatsAppBubbles(cleaned).length, 2);
    console.log('   PASS: Persona & Humanizer');

    console.log('3) Testing Live Voice Note TTS -> FFmpeg WhatsApp PTT .opus...');
    const singleVoice = await synthesizeVoiceNote({
      text: 'أهلاً، تجربة الصوت المباشر شغالة تمام.',
    });
    assert(singleVoice.buffer.length > 2048, `Voice too small: ${singleVoice.buffer.length}`);
    assert.equal(singleVoice.buffer.subarray(0, 4).toString('ascii'), 'OggS');
    assert(singleVoice.buffer.includes(Buffer.from('OpusHead')), 'Single voice missing OpusHead header');
    console.log(`   PASS: Single Voice PTT .opus (${singleVoice.engine}, ${singleVoice.buffer.length} bytes)`);

    console.log('4) Testing Multi-Voice Stitching -> FFmpeg PTT .opus...');
    const multiVoice = await synthesizeMultiVoiceNote(
      [
        { speaker: 'Voice 1', text: 'First voice check, loud and clear.' },
        { speaker: 'Voice 2', text: 'والتجربة التانية بالعربي كمان تمام.' },
      ],
      true
    );
    assert(multiVoice.buffer.length > 4096, `Multi voice too small: ${multiVoice.buffer.length}`);
    assert.equal(multiVoice.buffer.subarray(0, 4).toString('ascii'), 'OggS');
    assert(multiVoice.buffer.includes(Buffer.from('OpusHead')), 'Multi voice missing OpusHead header');
    console.log(`   PASS: Multi-Voice PTT .opus (${multiVoice.engines.join(', ')}, ${multiVoice.buffer.length} bytes)`);

    console.log('5) Testing Arabic RTL PDF generation + pypdf extraction...');
    const testPdf = path.join(TMP_DIR, `test_${Date.now()}.pdf`);
    artifactsToClean.push(testPdf);
    await createStyledPdf({
      title: 'ملخص التجربة — NASU Instinct',
      subtitle: 'PDF Pipeline Test',
      bodyHtml: '<h2>مقدمة</h2><p>اختبار توليد ملف PDF عربي متكامل.</p><p>English RTL/LTR check passed.</p>',
      dir: 'rtl',
      outPath: testPdf,
    });
    const pdfStat = await fs.stat(testPdf);
    assert(pdfStat.size > 5000);
    const extracted = await extractPdfText(testPdf);
    assert(extracted.includes('English RTL/LTR check passed'), 'Extracted PDF missing expected text');
    console.log(`   PASS: PDF Render & Extract (${pdfStat.size} bytes)`);

    console.log('6) Testing PNG -> 512x512 WebP Sticker -> PNG decode...');
    const pngBuf = await renderHtmlToPng(
      '<html><body style="margin:0;width:300px;height:300px;background:#0f766e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:40px;">OK</body></html>',
      300,
      300
    );
    const stickerWebp = await imageToWhatsAppSticker(pngBuf, 'png');
    assert.equal(stickerWebp.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(stickerWebp.subarray(8, 12).toString('ascii'), 'WEBP');
    const roundTripPng = await webpStickerToPng(stickerWebp);
    assert.equal(roundTripPng.subarray(1, 4).toString('ascii'), 'PNG');
    console.log(`   PASS: Sticker WebP round-trip (${stickerWebp.length} bytes)`);

    console.log('7) Testing Smart Web Search + Jina Reader...');
    const searchRes = await smartWebSearch('Node.js LTS current release', 3);
    assert(Boolean(searchRes.answer) || searchRes.results.length > 0, `Smart web search returned empty via ${searchRes.engine}`);
    const pageMd = await readWebpageMarkdown('https://example.com', 500);
    assert(pageMd.includes('Example Domain'), 'Jina Reader failed');
    console.log(`   PASS: Web Search (${searchRes.engine}) + Jina Reader`);

    if (getConfig().geminiApiKey) {
      console.log('8) Testing Live Gemini 3.x LLM Router...');
      const router = new FreeModelRouter();
      const llm = await router.testAnyProvider();
      assert(llm.ok, `Live LLM failed: ${llm.error}`);
      console.log(`   PASS: Live LLM (${llm.provider}/${llm.model}: "${llm.reply}")`);
    }

    console.log('9) Testing NASU Knowledge Vault (Schedule + FTS5 Lectures + User Isolation + Admin Tools)...');
    const kbDbPath = path.join(TMP_DIR, `kb_${Date.now()}.sqlite`);
    artifactsToClean.push(kbDbPath, `${kbDbPath}-wal`, `${kbDbPath}-shm`);
    const kbDb = new NasuDatabase(kbDbPath);
    const dummyTg = { getState: () => ({}), sendBroadcastMessage: async () => {} } as unknown as TelegramBridge;

    // Isolated per-user facts
    kbDb.upsertFact('name', 'User A', 0.9, 'tg:1001');
    kbDb.upsertFact('name', 'User B', 0.9, 'tg:1002');
    assert.equal(kbDb.listFacts(10, 'tg:1001').length, 1);
    assert.equal(kbDb.listFacts(10, 'tg:1001')[0].fact, 'User A');
    assert.equal(kbDb.listFacts(10, 'tg:1002')[0].fact, 'User B');

    // Admin 14-group schedule + Arabic day normalization + exact group room resolution
    await executeAdminTool(
      'admin_add_schedule_entry',
      {
        day_of_week: 'الأحد',
        session_date: '2026-11-22',
        week_label: 'Week 10',
        start_time: '09:00',
        end_time: '11:00',
        course: 'Physiology Practical',
        session_type: 'exam',
        location: 'Community Halls',
        target_groups: '1-4',
        group_rooms: { '1': 'Community Hall 1', '2': 'Community Hall 2' },
      },
      { db: kbDb, tg: dummyTg, latestUpload: null, clearLatestUpload: () => {} }
    );
    await executeAdminTool(
      'admin_add_schedule_entry',
      {
        day_of_week: 'Sunday',
        session_date: '2026-11-22',
        week_label: 'Week 10',
        start_time: '11:00',
        end_time: '12:00',
        course: 'Group 12 Only Lab',
        session_type: 'lab',
        location: 'Lab 9',
        target_groups: '12',
      },
      { db: kbDb, tg: dummyTg, latestUpload: null, clearLatestUpload: () => {} }
    );
    kbDb.setUserGroup('tg:1001', 2);
    assert.equal(kbDb.getUserGroup('tg:1001'), 2);
    const schedJson = JSON.parse(
      await executeTool(
        'get_schedule',
        { day: 'Sunday' },
        {
          chatJid: 'tg:1001',
          db: kbDb,
          deliverText: async () => {},
          deliverVoice: async () => {},
          deliverImage: async () => {},
          deliverSticker: async () => {},
          deliverDocument: async () => {},
          setPresence: async () => {},
          onScheduleChanged: () => {},
          recordedMedia: [],
        }
      )
    ) as { count: number; group_number: number; entries: Array<{ course: string; location: string }> };
    assert.equal(schedJson.group_number, 2);
    assert.equal(schedJson.count, 1, 'Group 2 must NOT match Group 12 entry');
    assert.equal(schedJson.entries[0].course, 'Physiology Practical');
    assert.equal(schedJson.entries[0].location, 'Community Hall 2');

    // Admin lecture index + FTS5/LIKE search + playlists + study bundle
    await executeAdminTool(
      'admin_index_lecture',
      {
        subject: 'Physiology',
        lecture_no: 'Lec 6',
        title: 'Short-term Regulation of Blood Pressure',
        raw_text: 'Baroreceptors in the carotid sinus and aortic arch detect arterial pressure changes and signal the medulla.',
      },
      { db: kbDb, tg: dummyTg, latestUpload: null, clearLatestUpload: () => {} }
    );
    kbDb.addPlaylist({
      subject: 'Physiology',
      title: 'Physio CVS - Dr. Nagi',
      instructor: 'Dr. Nagi',
      url: 'https://www.youtube.com/playlist?list=TEST123',
      videos: [{ title: 'Baroreceptors and Short-term ABP Regulation', duration: '45:10' }],
    });
    const bundle = kbDb.getStudyBundle({ query: 'Baroreceptors Physiology', groupNumber: 2 });
    assert(bundle.lectures.length >= 1, 'Expected lecture search hit');
    assert(bundle.lectures[0].excerpt.includes('Baroreceptors'));
    assert(bundle.playlists.length === 1, 'Expected matching study playlist');

    // Per-user reset must preserve lectures, playlists & schedule!
    kbDb.resetAllMemory('tg:1001');
    assert.equal(kbDb.listFacts(10, 'tg:1001').length, 0);
    assert.equal(kbDb.listFacts(10, 'tg:1002').length, 1);
    assert.equal(kbDb.listLectures().length, 1);
    assert.equal(kbDb.listPlaylists().length, 1);
    assert.equal(kbDb.listSchedule().length, 2);
    kbDb.close();
    console.log('   PASS: Knowledge Vault, 14-Group Schedule, Playlists, Study Bundle & User Isolation');

    console.log('\nALL E2E CHECKS PASSED!');
  } finally {
    await Promise.all(artifactsToClean.map((f) => fs.unlink(f).catch(() => {})));
  }
}

runTests().catch((err) => {
  console.error('SELF-TEST FAILED:', err);
  process.exit(1);
});
