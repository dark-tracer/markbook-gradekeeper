import { describe, expect, it } from "vitest";
import { activityByClass, behindByClass, classTip, combineBehind, greeting, visibleClasses, type ActivityGroup, type BehindStudent, type DashboardClass } from "./dashboard";

const klass = (id: string, name: string, archived = false): DashboardClass => ({ id, name, created_at: "", is_archived: archived, grade_level: null, stream: null, term_id: "term-1", student_count: 30 });
const behind = (student_id: string, class_id = "1"): BehindStudent => ({ student_id, student_name: student_id, class_id, class_name: `Class ${class_id}`, subject_id: null, subject_name: null, homework_count: 0, classwork_count: 0, class_test_count: 0, homework_given: 3, classwork_given: 2, class_test_given: 1, homework_short: 2, classwork_short: 1, class_test_short: 0, total_missing: 3, total_rows: 1 });
const group = (class_id: string, subject_name: string): ActivityGroup => ({ class_id, class_name: class_id, subject_id: subject_name, subject_name, student_count: 30, homework_given: 2, classwork_given: 3, class_test_given: 1, homework_last: null, classwork_last: null, class_test_last: null, students_behind: 0, has_subject_entries: true });

describe("dashboard class organization", () => {
  it("excludes archived classes by default and shows only archived classes in Archives", () => {
    const rows = [klass("1", "Active"), klass("2", "Archived", true)];
    expect(visibleClasses(rows, { archivedOnly: false, filter: "all", activeTerm: "term-1", pinned: [], sort: "name", behind: {} }).map((row) => row.id)).toEqual(["1"]);
    expect(visibleClasses(rows, { archivedOnly: true, filter: "all", activeTerm: "term-1", pinned: [], sort: "name", behind: {} }).map((row) => row.id)).toEqual(["2"]);
  });

  it("sorts by unique students behind and keeps alphabetical tie-breaking", () => {
    const rows = [klass("1", "A"), klass("2", "B")];
    expect(visibleClasses(rows, { archivedOnly: false, filter: "all", activeTerm: "term-1", pinned: [], sort: "behind", behind: { "1": 4, "2": 4 } }).map((row) => row.id)).toEqual(["1", "2"]);
  });
});

describe("dashboard activity", () => {
  it("adds given counts per subject and counts each student once per class", () => {
    expect(activityByClass([group("1", "Maths"), group("1", "English")])["1"]).toMatchObject({ homework: 4, classwork: 6, class_test: 2 });
    expect(behindByClass([behind("A"), behind("A"), behind("B")])["1"]).toBe(2);
  });

  it("combines subject shortfalls and applies the selected category", () => {
    expect(combineBehind([behind("A"), behind("A")], "homework")[0]).toMatchObject({ homework: 4, total: 4 });
    expect(combineBehind([behind("A")], "class_test")).toEqual([]);
  });

  it("bases the tip on the class with the most students behind", () => {
    const rows = combineBehind([behind("A"), behind("B"), behind("C", "2")]);
    expect(classTip(rows)).toMatchObject({ className: "Class 1", students: 2, category: "homework" });
  });

  it("uses the time of day for the greeting", () => {
    expect(greeting(new Date("2026-12-03T08:00:00"))).toBe("Good morning");
    expect(greeting(new Date("2026-12-03T18:00:00"))).toBe("Good evening");
  });
});
