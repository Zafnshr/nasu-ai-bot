import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
import fitz

CVS_DIR = r"C:\Users\abdal\Downloads\CVS - Copy"

DAY_FULL = {
    "sat": "Saturday",
    "sun": "Sunday",
    "mon": "Monday",
    "tue": "Tuesday",
    "wed": "Wednesday",
    "thu": "Thursday",
    "fri": "Friday",
}


def parse_time_str(raw: str) -> str:
    s = raw.strip().lower().replace(".", ":")
    s = re.sub(r"\s+", "", s)
    m = re.match(r"^(\d{1,2}):(\d{2})(am|pm)?$", s)
    if not m:
        return raw.strip()
    hh, mm, ap = int(m.group(1)), int(m.group(2)), m.group(3)
    if ap == "pm" and hh < 12:
        hh += 12
    elif ap == "am" and hh == 12:
        hh = 0
    elif ap is None and 1 <= hh <= 7:
        # Academic schedule runs 08:00 AM to 04:30 PM
        hh += 12
    return f"{hh:02d}:{mm:02d}"


def extract_time_pair(text: str):
    t = text.strip().replace("\n", " ")
    m = re.search(
        r"(\d{1,2}[:.]\d{2})\s*(am|pm)?\s*[-–:]\s*(\d{1,2}[:.]\d{2})\s*(am|pm)?",
        t,
        re.IGNORECASE,
    )
    if not m:
        return None
    s_raw, s_ap, e_raw, e_ap = m.group(1), m.group(2), m.group(3), m.group(4)
    if not s_ap and e_ap:
        # Infer AM vs PM carefully: e.g. 12:00-01:00 PM or 12:30-1:30 pm
        s_hour = int(re.split(r"[:.]", s_raw)[0])
        if s_hour == 12:
            s_ap = "pm"
        elif s_hour < 8:
            s_ap = e_ap
        else:
            s_ap = "am"
    start = parse_time_str(f"{s_raw}{s_ap or ''}")
    end = parse_time_str(f"{e_raw}{e_ap or ''}")
    return start, end


def ddmm_to_iso(ddmm: str) -> str:
    m = re.match(r"^(\d{1,2})/(\d{1,2})$", ddmm.strip())
    if not m:
        return ""
    d, mo = int(m.group(1)), int(m.group(2))
    year = 2027 if mo <= 6 else 2026
    return f"{year:04d}-{mo:02d}-{d:02d}"


def words_to_lines(page, clip_rect: fitz.Rect):
    words = page.get_text("words", clip=clip_rect)
    if not words:
        return []
    # Cluster by y baseline (within 3.5pt) then sort left-to-right
    words_sorted = sorted(words, key=lambda w: (w[1], w[0]))
    lines = []
    cur = [words_sorted[0]]
    cur_y = words_sorted[0][1]
    for w in words_sorted[1:]:
        if abs(w[1] - cur_y) <= 4.0:
            cur.append(w)
        else:
            cur.sort(key=lambda x: x[0])
            line_txt = " ".join(x[4] for x in cur).strip()
            if line_txt:
                lines.append(line_txt)
            cur = [w]
            cur_y = w[1]
    cur.sort(key=lambda x: x[0])
    last_txt = " ".join(x[4] for x in cur).strip()
    if last_txt:
        lines.append(last_txt)
    return lines


