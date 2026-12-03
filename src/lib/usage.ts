import 'server-only';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { utcDayStart } from '@/config/plans';

/** Count conversations created by the user since UTC midnight today. */
export async function countSessionsToday(userId: string): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from('chat_threads')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', utcDayStart().toISOString());
  if (error) throw new Error(`Could not count daily sessions: ${error.message}`);
  return count ?? 0;
}

/** Count user messages in a conversation since UTC midnight today. */
export async function countMessagesToday(threadId: string): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('thread_id', threadId)
    .eq('role', 'user')
    .gte('created_at', utcDayStart().toISOString());
  if (error) throw new Error(`Could not count daily messages: ${error.message}`);
  return count ?? 0;
}
