import { createStart, createCsrfMiddleware } from '@tanstack/react-start';
import { attachSupabaseAuth } from '@/integrations/supabase/auth-attacher';

const csrf = createCsrfMiddleware({ filter: context => context.handlerType === 'serverFn' });
export const startInstance = createStart(() => ({ requestMiddleware: [csrf], functionMiddleware: [attachSupabaseAuth] }));
