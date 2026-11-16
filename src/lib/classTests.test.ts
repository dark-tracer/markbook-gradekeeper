import { describe, it, expect } from 'bun:test';
import { testOptions, labelConflicts, classTestCsv, classTestFilename, groupUnlabelled, type TestEntry } from './classTests';
const entry = (id: string, student: string, test: number | null): TestEntry => ({id, student_id: student, test_number:test, score:7, total_possible:10, created_at:'2026-11-16T10:00:00Z'});
describe('class test rules', () => {
  it('offers only Test 1 new for a class without tests', () => expect(testOptions([])).toEqual([{value:1,label:'Class Test 1 (new)'}]));
  it('offers every number through the maximum plus one new', () => expect(testOptions([{test_number:3}]).map(o=>o.value)).toEqual([1,2,3,4]));
  it('blocks labelling two scores for the same student and test', () => expect(labelConflicts([entry('a','s',1),entry('b','s',null)],[{id:'b',test_number:1}])).toEqual([{number:1,count:1}]));
  it('allows the same test for different students', () => expect(labelConflicts([entry('a','s',1),entry('b','t',null)],[{id:'b',test_number:1}])).toEqual([]));
  it('groups legacy entries by date and total without guessing labels', () => expect(groupUnlabelled([entry('a','s',null),entry('b','t',null),entry('c','u',1)])[0].rows.length).toBe(2));
  it('exports one test only with exact header, BOM, blank missing scores and alphabetical rows', () => expect(classTestCsv([{id:'b',name:'Zoë'},{id:'a',name:'Ana'}],[entry('1','a',1),entry('2','b',2)],1,true).csv).toBe('\uFEFFStudent Name, Score, Total Possible\r\nAna,7,10\r\nZoë,,'));
  it('excludes missing students when unchecked', () => expect(classTestCsv([{id:'a',name:'Ana'},{id:'b',name:'Bob'}],[entry('1','a',1)],1,false).count).toBe(1));
  it('escapes commas quotes and line breaks', () => expect(classTestCsv([{id:'a',name:'Ana, "A"\nB'}],[entry('1','a',1)],1,false).csv).toContain('"Ana, ""A""\nB",7,10'));
  for (const prefix of ['=','+','-','@']) it(`protects names starting with ${prefix}`,()=>expect(classTestCsv([{id:'a',name:prefix+'name'}],[entry('1','a',1)],1,false).csv).toContain("'"+prefix+'name,7,10'));
  it('uses the requested class and subject filename', () => expect(classTestFilename('Basic 1','English',2,'2026-11-16')).toBe('MarkBook-Basic-1-English-ClassTest2-2026-11-16.csv'));
  it('omits subject for subject teachers and sanitizes filenames', () => expect(classTestFilename('Basic /1',null,null,'2026-11-16')).toBe('MarkBook-Basic-1-ClassTestUnlabelled-2026-11-16.csv'));
});