import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { monid } from '../_shared/tracker.ts';
import { handle } from './handle.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
Deno.serve(req => handle(req, db, monid));
