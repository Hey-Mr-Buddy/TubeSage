import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { provisionCurrentUser } from '@/lib/account';
import { activateProSubscription } from '@/lib/billing';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ detail: 'Sign in to continue.' }, { status: 401 });
  await provisionCurrentUser(userId);

  const body = await request.json().catch(() => null);
  const razorpayOrderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id : '';
  const razorpayPaymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id : '';
  const razorpaySignature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature : '';
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return NextResponse.json({ detail: 'Missing payment details.' }, { status: 400 });
  }

  // Ownership check: the order must exist and belong to this user.
  const { data: order } = await supabaseAdmin()
    .from('payment_orders')
    .select('razorpay_order_id,user_id,status')
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (!order) return NextResponse.json({ detail: 'Order not found.' }, { status: 404 });

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ detail: 'Payments are not configured yet.' }, { status: 503 });

  const expected = crypto.createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  if (!safeEqual(expected, razorpaySignature)) {
    return NextResponse.json({ detail: 'Payment verification failed.' }, { status: 400 });
  }

  try {
    await activateProSubscription(userId, razorpayOrderId, razorpayPaymentId);
  } catch (error) {
    console.error('Pro activation failed:', error);
    return NextResponse.json({ detail: 'Payment verified but plan activation failed. Contact support.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, tier: 'pro' });
}
