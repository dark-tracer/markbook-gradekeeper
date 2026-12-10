import { describe, expect, it } from "vitest";
import { defaultSubjectMapping, moveBlockedReason, validSubjectMapping } from "./studentMove";
const source = [{ id: "math", name: "  MATHEMATICS  ", records: 3 }, { id: "eng", name: "English", records: 2 }];
const target = [{ id: "m", subject_name: "Mathematics" }, { id: "s", subject_name: " Social   Studies " }];
describe("student moves", () => {
  it("matches names ignoring case and extra spaces", () => {
    expect(defaultSubjectMapping([{ id: "s", name: " social studies ", records: 1 }], target)).toEqual({ s: "s" });
  });
  it("defaults unmatched subjects to creation", () => { expect(defaultSubjectMapping(source, target)).toEqual({ math: "m", eng: "new" }); });
  it("requires every recorded subject to be mapped", () => { expect(validSubjectMapping(source, target, { math: "m" })).toBe(false); });
  it("does not allow two source subjects to use one target", () => { expect(validSubjectMapping(source, target, { math: "m", eng: "m" })).toBe(false); });
  it("allows records to move to a newly created subject", () => { expect(validSubjectMapping(source, target, { math: "m", eng: "new" })).toBe(true); });
  it("rejects subjects outside the target class", () => { expect(validSubjectMapping(source, target, { math: "foreign", eng: "new" })).toBe(false); });
  it("prevents duplicate names being implicitly reused", () => { expect(validSubjectMapping([{ id: "a", name: "Maths", records: 1 }, { id: "b", name: " maths ", records: 1 }], [], { a: "new", b: "new" })).toBe(false); });
  it("blocks locked source classes", () => { expect(moveBlockedReason("Grade 1", true, 2)).toBe("Unlock marks in Grade 1 to move students."); });
  it("blocks moves without another active class", () => { expect(moveBlockedReason("Grade 1", false, 0)).toBe("Create another class to move students."); });
});