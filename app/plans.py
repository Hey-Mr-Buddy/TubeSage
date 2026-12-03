"""Backend mirror of src/config/plans.ts — keep values in sync.

Single source of truth for plan limits enforced defensively by FastAPI.
The Next.js BFF (app/api/[...path]/route.ts) is the authoritative enforcer;
these checks are a second line of defense for direct backend calls.
"""

PLANS = {
    "starter": {
        "sessions_per_day": 5,
        "messages_per_session_per_day": 10,
        "video_minutes_limit": 45,
    },
    "pro": {
        "sessions_per_day": 10,
        "messages_per_session_per_day": 50,
        "video_minutes_limit": 120,
    },
    "enterprise": {
        "sessions_per_day": None,
        "messages_per_session_per_day": None,
        "video_minutes_limit": None,
    },
}

# Estimated monthly API spend (USD) at which Pro users are routed to the
# fast model for the remainder of the billing cycle. Yearly passes use a
# lower cap to preserve margin at the discounted rate.
FAST_MODEL_MONTHLY_COST_THRESHOLD_USD = 8.50
FAST_MODEL_YEARLY_COST_THRESHOLD_USD = 7.00

# Pro billing intervals — mirrors src/config/plans.ts PLANS.pro.intervals.
PRO_INTERVALS = {
    "monthly": {"inr_price": 1599, "duration_days": 30, "monthly_cost_cap_usd": 8.50},
    "yearly": {"inr_price": 15348, "duration_days": 365, "monthly_cost_cap_usd": 7.00},
}


def cost_cap_for_interval(interval: str) -> float:
    return PRO_INTERVALS.get(interval, PRO_INTERVALS["monthly"])["monthly_cost_cap_usd"]

# Approximate USD per 1M tokens (input, output). Used only for cost telemetry
# and margin guardrails — not for billing.
MODEL_PRICING_USD_PER_MTOK = {
    "lite": {"input": 0.10, "output": 0.40},
    "flash": {"input": 0.30, "output": 2.50},
    "pro": {"input": 1.25, "output": 10.00},
    "default": {"input": 0.30, "output": 2.50},
}


def plan_for_tier(tier: str) -> dict:
    if tier == "pro":
        return PLANS["pro"]
    if tier == "enterprise":
        return PLANS["enterprise"]
    return PLANS["starter"]


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    name = (model or "").lower()
    if "lite" in name:
        pricing = MODEL_PRICING_USD_PER_MTOK["lite"]
    elif "flash" in name:
        pricing = MODEL_PRICING_USD_PER_MTOK["flash"]
    elif "pro" in name:
        pricing = MODEL_PRICING_USD_PER_MTOK["pro"]
    else:
        pricing = MODEL_PRICING_USD_PER_MTOK["default"]
    return round(
        (max(input_tokens, 0) * pricing["input"] + max(output_tokens, 0) * pricing["output"]) / 1_000_000,
        6,
    )
