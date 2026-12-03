import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { provisionCurrentUser } from '@/lib/account';
import { planForTier } from '@/config/plans';
import { countMessagesToday, countSessionsToday } from '@/lib/usage';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

function usagePayload(tier: string, sessionsUsed: number, messagesUsed: number) {
  const plan = planForTier(tier);
  return {
    tier,
    plan: {
      name: plan.name,
      sessionsPerDay: plan.sessionsPerDay,
      messagesPerSessionPerDay: plan.messagesPerSessionPerDay,
      videoMinutesLimit: plan.videoMinutesLimit,
      comingSoon: plan.comingSoon,
    },
    sessions: { used: sessionsUsed, max: plan.sessionsPerDay },
    messages: { used: messagesUsed, max: plan.messagesPerSessionPerDay },
  };
}

async function safeCount(label: string, fn: () => Promise<number>): Promise<number> {
  try {
    return await fn();
  } catch (error) {
    console.error(`[api/usage] ${label} failed:`, error);
    return 0;
  }
}

export async function GET(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ detail: 'Sign in to continue.' }, { status: 401 });

  let tier = 'starter';
  try {
    const account = await provisionCurrentUser(userId);
    tier = account.tier;
  } catch (error) {
    console.error('[api/usage] provisionCurrentUser failed, falling back to starter plan:', error);
  }

  const threadId = request.nextUrl.searchParams.get('thread_id')
    || (request.cookies.get('ts_thread_continue')?.value === '1' ? request.cookies.get('ts_thread_id')?.value : null);

  let ownedThreadId: string | null = null;
  if (threadId) {
    try {
      const { data, error } = await supabaseAdmin()
        .from('chat_threads')
        .select('id')
        .eq('id', threadId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) {
        console.error('[api/usage] thread ownership check failed:', error.message);
      } else {
        ownedThreadId = data?.id ?? null;
      }
    } catch (error) {
      console.error('[api/usage] thread ownership check threw:', error);
    }
  }

  const [sessionsUsed, messagesUsed] = await Promise.all([
    safeCount('countSessionsToday', () => countSessionsToday(userId)),
    ownedThreadId ? safeCount('countMessagesToday', () => countMessagesToday(ownedThreadId)) : Promise.resolve(0),
  ]);

  return NextResponse.json(usagePayload(tier, sessionsUsed, messagesUsed));
}
