ALTER TABLE public.score_entries
  ADD COLUMN given_on date,
  ADD COLUMN book text CHECK (book IN ('workbook','exercise_book')),
  ADD COLUMN workbook_page text CHECK (char_length(workbook_page) <= 40);