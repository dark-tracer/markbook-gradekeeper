import { describe, expect, it } from "vitest";
import { classBand, classComparison, isPassingScore, sortClasses, toggleClass, type ClassFigure } from "./analytics";

const row = (name: string, average: number | null, graded = 1): ClassFigure => ({
  id: name, name, average, graded, students: 10, is_archived: false, highest: average, lowest: average,
});

describe("class analytics", () => {
  it("uses green from 70, amber from 50, and red below 50", () => {
    expect([70, 69.9, 50, 49.9].map(classBand)).toEqual(["success", "warning", "warning", "destructive"]);
  });
  it("averages the selected class averages equally and leaves ungraded classes out", () => {
    expect(classComparison([row("Birch", 90, 10), row("Ash", 50), row("Oak", null, 0)])).toMatchObject({
      highest: { name: "Birch", average: 90 }, lowest: { name: "Ash", average: 50 }, gap: 40, mean: 70,
    });
  });
  it("sorts by highest, lowest, or class name without interpreting missing grades as zero", () => {
    const rows = [row("Ash", 80), row("Birch", null), row("Cedar", 0)];
    expect(sortClasses(rows, "highest").map((r) => r.name)).toEqual(["Ash", "Cedar", "Birch"]);
    expect(sortClasses(rows, "lowest").map((r) => r.name)).toEqual(["Cedar", "Ash", "Birch"]);
    expect(sortClasses(rows, "alphabetical").map((r) => r.name)).toEqual(["Ash", "Birch", "Cedar"]);
  });
  it("keeps at least one class selected", () => {
    expect(toggleClass(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleClass(["b"], "b")).toEqual(["b"]);
  });
  it("allows an unset passing score or a score from zero to 100", () => {
    expect(["", "0", "100", "-1", "101"].map(isPassingScore)).toEqual([true, true, true, false, false]);
  });
});