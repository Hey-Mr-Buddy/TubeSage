import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import { WorkspaceShell, type ThreadSummary } from '@/components/workspace-shell';
import { getOwnedThread, provisionCurrentUser } from '@/lib/account';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export default async function ThreadDashboardPage({ params }: { params: Promise<{ threadId: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in?redirect_url=%2Fdashboard');
  const { threadId } = await params;
  const thread = await getOwnedThread(userId, threadId);
  if (!thread) notFound();
  const subscription = await provisionCurrentUser(userId);
  const { data, error } = await supabaseAdmin()
    .from('chat_threads')
    .select('id,video_id,title,status,created_at,last_message_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) throw new Error(`Could not load recent conversations: ${error.message}`);
  return <WorkspaceShell initialThreads={(data ?? []) as ThreadSummary[]} subscription={subscription} initialThreadId={threadId} />;
}
