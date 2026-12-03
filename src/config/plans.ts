// Single source of truth for plan limits, pricing, and features.
// Keep app/plans.py (FastAPI backend) in sync with the values in PLANS.

export type PlanTier = 'starter' | 'pro' | 'enterprise';

export type BillingInterval = 'monthly' | 'yearly';

export interface BillingIntervalPricing {
  interval: BillingInterval;
  /** Total charged upfront via Razorpay, in INR. */
  inrPrice: number;
  /** Effective per-month INR shown on the card. */
  effectiveMonthlyInr: number;
  /** Total billed for yearly passes (null for monthly). */
  yearlyTotalInr: number | null;
  durationDays: number;
  /** Monthly API-cost ceiling (USD) preserving the profit margin. */
  monthlyCostCapUsd: number;
}

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  priceMonthlyUsd: number;
  /** Per-month price when billed yearly. */
  priceYearlyMonthlyUsd: number;
  /** INR pricing per billing interval (Pro only). */
  intervals?: Record<BillingInterval, BillingIntervalPricing>;
  /** New conversations allowed per UTC day. null = custom/unlimited. */
  sessionsPerDay: number | null;
  /** User messages allowed per conversation per UTC day. */
  messagesPerSessionPerDay: number | null;
  /** Maximum video length in minutes. null = custom/unlimited. */
  videoMinutesLimit: number | null;
  comingSoon: boolean;
  tagline: string;
  description: string;
  cta: string;
  href: string | null;
  featureLabel: string;
  features: string[];
}

export const PLANS: Record<PlanTier, PlanDefinition> = {
  starter: {
    tier: 'starter',
    name: 'Starter',
    priceMonthlyUsd: 0,
    priceYearlyMonthlyUsd: 0,
    sessionsPerDay: 5,
    messagesPerSessionPerDay: 10,
    videoMinutesLimit: 45,
    comingSoon: false,
    tagline: 'For curious minds',
    description: 'Explore what’s inside your videos.',
    cta: 'Start for free',
    href: '/sign-up',
    featureLabel: 'INCLUDES',
    features: [
      '5 new conversations per day',
      '10 messages per conversation per day',
      'Videos up to 45 minutes',
      'Timestamped citations',
      'Standard response speed',
    ],
  },
  pro: {
    tier: 'pro',
    name: 'Pro',
    priceMonthlyUsd: 19,
    priceYearlyMonthlyUsd: 15.2,
    intervals: {
      monthly: { interval: 'monthly', inrPrice: 1599, effectiveMonthlyInr: 1599, yearlyTotalInr: null, durationDays: 30, monthlyCostCapUsd: 8.5 },
      yearly: { interval: 'yearly', inrPrice: 15348, effectiveMonthlyInr: 1279, yearlyTotalInr: 15348, durationDays: 365, monthlyCostCapUsd: 7.0 },
    },
    sessionsPerDay: 10,
    messagesPerSessionPerDay: 50,
    videoMinutesLimit: 120,
    comingSoon: false,
    tagline: 'For power learners',
    description: 'For a video library you use every day.',
    cta: 'Try Pro',
    href: '/sign-up',
    featureLabel: 'EVERYTHING IN STARTER, PLUS',
    features: [
      '10 new conversations per day',
      '50 messages per conversation per day',
      'Videos up to 2 hours',
      'Priority model execution',
      'Transcript and summary exports',
      'Expanded conversation history',
    ],
  },
  enterprise: {
    tier: 'enterprise',
    name: 'Enterprise',
    priceMonthlyUsd: 0,
    priceYearlyMonthlyUsd: 0,
    sessionsPerDay: null,
    messagesPerSessionPerDay: null,
    videoMinutesLimit: null,
    comingSoon: true,
    tagline: 'For teams at scale',
    description: 'Bring video knowledge into your workflow.',
    cta: 'Coming soon',
    href: null,
    featureLabel: 'BUILT AROUND YOUR TEAM',
    features: [
      'Custom API integrations',
      'Team workspaces and dedicated indexes',
      'Custom model selection',
      'Priority SLA support',
    ],
  },
};

export const PLAN_ORDER: PlanTier[] = ['starter', 'pro', 'enterprise'];

export function planForTier(tier: string): PlanDefinition {
  if (tier === 'pro') return PLANS.pro;
  if (tier === 'enterprise') return PLANS.enterprise;
  return PLANS.starter;
}

export function intervalPricing(plan: PlanDefinition, interval: BillingInterval): BillingIntervalPricing | null {
  return plan.intervals?.[interval] ?? null;
}

/** Start of the current UTC day — daily quotas reset at UTC midnight. */
export function utcDayStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Next UTC midnight — when daily quotas reset. */
export function nextUtcMidnight(): Date {
  const start = utcDayStart();
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export interface LimitInfo {
  limitType: 'sessions_per_day' | 'messages_per_session_per_day' | 'video_duration';
  currentUsage: number;
  maxLimit: number;
  resetsAt: string;
  upgradeRequired: boolean;
}

export function buildLimitInfo(
  limitType: LimitInfo['limitType'],
  currentUsage: number,
  maxLimit: number,
  upgradeRequired: boolean,
): LimitInfo {
  return {
    limitType,
    currentUsage,
    maxLimit,
    resetsAt: nextUtcMidnight().toISOString(),
    upgradeRequired,
  };
}
