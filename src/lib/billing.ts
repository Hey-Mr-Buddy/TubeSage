import 'server-only';
import Razorpay from 'razorpay';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { PLANS, type BillingInterval } from '@/config/plans';

let client: Razorpay | null = null;

export function getRazorpayClient(): Razorpay {
  if (!client) {
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) throw new Error('Razorpay is not configured.');
    client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return client;
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'monthly' || value === 'yearly';
}

export function intervalDurationDays(interval: BillingInterval): number {
  return PLANS.pro.intervals?.[interval]?.durationDays ?? 30;
}

/**
 * Idempotent Pro activation. Marks the order paid and upserts the
 * subscription to Pro limits from the shared plan config.
 *
 * Expiry stacking: if the user already has an active Pro pass
 * (expires_at > now()), the new duration is added on top of the later of
 * now() or the existing expiry — early renewals and interval switches
 * never lose paid days.
 */
export async function activateProSubscription(userId: string, razorpayOrderId: string, razorpayPaymentId: string | null) {
  const supabase = supabaseAdmin();
  const plan = PLANS.pro;

  // Read the verified order row to learn the billing interval.
  const { data: orderRow, error: orderReadError } = await supabase
    .from('payment_orders')
    .select('billing_interval,status')
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (orderReadError) throw new Error(`Could not read order: ${orderReadError.message}`);
  const interval: BillingInterval = orderRow?.billing_interval === 'yearly' ? 'yearly' : 'monthly';
  const durationDays = intervalDurationDays(interval);

  const { data: order, error: orderError } = await supabase
    .from('payment_orders')
    .update({
      status: 'paid',
      razorpay_payment_id: razorpayPaymentId,
      paid_at: new Date().toISOString(),
    })
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('user_id', userId)
    .neq('status', 'paid')
    .select('id')
    .maybeSingle();
  if (orderError) throw new Error(`Could not mark order paid: ${orderError.message}`);

  // Expiry stacking: extend from max(now, existing expires_at).
  const { data: existing } = await supabase
    .from('subscriptions')
    .select('expires_at,tier')
    .eq('user_id', userId)
    .maybeSingle();
  const now = Date.now();
  const existingExpiry = existing?.expires_at ? new Date(existing.expires_at).getTime() : 0;
  const base = Math.max(now, existingExpiry);
  const expiresAt = new Date(base + durationDays * 24 * 60 * 60 * 1000).toISOString();

  const { error: subError } = await supabase
    .from('subscriptions')
    .upsert({
      user_id: userId,
      tier: 'pro',
      status: 'active',
      video_minutes_limit: plan.videoMinutesLimit,
      chat_queries_per_day: null,
      sessions_per_day: plan.sessionsPerDay,
      messages_per_session_per_day: plan.messagesPerSessionPerDay,
      monthly_cost_usd: 0,
      billing_period_start: new Date().toISOString(),
      billing_interval: interval,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  if (subError) throw new Error(`Could not activate Pro plan: ${subError.message}`);

  return { orderUpdated: Boolean(order), interval, expiresAt };
}

/**
 * Revert expired Pro passes to Starter limits. A pass lapses when
 * now() > expires_at (falls back to billing_period_start + 30 days for
 * rows created before expires_at existed).
 */
export async function enforceProPassExpiry(subscription: {
  user_id?: string;
  tier: string;
  billing_period_start: string | null;
  expires_at?: string | null;
  status: string;
}): Promise<boolean> {
  if (subscription.tier !== 'pro' || !subscription.user_id) return false;
  let expiryMs = 0;
  if (subscription.expires_at) {
    expiryMs = new Date(subscription.expires_at).getTime();
  } else if (subscription.billing_period_start) {
    expiryMs = new Date(subscription.billing_period_start).getTime() + 30 * 24 * 60 * 60 * 1000;
  }
  if (!expiryMs || Date.now() <= expiryMs) return false;

  const starter = PLANS.starter;
  const { error } = await supabaseAdmin()
    .from('subscriptions')
    .update({
      tier: 'starter',
      status: 'active',
      video_minutes_limit: starter.videoMinutesLimit,
      sessions_per_day: starter.sessionsPerDay,
      messages_per_session_per_day: starter.messagesPerSessionPerDay,
      monthly_cost_usd: 0,
      billing_period_start: new Date().toISOString(),
      billing_interval: 'monthly',
      expires_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', subscription.user_id);
  if (error) throw new Error(`Could not expire Pro pass: ${error.message}`);
  return true;
}
