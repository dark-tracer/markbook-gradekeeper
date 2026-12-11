import { describe, expect, it } from 'vitest';
import { caExamStudentRow } from './caExamCsv';
import { calculateResult, DEFAULT_SETTINGS } from './grading';

describe('CA and exam CSV breakdown', () => {
  it('exports classwork /40, class tests /40 and homework /20 alongside CA and exam totals', () => {
    const result = calculateResult([
      { category: 'classwork', score: 8, total_possible: 10 },
      { category: 'class_test', score: 9, total_possible: 10 },
      { category: 'homework', score: 7, total_possible: 10 },
    ], 75, DEFAULT_SETTINGS);
    if (result.status !== 'ok') throw new Error('Expected calculated scores');
    expect(caExamStudentRow({ id: 's1', name: 'Ama' }, 0, result, 75))
      .toBe('s1,,G1,Ama,,,82,75,Present(P),32,36,14');
  });
  it('keeps missing scores blank and real zero scores as zero', () => {
    expect(caExamStudentRow({ id: 's1', name: 'Ama' }, 0, undefined, undefined))
      .toBe('s1,,G1,Ama,,,,,Present(P),,,');
    expect(caExamStudentRow({ id: 's1', name: 'Ama' }, 0,
      { ca_total: 0, classwork_converted: 0, classtest_converted: 0, homework_converted: 0 }, 0))
      .toBe('s1,,G1,Ama,,,0,0,Present(P),0,0,0');
  });
});