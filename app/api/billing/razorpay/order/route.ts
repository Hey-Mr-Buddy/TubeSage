import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { provisionCurrentUser } from '@/lib/account';
import { getRazorpayClient, isBillingInterval } from '@/lib/billing';
import { PLANS, type BillingInterval } from '@/config/plans';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ detail: 'Sign in to continue.' }, { status: 401 });
  await provisionCurrentUser(userId);

  const body = await request.json().catch(() => ({}));
  const billingInterval: BillingInterval = isBillingInterval(body?.billingInterval) ? body.billingInterval : 'monthly';
  const pricing = PLANS.pro.intervals?.[billingInterval];
  if (!pricing) return NextResponse.json({ detail: 'Pro plan is not configured for checkout.' }, { status: 500 });
  const amountPaise = Math.round(pricing.inrPrice * 100);
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  if (!keyId) return NextResponse.json({ detail: 'Payments are not configured yet.' }, { status: 503 });

  try {
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `pro_${billingInterval}_${userId}_${Date.now()}`.slice(0, 40),
      notes: { userId, plan: 'pro', billingInterval },
    });

    const { error } = await supabaseAdmin()
      .from('payment_orders')
      .insert({
        razorpay_order_id: order.id,
        user_id: userId,
        plan_tier: 'pro',
        billing_interval: billingInterval,
        amount_paise: amountPaise,
        currency: 'INR',
        status: 'created',
      });
    if (error) throw new Error(`Could not record order: ${error.message}`);

    return NextResponse.json({
      orderId: order.id,
      amountPaise,
      currency: 'INR',
      keyId,
      billingInterval,
      durationDays: pricing.durationDays,
    });
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    return NextResponse.json({ detail: 'Could not start checkout. Please try again.' }, { status: 502 });
  }
}