def parse_groups_and_rooms(lines):
    group_nums = set()
    group_rooms = {}
    room_lines = []
    instructor_lines = []
    course_lines = []

    for line in lines:
        low = line.lower()
        # Pattern: Group 2 - Community Hall 2 | Group 2 – Room 102
        gm = re.match(r"^Group\s+(\d+)\s*[-–:]\s*(.+)$", line, re.IGNORECASE)
        if gm:
            gnum = int(gm.group(1))
            if 1 <= gnum <= 14:
                group_nums.add(gnum)
                group_rooms[str(gnum)] = gm.group(2).strip()
            continue

        # Pattern: Groups: 1, 2, 3, 4 | Groups: 2
        glist = re.match(r"^Groups?\s*[:\-]?\s*([0-9,\s&and]+)$", line, re.IGNORECASE)
        if glist:
            for num_s in re.findall(r"\b(\d+)\b", glist.group(1)):
                n = int(num_s)
                if 1 <= n <= 14:
                    group_nums.add(n)
            continue

        # Embedded group-room pairs on single line
        if re.search(r"Group\s+\d+", line, re.IGNORECASE):
            for num_s in re.findall(r"Group\s+(\d+)", line, re.IGNORECASE):
                n = int(num_s)
                if 1 <= n <= 14:
                    group_nums.add(n)
            # Only exclude pure group-list lines from course lines
            if re.match(r"^Groups?\b", low):
                continue

        if re.match(r"^(Dr\.|Prof\.|Ass\.\s*Prof\.)", line, re.IGNORECASE) or " & Dr." in line:
            instructor_lines.append(line)
            continue

        if re.match(r"^(Hall\s+\d+|Community\s+Halls?|Room\s+\d+|Central\s+Lab)", line, re.IGNORECASE):
            room_lines.append(line)
            continue

        course_lines.append(line)

    sorted_g = sorted(group_nums)
    target_groups = f",{','.join(str(x) for x in sorted_g)}," if sorted_g else "all"
    group_section = f"Groups: {', '.join(str(x) for x in sorted_g)}" if sorted_g else "All"
    default_loc = " / ".join(room_lines).strip()
    if not default_loc:
        joined = " ".join(course_lines).lower()
        if "morgue" in joined:
            default_loc = "Anatomy Morgue"
        elif "pathology museum" in joined:
            default_loc = "Pathology Museum"
        elif "central lab" in joined:
            m = re.search(r"((?:Histology|Pharmacology|Pathology)?\s*Central\s+Lab(?:-\d+)?)", " ".join(course_lines), re.I)
            default_loc = m.group(1).strip() if m else "Central Lab"
        elif "skill lab" in joined:
            default_loc = "Skill Lab"

    return {
        "target_groups": target_groups,
        "group_section": group_section,
        "group_rooms": group_rooms,
        "location": default_loc,
        "instructor": " & ".join(instructor_lines).strip(),
        "course_lines": course_lines,
    }


def classify_session_type(text: str) -> str:
    low = text.lower()
    if "exam" in low or "assessment" in low:
        return "exam"
    if "advisory" in low:
        return "advisory"
    if "sgd" in low or "cbl" in low:
        return "sgd"
    if "lab" in low or "morgue" in low or "museum" in low or "practical" in low:
        return "lab"
    return "lecture"


