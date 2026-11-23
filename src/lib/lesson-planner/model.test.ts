import { describe,it,expect } from 'vitest';
import { DEFAULT_DURATION,MAX_FILE,dateRange,defaultWeek,phaseTimes,planFilename,validDuration,validWeek,emptyWeek,planSchema } from './model';
import { readDocument } from './documents.server';
import { zipSync,strToU8 } from 'fflate';

describe('Lesson Planner rules',()=>{
  it('uses a 60 minute default and phase times 5, 50, 5',()=>{expect(DEFAULT_DURATION).toBe(60);expect(phaseTimes(60)).toEqual([5,50,5]);expect(phaseTimes(45)).toEqual([5,35,5]);});
  it('limits files to 10 MB',()=>{expect(MAX_FILE).toBe(10485760);});
  it('rejects durations with no Main phase',()=>{expect(validDuration(10)).toBe(false);expect(validDuration(11)).toBe(true);});
  it('formats the requested ordinal date ranges',()=>{expect(dateRange('2026-11-16','2026-11-20')).toBe('16th – 20th November, 2026');expect(dateRange('2026-09-28','2026-10-02')).toBe('28th September – 2nd October, 2026');});
  it('names consecutive, single and non-consecutive grades',()=>{expect(planFilename(11,['Grade 1','Grade 2','Grade 3'])).toBe('Lesson_Plan_Week11_Grade1-3.docx');expect(planFilename(11,['Grade 2'])).toBe('Lesson_Plan_Week11_Grade2.docx');expect(planFilename(11,['Grade 3','Grade 1'])).toBe('Lesson_Plan_Week11_Grade1_Grade3.docx');});
  it('chooses the current week or next upcoming week',()=>{const weeks=[{...emptyWeek,week_number:11,start_date:'2026-11-16',end_date:'2026-11-20'},{...emptyWeek,week_number:12,start_date:'2026-11-23',end_date:'2026-11-27'}];expect(defaultWeek(weeks,'2026-11-19')?.week_number).toBe(11);expect(defaultWeek(weeks,'2026-11-21')?.week_number).toBe(12);});
  it('rejects invalid dates and inverted weeks',()=>{expect(validWeek({...emptyWeek,start_date:'2026-02-30',end_date:'2026-03-02'})).toBe(false);expect(validWeek({...emptyWeek,start_date:'2026-11-23',end_date:'2026-11-20'})).toBe(false);});
  it('reads text from Word paragraphs without rewriting it',async()=>{const bytes=zipSync({'word/document.xml':strToU8('<w:document><w:body><w:p><w:r><w:t>Teacher leads a recap.</w:t></w:r></w:p></w:body></w:document>')});const text=await readDocument(new File([bytes],'sample.docx'));expect(text).toContain('Teacher leads a recap.');});
  it('rejects a renamed non-Word document',async()=>{await expect(readDocument(new File(['bad data'],'sample.docx'))).rejects.toThrow('format');});
});
