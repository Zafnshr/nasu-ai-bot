import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(WORKER_DIR, '..');
const OUT_JSON = path.join(ROOT_DIR, 'data', 'RS_MRS215_Schedule.json');
const TMP_SQL = path.join(WORKER_DIR, '.tmp-seed-rs.sql');

function loadEnv() {
  const envPath = path.join(ROOT_DIR, 'bot', '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (!m) continue;
    const k = m[1].trim();
    const v = m[2].trim().replace(/^["']|["']$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

function makeRoomMap(spec) {
  const map = {};
  for (const [k, v] of Object.entries(spec)) {
    map[String(k)] = v;
  }
  return map;
}

function groupRange(groups) {
  return `,${groups.join(',')},`;
}

function lec(week, date, day, start, end, course, instructor = '', location = 'Hall 502') {
  return {
    week_label: week,
    session_date: date,
    day_of_week: day,
    start_time: start,
    end_time: end,
    course,
    session_type: 'lecture',
    location,
    instructor,
    group_section: 'All',
    target_groups: 'all',
    group_rooms_json: '{}',
    exam_date: null,
    notes: '',
    module_name: 'RS',
  };
}

function exam(week, date, day, start, end, course, location, notes = '') {
  return {
    week_label: week,
    session_date: date,
    day_of_week: day,
    start_time: start,
    end_time: end,
    course,
    session_type: 'exam',
    location,
    instructor: '',
    group_section: 'All',
    target_groups: 'all',
    group_rooms_json: '{}',
    exam_date: date,
    notes,
    module_name: 'RS',
  };
}

function flipped(week, date, course) {
  return {
    week_label: week,
    session_date: date,
    day_of_week: 'Flipped',
    start_time: 'Self-Study',
    end_time: '',
    course,
    session_type: 'flipped',
    location: 'Online / Recorded',
    instructor: '',
    group_section: 'All',
    target_groups: 'all',
    group_rooms_json: '{}',
    exam_date: null,
    notes: '',
    module_name: 'RS',
  };
}

function grpSession(week, date, day, start, end, course, sessionType, location, groupsOrRoomMap, notes = '') {
  const isMap = !Array.isArray(groupsOrRoomMap);
  const groups = isMap
    ? Object.keys(groupsOrRoomMap).map(Number).sort((a, b) => a - b)
    : [...groupsOrRoomMap].sort((a, b) => a - b);
  const roomMap = isMap ? makeRoomMap(groupsOrRoomMap) : {};
  const label = `Groups ${groups.join(', ')}`;
  return {
    week_label: week,
    session_date: date,
    day_of_week: day,
    start_time: start,
    end_time: end,
    course,
    session_type: sessionType,
    location,
    instructor: '',
    group_section: label,
    target_groups: groupRange(groups),
    group_rooms_json: JSON.stringify(roomMap),
    exam_date: sessionType === 'exam' ? date : null,
    notes,
    module_name: 'RS',
  };
}

const ENTRIES = [
  // ================= PAGE 1: RS MODULE ASSESSMENTS =================
  exam('Week 14', '2026-12-19', 'Saturday', '14:30', '15:30', 'Formative Examination (RS Module)', 'Examination Halls'),
  exam('Week 15', '2026-12-26', 'Saturday', '15:30', '16:30', 'Continuous Assessment (RS Module)', 'Examination Halls'),
  exam('Final', '2027-01-02', 'Saturday', '08:00', '12:00', 'Final Practical Examination (Real Lab Anatomy · RS)', 'Anatomy Morgue'),
  exam('Final', '2027-01-02', 'Saturday', '13:30', '14:30', 'Practical Examination (Computer-based · RS)', 'Examination Halls'),
  exam('Final', '2027-01-06', 'Wednesday', '10:00', '13:00', 'Final End-of-Module Examination (RS)', 'Examination Halls'),

  // ================= WEEK 11 (29/11 – 3/12 2026) =================
  lec('Week 11', '2026-11-29', 'Sunday', '13:00', '14:00', 'Histology — Histology of the Conducting Portion of the Respiratory System', 'Dr. Ahmed Samir'),
  lec('Week 11', '2026-11-29', 'Sunday', '14:00', '15:00', 'Physiology — Respiratory & Non-respiratory Functions of the Respiratory System', 'Dr. Amr ElKady'),
  lec('Week 11', '2026-11-29', 'Sunday', '15:00', '16:00', 'Physiology — Mechanics of Breathing System', 'Dr. Amr ElKady'),

  // Mon 30/11 has shifted afternoon red header: 1:00–5:00 PM
  lec('Week 11', '2026-11-30', 'Monday', '13:00', '14:00', 'Physiology — Factors Affecting Airway Resistance', 'Dr. Amr ElKady'),
  lec('Week 11', '2026-11-30', 'Monday', '14:00', '15:00', 'Anatomy — Nose & Paranasal Sinuses', 'Prof. Gamal Taha'),
  lec('Week 11', '2026-11-30', 'Monday', '15:00', '16:00', 'Anatomy — Pharynx', 'Prof. Gamal Taha'),
  lec('Week 11', '2026-11-30', 'Monday', '16:00', '17:00', 'Histology — Histology of the Respiratory Portion of the Respiratory System', 'Dr. Ahmed Samir'),

  // Tue 1/12
  grpSession('Week 11', '2026-12-01', 'Tuesday', '08:00', '09:00', 'Histology Lab — Histological structure of the Respiratory system', 'lab', 'Central Lab-2', [9, 10, 13, 14]),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '09:00', '10:00', 'Histology Lab — Histological structure of the Respiratory system', 'lab', 'Central Lab-2', [11, 12]),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '10:00', '11:00', 'Histology Lab — Histological structure of the Respiratory system', 'lab', 'Central Lab-2', [1, 2, 7, 8]),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '11:00', '12:00', 'Histology Lab — Histological structure of the Respiratory system', 'lab', 'Central Lab-2', [3, 4, 5, 6]),

  grpSession('Week 11', '2026-12-01', 'Tuesday', '08:00', '09:00', 'Histology SGD — Histological structure of the Respiratory system', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '09:00', '10:00', 'Histology SGD — Histological structure of the Respiratory system', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '10:00', '11:00', 'Histology SGD — Histological structure of the Respiratory system', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-01', 'Tuesday', '11:00', '12:00', 'Histology SGD — Histological structure of the Respiratory system', 'sgd', 'Community Halls', {
    11: 'Community Hall 1', 12: 'Community Hall 2',
  }),

  lec('Week 11', '2026-12-01', 'Tuesday', '13:00', '14:00', 'Physiology — Pulmonary Compliance', 'Dr. Amr ElKady'),
  lec('Week 11', '2026-12-01', 'Tuesday', '14:00', '15:00', 'Physiology — Pulmonary Surfactant + Law of La-Place', 'Dr. Amr ElKady'),
  lec('Week 11', '2026-12-01', 'Tuesday', '15:00', '16:00', 'Biochemistry — Cellular Respiration & Shuttles', 'Dr. Mariam Sameh'),

  // Wed 2/12
  grpSession('Week 11', '2026-12-02', 'Wednesday', '13:00', '14:00', 'Anatomy Morgue — Nose and paranasal sinuses', 'lab', 'Anatomy Morgue', [5, 6, 7, 13, 14]),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '14:00', '15:00', 'Anatomy Morgue — Nose and paranasal sinuses', 'lab', 'Anatomy Morgue', [1, 2, 3, 4, 8]),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '15:00', '16:00', 'Anatomy Morgue — Nose and paranasal sinuses', 'lab', 'Anatomy Morgue', [9, 10, 11, 12]),

  grpSession('Week 11', '2026-12-02', 'Wednesday', '08:00', '10:00', 'Pharma Lab-1 — Prescription writing', 'lab', 'Central Lab-1', [4, 5, 6, 7]),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '10:00', '12:00', 'Pharma Lab-1 — Prescription writing', 'lab', 'Central Lab-1', [9, 10, 11, 12]),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '12:00', '14:00', 'Pharma Lab-1 — Prescription writing', 'lab', 'Central Lab-1', [1, 2, 3, 8]),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '14:00', '16:00', 'Pharma Lab-1 — Prescription writing', 'lab', 'Central Lab-1', [13, 14]),

  grpSession('Week 11', '2026-12-02', 'Wednesday', '08:00', '10:00', 'Anatomy SGD-1 — Nose and Paranasal Sinuses - Pharynx and Larynx', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 3: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '10:00', '12:00', 'Anatomy SGD-1 — Nose and Paranasal Sinuses - Pharynx and Larynx', 'sgd', 'Community Halls', {
    7: 'Community Hall 1', 4: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '12:00', '14:00', 'Anatomy SGD-1 — Nose and Paranasal Sinuses - Pharynx and Larynx', 'sgd', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 11', '2026-12-02', 'Wednesday', '14:00', '16:00', 'Anatomy SGD-1 — Nose and Paranasal Sinuses - Pharynx and Larynx', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2',
  }),

  // Thur 3/12
  grpSession('Week 11', '2026-12-03', 'Thursday', '12:00', '13:00', 'Anatomy Morgue — Pharynx and Larynx', 'lab', 'Anatomy Morgue', [1, 2, 3, 4, 8]),
  grpSession('Week 11', '2026-12-03', 'Thursday', '13:00', '14:00', 'Anatomy Morgue — Pharynx and Larynx', 'lab', 'Anatomy Morgue', [5, 6, 7, 13, 14]),
  grpSession('Week 11', '2026-12-03', 'Thursday', '14:00', '15:00', 'Anatomy Morgue — Pharynx and Larynx', 'lab', 'Anatomy Morgue', [9, 10, 11, 12]),

  // Week 11 Flipped
  flipped('Week 11', '2026-12-03', 'Physiology — 1-Work of breathing, 2-Gas diffusion across alveolocapillary membrane'),
  flipped('Week 11', '2026-12-03', 'Anatomy — Thoracic Wall Muscles-1'),

  // ================= WEEK 12 (5/12 – 10/12 2026) =================
  // Sun 6/12
  grpSession('Week 12', '2026-12-06', 'Sunday', '08:00', '10:00', 'Physiology Lab-1 — Static lung volumes', 'lab', 'Community Halls', {
    5: 'Community Hall 13', 6: 'Community Hall 14',
  }),
  grpSession('Week 12', '2026-12-06', 'Sunday', '10:00', '12:00', 'Physiology Lab-1 — Static lung volumes', 'lab', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  lec('Week 12', '2026-12-06', 'Sunday', '12:00', '13:00', 'Anatomy — Larynx', 'Prof. Gamal Taha'),
  lec('Week 12', '2026-12-06', 'Sunday', '13:00', '14:00', 'Biochemistry — Biological Oxidation & TCA Cycle', 'Dr. Marwa Mahmoud'),
  lec('Week 12', '2026-12-06', 'Sunday', '14:00', '15:00', 'Biochemistry — Biochemical Importance of TCA Cycle', 'Dr. Marwa Mahmoud'),
  lec('Week 12', '2026-12-06', 'Sunday', '15:00', '16:00', 'Anatomy — Thoracic Wall Muscles-2', 'Dr. Enas'),
  grpSession('Week 12', '2026-12-06', 'Sunday', '08:00', '09:00', 'Anatomy Morgue — Thoracic wall bones and joints', 'lab', 'Anatomy Morgue', [1, 2, 13, 14, 8]),
  grpSession('Week 12', '2026-12-06', 'Sunday', '09:00', '10:00', 'Anatomy Morgue — Thoracic wall bones and joints', 'lab', 'Anatomy Morgue', [3, 4, 7, 11, 12]),
  grpSession('Week 12', '2026-12-06', 'Sunday', '10:00', '11:00', 'Anatomy Morgue — Thoracic wall bones and joints', 'lab', 'Anatomy Morgue', [5, 6, 9, 10]),

  // Mon 7/12
  grpSession('Week 12', '2026-12-07', 'Monday', '10:00', '11:00', 'Skill Lab', 'skills', 'Skill Lab', [7]),
  grpSession('Week 12', '2026-12-07', 'Monday', '11:00', '12:00', 'Skill Lab', 'skills', 'Skill Lab', [8]),
  grpSession('Week 12', '2026-12-07', 'Monday', '08:00', '10:00', 'Physiology Lab-1 — Static lung volumes', 'lab', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-07', 'Monday', '10:00', '12:00', 'Physiology Lab-1 — Static lung volumes', 'lab', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  lec('Week 12', '2026-12-07', 'Monday', '13:00', '14:00', 'Microbiology — URTI - 1', 'Ass. Prof. Fatma El Zahra'),
  lec('Week 12', '2026-12-07', 'Monday', '14:00', '15:00', 'Physiology — Oxygen Transport', 'Dr. Amr ElKady'),
  lec('Week 12', '2026-12-07', 'Monday', '15:00', '16:00', 'Physiology — Oxygen-Hemoglobin Dissociation Curve', 'Dr. Amr ElKady'),

  grpSession('Week 12', '2026-12-07', 'Monday', '08:00', '09:00', 'Biochemistry Practical (CBL) — PDH deficiency', 'lab', 'NASU Rooms', {
    1: 'Hall 101', 2: 'Hall 102', 7: 'Hall 103', 8: 'Hall 104',
  }),
  grpSession('Week 12', '2026-12-07', 'Monday', '09:00', '10:00', 'Biochemistry Practical (CBL) — PDH deficiency', 'lab', 'NASU Rooms', {
    9: 'Hall 101', 10: 'Hall 102', 11: 'Hall 103', 12: 'Hall 104',
  }),
  grpSession('Week 12', '2026-12-07', 'Monday', '10:00', '11:00', 'Biochemistry Practical (CBL) — PDH deficiency', 'lab', 'NASU Rooms', {
    3: 'Hall 101', 4: 'Hall 102', 13: 'Hall 103', 14: 'Hall 104',
  }),
  grpSession('Week 12', '2026-12-07', 'Monday', '11:00', '12:00', 'Biochemistry Practical (CBL) — PDH deficiency', 'lab', 'NASU Rooms', {
    5: 'Hall 101', 6: 'Hall 102',
  }),

  // Tue 8/12
  grpSession('Week 12', '2026-12-08', 'Tuesday', '10:00', '11:00', 'Skill Lab', 'skills', 'Skill Lab', [5]),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '11:00', '12:00', 'Skill Lab', 'skills', 'Skill Lab', [6]),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '08:00', '09:00', 'Anatomy Morgue — Thoracic wall - Muscles', 'lab', 'Anatomy Morgue', [1, 2, 3, 4, 8]),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '09:00', '10:00', 'Anatomy Morgue — Thoracic wall - Muscles', 'lab', 'Anatomy Morgue', [5, 6, 9, 10]),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '10:00', '11:00', 'Anatomy Morgue — Thoracic wall - Muscles', 'lab', 'Anatomy Morgue', [7, 11, 12, 13, 14]),
  lec('Week 12', '2026-12-08', 'Tuesday', '13:00', '14:00', 'Physiology — Pulmonary circulation', 'Dr. Amr ElKady'),
  lec('Week 12', '2026-12-08', 'Tuesday', '14:00', '15:00', 'Microbiology — URTI - 2', 'Ass. Prof. Fatma El Zahra'),
  lec('Week 12', '2026-12-08', 'Tuesday', '15:00', '16:00', 'Pharmacology — Drug Therapy of Cough', 'Dr. Esraa Elnahas'),

  grpSession('Week 12', '2026-12-08', 'Tuesday', '08:00', '09:00', 'Biochemistry SGD-1 — Cellular respiration & PDH complex', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2',
  }),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '09:00', '10:00', 'Biochemistry SGD-1 — Cellular respiration & PDH complex', 'sgd', 'Community Halls', {
    7: 'Community Hall 1', 8: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '10:00', '11:00', 'Biochemistry SGD-1 — Cellular respiration & PDH complex', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-08', 'Tuesday', '11:00', '12:00', 'Biochemistry SGD-1 — Cellular respiration & PDH complex', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),

  // Wed 9/12
  grpSession('Week 12', '2026-12-09', 'Wednesday', '09:00', '10:00', 'Skill Lab', 'skills', 'Skill Lab', [9]),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '10:00', '11:00', 'Skill Lab', 'skills', 'Skill Lab', [10]),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '11:00', '12:00', 'Skill Lab', 'skills', 'Skill Lab', [1]),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '12:00', '13:00', 'Skill Lab', 'skills', 'Skill Lab', [2]),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '13:00', '14:00', 'Skill Lab', 'skills', 'Skill Lab', [3]),

  grpSession('Week 12', '2026-12-09', 'Wednesday', '08:00', '10:00', 'Anatomy SGD-2 — Thoracic wall', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '10:00', '12:00', 'Anatomy SGD-2 — Thoracic wall', 'sgd', 'Community Halls', {
    7: 'Community Hall 1', 8: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '12:00', '14:00', 'Anatomy SGD-2 — Thoracic wall', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-09', 'Wednesday', '14:00', '16:00', 'Anatomy SGD-2 — Thoracic wall', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2',
  }),

  // Thur 10/12
  grpSession('Week 12', '2026-12-10', 'Thursday', '09:00', '10:00', 'Skill Lab', 'skills', 'Skill Lab', [11]),
  grpSession('Week 12', '2026-12-10', 'Thursday', '10:00', '11:00', 'Skill Lab', 'skills', 'Skill Lab', [12]),
  grpSession('Week 12', '2026-12-10', 'Thursday', '11:00', '12:00', 'Skill Lab', 'skills', 'Skill Lab', [13]),
  grpSession('Week 12', '2026-12-10', 'Thursday', '12:00', '13:00', 'Skill Lab', 'skills', 'Skill Lab', [14]),
  grpSession('Week 12', '2026-12-10', 'Thursday', '13:00', '14:00', 'Skill Lab', 'skills', 'Skill Lab', [4]),

  grpSession('Week 12', '2026-12-10', 'Thursday', '08:00', '10:00', 'Physiology SGD-1 — Gas diffusion, transport of gases and ventilation perfusion ratio', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-10', 'Thursday', '10:00', '12:00', 'Physiology SGD-1 — Gas diffusion, transport of gases and ventilation perfusion ratio', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),
  grpSession('Week 12', '2026-12-10', 'Thursday', '12:00', '14:00', 'Physiology SGD-1 — Gas diffusion, transport of gases and ventilation perfusion ratio', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }, 'PDF printed G1-Hall 5 (typo for Group 12; Group 1 attends Community Hall 1 in the same slot)'),
  grpSession('Week 12', '2026-12-10', 'Thursday', '14:00', '16:00', 'Physiology SGD-1 — Gas diffusion, transport of gases and ventilation perfusion ratio', 'sgd', 'Community Halls', {
    13: 'Community Hall 1', 14: 'Community Hall 2',
  }),

  // Week 12 Flipped
  flipped('Week 12', '2026-12-10', 'Physiology — 1-Ventilation perfusion ratio, 2-Carbon dioxide transport'),
  flipped('Week 12', '2026-12-10', 'Biochemistry — PDH complex'),
  flipped('Week 12', '2026-12-10', 'Pathology — Upper respiratory tract diseases'),
  flipped('Week 12', '2026-12-10', 'Pharmacology — Treatment of upper respiratory tract infections'),

  // ================= WEEK 13 (12/12 – 17/12 2026) =================
  // Sun 13/12
  grpSession('Week 13', '2026-12-13', 'Sunday', '08:00', '10:00', 'Physiology Lab-2 — Dynamic lung volumes', 'lab', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 13', '2026-12-13', 'Sunday', '10:00', '12:00', 'Physiology Lab-2 — Dynamic lung volumes', 'lab', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 5: 'Community Hall 3', 6: 'Community Hall 5',
  }),
  lec('Week 13', '2026-12-13', 'Sunday', '13:00', '14:00', 'Microbiology — TB', 'Ass. Prof. Fatma El Zahra'),
  lec('Week 13', '2026-12-13', 'Sunday', '14:00', '15:00', 'Pathology — Obstructive Lung Diseases - 1', 'Prof. Nermine Kortam'),
  lec('Week 13', '2026-12-13', 'Sunday', '15:00', '16:00', 'Pathology — Obstructive Lung Diseases - 2 & Restrictive Lung Diseases - 1', 'Prof. Nermine Kortam'),

  // Mon 14/12
  grpSession('Week 13', '2026-12-14', 'Monday', '08:00', '10:00', 'Physiology Lab-2 — Dynamic lung volumes', 'lab', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 13', '2026-12-14', 'Monday', '10:00', '12:00', 'Physiology Lab-2 — Dynamic lung volumes', 'lab', 'Community Halls', {
    13: 'Community Hall 13', 14: 'Community Hall 14',
  }, 'PDF header printed G1-Hall 13 / G2-Hall 14 (typo for remaining Groups 13 & 14; Groups 1 & 2 attend Sun 08:00–10:00 AM)'),
  lec('Week 13', '2026-12-14', 'Monday', '13:00', '14:00', 'Pathology — Restrictive Lung Diseases - 2', 'Prof. Nermine Kortam'),
  lec('Week 13', '2026-12-14', 'Monday', '14:00', '15:00', 'Pharmacology — Drug Therapy of Bronchial Asthma - 1', 'Prof. Sally Abuelezz'),
  lec('Week 13', '2026-12-14', 'Monday', '15:00', '16:00', 'Pharmacology — Drug Therapy of Bronchial Asthma - 2', 'Prof. Sally Abuelezz'),

  grpSession('Week 13', '2026-12-14', 'Monday', '08:00', '10:00', 'Microbiology SGD-1 — URTIs and TB', 'sgd', 'NASU Rooms', {
    13: 'Hall 101', 14: 'Hall 102',
  }),
  grpSession('Week 13', '2026-12-14', 'Monday', '10:00', '12:00', 'Microbiology SGD-1 — URTIs and TB', 'sgd', 'NASU Rooms', {
    9: 'Hall 101', 10: 'Hall 102', 11: 'Hall 103', 12: 'Hall 104',
  }),

  // Tue 15/12
  grpSession('Week 13', '2026-12-15', 'Tuesday', '08:00', '10:00', 'Microbiology SGD-1 — URTIs and TB', 'sgd', 'NASU Rooms', {
    5: 'Hall 101', 6: 'Hall 102', 7: 'Hall 103', 8: 'Hall 104',
  }),
  grpSession('Week 13', '2026-12-15', 'Tuesday', '10:00', '12:00', 'Microbiology SGD-1 — URTIs and TB', 'sgd', 'NASU Rooms', {
    1: 'Hall 101', 2: 'Hall 102', 3: 'Hall 103', 4: 'Hall 104',
  }),
  lec('Week 13', '2026-12-15', 'Tuesday', '13:00', '14:00', 'Pharmacology — Drug Therapy of Bronchial Asthma - 3', 'Prof. Sally Abuelezz'),
  lec('Week 13', '2026-12-15', 'Tuesday', '14:00', '15:00', 'Physiology — Neural Regulation of Respiration', 'Dr. Amr ElKady'),
  lec('Week 13', '2026-12-15', 'Tuesday', '15:00', '16:00', 'Physiology — Chemical Regulation of Respiration', 'Dr. Amr ElKady'),

  // Wed 16/12
  grpSession('Week 13', '2026-12-16', 'Wednesday', '08:00', '10:00', 'Pharma Lab-2 — GINA Guidelines & TB', 'lab', 'Central Lab-1', [5, 6, 7, 8]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '10:00', '12:00', 'Pharma Lab-2 — GINA Guidelines & TB', 'lab', 'Central Lab-1', [9, 10, 11, 12]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '12:00', '14:00', 'Pharma Lab-2 — GINA Guidelines & TB', 'lab', 'Central Lab-1', [13, 14, 3, 4]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '14:00', '16:00', 'Pharma Lab-2 — GINA Guidelines & TB', 'lab', 'Central Lab-1', [1, 2]),

  grpSession('Week 13', '2026-12-16', 'Wednesday', '08:00', '10:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [13, 14]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '10:00', '12:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [1, 2]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '12:00', '14:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [7, 8]),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '14:00', '16:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [3, 4]),

  grpSession('Week 13', '2026-12-16', 'Wednesday', '08:00', '10:00', 'Pharma SGD-1 — Respiratory Pharmacology-1', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 3: 'Community Hall 3', 4: 'Community Hall 5',
  }),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '10:00', '12:00', 'Pharma SGD-1 — Respiratory Pharmacology-1', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '12:00', '14:00', 'Pharma SGD-1 — Respiratory Pharmacology-1', 'sgd', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 13', '2026-12-16', 'Wednesday', '14:00', '16:00', 'Pharma SGD-1 — Respiratory Pharmacology-1', 'sgd', 'Community Halls', {
    13: 'Community Hall 1', 14: 'Community Hall 2',
  }),

  // Thur 17/12
  grpSession('Week 13', '2026-12-17', 'Thursday', '08:00', '10:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [9, 10]),
  grpSession('Week 13', '2026-12-17', 'Thursday', '10:00', '12:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [11, 12]),
  grpSession('Week 13', '2026-12-17', 'Thursday', '12:00', '14:00', 'Microbiology Lab-1 — Respiratory Tract Infections-1', 'lab', 'ASU Micro Lab', [5, 6]),

  // Week 13 Flipped
  flipped('Week 13', '2026-12-17', 'Pathology — TB extras + Revisit from FPT'),
  flipped('Week 13', '2026-12-17', 'Pharmacology — Drug therapy of TB'),

  // ================= WEEK 14 (19/12 – 24/12 2026) =================
  // Sun 20/12
  lec('Week 14', '2026-12-20', 'Sunday', '12:00', '13:00', 'Formative Exam Feedback', ''),
  lec('Week 14', '2026-12-20', 'Sunday', '13:00', '14:00', 'Microbiology — Typical Pneumonia', 'Ass. Prof. Fatma El Zahra'),
  lec('Week 14', '2026-12-20', 'Sunday', '14:00', '15:00', 'Biochemistry — Electron Transport Chain - 1', 'Dr. Marwa Mahmoud'),
  lec('Week 14', '2026-12-20', 'Sunday', '15:00', '16:00', 'Biochemistry — Electron Transport Chain - 2', 'Dr. Marwa Mahmoud'),

  // Mon 21/12
  grpSession('Week 14', '2026-12-21', 'Monday', '08:00', '09:00', 'Biochemistry SGD-2 — TCA cycle & ETC', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-21', 'Monday', '09:00', '10:00', 'Biochemistry SGD-2 — TCA cycle & ETC', 'sgd', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-21', 'Monday', '10:00', '11:00', 'Biochemistry SGD-2 — TCA cycle & ETC', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-21', 'Monday', '11:00', '12:00', 'Biochemistry SGD-2 — TCA cycle & ETC', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2',
  }),

  lec('Week 14', '2026-12-21', 'Monday', '13:00', '14:00', 'Anatomy — Lung & Pleura - 1', 'Dr. Marwa Soliman'),
  lec('Week 14', '2026-12-21', 'Monday', '14:00', '15:00', 'Anatomy — Lung & Pleura - 2', 'Dr. Marwa Soliman'),
  lec('Week 14', '2026-12-21', 'Monday', '15:00', '16:00', 'Microbiology — Atypical Pneumonia', 'Ass. Prof. Fatma El Zahra'),

  grpSession('Week 14', '2026-12-21', 'Monday', '08:00', '09:00', 'Pathology Lab — Pathology of respiratory diseases', 'lab', 'Central Lab-1', [9, 10, 13, 14]),
  grpSession('Week 14', '2026-12-21', 'Monday', '09:00', '10:00', 'Pathology Lab — Pathology of respiratory diseases', 'lab', 'Central Lab-1', [1, 2, 7, 8]),
  grpSession('Week 14', '2026-12-21', 'Monday', '10:00', '11:00', 'Pathology Lab — Pathology of respiratory diseases', 'lab', 'Central Lab-1', [3, 4]),
  grpSession('Week 14', '2026-12-21', 'Monday', '11:00', '12:00', 'Pathology Lab — Pathology of respiratory diseases', 'lab', 'Central Lab-1', [5, 6, 11, 12]),

  // Tue 22/12
  grpSession('Week 14', '2026-12-22', 'Tuesday', '08:00', '09:00', 'Biochemistry Lab-2 — PH & buffer', 'lab', 'NASU Rooms', {
    1: 'Hall 101', 2: 'Hall 102', 7: 'Hall 103', 8: 'Hall 104',
  }),
  grpSession('Week 14', '2026-12-22', 'Tuesday', '09:00', '10:00', 'Biochemistry Lab-2 — PH & buffer', 'lab', 'NASU Rooms', {
    3: 'Hall 101', 4: 'Hall 102', 5: 'Hall 103', 6: 'Hall 104',
  }),
  grpSession('Week 14', '2026-12-22', 'Tuesday', '10:00', '11:00', 'Biochemistry Lab-2 — PH & buffer', 'lab', 'NASU Rooms', {
    9: 'Hall 101', 10: 'Hall 102', 13: 'Hall 103', 14: 'Hall 104',
  }),
  grpSession('Week 14', '2026-12-22', 'Tuesday', '11:00', '12:00', 'Biochemistry Lab-2 — PH & buffer', 'lab', 'NASU Rooms', {
    11: 'Hall 101', 12: 'Hall 102',
  }),

  lec('Week 14', '2026-12-22', 'Tuesday', '13:00', '14:00', 'Clinical — Bronchial Asthma, COPD & Bronchiectasis Cases', 'Dr. Maha Araby'),
  lec('Week 14', '2026-12-22', 'Tuesday', '14:00', '15:00', 'Embryology — Development of Respiratory System', 'Prof. Hisham Ibrahim'),
  lec('Week 14', '2026-12-22', 'Tuesday', '15:00', '16:00', 'Microbiology — Atypical Pneumonia - 2 viral', 'Ass. Prof. Fatma El Zahra'),

  // Wed 23/12
  grpSession('Week 14', '2026-12-23', 'Wednesday', '08:00', '10:00', 'Pathology SGD-1 — Upper airway diseases, obstructive & restrictive lung ds. & TB', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-23', 'Wednesday', '10:00', '12:00', 'Pathology SGD-1 — Upper airway diseases, obstructive & restrictive lung ds. & TB', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-23', 'Wednesday', '12:00', '14:00', 'Pathology SGD-1 — Upper airway diseases, obstructive & restrictive lung ds. & TB', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-23', 'Wednesday', '14:00', '16:00', 'Pathology SGD-1 — Upper airway diseases, obstructive & restrictive lung ds. & TB', 'sgd', 'Community Halls', {
    13: 'Community Hall 1', 14: 'Community Hall 2',
  }),

  // Thur 24/12
  grpSession('Week 14', '2026-12-24', 'Thursday', '08:00', '10:00', 'Microbiology SGD-2 — LRTIs', 'sgd', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-24', 'Thursday', '10:00', '12:00', 'Microbiology SGD-2 — LRTIs', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-24', 'Thursday', '12:00', '14:00', 'Microbiology SGD-2 — LRTIs', 'sgd', 'Community Halls', {
    3: 'Community Hall 1', 4: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 14', '2026-12-24', 'Thursday', '14:00', '16:00', 'Microbiology SGD-2 — LRTIs', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2',
  }),

  // Week 14 Flipped
  flipped('Week 14', '2026-12-24', 'Biochemistry — Regulation of ETC'),
  flipped('Week 14', '2026-12-24', 'Parasitology — Parasites of the lung 1'),
  flipped('Week 14', '2026-12-24', 'Microbiology — 1-Fungal respiratory tract infections, 2-Whooping cough'),
  flipped('Week 14', '2026-12-24', 'Pharmacology — Treatment of lower respiratory infections'),

  // ================= WEEK 15 (26/12 – 31/12 2026) =================
  // Sun 27/12
  grpSession('Week 15', '2026-12-27', 'Sunday', '08:00', '10:00', 'Clinical SGD', 'sgd', 'NASU Rooms', {
    1: 'Hall 101', 2: 'Hall 102', 3: 'Hall 103', 4: 'Hall 104',
  }),
  grpSession('Week 15', '2026-12-27', 'Sunday', '10:00', '12:00', 'Clinical SGD', 'sgd', 'NASU Rooms', {
    5: 'Hall 101', 6: 'Hall 102', 11: 'Hall 103', 12: 'Hall 104',
  }),
  lec('Week 15', '2026-12-27', 'Sunday', '12:00', '13:00', 'Continuous Assessment Feedback', ''),
  lec('Week 15', '2026-12-27', 'Sunday', '13:00', '14:00', 'Pathology — Lung Infections', 'Prof. Nermine Kortam'),
  lec('Week 15', '2026-12-27', 'Sunday', '14:00', '15:00', 'Anatomy — Mediastinum - 1', 'Prof. Hisham Ibrahim'),
  lec('Week 15', '2026-12-27', 'Sunday', '15:00', '16:00', 'Anatomy — Mediastinum - 2', 'Prof. Hisham Ibrahim'),

  grpSession('Week 15', '2026-12-27', 'Sunday', '08:00', '09:00', 'Academic advisory meeting', 'advisory', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-27', 'Sunday', '09:00', '10:00', 'Academic advisory meeting', 'advisory', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-27', 'Sunday', '10:00', '11:00', 'Academic advisory meeting', 'advisory', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 3: 'Community Hall 3', 4: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-27', 'Sunday', '11:00', '12:00', 'Academic advisory meeting', 'advisory', 'Community Halls', {
    13: 'Community Hall 1', 14: 'Community Hall 2',
  }),

  // Mon 28/12
  grpSession('Week 15', '2026-12-28', 'Monday', '08:00', '10:00', 'Clinical SGD', 'sgd', 'NASU Rooms', {
    9: 'Hall 101', 10: 'Hall 102', 13: 'Hall 103', 14: 'Hall 104',
  }),
  grpSession('Week 15', '2026-12-28', 'Monday', '10:00', '12:00', 'Clinical SGD', 'sgd', 'NASU Rooms', {
    7: 'Hall 101', 8: 'Hall 102',
  }),
  lec('Week 15', '2026-12-28', 'Monday', '13:00', '14:00', 'Physiology — Hypoxia & Cyanosis', 'Dr. Amr ElKady'),
  lec('Week 15', '2026-12-28', 'Monday', '14:00', '15:00', 'Pathology — Lung Tumors - 1', 'Prof. Nermine Kortam'),
  lec('Week 15', '2026-12-28', 'Monday', '15:00', '16:00', 'Radiology — Imaging Anatomy of Respiratory System', 'Dr. Ahmed Desouky'),

  grpSession('Week 15', '2026-12-28', 'Monday', '08:00', '10:00', 'Anatomy SGD-3 — Lung and Pleura - Mediastinum - Development of respiratory system', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 7: 'Community Hall 3', 8: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-28', 'Monday', '10:00', '12:00', 'Anatomy SGD-3 — Lung and Pleura - Mediastinum - Development of respiratory system', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 3: 'Community Hall 3', 4: 'Community Hall 5',
  }),

  // Tue 29/12
  grpSession('Week 15', '2026-12-29', 'Tuesday', '08:00', '09:00', 'Anatomy Morgue — Embryology and Radiology', 'lab', 'Anatomy Morgue', [1, 2, 3, 4, 8]),
  grpSession('Week 15', '2026-12-29', 'Tuesday', '09:00', '10:00', 'Anatomy Morgue — Embryology and Radiology', 'lab', 'Anatomy Morgue', [5, 6, 7, 13, 14]),
  grpSession('Week 15', '2026-12-29', 'Tuesday', '10:00', '11:00', 'Anatomy Morgue — Embryology and Radiology', 'lab', 'Anatomy Morgue', [9, 10, 11, 12]),
  lec('Week 15', '2026-12-29', 'Tuesday', '12:00', '14:00', 'Community — Smoking Awareness Session', 'Dr. Nayera'),
  lec('Week 15', '2026-12-29', 'Tuesday', '14:00', '15:00', 'Pathology — Diseases of the Pleura - 1', 'Prof. Nermine Kortam'),
  lec('Week 15', '2026-12-29', 'Tuesday', '15:00', '16:00', 'Parasitology — Parasites of the Lung - 2', 'Dr. Hamsa'),

  grpSession('Week 15', '2026-12-29', 'Tuesday', '08:00', '10:00', 'Anatomy SGD-3 — Lung and Pleura - Mediastinum - Development of respiratory system', 'sgd', 'Community Halls', {
    9: 'Community Hall 1', 10: 'Community Hall 2', 11: 'Community Hall 3', 12: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-29', 'Tuesday', '10:00', '12:00', 'Anatomy SGD-3 — Lung and Pleura - Mediastinum - Development of respiratory system', 'sgd', 'Community Halls', {
    13: 'Community Hall 1', 14: 'Community Hall 2',
  }),

  // Wed 30/12
  grpSession('Week 15', '2026-12-30', 'Wednesday', '08:00', '10:00', 'Anatomy Morgue — Lungs and Pleura - Mediastinum', 'lab', 'Anatomy Morgue', [3, 4, 5, 6]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '10:00', '12:00', 'Anatomy Morgue — Lungs and Pleura - Mediastinum', 'lab', 'Anatomy Morgue', [10, 11, 12, 13, 14]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '12:00', '14:00', 'Anatomy Morgue — Lungs and Pleura - Mediastinum', 'lab', 'Anatomy Morgue', [1, 2, 7, 8, 9]),

  grpSession('Week 15', '2026-12-30', 'Wednesday', '08:00', '10:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [1, 2]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '10:00', '12:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [5, 6]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '12:00', '14:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [3, 4]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '14:00', '16:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [11, 12]),

  grpSession('Week 15', '2026-12-30', 'Wednesday', '08:00', '10:00', 'Pathology Museum — Pathology of respiratory diseases', 'lab', 'Pathology Museum', [7, 8, 9, 10]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '10:00', '12:00', 'Pathology Museum — Pathology of respiratory diseases', 'lab', 'Pathology Museum', [1, 2, 3, 4]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '12:00', '14:00', 'Pathology Museum — Pathology of respiratory diseases', 'lab', 'Pathology Museum', [11, 12]),
  grpSession('Week 15', '2026-12-30', 'Wednesday', '14:00', '16:00', 'Pathology Museum — Pathology of respiratory diseases', 'lab', 'Pathology Museum', [5, 6, 13, 14]),

  // Thur 31/12
  grpSession('Week 15', '2026-12-31', 'Thursday', '08:00', '10:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [7, 8]),
  grpSession('Week 15', '2026-12-31', 'Thursday', '10:00', '12:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [9, 10]),
  grpSession('Week 15', '2026-12-31', 'Thursday', '12:00', '14:00', 'Microbiology Lab-2 — Respiratory Tract Infections-2', 'lab', 'ASU Micro Lab', [13, 14]),

  grpSession('Week 15', '2026-12-31', 'Thursday', '08:00', '10:00', 'Pathology SGD-2 — Lung infections & tumors, vascular lung ds, ds. of pleura', 'sgd', 'Community Halls', {
    5: 'Community Hall 1', 6: 'Community Hall 2', 13: 'Community Hall 3', 14: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '10:00', '12:00', 'Pathology SGD-2 — Lung infections & tumors, vascular lung ds, ds. of pleura', 'sgd', 'Community Halls', {
    11: 'Community Hall 1', 12: 'Community Hall 2',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '12:00', '14:00', 'Pathology SGD-2 — Lung infections & tumors, vascular lung ds, ds. of pleura', 'sgd', 'Community Halls', {
    1: 'Community Hall 1', 2: 'Community Hall 2', 3: 'Community Hall 3', 4: 'Community Hall 5',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '14:00', '16:00', 'Pathology SGD-2 — Lung infections & tumors, vascular lung ds, ds. of pleura', 'sgd', 'Community Halls', {
    7: 'Community Hall 1', 8: 'Community Hall 2', 9: 'Community Hall 3', 10: 'Community Hall 5',
  }),

  grpSession('Week 15', '2026-12-31', 'Thursday', '08:00', '10:00', 'Physiology SGD-2 — Regulation of respiration & barometric pressure', 'sgd', 'NASU Rooms', {
    1: 'Hall 101', 2: 'Hall 102', 3: 'Hall 103', 4: 'Hall 105',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '10:00', '12:00', 'Physiology SGD-2 — Regulation of respiration & barometric pressure', 'sgd', 'NASU Rooms', {
    5: 'Hall 101', 6: 'Hall 102', 7: 'Hall 103', 8: 'Hall 105',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '12:00', '14:00', 'Physiology SGD-2 — Regulation of respiration & barometric pressure', 'sgd', 'NASU Rooms', {
    9: 'Hall 101', 10: 'Hall 102', 11: 'Hall 103', 12: 'Hall 105',
  }),
  grpSession('Week 15', '2026-12-31', 'Thursday', '14:00', '16:00', 'Physiology SGD-2 — Regulation of respiration & barometric pressure', 'sgd', 'NASU Rooms', {
    13: 'Hall 101', 14: 'Hall 102',
  }),

  // Week 15 Flipped
  flipped('Week 15', '2026-12-31', 'Physiology — Effect of change in barometric pressure on pulmonary function (High altitude & deep sea diving)'),
  flipped('Week 15', '2026-12-31', 'Pathology — 1-Lung tumors-2, 2-Diseases of the pleura 2, 3-Pulmonary vascular diseases'),
];

function toMinutes(hhmm) {
  const m = (hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

function validateAllGroups() {
  // 1. Check rotating series coverage (every series without target_groups='all' grouped by week + base course prefix)
  const seriesGroups = new Map();
  for (const e of ENTRIES) {
    if (e.target_groups === 'all') continue;
    const key = `${e.week_label}::${e.course}`;
    if (!seriesGroups.has(key)) seriesGroups.set(key, []);
    const gs = e.target_groups.split(',').filter(Boolean).map(Number);
    seriesGroups.get(key).push(...gs);
  }
  const missingCoverage = [];
  for (const [key, gs] of seriesGroups.entries()) {
    const counts = new Map();
    for (const g of gs) counts.set(g, (counts.get(g) || 0) + 1);
    const missing = [];
    const dupes = [];
    for (let g = 1; g <= 14; g++) {
      const c = counts.get(g) || 0;
      if (c === 0) missing.push(g);
      if (c > 1) dupes.push(`${g}(x${c})`);
    }
    if (missing.length || dupes.length) {
      missingCoverage.push(`${key} -> missing:[${missing.join(',')}] dupes:[${dupes.join(',')}]`);
    }
  }
  if (missingCoverage.length) {
    console.error('COVERAGE ERRORS:\n' + missingCoverage.join('\n'));
    process.exit(1);
  }
  console.log(`[RS Seed] Verified 100% 1-14 group coverage across all ${seriesGroups.size} rotating sessions.`);

  // 2. Per-group summary & overlap audit
  const perGroup = {};
  for (let g = 1; g <= 14; g++) {
    const mine = ENTRIES.filter((e) => e.target_groups === 'all' || e.target_groups.includes(`,${g},`));
    const overlaps = [];
    const byDate = new Map();
    for (const e of mine) {
      const s = toMinutes(e.start_time);
      const en = toMinutes(e.end_time);
      if (s < 0 || en < 0) continue;
      if (!byDate.has(e.session_date)) byDate.set(e.session_date, []);
      byDate.get(e.session_date).push({ s, en, course: e.course, start: e.start_time, end: e.end_time });
    }
    for (const [dt, list] of byDate.entries()) {
      list.sort((a, b) => a.s - b.s);
      for (let i = 0; i < list.length - 1; i++) {
        if (list[i].en > list[i + 1].s) {
          overlaps.push(`${dt}: "${list[i].course}" (${list[i].start}-${list[i].end}) vs "${list[i + 1].course}" (${list[i + 1].start}-${list[i + 1].end})`);
        }
      }
    }
    perGroup[`Group ${g}`] = { totalSessions: mine.length, pdfOverlaps: overlaps };
  }
  return perGroup;
}

function sqlEsc(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function main() {
  loadEnv();
  const dryRun = process.argv.includes('--dry-run');
  const perGroup = validateAllGroups();

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify({ module: 'RS (MRS-215)', totalEntries: ENTRIES.length, perGroup, entries: ENTRIES }, null, 2));
  console.log(`[RS Seed] Saved ${ENTRIES.length} entries to ${OUT_JSON}`);
  for (const [gName, info] of Object.entries(perGroup)) {
    const ov = info.pdfOverlaps.length ? ` | PDF-table overlaps: ${info.pdfOverlaps.join(' ; ')}` : ' | 0 overlaps';
    console.log(`  - ${gName}: ${info.totalSessions} sessions${ov}`);
  }

  if (dryRun) return;

  const now = Date.now();
  const lines = ["DELETE FROM schedule_entries WHERE module_name = 'RS';"];
  for (const e of ENTRIES) {
    lines.push(
      `INSERT INTO schedule_entries (day_of_week, start_time, end_time, course, session_type, location, instructor, group_section, exam_date, notes, session_date, week_label, module_name, target_groups, group_rooms_json, updated_at) VALUES (${sqlEsc(e.day_of_week)}, ${sqlEsc(e.start_time)}, ${sqlEsc(e.end_time)}, ${sqlEsc(e.course)}, ${sqlEsc(e.session_type)}, ${sqlEsc(e.location)}, ${sqlEsc(e.instructor)}, ${sqlEsc(e.group_section)}, ${sqlEsc(e.exam_date)}, ${sqlEsc(e.notes)}, ${sqlEsc(e.session_date)}, ${sqlEsc(e.week_label)}, ${sqlEsc(e.module_name)}, ${sqlEsc(e.target_groups)}, ${sqlEsc(e.group_rooms_json)}, ${now});`
    );
  }
  lines.push("SELECT module_name, COUNT(*) AS cnt FROM schedule_entries GROUP BY module_name ORDER BY module_name;");

  fs.writeFileSync(TMP_SQL, lines.join('\n'), 'utf8');
  try {
    const out = execFileSync(
      'npx',
      ['wrangler', 'd1', 'execute', 'nasu-ai-db', '--remote', '--file', '.tmp-seed-rs.sql', '--json'],
      { cwd: WORKER_DIR, env: process.env, encoding: 'utf8', shell: process.platform === 'win32' }
    );
    console.log('[RS Seed] D1 result:', out.trim());
  } finally {
    if (fs.existsSync(TMP_SQL)) fs.unlinkSync(TMP_SQL);
  }
}

main();