def extract_schedule(pdf_path: str):
    doc = fitz.open(pdf_path)
    entries = []

    # 1. Page 1 important assessment dates (manually curated + verified from table)
    p1 = doc[0]
    tabs = p1.find_tables()
    if tabs.tables:
        # Collapse multi-row cells for clean assessment parsing
        raw_text_p1 = p1.get_text("text")
        assessments = [
            {
                "week_label": "Week 6",
                "session_date": "2026-10-31",
                "day_of_week": "Saturday",
                "start_time": "13:00",
                "end_time": "15:00",
                "course": "Formative Examination (CVS Module)",
                "session_type": "exam",
                "location": "Examination Halls",
                "instructor": "",
                "group_section": "All",
                "target_groups": "all",
                "group_rooms": {},
                "exam_date": "2026-10-31",
                "notes": "CVS Formative Examination",
            },
            {
                "week_label": "Week 9",
                "session_date": "2026-11-14",
                "day_of_week": "Saturday",
                "start_time": "13:00",
                "end_time": "15:00",
                "course": "Continuous Assessment Exam (CVS Module)",
                "session_type": "exam",
                "location": "Examination Halls",
                "instructor": "",
                "group_section": "All",
                "target_groups": "all",
                "group_rooms": {},
                "exam_date": "2026-11-14",
                "notes": "CVS Continuous Assessment",
            },
            {
                "week_label": "Week 10",
                "session_date": "2026-11-23",
                "day_of_week": "Monday",
                "start_time": "08:00",
                "end_time": "12:00",
                "course": "Final Physiology Practical Examination (Day 2)",
                "session_type": "exam",
                "location": "Community Halls 1-4",
                "instructor": "",
                "group_section": "Groups: Remaining batches (non-1..4)",
                "target_groups": ",5,6,7,8,9,10,11,12,13,14,",
                "group_rooms": {},
                "exam_date": "2026-11-23",
                "notes": "Groups 1-4 take Final Physiology Practical on Sun 22/11 (per Week 10 sheet)",
            },
            {
                "week_label": "Week 11",
                "session_date": "2026-11-28",
                "day_of_week": "Saturday",
                "start_time": "12:00",
                "end_time": "14:00",
                "course": "Practical Exam (Computer-based)",
                "session_type": "exam",
                "location": "Examination Halls",
                "instructor": "",
                "group_section": "All",
                "target_groups": "all",
                "group_rooms": {},
                "exam_date": "2026-11-28",
                "notes": "Computer-based Practical Exam",
            },
            {
                "week_label": "Week 11",
                "session_date": "2026-11-28",
                "day_of_week": "Saturday",
                "start_time": "15:00",
                "end_time": "17:00",
                "course": "Final Real Lab Anatomy Practical Examination",
                "session_type": "exam",
                "location": "Anatomy Morgue",
                "instructor": "",
                "group_section": "All",
                "target_groups": "all",
                "group_rooms": {},
                "exam_date": "2026-11-28",
                "notes": "Real Lab Anatomy Practical",
            },
            {
                "week_label": "Final",
                "session_date": "2027-01-01",
                "day_of_week": "General",
                "start_time": "TBA",
                "end_time": "",
                "course": "Final End-of-Module Examination (CVS)",
                "session_type": "exam",
                "location": "Examination Halls",
                "instructor": "",
                "group_section": "All",
                "target_groups": "all",
                "group_rooms": {},
                "exam_date": "January 2027",
                "notes": "Scheduled in January 2027 (exact day TBA)",
            },
        ]
        if "Formative" in raw_text_p1:
            entries.extend(assessments)

    # 2. Pages 2..8 Weekly Timetable Grids via Geometry
    for pno in range(1, min(len(doc), 8)):
        page = doc[pno]
        page_text = page.get_text("text")
        wm = re.search(r"Week\s*(\d+)", page_text, re.I)
        week_label = f"Week {wm.group(1)}" if wm else f"Page {pno+1}"

        # Day column y-bands
        day_bands_map = {}
        flipped_y = 999.0
        # Find where Flipped Lectures starts vertically
        for fl_w in page.get_text("words"):
            if fl_w[4].lower() == "flipped":
                flipped_y = min(flipped_y, fl_w[1] - 5)

        for d in page.get_drawings():
            r = d["rect"]
            if r.x0 < 30 and r.x1 <= 96 and r.height >= 10 and r.y0 < flipped_y:
                t = page.get_text("text", clip=r).strip().replace("\n", " ")
                dm = re.search(r"\b(Sat|Sun|Mon|Tue|Wed|Thu|Fri)\s+(\d{1,2}/\d{1,2})\b", t, re.I)
                if dm:
                    key = (dm.group(1).lower(), dm.group(2))
                    if key not in day_bands_map:
                        day_bands_map[key] = [r.y0, r.y1]
                    else:
                        day_bands_map[key][0] = min(day_bands_map[key][0], r.y0)
                        day_bands_map[key][1] = max(day_bands_map[key][1], r.y1)

        day_bands = []
        for (dk, ddmm), (y0, y1) in sorted(day_bands_map.items(), key=lambda x: x[1][0]):
            day_bands.append({
                "day_of_week": DAY_FULL[dk],
                "session_date": ddmm_to_iso(ddmm),
                "y0": y0,
                "y1": y1,
            })

        # Collect content/time rects in x >= 90 above flipped_y
        raw_rects = {}
        for d in page.get_drawings():
            r = d["rect"]
            if 80 <= r.width <= 835 and 10 <= r.height <= 140 and r.x0 >= 90 and r.y0 < flipped_y:
                sig = (round(r.x0, 1), round(r.y0, 1), round(r.x1, 1), round(r.y1, 1))
                raw_rects[sig] = r

        time_headers = []
        content_blocks = []
        for sig, r in sorted(raw_rects.items(), key=lambda x: (x[0][1], x[0][0])):
            clip = fitz.Rect(r.x0 + 1, r.y0 + 1, r.x1 - 1, r.y1 - 1)
            lines = words_to_lines(page, clip)
            if not lines:
                continue
            joined = " ".join(lines)
            tp = extract_time_pair(joined)
            if tp and len(lines) <= 2 and r.height < 35 and r.width < 120:
                time_headers.append({
                    "x0": r.x0,
                    "x1": r.x1,
                    "y0": r.y0,
                    "y1": r.y1,
                    "start": tp[0],
                    "end": tp[1],
                })
            else:
                # Skip duplicate exam rows if Page 1 already captured Computer-based/Real Lab/Formative/CA at Week level
                content_blocks.append((r, lines))

        if not time_headers:
            continue
        top_y = min(th["y0"] for th in time_headers)
        main_headers = sorted([th for th in time_headers if abs(th["y0"] - top_y) < 12], key=lambda x: x["x0"])

        for r, lines in content_blocks:
            ymid = (r.y0 + r.y1) / 2.0
            matched_day = None
            for db in day_bands:
                if db["y0"] - 3 <= ymid <= db["y1"] + 3:
                    matched_day = db
                    break
            if not matched_day:
                continue

            # Determine active time header row for this block (inline override within same day above block vs main row)
            override_headers = [
                th
                for th in time_headers
                if abs(th["y0"] - top_y) >= 12
                and matched_day["y0"] - 3 <= th["y0"]
                and th["y1"] <= r.y0 + 5
            ]
            active_headers = sorted(override_headers, key=lambda x: x["x0"]) if override_headers else main_headers
            overlapped = [
                th
                for th in active_headers
                if min(r.x1, th["x1"]) - max(r.x0, th["x0"]) > 20
            ]
            if not overlapped and override_headers:
                overlapped = [th for th in main_headers if min(r.x1, th["x1"]) - max(r.x0, th["x0"]) > 20]
            if not overlapped:
                continue

            start_time = overlapped[0]["start"]
            end_time = overlapped[-1]["end"]

            full_txt = " | ".join(lines)
            # Week 11 (2026-11-28) & Formative/CA dates already come cleanly from Page 1 Assessments table
            if matched_day["session_date"] == "2026-11-28":
                continue
            if matched_day["session_date"] in ("2026-10-31", "2026-11-14") and (
                "formative" in full_txt.lower()
                or "continuous" in full_txt.lower()
            ):
                continue

            parsed = parse_groups_and_rooms(lines)
            course_name = " — ".join(parsed["course_lines"]).strip() or full_txt
            stype = classify_session_type(full_txt)
            # Special fix for Sat 17/10 Week 5 orientation/practicals without group restriction
            entries.append({
                "week_label": week_label,
                "session_date": matched_day["session_date"],
                "day_of_week": matched_day["day_of_week"],
                "start_time": start_time,
                "end_time": end_time,
                "course": course_name,
                "session_type": stype,
                "location": parsed["location"],
                "instructor": parsed["instructor"],
                "group_section": parsed["group_section"],
                "target_groups": parsed["target_groups"],
                "group_rooms": parsed["group_rooms"],
                "exam_date": matched_day["session_date"] if stype == "exam" else None,
                "notes": f"{week_label} schedule",
            })

        # 3. Extract Flipped Lectures below timetable on this page
        if flipped_y < 900:
            fl_clip = fitz.Rect(10, flipped_y, 840, 590)
            fl_text = page.get_text("text", clip=fl_clip)
            # Clean out header line
            for raw_l in fl_text.splitlines():
                line = raw_l.strip(" -•\t")
                if not line or line.lower().startswith("flipped lecture"):
                    continue
                # May have two columns on same line separated by '-' or subject prefix
                segs = re.split(r"(?=\b(?:Anatomy|Physiology|Histology|Biochemistry|Pharmacology|Pathology|Embryology|Microbiology)\s*[:;])", line)
                for seg in segs:
                    seg_clean = seg.strip(" -•\t")
                    if len(seg_clean) > 8 and ":" in seg_clean.replace(";", ":"):
                        entries.append({
                            "week_label": week_label,
                            "session_date": day_bands[-1]["session_date"] if day_bands else None,
                            "day_of_week": "Flipped",
                            "start_time": "Self-Study",
                            "end_time": "",
                            "course": seg_clean.replace(";", ":"),
                            "session_type": "flipped",
                            "location": "Online / Recorded",
                            "instructor": "",
                            "group_section": "All",
                            "target_groups": "all",
                            "group_rooms": {},
                            "exam_date": None,
                            "notes": f"{week_label} Flipped Lecture",
                        })

    return entries


