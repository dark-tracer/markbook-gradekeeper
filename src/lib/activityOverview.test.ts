import { describe, expect, it } from "vitest";
import { behindCsv, countTone, relativeDays } from "./activityOverview";

describe("activity overview", () => {
  it("colours counts against Given", () => {
    expect(countTone(0, 0)).toBe("none");
    expect(countTone(0, 3)).toBe("zero");
    expect(countTone(2, 3)).toBe("partial");
    expect(countTone(3, 3)).toBe("full");
  });
  it("prefixes formula-like names and adds a BOM", () => {
    const csv = behindCsv([{ student_name: "=Ama, K", class_name: "7A", subject_name: null, homework_count: 1, homework_given: 3, classwork_count: 0, classwork_given: 0, class_test_count: 2, class_test_given: 2, total_missing: 2 }]);
    expect(csv.startsWith("\uFEFFStudent Name,")).toBe(true);
    expect(csv).toContain(`"'=Ama, K",7A,,1,3,0,0,2,2,2`);
  });
  it("formats relative days", () => {
    const now = new Date(2026, 10, 27);
    expect(relativeDays(new Date(2026, 10, 26).toISOString(), now)).toBe("yesterday");
    expect(relativeDays(new Date(2026, 10, 6).toISOString(), now)).toBe("3 weeks ago");
  });
});

import { groupedActivity } from "./activityOverview";
describe("grouped activity", () => {
  it("uses the highest student count per group as Given and adds groups", () => {
    const r = groupedActivity(["a", "b"], [
      { student_id: "a", group: "maths", category: "homework" },
      { student_id: "a", group: "maths", category: "homework" },
      { student_id: "b", group: "maths", category: "homework" },
      { student_id: "b", group: "english", category: "homework" },
    ]);
    expect(r.given.homework).toBe(3);
    expect(r.students["a"]!.short.homework).toBe(1);
    expect(r.students["b"]!.short.homework).toBe(1);
  });
});
