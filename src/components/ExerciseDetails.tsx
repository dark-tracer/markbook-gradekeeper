import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type ExerciseDetails = { given_on: string; book: '' | 'workbook' | 'exercise_book'; page: string };
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const emptyDetails = (): ExerciseDetails => ({ given_on: today(), book: '', page: '' });
export const detailsRow = (d: ExerciseDetails) => ({
  given_on: d.given_on || null,
  book: d.book || null,
  workbook_page: d.book === 'workbook' && d.page.trim() ? d.page.trim() : null,
});
export const BOOK_LABEL = { workbook: 'Workbook', exercise_book: 'Exercise book' } as const;
export function describeDetails(e: { given_on?: string | null; book?: string | null; workbook_page?: string | null }) {
  const parts: string[] = [];
  if (e.given_on) parts.push(`Given ${new Date(`${e.given_on}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`);
  if (e.book === 'workbook') parts.push(e.workbook_page ? `Workbook p. ${e.workbook_page}` : 'Workbook');
  else if (e.book === 'exercise_book') parts.push('Exercise book');
  return parts.join(' · ');
}

export function ExerciseDetailsFields({ value, onChange, disabled }: { value: ExerciseDetails; onChange: (v: ExerciseDetails) => void; disabled?: boolean }) {
  return <div className="grid gap-3 sm:grid-cols-3">
    <label className="text-xs text-muted-foreground">Date given<Input aria-label="Date given" type="date" max={today()} value={value.given_on} disabled={disabled} onChange={e => onChange({ ...value, given_on: e.target.value })} /></label>
    <label className="text-xs text-muted-foreground">Done in
      <Select value={value.book || 'none'} disabled={disabled} onValueChange={v => onChange({ ...value, book: v === 'none' ? '' : v as ExerciseDetails['book'], page: v === 'workbook' ? value.page : '' })}>
        <SelectTrigger aria-label="Done in"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="none">Not specified</SelectItem><SelectItem value="workbook">Workbook</SelectItem><SelectItem value="exercise_book">Exercise book</SelectItem></SelectContent>
      </Select>
    </label>
    {value.book === 'workbook' && <label className="text-xs text-muted-foreground">Workbook page<Input aria-label="Workbook page" maxLength={40} placeholder="e.g. 24" value={value.page} disabled={disabled} onChange={e => onChange({ ...value, page: e.target.value })} /></label>}
  </div>;
}
