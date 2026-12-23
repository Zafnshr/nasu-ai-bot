import json
import os
import re
import subprocess
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
import fitz

CATALOG_DOCX = r"C:\Users\abdal\.gemini\antigravity\brain\162101be-a412-434d-8c82-ad9d9d90fcbc\.user_uploaded\media_1796314055793_bd494e45.docx"
MAPPING_DOCX = r"C:\Users\abdal\.gemini\antigravity\brain\162101be-a412-434d-8c82-ad9d9d90fcbc\.user_uploaded\media_1796314055792_a375a421.docx"
BUNDLE_JSON = r"c:\Users\abdal\Downloads\NASU AI\worker\scripts\data\rs_seed_bundle.json"
MISSING_PDF = r"c:\Users\abdal\Downloads\NASU AI\RS_Missing_YouTube_Videos_Prompt.pdf"

NS = {
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

CHANNEL_EXPANSIONS = [
    (r"(?:Dr\.?\s*)?\bOmar\s+Al-Mokhtar\b|\bAl-Mokhtar\b", "Dr. Omar Al-Mokhtar"),
    (r"(?:Dr\.?\s*)?\bHosam\s+Mokhtar\b", "Dr. Hosam Mokhtar"),
    (r"(?:Dr\.?\s*)?\bAhmed\s+Farid\b|\bFarid\b", "Dr. Ahmed Farid"),
    (r"(?:Dr\.?\s*)?\bAyman\s+Khanfour\b|\bKhanfour\b", "Dr. Ayman Khanfour"),
    (r"(?:Dr\.?\s*)?\bIman\s+Nabil\b", "Dr. Iman Nabil"),
    (r"(?:Prof\.?\s*)?(?:Dr\.?\s*)?(?:Khaled\s+)?Elmosalamy\b", "Prof. Dr. Khaled Elmosalamy"),
    (r"(?:Dr\.?\s*)?(?:Mohamed\s+)?Fayez\b", "Dr. Mohamed Fayez"),
    (r"(?:Dr\.?\s*)?\bHanady\s+Alkott\b", "Dr. Hanady Alkott"),
    (r"(?:Dr\.?\s*)?\bSameh\s+Ghazy\b", "Dr. Sameh Ghazy"),
    (r"(?:Dr\.?\s*)?(?:Ahmed\s+)?El-Nemr\b", "Dr. Ahmed El-Nemr"),
    (r"(?:Dr\.?\s*)?(?:Ahmed\s+)?Nour\s+El-Din(?:\s+Hassan)?\b", "Dr. Ahmed Nour El-Din Hassan"),
    (r"(?:Dr\.?\s*)?\bNoha\s+Madbouly(?:\s+Taha)?\b", "Dr. Noha Madbouly Taha"),
    (r"(?:Dr\.?\s*)?\bNagi\s+(?:Iskandar\s+)?Official\b", "Dr. Nagi Iskandar (Official)"),
    (r"(?:Dr\.?\s*)?\bNagi\s+Iskandar\b|\b(?:Dr\.?\s*)?Nagi\b", "Dr. Nagi Iskandar"),
    (r"(?:Dr\.?\s*)?\bPassant\b", "Dr. Passant"),
    (r"(?:Prof\.?\s*)?(?:Dr\.?\s*)?\bAhmed\s+M\.?\s+Kamal\b", "Prof. Dr. Ahmed M. Kamal"),
    (r"\bDRs\s+IRAQI(?:\s+ASU)?\b", "DRs IRAQI ASU"),
]


def expand_channel_names(text: str) -> str:
    out = text or ""
    for pat, repl in CHANNEL_EXPANSIONS:
        out = re.sub(pat, repl, out)
    out = re.sub(r"\b(?:Prof\.\s*)?(?:Dr\.\s+){2,}", "Dr. ", out)
    out = re.sub(r"\bDRs IRAQI ASU(?:\s+ASU)+\b", "DRs IRAQI ASU", out)
    return re.sub(r"\s+", " ", out).strip()


def clean_video_display_title(raw_title: str) -> str:
    # Strip emoji / non-text pictographs & excessive spacing while keeping Arabic/English letters
    s = unicodedata.normalize("NFKC", raw_title or "")
    s = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def norm_text(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower()
    s = s.replace("kerbs", "krebs").replace("urti", "upper respiratory tract infection")
    s = s.replace("odc", "oxygen dissociation curve").replace("wob", "work of breathing")
    s = s.replace("loeffler's", "loefflers").replace("loeffler", "loefflers")
    s = s.replace("tx", "treatment")
    s = re.sub(r"\btb\b", "tuberculosis", s)
    s = re.sub(r"\bcopd\b", "chronic obstructive pulmonary disease", s)
    s = re.sub(r"\bo2\b", "oxygen", s)
    s = re.sub(r"\bco2\b", "carbon dioxide", s)
    s = re.sub(r"\bcxr\b", "chest x ray", s)
    s = re.sub(r"[^a-z0-9.\u0600-\u06ff]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def tokens(s: str) -> set[str]:
    stop = {
        "the", "and", "for", "with", "of", "in", "to", "a", "an", "dr", "prof",
        "system", "respiratory", "part", "pt", "vid", "vids", "video", "lecture",
        "lec", "main", "alt", "asu", "nasu", "official", "channel", "module",
        "arabic", "iskandar", "iraqi", "khanfour", "farid", "fayez", "iman",
        "nabil", "sameh", "ghazy", "passant", "nemr", "hanady", "alkott",
        "elmosalamy", "noha", "madbouly", "taha", "hosam", "mokhtar", "omar",
        "nour", "kamal", "ahmad", "ahmed", "mohamed", "ayman", "khaled", "only",
        "same", "complete", "mirror", "new",
    }
    return {t.strip(".") for t in norm_text(s).split() if len(t.strip(".")) >= 2 and t.strip(".") not in stop}


def dur_to_seconds(d: str) -> int | None:
    if not d:
        return None
    d = d.strip()
    m_hm = re.match(r"^(\d+):(\d{2})h$", d, re.I)
    if m_hm:
        return int(m_hm.group(1)) * 3600 + int(m_hm.group(2)) * 60
    m_min = re.match(r"^(\d+)m$", d, re.I)
    if m_min:
        return int(m_min.group(1)) * 60
    parts = [int(x) for x in re.findall(r"\d+", d)]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return None


def fmt_duration(secs) -> str:
    if isinstance(secs, str):
        return secs.strip()
    if not secs or not isinstance(secs, (int, float)):
        return ""
    total = int(secs)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def load_docx_elements(path):
    with zipfile.ZipFile(path) as z:
        rels = {}
        rroot = ET.fromstring(z.read("word/_rels/document.xml.rels"))
        for el in rroot:
            if el.attrib.get("TargetMode") == "External":
                rels[el.attrib.get("Id")] = el.attrib.get("Target")
        root = ET.fromstring(z.read("word/document.xml"))
        return root.find("./w:body", NS), rels


def para_text_and_links(p, rels):
    txt = []
    links = []
    for ch in p:
        tag = ch.tag.split("}")[-1]
        if tag == "hyperlink":
            rid = ch.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
            ht = "".join(t.text or "" for t in ch.findall(".//w:t", NS))
            txt.append(ht)
            if rid in rels:
                links.append((ht.strip(), rels[rid]))
        else:
            txt.append("".join(t.text or "" for t in ch.findall(".//w:t", NS)))
    return "".join(txt).strip(), links


def detect_channel_name(seg: str, subject: str = "") -> str:
    low = seg.lower()
    if "khanfour" in low:
        return "Dr. Ayman Khanfour"
    if "farid" in low:
        return "Dr. Ahmed Farid"
    if "iraqi" in low:
        return "DRs IRAQI ASU"
    if "iman" in low:
        return "Dr. Iman Nabil"
    if "elmosalamy" in low:
        return "Prof. Dr. Khaled Elmosalamy"
    if "kamal" in low:
        return "Prof. Dr. Ahmed M. Kamal"
    if "nagi" in low:
        return "Dr. Nagi Iskandar"
    if "fayez" in low:
        return "Dr. Mohamed Fayez"
    if "al-mokhtar" in low or ("mokhtar" in low and subject.lower() == "physiology"):
        return "Dr. Omar Al-Mokhtar"
    if "hosam" in low or ("mokhtar" in low and subject.lower() == "radiology"):
        return "Dr. Hosam Mokhtar"
    if "internal medicine" in low:
        return "Internal Medicine"
    if "hanady" in low or "alkott" in low:
        return "Dr. Hanady Alkott"
    if "fly to micro" in low:
        return "Fly to Micro World"
    if "smsa" in low:
        return "SMSA Sohag"
    if "ghazy" in low:
        return "Dr. Sameh Ghazy"
    if "passant" in low:
        return "Dr. Passant"
    if "nemr" in low:
        return "Dr. Ahmed El-Nemr"
    if "madbouly" in low or "taha" in low:
        return "Dr. Noha Madbouly Taha"
    if "nour el-din" in low:
        return "Dr. Ahmed Nour El-Din Hassan"
    if "clinical pharma" in low:
        return "Clinical Pharmacology Lectures"
    return expand_channel_names(seg.split(":")[0].strip()) if ":" in seg else subject


def extract_timestamp(text: str) -> str:
    m = re.search(r"\[(\d{1,2}:\d{2}(?::\d{2})?\s*[–-]\s*\d{1,2}:\d{2}(?::\d{2})?|starts?\s*\d{1,2}:\d{2}[^\]]*|start[^\]]*|end[^\]]*)\]", text, re.I)
    if m:
        return m.group(1).strip()
    m2 = re.search(r"@\s*(\d{1,2}:\d{2}(?::\d{2})?)", text)
    return m2.group(1).strip() if m2 else ""


def extract_duration_paren(text: str) -> str:
    # Prefer longest timestamp HH:MM:SS or MM:SS inside parens, avoid [1:08h] sum totals
    matches = re.findall(r"\((\d{1,2}:\d{2}(?::\d{2})?|\d+m|\d+:\d+h)(?:\s*[—–-][^)]*)?\)", text)
    return matches[0] if matches else ""


def clean_video_segment_query(seg: str) -> str:
    # Strip speaker prefix BEFORE stripping parens/brackets, avoiding H:MM:SS timestamps!
    s = re.sub(r"^([A-Za-z][A-Za-z.\s()'\-]{1,42}):\s+", "", seg.strip())
    s = re.sub(r"\[.*?\]", " ", s)
    s = re.sub(r"\(.*?\)", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def split_doctor_parts(cell_text: str, subject: str):
    """Split cell on | or OR into per-doctor chunks, then split multi-part + segments while keeping doctor + base topic."""
    if not cell_text or cell_text.strip().startswith(("None ", "EXCLUSIVE", "Pair with", "Covers ")):
        return []
    if "PARTIAL GAP" in cell_text:
        return []

    doctor_chunks = re.split(r"\s*\|\s*|\s+OR\s+", cell_text)
    out = []
    for chunk in doctor_chunks:
        chunk = chunk.strip()
        if not chunk or len(chunk) < 5:
            continue
        if "ASU Anki Deck" in chunk and "+" not in chunk:
            continue

        # Identify speaker/channel prefix for the whole chunk (only before non-time colon)
        channel = detect_channel_name(chunk, subject)
        m_spk = re.match(r"^([A-Za-z][A-Za-z.\s()'\-]{1,42}):\s+(.+)$", chunk)
        raw_body = m_spk.group(2).strip() if m_spk else chunk

        # Split parts inside this doctor chunk on " + "
        subparts = [sp.strip() for sp in re.split(r"\s+\+\s+", raw_body) if sp.strip()]
        base_topic = ""
        for idx, sp in enumerate(subparts):
            if re.match(r"^(Uni PDF|check |ASU Anki|Match clips)", sp, re.I):
                continue
            sp_no_meta = re.sub(r"\[.*?\]|\(.*?\)", "", sp).strip()
            # Carry base topic to bare "Pt 2 (28:00)" or "Q&A Respiratory" if short
            if idx == 0:
                base_topic = re.sub(r"\b(?:Pt|Part)\s*\d+.*$", "", sp_no_meta, flags=re.I).strip()
            elif re.match(r"^(?:Pt|Part)\s*\d+", sp_no_meta, re.I) and base_topic:
                sp = f"{base_topic} {sp}"
            # Keep parenthetical duration per subpart
            out.append((channel, f"{channel}: {sp}"))
    return out


def match_video(channel: str, segment_text: str, subject: str, direct_links: list, playlists_with_vids: list):
    has_chapter_bracket = bool(extract_timestamp(segment_text))
    exp_dur_str = extract_duration_paren(segment_text)
    exp_secs = None if has_chapter_bracket else dur_to_seconds(exp_dur_str)

    seg_norm = norm_text(segment_text)
    q_clean = clean_video_segment_query(segment_text)
    q_toks = tokens(q_clean)

    # 1. Direct links in docx cell
    for l_txt, l_url in direct_links:
        l_toks = tokens(l_txt)
        if l_url and "watch?v=" in l_url and (l_toks & q_toks or len(direct_links) == 1):
            return l_url, "", 0, clean_video_display_title(l_txt), exp_dur_str

    # 2. Candidate playlists for this channel
    ch_low = channel.lower()
    if "nagi" in ch_low:
        cand_pls = [p for p in playlists_with_vids if "nagi" in p["title"].lower() or "nagi" in p["instructor"].lower()]
        # If Official vs Ali Gamal hint:
        if "ali gamal" in seg_norm or re.search(r"\bl\s*(?:51|72|79|84|85|88|94|98|102|105)\b", seg_norm):
            ali = [p for p in cand_pls if "ali gamal" in p["title"].lower()]
            off = [p for p in cand_pls if "ali gamal" not in p["title"].lower()]
            cand_pls = ali + off
        else:
            off = [p for p in cand_pls if "ali gamal" not in p["title"].lower()]
            ali = [p for p in cand_pls if "ali gamal" in p["title"].lower()]
            cand_pls = off + ali
    else:
        cand_pls = [
            p for p in playlists_with_vids
            if ch_low in p["instructor"].lower() or ch_low in p["title"].lower()
        ]
        # Restrict by subject unless cross-module (Khanfour Vid 10 Embryo or CVS Mediastinum)
        same_subj = [p for p in cand_pls if p["subject"].lower() == subject.lower()]
        if same_subj:
            cand_pls = same_subj

    if not cand_pls:
        cand_pls = [p for p in playlists_with_vids if p["subject"].lower() == subject.lower()]

    # Detect explicit lecture / vid / part numbers in query
    m_dot = re.search(r"\bl\s*(\d+\.\d+)\b", seg_norm)
    dot_num = m_dot.group(1) if m_dot else None
    m_lec_num = re.search(r"\b(?:vid|video|lecture|l)\s*0*(\d+)\b", seg_norm)
    lec_num = m_lec_num.group(1) if (m_lec_num and not dot_num) else None
    m_part = re.search(r"\b(?:part|pt)\s*0*(\d+)\b", seg_norm)
    part_num = m_part.group(1) if m_part else None

    best_vid = None
    best_pl = cand_pls[0] if cand_pls else None
    best_score = -999.0

    for pl_idx, pl in enumerate(cand_pls):
        for v_idx, vid in enumerate(pl.get("videos") or []):
            v_title_raw = vid["title"]
            v_norm = norm_text(v_title_raw)
            v_toks = tokens(v_title_raw)
            v_secs = dur_to_seconds(vid.get("duration") or "")

            overlap = len(q_toks & v_toks) if (q_toks and v_toks) else 0
            score = (overlap / max(1, min(len(q_toks) or 1, len(v_toks) or 1))) * 2.0

            # Preference slightly toward first preferred playlist
            if pl_idx == 0:
                score += 0.25

            # Strict duration fingerprinting
            if exp_secs and v_secs:
                diff = abs(exp_secs - v_secs)
                if diff <= 15:
                    score += 3.0
                elif diff <= 70 and exp_dur_str.endswith(("m", "h")):
                    # Word wrote rounded "(1:38h)" or "(22m)"
                    score += 2.2
                elif diff > 120:
                    score -= 2.5

            # Strict dotted lecture number (1.1 vs 1.2)
            if dot_num:
                if f"lecture {dot_num}" in v_norm or re.search(rf"\b{re.escape(dot_num)}\b", v_norm):
                    score += 3.5
                else:
                    score -= 3.0

            # Strict Vid / Lecture number
            if lec_num:
                if re.search(rf"\b(?:lecture|respiratory system|system|vid)\s*0*{re.escape(lec_num)}\b", v_norm) or re.match(rf"^0*{re.escape(lec_num)}\.", v_norm):
                    score += 2.5
                elif len(pl.get("videos") or []) <= 20 and (v_idx + 1) == int(lec_num):
                    score += 1.4

            # Strict part number check (part 1 vs part 2 vs part 3 vs part 1 & 2)
            if part_num:
                has_exact_part = bool(re.search(rf"\b(?:part|pt)\s*0*{re.escape(part_num)}\b", v_norm))
                has_any_part = re.search(r"\b(?:part|pt)\s*0*(\d+)\b", v_norm)
                if has_exact_part:
                    score += 2.2
                elif has_any_part and has_any_part.group(1) != part_num:
                    score -= 2.5

            # Exact substring match
            q_norm = norm_text(q_clean)
            if len(q_norm) >= 6 and q_norm in v_norm:
                score += 2.0

            if score > best_score:
                best_score = score
                best_vid = vid
                best_pl = pl

    if best_vid and best_score >= 1.2:
        clean_t = clean_video_display_title(best_vid["title"])
        return best_vid["url"], best_pl["title"], 0, clean_t, best_vid.get("duration") or exp_dur_str

    if best_pl:
        return best_pl["url"], best_pl["title"], 1, clean_video_display_title(q_clean or best_pl["title"]), exp_dur_str
    return "", "", 1, "", ""


def build_missing_pdf(fallbacks):
    if not fallbacks:
        if os.path.exists(MISSING_PDF):
            os.remove(MISSING_PDF)
        print("0 fallbacks remain — no Missing PDF needed!")
        return
    doc = fitz.open()
    page = doc.new_page()
    y = 45

    def write_line(text, size=10, bold=False, color=(0, 0, 0), link=None):
        nonlocal page, y
        if y > 780:
            page = doc.new_page()
            y = 45
        font = "helv" if not bold else "hebo"
        page.insert_textbox(fitz.Rect(40, y, 555, y + size * 3.5), text, fontsize=size, fontname=font, color=color)
        lines_used = max(1, (len(text) // 85) + 1)
        if link:
            page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(40, y, 555, y + size * 1.4), "uri": link})
        y += lines_used * (size + 4) + 2

    write_line("NASU AI — Remaining Unmatched Lecture Video Links (Prompt + List)", size=14, bold=True)
    write_line("Copy this prompt into an AI with web/YouTube search to resolve any unmatched items:", size=10)
    y += 6
    prompt = (
        "PROMPT FOR AI:\n"
        "For each item below, find the exact YouTube video link (https://www.youtube.com/watch?v=...) "
        "matching the Doctor/Channel Name, Lecture Topic, and Parent Playlist URL. "
        'Return JSON: [{"lecture_title": "...", "channel_name": "...", "video_title": "...", "video_url": "https://www.youtube.com/watch?v=..."}].\n'
    )
    write_line(prompt, size=9.5, color=(0.1, 0.25, 0.55))
    y += 8
    write_line(f"Unmatched Video Items ({len(fallbacks)}):", size=12, bold=True)
    for i, item in enumerate(fallbacks, 1):
        write_line(f"{i}. [{item['subject']}] {item['lecture_title']} — {item['channel_name']}", size=10, bold=True)
        write_line(f"   Topic/Label: {item['video_title']} | Playlist: {item['playlist_title']}", size=9)
        write_line(f"   Playlist URL: {item['video_url']}", size=9, color=(0, 0.3, 0.8), link=item["video_url"])
        y += 3
    doc.save(MISSING_PDF)
    print(f"Generated missing links PDF: {MISSING_PDF} ({len(fallbacks)} items)")


def main():
    # Reuse already-fetched playlists + video lists from rs_seed_bundle.json (instant & exact)
    existing = json.load(open(BUNDLE_JSON, encoding="utf-8"))
    playlists = existing["playlists"]
    for p in playlists:
        p["instructor"] = expand_channel_names(p["instructor"])
        p["title"] = expand_channel_names(p["title"])

    body, rels = load_docx_elements(MAPPING_DOCX)
    cur_week = ""
    lecture_videos = []

    def add_lecture(subject, week_lbl, lec_title, main_txt, alt_txt, all_links):
        kws = " ".join(sorted(tokens(lec_title)))
        entries = []
        for ch, seg in split_doctor_parts(main_txt, subject):
            entries.append((ch, seg, "MAIN"))
        for ch, seg in split_doctor_parts(alt_txt, subject):
            entries.append((ch, seg, "ALT"))

        seen_v_urls = set()
        for ch, seg, tier in entries:
            url, pl_title, is_fb, matched_vtitle, real_dur = match_video(ch, seg, subject, all_links, playlists)
            if not url:
                continue
            ts = extract_timestamp(seg)
            dedup_key = f"{lec_title}::{ch}::{url}::{ts}"
            if dedup_key in seen_v_urls:
                continue
            seen_v_urls.add(dedup_key)
            lecture_videos.append({
                "module_code": "RS",
                "subject": subject,
                "week_label": week_lbl,
                "lecture_title": lec_title,
                "match_keywords": kws,
                "channel_name": ch,
                "tier": tier,
                "video_title": matched_vtitle or clean_video_display_title(seg),
                "video_url": url,
                "duration": real_dur,
                "timestamp_hint": ts,
                "playlist_title": expand_channel_names(pl_title),
                "is_playlist_fallback": is_fb,
            })

    for ch in body:
        tag = ch.tag.split("}")[-1]
        if tag == "p":
            txt, _ = para_text_and_links(ch, rels)
            m_wk = re.match(r"^(WEEK\s*\d+)", txt, re.I)
            if m_wk:
                cur_week = m_wk.group(1).title()
        elif tag == "tbl":
            trs = ch.findall("./w:tr", NS)
            if not trs:
                continue
            hdr = ["".join(t.text or "" for t in tc.findall(".//w:t", NS)).strip() for tc in trs[0].findall("./w:tc", NS)]
            if len(hdr) >= 5 and "Verbatim" in hdr[2]:
                for tr in trs[1:]:
                    cells = []
                    for tc in tr.findall("./w:tc", NS):
                        ptxts = []
                        links = []
                        for p in tc.findall(".//w:p", NS):
                            pt, plinks = para_text_and_links(p, rels)
                            if pt:
                                ptxts.append(pt)
                            links.extend(plinks)
                        cells.append((" / ".join(ptxts), links))
                    add_lecture(cells[1][0].strip(), cur_week, cells[2][0].strip(), cells[3][0], cells[4][0], cells[3][1] + cells[4][1])

    # Explicit entries for Drive-only Flipped / Checklist PDFs (verified titles & durations)
    extra_drive_topics = [
        (
            "Anatomy",
            "Week 11",
            "Thoracic wall Part 1",
            "Dr. Ayman Khanfour: 02. Intercostal spaces (39:42) | Dr. Ahmed Farid: Bones and Muscles of the Thoracic Wall (31:05) + Intercostal Nerves and Vessels (26:27)",
            "DRs IRAQI ASU: Thoracic Wall part 1 (51:41)",
        ),
        (
            "Physiology",
            "Week 11",
            "Work of Breathing",
            "DRs IRAQI ASU: Lung Elasticity, Surfactant & Work Of Breathing (1:22:06) | Dr. Nagi Iskandar: Lecture 84 - Respiration (4) - Work of breathing (2:04:46)",
            "Dr. Mohamed Fayez: Compliance, Surfactant and Work of breathing (54:01)",
        ),
        (
            "Physiology",
            "Week 11",
            "Diffusion of Gases across Alveolocapillary Membrane",
            "DRs IRAQI ASU: Gas exchange and diffusion capacity (29:43)",
            "Dr. Nagi Iskandar: Lecture 79 - Respiration (3) (1:46:51) | Dr. Mohamed Fayez: Gas Transport and Oxygen Transport (1:10:42)",
        ),
        (
            "Anatomy",
            "Week 11",
            "Practical checklist (Nose Paranasal sinuses)",
            "Dr. Ayman Khanfour: 03. Nose, paranasal sinuses, and sphenopalatine ganglion (43:59) | Dr. Ahmed Farid: Anatomy of the Nose (33:52) + Anatomy of the Paranasal sinuses (20:26)",
            "DRs IRAQI ASU: Paranasal sinuses (19:02)",
        ),
        (
            "Anatomy",
            "Week 11",
            "Practical checklist (Pharynx)",
            "Dr. Ahmed Farid: Anatomy of the Pharynx (47:21)",
            "",
        ),
        (
            "Biochemistry",
            "Week 12",
            "NASU PDH complex",
            "DRs IRAQI ASU: Krebs cycle & lung ds (50:57)",
            "",
        ),
    ]
    for subj, wk, title, main_t, alt_t in extra_drive_topics:
        add_lecture(subj, wk, title, main_t, alt_t, [])

    # Special Noha Madbouly Taha multi-clip expansion for Parasites of the Lung - 2
    noha_pl = next((p for p in playlists if "madbouly" in p["title"].lower()), None)
    if noha_pl and noha_pl.get("videos"):
        # Replace fallback with her 7 individual clips in a single smart folder!
        lecture_videos = [
            lv for lv in lecture_videos
            if not (lv["lecture_title"] == "Parasites of the Lung - 2" and lv["channel_name"] == "Dr. Noha Madbouly Taha")
        ]
        for v in noha_pl["videos"]:
            lecture_videos.append({
                "module_code": "RS",
                "subject": "Parasitology",
                "week_label": "Week 15",
                "lecture_title": "Parasites of the Lung - 2",
                "match_keywords": "parasites lung",
                "channel_name": "Dr. Noha Madbouly Taha",
                "tier": "MAIN",
                "video_title": clean_video_display_title(v["title"]),
                "video_url": v["url"],
                "duration": v["duration"],
                "timestamp_hint": "",
                "playlist_title": noha_pl["title"],
                "is_playlist_fallback": 0,
            })

    exact_cnt = sum(1 for v in lecture_videos if v["is_playlist_fallback"] == 0)
    fallbacks = [v for v in lecture_videos if v["is_playlist_fallback"] == 1]
    print(f"Resolved {len(lecture_videos)} lecture-video links: {exact_cnt} exact videos, {len(fallbacks)} playlist fallbacks.")
    for fb in fallbacks:
        print(f"  FALLBACK: [{fb['subject']}] {fb['lecture_title']} -> {fb['channel_name']} | {fb['video_title']}")

    # Quick audit of Week 11 Physiology lectures
    print("\n=== PHYSIOLOGY LECTURE 1 AUDIT ===")
    for lv in lecture_videos:
        if "Respiratory & Non - respiratory Functions" in lv["lecture_title"] or "Mechanics of Breathing" in lv["lecture_title"]:
            print(f"  [{lv['tier']}] {lv['lecture_title'][:34]} | {lv['channel_name']} | {lv['video_title']} ({lv['duration']}) -> {lv['video_url']}")

    build_missing_pdf(fallbacks)

    with open(BUNDLE_JSON, "w", encoding="utf-8") as f:
        json.dump({"playlists": playlists, "lecture_videos": lecture_videos}, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
