import { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { testOptions, type TestEntry } from '@/lib/classTests';
export function useTestChoice(classId: string, subjectId: string | null) {
  const key = `markbook-test:${classId}:${subjectId ?? 'none'}`;
  const [test, setTest] = useState<number | null>(null);
  useEffect(() => {
    const sync = () => { const stored = sessionStorage.getItem(key); setTest(stored && Number(stored) > 0 ? Number(stored) : null); };
    sync(); window.addEventListener('markbook-test-choice', sync);
    return () => window.removeEventListener('markbook-test-choice', sync);
  }, [key]);
  const choose = (value: number | null) => { setTest(value); if (value !== null) sessionStorage.setItem(key, String(value)); window.dispatchEvent(new Event('markbook-test-choice')); };
  return [test, choose] as const;
}
export function ClassTestSelect({ entries, value, onChange, disabled = false }: { entries: Pick<TestEntry, 'test_number'>[]; value: number | null; onChange: (n: number) => void; disabled?: boolean }) {
  const options = testOptions(entries);
  if (value && !options.some(o => o.value === value)) options.push({ value, label: `Class Test ${value} (new)` });
  return <div className="space-y-1 min-w-0">
    <label className="text-xs text-muted-foreground">Which class test is this?</label>
    <Select value={value === null ? '' : String(value)} onValueChange={v => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger aria-label="Which class test is this?"><SelectValue placeholder="Select class test" /></SelectTrigger>
      <SelectContent>{options.map(o => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
    {value === null && <p className="text-xs text-destructive">Select which class test this is.</p>}
  </div>;
}