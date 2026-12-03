import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { activateProSubscription } from '@/lib/billing';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  // CRITICAL: raw body before any parsing for signature verification.
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';
  const eventId = request.headers.get('x-razorpay-event-id') || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return NextResponse.json({ detail: 'Webhook not configured.' }, { status: 503 });

  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  if (!safeEqual(expected, signature)) {
    return NextResponse.json({ detail: 'Invalid signature.' }, { status: 400 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: Record<string, unknown> }; order?: { entity?: Record<string, unknown> } } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ detail: 'Invalid payload.' }, { status: 400 });
  }

  const eventType = event.event || 'unknown';
  const supabase = supabaseAdmin();

  // Idempotent dedup: Razorpay retries deliveries.
  if (eventId) {
    const { data: existing } = await supabase
      .from('razorpay_webhook_events')
      .select('event_id')
      .eq('event_id', eventId)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, deduplicated: true });
    await supabase.from('razorpay_webhook_events').insert({ event_id: eventId, event_type: eventType });
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const payment = event.payload?.payment?.entity ?? {};
    const orderEntity = event.payload?.order?.entity ?? {};
    const orderId = (payment.order_id as string) || (orderEntity.id as string) || '';
    const paymentId = (payment.id as string) || '';
    const notes = (orderEntity.notes ?? payment.notes ?? {}) as Record<string, unknown>;

    // Resolve userId: prefer the server-stored order record, fall back to notes.
    let userId = '';
    if (orderId) {
      const { data: orderRow } = await supabase
        .from('payment_orders')
        .select('user_id')
        .eq('razorpay_order_id', orderId)
        .maybeSingle();
      userId = orderRow?.user_id || '';
    }
    if (!userId && typeof notes.userId === 'string') userId = notes.userId;

    if (userId && orderId) {
      try {
        await activateProSubscription(userId, orderId, paymentId || null);
      } catch (error) {
        console.error('Webhook Pro activation failed:', error);
        // Still return 200 — Razorpay will retry; dedup row prevents double-processing
        // only after success, so remove the dedup marker to allow retry.
        if (eventId) await supabase.from('razorpay_webhook_events').delete().eq('event_id', eventId);
        return NextResponse.json({ detail: 'Activation failed.' }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