def normalize_subject_name(raw: str) -> str:
    s = raw.strip().lower()
    if "anat" in s:
        return "Anatomy"
    if "embryo" in s:
        return "Embryology"
    if "physio" in s:
        return "Physiology"
    if "histo" in s:
        return "Histology"
    if "biochem" in s:
        return "Biochemistry"
    if "micro" in s:
        return "Microbiology"
    if "path" in s:
        return "Pathology"
    if "pharm" in s:
        return "Pharmacology"
    return raw.strip() or "General"


def extract_playlists(md_path: str):
    txt = open(md_path, encoding="utf-8", errors="ignore").read()
    # Find all section headers & playlist URLs in order
    url_matches = list(re.finditer(r"https://www\.youtube\.com/playlist\?list=([A-Za-z0-9_-]+)", txt))
    header_matches = list(re.finditer(r"([A-Za-z][A-Za-z ()]+):(?:\(\s*|\s*\()(?:https://)", txt))
    playlists = []

    for idx, m in enumerate(url_matches):
        url = m.group(0)
        start = m.end()
        end = url_matches[idx + 1].start() if idx + 1 < len(url_matches) else len(txt)
        chunk = txt[start:end]

        # Find nearest preceding subject header
        raw_hdr = "General"
        for hm in header_matches:
            if hm.start() < m.start():
                cand = hm.group(1).strip()
                if "forgot" not in cand.lower():
                    raw_hdr = cand
        subj = normalize_subject_name(raw_hdr)

        # Parse videos from lines: look for timestamp \d+:\d+(?::\d+)? followed by title & optional channel
        lines = [ln.strip() for ln in chunk.splitlines() if ln.strip() and ln.strip() not in ("(", ")", "))", ":(")]
        videos = []
        instructors = []
        i = 0
        while i < len(lines):
            ln = lines[i]
            if re.match(r"^\d+:\d+(?::\d+)?$", ln):
                dur = ln
                title = lines[i + 1] if i + 1 < len(lines) else ""
                # Filter out playlist wrapper text
                title = title.lstrip("):(").strip()
                nxt = lines[i + 2] if i + 2 < len(lines) else ""
                if nxt and not re.match(r"^(\d+[\d.,]*[kKmM]?|\d+\s+(yr|mo|wk|day|hr)s?\s+ago|\d+:\d+)", nxt, re.I):
                    instructors.append(nxt.rstrip("):(").strip())
                if title and len(title) > 2:
                    videos.append({"title": title, "duration": dur})
                i += 2
                continue
            i += 1

        # Infer dominant instructor or doctor keyword from titles
        inst = ""
        joined_titles = " ".join(v["title"] for v in videos)
        for cand_doc in [
            "Dr. Ahmed Farid",
            "DRs IRAQI ASU",
            "Dr.Nagi",
            "Dr. Nagi",
            "Dr. Abdelrahman Khalifa",
            "Doctor Passant",
            "Dr. Sameh Ghazy",
            "Dr. Abdel-Motaal",
            "Dr. Amr",
            "Dr. Adel Bondok",
            "Dr. Hanady Alkott",
            "د أحمد عصام",
            "أطباء 2021",
        ]:
            if cand_doc.lower() in joined_titles.lower() or any(cand_doc.lower() in x.lower() for x in instructors):
                inst = cand_doc
                break
        if not inst and instructors:
            # Most frequent non-empty instructor line
            inst = max(set(instructors), key=instructors.count)

        # Refine subject from titles if Embryology or Pharma etc.
        if subj == "Anatomy" and "embryology" in joined_titles.lower() and "anatomy" not in joined_titles.lower():
            subj = "Embryology"
        elif "micro" in joined_titles.lower() and subj not in ("Microbiology",):
            subj = "Microbiology"
        elif "biochem" in joined_titles.lower():
            subj = "Biochemistry"

        title = f"{subj} Playlist{f' — {inst}' if inst else f' #{idx+1}'}"
        playlists.append({
            "subject": subj,
            "title": title,
            "instructor": inst,
            "url": url,
            "videos": videos,
        })

    return playlists


