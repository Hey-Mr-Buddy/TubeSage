import 'server-only';
import { currentUser } from '@clerk/nextjs/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { PLANS } from '@/config/plans';
import { enforceProPassExpiry } from '@/lib/billing';

export type Tier = 'starter' | 'pro' | 'enterprise';
export type Subscription = {
  tier: Tier;
  status: string;
  video_minutes_limit: number | null;
  chat_queries_per_day: number | null;
  sessions_per_day: number | null;
  messages_per_session_per_day: number | null;
  monthly_cost_usd: number | null;
  billing_period_start: string | null;
  billing_interval: string | null;
  expires_at: string | null;
};

const SUBSCRIPTION_COLUMNS = 'tier,status,video_minutes_limit,chat_queries_per_day,sessions_per_day,messages_per_session_per_day,monthly_cost_usd,billing_period_start,billing_interval,expires_at';

export async function provisionCurrentUser(userId: string) {
  const profile = await currentUser();
  const email = profile?.primaryEmailAddress?.emailAddress ?? null;
  const displayName = profile?.fullName ?? profile?.username ?? null;
  const supabase = supabaseAdmin();
  const { error } = await supabase.from('users').upsert({
    id: userId,
    email,
    display_name: displayName,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  if (error) throw new Error(`Could not sync Clerk user to Supabase: ${error.message}`);

  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select(SUBSCRIPTION_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (subError) throw new Error(`Could not read subscription tier: ${subError.message}`);
  if (subscription) {
    const sub = subscription as Subscription & { user_id?: string };
    if (await enforceProPassExpiry({ ...sub, user_id: userId })) {
      return { ...sub, tier: 'starter', video_minutes_limit: PLANS.starter.videoMinutesLimit, sessions_per_day: PLANS.starter.sessionsPerDay, messages_per_session_per_day: PLANS.starter.messagesPerSessionPerDay, monthly_cost_usd: 0 } as Subscription;
    }
    return sub as Subscription;
  }

  // The SQL trigger normally creates Starter. This upsert also heals accounts
  // created before the migration trigger was installed.
  const starterPlan = PLANS.starter;
  const { data: starter, error: createError } = await supabase
    .from('subscriptions')
    .upsert({
      user_id: userId,
      tier: 'starter',
      status: 'active',
      video_minutes_limit: starterPlan.videoMinutesLimit,
      chat_queries_per_day: null,
      sessions_per_day: starterPlan.sessionsPerDay,
      messages_per_session_per_day: starterPlan.messagesPerSessionPerDay,
      monthly_cost_usd: 0,
      billing_period_start: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    .select(SUBSCRIPTION_COLUMNS)
    .single();
  if (createError) throw new Error(`Could not initialize Starter subscription: ${createError.message}`);
  return starter as Subscription;
}

export async function readSubscription(userId: string) {
  const { data, error } = await supabaseAdmin()
    .from('subscriptions')
    .select(SUBSCRIPTION_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read subscription tier: ${error.message}`);
  if (!data) throw new Error('Subscription was not initialized. Reload the dashboard.');
  const sub = data as Subscription & { user_id?: string };
  if (await enforceProPassExpiry({ ...sub, user_id: userId })) {
    return { ...sub, tier: 'starter', video_minutes_limit: PLANS.starter.videoMinutesLimit, sessions_per_day: PLANS.starter.sessionsPerDay, messages_per_session_per_day: PLANS.starter.messagesPerSessionPerDay, monthly_cost_usd: 0 } as Subscription;
  }
  return sub as Subscription;
}

export async function getOwnedThread(userId: string, threadId: string) {
  const { data, error } = await supabaseAdmin()
    .from('chat_threads')
    .select('id,user_id,video_id,title,status,ingestion_job_id,created_at,updated_at,last_message_at')
    .eq('id', threadId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read conversation: ${error.message}`);
  return data;
}
