// Midterm CSV serialize/parse helpers.
// Format matches the teacher's standard midterm sheet:
//   # academic_year,YYYY/YYYY
//   # term,...
//   # exam_category,...
//   # class,...
//   # subject,...
//   <blank>
//   NO.,STUDENT_ID,STUDENT_NAME,SEC. A (40),SEC. B (60),TOTAL A+B (100),GRADE,REMARKS

export type MidtermRow = {
  studentId: string;
  studentName: string;
  sectionA: number | null;
  sectionB: number | null;
};

export type MidtermMeta = {
  academicYear?: string;
  term?: string;
  examCategory?: string;
  className?: string;
  subject?: string;
};

const escapeCell = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export function gradeFor(total: number | null): { grade: string; remarks: string } {
  if (total === null) return { grade: "", remarks: "" };
  if (total >= 80) return { grade: "A", remarks: "Excellent" };
  if (total >= 70) return { grade: "B", remarks: "Very Good" };
  if (total >= 60) return { grade: "C", remarks: "Good" };
  if (total >= 50) return { grade: "D", remarks: "Credit" };
  if (total >= 40) return { grade: "E", remarks: "Pass" };
  return { grade: "F", remarks: "Fail" };
}

export function serializeMidtermCsv(meta: MidtermMeta, rows: MidtermRow[]): string {
  const lines: string[] = [];
  lines.push(`"# academic_year",${escapeCell(meta.academicYear ?? "")}`);
  lines.push(`"# term",${escapeCell(meta.term ?? "")}`);
  lines.push(`"# exam_category",${escapeCell(meta.examCategory ?? "")}`);
  lines.push(`"# class",${escapeCell(meta.className ?? "")}`);
  lines.push(`"# subject",${escapeCell(meta.subject ?? "")}`);
  lines.push("");
  lines.push(
    [
      "NO.",
      "STUDENT_ID",
      "STUDENT_NAME",
      `"SEC. A (40)"`,
      `"SEC. B (60)"`,
      `"TOTAL A+B (100)"`,
      "GRADE",
      "REMARKS",
    ].join(","),
  );
  rows.forEach((r, i) => {
    const total = r.sectionA !== null && r.sectionB !== null ? r.sectionA + r.sectionB : null;
    const { grade, remarks } = gradeFor(total);
    lines.push(
      [
        i + 1,
        escapeCell(r.studentId),
        escapeCell(r.studentName),
        r.sectionA ?? "",
        r.sectionB ?? "",
        total ?? "",
        escapeCell(grade),
        escapeCell(remarks),
      ].join(","),
    );
  });
  return lines.join("\n") + "\n";
}

// Lightweight CSV parser supporting quoted fields with commas/quotes.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQ = false;
  let i = 0;
  // Strip BOM
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  while (i < text.length) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQ = false;
        i++;
        continue;
      }
      field += c;
      i++;
    } else {
      if (c === '"') {
        inQ = true;
        i++;
      } else if (c === ",") {
        cur.push(field);
        field = "";
        i++;
      } else if (c === "\n" || c === "\r") {
        cur.push(field);
        field = "";
        rows.push(cur);
        cur = [];
        if (c === "\r" && text[i + 1] === "\n") i += 2;
        else i++;
      } else {
        field += c;
        i++;
      }
    }
  }
  if (field !== "" || cur.length > 0) {
    cur.push(field);
    rows.push(cur);
  }
  return rows;
}

export type ParsedMidterm = {
  meta: MidtermMeta;
  rows: Array<{
    studentId: string;
    studentName: string;
    sectionA: number | null;
    sectionB: number | null;
  }>;
};

export function parseMidtermCsv(text: string): ParsedMidterm {
  const all = parseCsv(text);
  const meta: MidtermMeta = {};
  let headerIdx = -1;
  for (let i = 0; i < all.length; i++) {
    const r = all[i];
    if (!r.length) continue;
    const first = (r[0] ?? "").trim();
    if (first.startsWith("#")) {
      const key = first.replace(/^#\s*/, "").trim().toLowerCase();
      const val = (r[1] ?? "").trim();
      if (key === "academic_year") meta.academicYear = val;
      else if (key === "term") meta.term = val;
      else if (key === "exam_category") meta.examCategory = val;
      else if (key === "class") meta.className = val;
      else if (key === "subject") meta.subject = val;
      continue;
    }
    const upper = r.map((c) => (c ?? "").trim().toUpperCase());
    if (upper.includes("STUDENT_ID") && upper.some((c) => c.startsWith("SEC. A"))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    return { meta, rows: [] };
  }
  const headerRow = all[headerIdx].map((c) => (c ?? "").trim().toUpperCase());
  const idIdx = headerRow.indexOf("STUDENT_ID");
  const nameIdx = headerRow.indexOf("STUDENT_NAME");
  const aIdx = headerRow.findIndex((c) => c.startsWith("SEC. A"));
  const bIdx = headerRow.findIndex((c) => c.startsWith("SEC. B"));
  const rows: ParsedMidterm["rows"] = [];
  for (let i = headerIdx + 1; i < all.length; i++) {
    const r = all[i];
    const sid = (r[idIdx] ?? "").trim();
    if (!sid) continue;
    const name = (r[nameIdx] ?? "").trim();
    const aRaw = (r[aIdx] ?? "").trim();
    const bRaw = (r[bIdx] ?? "").trim();
    const a = aRaw === "" ? null : Number(aRaw);
    const b = bRaw === "" ? null : Number(bRaw);
    rows.push({
      studentId: sid,
      studentName: name,
      sectionA: a !== null && Number.isFinite(a) ? a : null,
      sectionB: b !== null && Number.isFinite(b) ? b : null,
    });
  }
  return { meta, rows };
}