def infer_subject_and_type(file_name: str):
    low = file_name.lower()
    if any(k in low for k in ["brs ", "costanzo", "guyton"]):
        return "Physiology", "textbook"
    if low.endswith(".pptx") and "histo" in low:
        return "Histology", "practical"
    if low.endswith(".html"):
        return "Study Guide", "guide"
    if "cbl" in low:
        return "Clinical", "practical"
    if "development of cvs" in low:
        return "Embryology", "lecture"
    if any(k in low for k in ["histology", "histological"]):
        return "Histology", "lecture"
    if any(k in low for k in ["fatty acid", "cholesterol", "lipoprotein", "cardiac fuels"]):
        return "Biochemistry", "lecture"
    if any(k in low for k in ["diuretic", "antiarrhythmic", "drug therapy"]):
        return "Pharmacology", "lecture"
    if any(k in low for k in ["atherosclerosis", "aneurysm", "vasculitis", "thrombosis", "ishd", "myocardial_pathology", "heart failure", "pathology", "tumor", "infective endocarditis", "rheumatic fever"]):
        if "for second year" in low or "heart failure 1" in low or "heart failure 2" in low or "heart failure 3" in low:
            if "heart failure 1" in low or "heart failure 2" in low or "heart failure 3" in low:
                return "Pharmacology", "lecture"
            return "Pathology", "lecture"
        if "rheumatic fever" in low or "infective endocarditis" in low:
            return "Microbiology & Pathology", "lecture"
        return "Pathology", "lecture"
    if any(k in low for k in ["arteries", "veins", "vessels of the trunk", "fetal circulation", "external features", "internal heart", "blood supply of the heart"]):
        return "Anatomy", "lecture"
    return "Physiology", "lecture"


