import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = path.resolve(ROOT_DIR, '../bot/.env');
const ASU_JSON_PATH = path.resolve(ROOT_DIR, 'scripts/data/asu_resp_curated.json');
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

// Curated entries from Other_materials.pdf (exact titles & URIs)
const OTHER_MATERIALS_CURATED = [
  // Dr. Nagi notes, transcripts & MCQs
  { category: 'nagi', subcategory: 'Physiology Notes', title: 'Dr Nagi physiology papers and diagrams (Doctor Hypo)', description: 'Dr Nagi lecture transcripts (تفريغات), papers & diagrams', url: 'https://www.doctorhypo.me/2020/07/dr-nagy-physiology.html', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Physiology Notes', title: 'Doctor Nagi DATA (blog)', description: 'Dr Nagi physiology papers full set', url: 'https://data4u0.blogspot.com/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Physiology MCQs', title: 'Dr Nagi Respiration 1 MCQ papers', description: 'Dr Nagi MCQ question papers for Respiration', url: 'https://books.musaqaf.com/books/%d9%88%d8%b1%d9%82-%d8%a3%d8%b3%d8%a6%d9%84%d8%a9-mcq-%d8%a7%d9%84%d8%af%d9%83%d8%aa%d9%88%d8%b1-%d9%86%d8%a7%d8%ac%d9%8a-respiration1/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Module Sheets', title: 'Physio 204 self-learning (Dr Nagi, module sheets)', description: 'Self-learning module sheets', url: 'https://sites.google.com/view/hms-2017-2023/physiology/second-year-2018/module-4/physio-204_self-learning', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Physiology MCQs', title: 'MCQ 204 Physiology (HMS site)', description: 'Physiology MCQ bank by module', url: 'https://sites.google.com/view/hms-2017-2023/mcq/second-year-2018/module-4/mcq-204_physiology', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Videos Archive', title: 'Medical Archive: Dr Nagi Iskandar videos download', description: 'Download page for live physiology videos', url: 'http://med-archive.blogspot.com/2019/03/physiology-live-videos-dr-nagi.html', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'nagi', subcategory: 'Google Drive', title: 'Dr Nagi shared Google Drive folder', description: 'Public Google Drive folder for Dr Nagi materials', url: 'https://drive.google.com/drive/folders/1Q3QIQ_aFvrAry5DT8vPirRA3MfowtcR4', source_tag: 'Drive', module_code: 'RS' },

  // Question Banks & Guides (from Other_materials.pdf)
  { category: 'qbanks', subcategory: 'Student Site', title: 'ASU Med student site: Respiratory Module home', description: 'Mainstream ASU unofficial companion site (PDFs, flashcards)', url: 'https://asumedmaterials.vercel.app/module/year2-respiratory', source_tag: 'ASU Extra', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Commercial Guide', title: 'iBook / iNerd 2027 Respiratory guide & Q-bank', description: 'Paid/commercial guide', url: 'https://ibookseries.com/respiratory-module-guide/', source_tag: 'External', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Commercial Book', title: 'iNerd Respiratory System (Dar ElTeb)', description: 'Paid/commercial book', url: 'https://darelteb.com/product/respiratory-system-inerd/', source_tag: 'External', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Commercial Q-Bank', title: 'CVS, Respiratory & Blood question banks (Tabib Mart)', description: 'Paid/commercial question banks', url: 'https://tabibmart.com/cvs-respiratory-blood-modules/', source_tag: 'External', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Index', title: 'Medicine Way: Medical data index (Basic & Clinical)', description: 'Index of Telegram data channels by module', url: 'https://medicine-way.com/medical-data-index/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Question Bank', title: 'AUA MedHub: MCQs (all modules)', description: 'Azhar Assiut MCQs across modules', url: 'https://aua.medicine-way.com/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Summaries PDF', title: 'Respiratory summaries (ملخصات respiratory.pdf)', description: 'Public Google Drive summary PDF', url: 'https://drive.google.com/file/d/1iTprJpY49lnp5FeMZg7GCCGal087bJaW/view', source_tag: 'Drive', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Pharmacology MCQs', title: 'Respiratory Pharmacology interactive MCQs (El-Shorbagy)', description: 'Interactive MCQs for Resp Pharmacology', url: 'https://asumedmaterials.vercel.app/viewer/inbox-5a9f00801dc6e66d7cc8ad8f9d916439', source_tag: 'ASU Extra', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Physiology MCQs', title: 'Respiratory MCQs — Physiology (Doctor13)', description: 'Free respiratory physiology MCQs with answers', url: 'https://doctor13.com/physiology-respiration/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Question Bank', title: 'Respiratory system quiz (SimpleMed+)', description: 'Interactive quiz for Respiratory System', url: 'https://plus.simplemed.co.uk/quizzes/respiratory-system', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'qbanks', subcategory: 'Question Bank', title: 'Ward: Respiratory System at a Glance MCQs', description: 'At a Glance companion MCQs', url: 'https://www.ataglanceseries.com/respiratory/mcqs.asp', source_tag: 'Curated Web', module_code: 'RS' },

  // Anki & Flashcards (from Other_materials.pdf)
  { category: 'anki', subcategory: 'Quizlet', title: 'Respiratory System module test flashcards (Quizlet 1)', description: 'Module test review cards', url: 'https://quizlet.com/875586628/respiratory-system-module-test-flash-cards/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'anki', subcategory: 'Quizlet', title: 'Respiratory Module test flashcards (Quizlet 2)', description: 'Module test review cards', url: 'https://quizlet.com/1007762375/respiratory-module-test-flash-cards/', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'anki', subcategory: 'AnkiWeb', title: 'Zanki Respiratory (Anki Shared Deck)', description: 'High-yield US/USMLE-style Resp deck', url: 'https://ankiweb.net/shared/info/2144685628', source_tag: 'Anki', module_code: 'RS' },
  { category: 'anki', subcategory: 'AnkiWeb', title: 'Respiratory system anatomy (Anki Shared Deck)', description: 'Anatomy Anki deck', url: 'https://ankiweb.net/shared/info/2053119111', source_tag: 'Anki', module_code: 'RS' },
  { category: 'anki', subcategory: 'Brainscape', title: 'Pathoma respiratory high-yield flashcards', description: 'Pathology flashcards', url: 'https://www.brainscape.com/flashcards/pathoma-respiratory-high-yield-6917589/packs/9974156', source_tag: 'Curated Web', module_code: 'RS' },

  // Subject Notes & Free PDFs
  { category: 'pdfs', subcategory: 'Histology', title: 'Respiratory system histology notes (Duke PDF)', description: 'Concise histology notes PDF', url: 'https://histology.oit.duke.edu/MBS/Videos/Histo/Histo03-Respiratory/Respiratory_System_NOTES_2015.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Histology Practical', title: 'Resp histology practical (MedicineBank)', description: 'Histology practical guide', url: 'https://medicinebank.home.blog/resp-histo-p/', source_tag: 'Free Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Anatomy', title: 'Lungs and pleurae (Anatomy PDF)', description: 'Free Anatomy PDF', url: 'https://anatomie-fmpm.uca.ma/wp-content/uploads/2025/06/Lungs-and-pleurae-.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Anatomy', title: 'Anatomy of thorax: lung, pleura, mediastinum (StatPearls)', description: 'NCBI StatPearls reference chapter', url: 'https://www.ncbi.nlm.nih.gov/books/NBK519048/', source_tag: 'Free Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Pathology', title: 'Respiratory system pathology study notes (NUS PDF)', description: 'NUS pathology study notes', url: 'https://medicine.nus.edu.sg/pathweb/wp-content/uploads/2023/05/Study-notes_Respiratory-System.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Histology', title: 'Histology lectures PDF collection (Doctor Hypo)', description: 'Doctor Hypo Histology PDFs', url: 'https://www.doctorhypo.me/2024/03/histology-lectures-pdf.html', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Pathology', title: 'Sameh Ghazy pathology book PDF (Doctor Hypo)', description: 'Dr. Sameh Ghazy Pathology notes PDF', url: 'https://www.doctorhypo.me/2024/03/ghazi-pathology-pdf.html', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Pharmacology', title: 'Respiratory drugs PDF (Doctor Hypo)', description: 'Doctor Hypo Resp Pharma PDF', url: 'https://www.doctorhypo.me/2026/02/respiratory-system-drugs-pdf.html', source_tag: 'Curated Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Pharmacology', title: 'Drugs used to treat asthma (Pharmacology Chapter PDF)', description: 'Asthma pharmacology chapter PDF', url: 'https://bspublications.net/downloads/06701140980864_Ch-1_Ravi%20Shankar_Pharmacology-III.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Biochemistry', title: 'TCA cycle and electron transport (PDF)', description: 'Biochemistry TCA & ETC PDF', url: 'https://doctor2022.jumedicine.com/wp-content/uploads/sites/14/2023/10/TCA-ETC.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Parasitology', title: 'Parasitic lung lesions (Practical, MedicineBank PDF)', description: 'Practical lung parasites PDF', url: 'https://medicinebank.home.blog/wp-content/uploads/2024/12/practicallungparasites.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Parasitology', title: 'Parasitic diseases of the lung (PMC Review)', description: 'Clinical review article', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7122070/', source_tag: 'Free Web', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Microbiology', title: 'M. tuberculosis complex (NUS Slides PDF)', description: 'NUS TB slides PDF', url: 'https://medicine.nus.edu.sg/pathweb/wp-content/uploads/2024/05/M.-tuberculosis-v4.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Pharmacology', title: 'GINA 2025 Asthma Summary Guide (PDF)', description: 'Official GINA 2025 summary guide', url: 'https://ginasthma.org/wp-content/uploads/2025/11/GINA-Summary-Guide-2025-WEB_FINAL-WMS.pdf', source_tag: 'Free PDF', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Radiology', title: 'Chest X-ray interpretation free course (Radicon)', description: 'Free interactive CXR course', url: 'https://www.radicon.org/courses/CXR', source_tag: 'Free Course', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Radiology', title: 'Chest X-ray signs learning pathway (Radiopaedia)', description: 'Radiopaedia CXR learning pathway', url: 'https://radiopaedia.org/courses/chest-x-ray-signs/', source_tag: 'Free Course', module_code: 'RS' },
  { category: 'pdfs', subcategory: 'Physiology', title: 'Respiratory physiology lectures — John West (UCSD)', description: 'Classic UCSD video lectures by Dr. John West', url: 'https://pulmonary.ucsd.edu/research/labs-centers/west/video-lectures.html', source_tag: 'Videos', module_code: 'RS' },

  // Telegram Channels & Bots
  { category: 'telegram', subcategory: 'Respiratory', title: '@respiratory_mogahed — Respiratory system MCQs & Notes', description: '15.3K subs — Pathology/Resp MCQs, Dr Nagi transcripts, Osmosis links', url: 'https://t.me/respiratory_mogahed', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Respiratory', title: '@Resp_Module — Medicine Way Respiratory Channel', description: 'Medicine Way respiratory module channel', url: 'https://t.me/Resp_Module', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Bot', title: '@Medicine_Way_bot — Medicine Way Bot', description: 'Quick access bot linked from Medicine Way', url: 'https://t.me/Medicine_Way_bot?start=mb1029', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Respiratory', title: '@respiratorymodule1 — Respiratory Module', description: 'Organised respiratory data channel', url: 'https://t.me/respiratorymodule1', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Respiratory', title: '@Easy_Respiratory — Easy Respiratory', description: 'Easy respiratory data channel', url: 'https://t.me/Easy_Respiratory', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Respiratory', title: '@Respiratory_System — Respiratory System Hub', description: 'Medical library hub Respiratory channel', url: 'https://t.me/Respiratory_System', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Physiology', title: '@DrNagiIskanderphysiology — Dr Nagi Physiology', description: 'Dr Nagi Iskander physiology channel', url: 'https://t.me/DrNagiIskanderphysiology', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Physiology', title: '@physiology_nagi_iskandar — Dr Nagi Channel 2', description: 'Second Dr Nagi physiology channel', url: 'https://t.me/physiology_nagi_iskandar', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Physiology', title: '@physiology_yaqob — Physiology English', description: '33.6K subs — General physiology posts incl. Lung Volumes', url: 'https://t.me/physiology_yaqob', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Anatomy', title: '@ayman_khanfour — Dr Ayman Khanfour Videos', description: 'Anatomy videos channel', url: 'https://t.me/ayman_khanfour', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Pathology', title: '@PATHO_H0SSAMELJEMLY — AMU Pathology', description: 'Has Tuberculosis PDF & TB CBL session', url: 'https://t.me/PATHO_H0SSAMELJEMLY', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Pathology', title: '@easypathology — Dr Khalifa Pathology', description: 'Pathology books & crash notes', url: 'https://t.me/easypathology', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Pharmacology', title: '@fouda_video — Dr Abdelmoteal Fouda Videos', description: 'Pharmacology videos', url: 'https://t.me/fouda_video', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Pharmacology', title: '@pharmacology2s — Pharmacology Drugs w/ Pictures', description: 'Arabic drug explanations & PDFs', url: 'https://t.me/pharmacology2s', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Histology', title: '@drshereenhamed — Simple Histology (HistoTube)', description: 'Histology by Dr Shereen Hamed', url: 'https://t.me/drshereenhamed', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Clinical', title: '@EZmed193 — EZmed (Chest History & Exam)', description: 'Has chest history / chest examination file', url: 'https://t.me/EZmed193', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Index', title: '@medicine_way2 — Medicine Way Index (136K subs)', description: 'Index of Medicine Way module channels', url: 'https://t.me/medicine_way2', source_tag: 'Telegram', module_code: 'RS' },
  { category: 'telegram', subcategory: 'Summaries', title: '@easy_medicin — Al-Azhar Modules Summaries', description: 'Summaries and transcripts across modules', url: 'https://t.me/easy_medicin', source_tag: 'Telegram', module_code: 'RS' },
];

async function main() {
  const env = loadEnv();
  const asuData = JSON.parse(fs.readFileSync(ASU_JSON_PATH, 'utf8'));
  const asuItems = (asuData.asu_curated || []).map((x) => ({
    category: x.category,
    subcategory: x.subcategory || 'ASU Respiratory',
    title: x.title,
    description: x.description || 'ASU Med Companion',
    url: x.url,
    source_tag: 'ASU Extra',
    module_code: 'RS',
  }));

  const combined = [...OTHER_MATERIALS_CURATED, ...asuItems];
  const dedup = new Map();
  for (const item of combined) {
    if (!item.url) continue;
    dedup.set(`${item.category}::${item.url}`, item);
  }
  const rows = Array.from(dedup.values());
  console.log(`[MaterialsSeed] Seeding ${rows.length} extra_materials rows...`);

  await d1Query(env, 'DELETE FROM extra_materials');
  const now = Date.now();
  const BATCH = 10; // 10 * 8 = 80 params (< 100 bind limit)
  for (let i = 0; i < rows.length; i += BATCH) {
    const slice = rows.slice(i, i + BATCH);
    const placeholders = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = [];
    for (const r of slice) {
      params.push(
        r.category,
        r.subcategory || '',
        r.title,
        r.description || '',
        r.url,
        r.source_tag || 'NASU',
        r.module_code || 'RS',
        now
      );
    }
    await d1Query(
      env,
      `INSERT INTO extra_materials (category, subcategory, title, description, url, source_tag, module_code, created_at)
       VALUES ${placeholders}`,
      params
    );
  }

  const summary = await d1Query(
    env,
    'SELECT category, source_tag, COUNT(*) as cnt FROM extra_materials GROUP BY category, source_tag ORDER BY category, source_tag'
  );
  console.log('[MaterialsSeed] D1 summary:', JSON.stringify(summary.results || []));
}

main().catch((err) => {
  console.error('MATERIALS SEED FAILED:', err);
  process.exit(1);
});
