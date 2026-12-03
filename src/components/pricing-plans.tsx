'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PLAN_ORDER, PLANS, type BillingInterval } from '@/config/plans';
import { RazorpayCheckoutButton } from '@/components/razorpay-checkout';

export function PricingPlans() {
  const [yearly, setYearly] = useState(false);
  const interval: BillingInterval = yearly ? 'yearly' : 'monthly';
  return (
    <section className="pricing section-wrap" id="pricing">
      <div className="pricing-title"><div><div className="eyebrow">SIMPLE PLANS. CLEAR VALUE.</div><h2>Pick your pace.</h2><p>Start free. Upgrade when your video library grows.</p></div>
        <div><div className="pricing-toggle" role="group" aria-label="Billing period"><button type="button" className={!yearly ? 'selected' : ''} aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button><button type="button" className={yearly ? 'selected' : ''} aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly <span>Save 20%</span></button></div><p className="billing-note">{yearly ? 'Pro billed yearly at a 20% discount.' : 'Billed monthly · cancel anytime'}</p></div>
      </div>
      <div className="plans-grid">{PLAN_ORDER.map((tier) => {
        const plan = PLANS[tier];
        const popular = tier === 'pro';
        const pricing = plan.intervals?.[interval] ?? null;
        const displayInr = pricing?.effectiveMonthlyInr ?? null;
        const ctaAmount = pricing ? (pricing.yearlyTotalInr ?? pricing.inrPrice) : null;
        return (
          <article className={`plan ${popular ? 'plan-popular' : ''} ${plan.comingSoon ? 'plan-soon' : ''}`} key={tier}>
            {popular && <span className="popular-tag">MOST POPULAR</span>}
            {plan.comingSoon && <span className="popular-tag plan-soon-tag">COMING SOON</span>}
            <div className="plan-kicker">{plan.name.toUpperCase()}<small>{plan.tagline}</small></div>
            <div className="plan-price">
              {plan.comingSoon ? 'Custom' : displayInr !== null ? `₹${displayInr.toLocaleString('en-IN')}` : '₹0'}
              {!plan.comingSoon && <small>/ month</small>}
            </div>
            {tier === 'pro' && pricing && (
              <p className="plan-billing-note">
                {interval === 'yearly'
                  ? `Billed ₹${pricing.yearlyTotalInr?.toLocaleString('en-IN')} yearly (Save ₹${((1599 * 12) - (pricing.yearlyTotalInr ?? 0)).toLocaleString('en-IN')})`
                  : 'Billed monthly · 30-day pass'}
              </p>
            )}
            <p>{plan.description}</p>
            {plan.comingSoon
              ? <button className="button button-outline" type="button" disabled>{plan.cta} →</button>
              : tier === 'pro'
                ? <RazorpayCheckoutButton className={`button ${popular ? 'button-mint-dark' : 'button-outline'}`} billingInterval={interval}>
                    {plan.cta} · ₹{ctaAmount?.toLocaleString('en-IN')}{interval === 'yearly' ? '/yr' : ''} →
                  </RazorpayCheckoutButton>
                : plan.href
                  ? <Link className={`button ${popular ? 'button-mint-dark' : 'button-outline'}`} href={plan.href}>{plan.cta} →</Link>
                  : <button className="button button-outline" type="button" disabled>{plan.cta} →</button>}
            <hr /><label>{plan.featureLabel}</label><ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
          </article>
        );
      })}</div>
      <p className="pricing-note">Daily limits reset at midnight UTC. Pro passes are 30 days (monthly) or 365 days (yearly) and stack on renewal. Conversations stay locked to the video they were started with.</p>
    </section>
  );
}
