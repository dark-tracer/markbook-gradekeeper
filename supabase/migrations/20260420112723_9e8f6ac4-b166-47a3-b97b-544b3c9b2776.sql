ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS display_mode text NOT NULL DEFAULT 'light'
CHECK (display_mode IN ('light', 'dark'));