def extract_documents(folder: str):
    skip = {
        "NASU_CVS_Finalized (1).pdf",
        "Playlists.md",
        "8- Cardiac cycle (Systole and Diastole)-1.pdf",
        "Guyton and Hall Textbook of Medical Physiology 14th Ed.pdf",
        "Guyton and Hall Textbook of Medical Physiology 14th Ed_compressed.pdf",
    }
    textbook_ranges = {
        "BRS Physiology, Sixth Edition.pdf": (78, 126),
        "Costanzo Physiology 6th Edition.pdf": (128, 199),
        "Guyton and Hall Textbook of Medical Physiology 14th Ed_compressed (1).pdf": (109, 290),
    }

    docs = []
    for fname in sorted(os.listdir(folder)):
        if fname in skip:
            continue
        fpath = os.path.join(folder, fname)
        if not os.path.isfile(fpath):
            continue

        subj, rtype = infer_subject_and_type(fname)
        ext = os.path.splitext(fname)[1].lower()
        text = ""
        title = os.path.splitext(fname)[0].replace("_", " ").strip()
        instructor = ""
        m_doc = re.search(r"\((Dr\.[^)]+)\)", fname, re.I)
        if m_doc:
            instructor = m_doc.group(1).strip()

        lec_no = ""
        m_no = re.match(r"^(\d+)\s*[-.]", fname)
        if m_no:
            lec_no = f"Lec {m_no.group(1)}"

        if ext == ".pdf":
            pdf = fitz.open(fpath)
            if fname in textbook_ranges:
                p_start, p_end = textbook_ranges[fname]
                parts = []
                total = 0
                for p in range(max(0, p_start - 1), min(len(pdf), p_end)):
                    t = pdf[p].get_text("text").strip()
                    if t:
                        parts.append(f"[p.{p+1}] {t}")
                        total += len(t)
                        if total >= 250_000:
                            break
                text = "\n\n".join(parts)[:250_000]
            else:
                parts = []
                total = 0
                for p in range(len(pdf)):
                    t = pdf[p].get_text("text").strip()
                    if t:
                        parts.append(t)
                        total += len(t)
                        if total >= 120_000:
                            break
                text = "\n\n".join(parts)[:120_000]
                if fname.lower().startswith(("heart failure 1", "heart failure 2", "heart failure 3")):
                    if "sally" in text.lower() or "drug" in text.lower():
                        subj = "Pharmacology"
                    elif "pathology" in text.lower():
                        subj = "Pathology"
        elif ext == ".pptx":
            with zipfile.ZipFile(fpath) as z:
                slides = sorted(
                    [n for n in z.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)],
                    key=lambda s: int(re.search(r"(\d+)", s).group(1)),
                )
                parts = []
                for idx, s in enumerate(slides, 1):
                    root = ET.fromstring(z.read(s))
                    stext = " ".join(t.text for t in root.iter() if t.tag.endswith("}t") and t.text).strip()
                    if stext:
                        parts.append(f"[Slide {idx}] {stext}")
                text = "\n\n".join(parts)[:120_000]
        elif ext in (".html", ".htm"):
            raw = open(fpath, encoding="utf-8", errors="ignore").read()
            raw = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<[^>]+>", " ", raw)
            text = re.sub(r"\s+", " ", html.unescape(raw)).strip()[:120_000]
        else:
            continue

        docs.append({
            "subject": subj,
            "resource_type": rtype,
            "lecture_no": lec_no,
            "title": title,
            "instructor": instructor,
            "file_name": fname,
            "file_path": fpath,
            "text": text or title,
        })

    return docs


def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "tmp", "cvs_ingest.json")
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    schedule = extract_schedule(os.path.join(CVS_DIR, "NASU_CVS_Finalized (1).pdf"))
    playlists = extract_playlists(os.path.join(CVS_DIR, "Playlists.md"))
    documents = extract_documents(CVS_DIR)
    payload = {
        "schedule": schedule,
        "playlists": playlists,
        "documents": documents,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(json.dumps({
        "out_path": os.path.abspath(out_path),
        "schedule_count": len(schedule),
        "playlist_count": len(playlists),
        "document_count": len(documents),
        "textbook_count": sum(1 for d in documents if d["resource_type"] == "textbook"),
    }))


if __name__ == "__main__":
    main()
