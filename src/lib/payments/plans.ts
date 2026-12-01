export type PlanKey =
  | 'IN_STARTER'
  | 'IN_GROWTH'
  | 'IN_PRO'
  | 'US_STARTER'
  | 'US_GROWTH'
  | 'US_PRO';

export const FREE_TRIAL_DAYS = 14;
export const TRIAL_PLAN_KEY = 'FREE_TRIAL' as const;

export const LAUNCH_OFFER = {
  discountPercent: 50,
  maxRestaurants: 250,
  badge: '50% OFF • First 250 Restaurants',
  headline: 'First 250 Restaurants — 50% Launch Offer',
  summary:
    'Lock in 50% off standard monthly rates for the first 250 restaurants. Regular prices are crossed out below.',
} as const;

export interface TrialPlanDefinition {
  key: typeof TRIAL_PLAN_KEY;
  tier: 'TRIAL';
  name: string;
  trialDays: number;
  priceMinor: 0;
  monthlyPriceFormatted: string;
  requiresPaymentMethod: false;
  tableLimit: number;
  tableLimitLabel: string;
  itemLimit: number;
  imageCreditsMonthly: number;
  aiQuestionsMonthly: number;
  allowCustomColors: boolean;
  allowUpsellingPairings: boolean;
  allowMultipleMenus: boolean;
  analyticsTier: 'BASIC' | 'ADVANCED';
}

export const TRIAL_PLAN: TrialPlanDefinition = {
  key: TRIAL_PLAN_KEY,
  tier: 'TRIAL',
  name: 'Trial',
  trialDays: FREE_TRIAL_DAYS,
  priceMinor: 0,
  monthlyPriceFormatted: 'Free for 14 days',
  requiresPaymentMethod: false,
  tableLimit: 25,
  tableLimitLabel: 'Up to 25 tables',
  itemLimit: 100,
  imageCreditsMonthly: 15,
  aiQuestionsMonthly: 1000,
  allowCustomColors: true,
  allowUpsellingPairings: true,
  allowMultipleMenus: true,
  analyticsTier: 'ADVANCED',
};

export interface PlanDefinition {
  key: PlanKey;
  tier: 'STARTER' | 'GROWTH' | 'PRO';
  name: string;
  country: 'IN' | 'US';
  currency: 'INR' | 'USD';
  priceMinor: number; // discounted offer price in paise or cents
  monthlyPriceFormatted: string;
  originalPriceMinor: number; // regular doubled price before 50% launch offer
  originalPriceFormatted: string;
  discountPercent: number;
  tableLimit: number;
  tableLimitLabel: string;
  itemLimit: number;
  imageCreditsMonthly: number;
  aiQuestionsMonthly: number;
  allowCustomColors: boolean;
  allowUpsellingPairings: boolean;
  allowMultipleMenus: boolean;
  analyticsTier: 'BASIC' | 'ADVANCED';
}

export const PLAN_CATALOG: Record<PlanKey, PlanDefinition> = {
  IN_STARTER: {
    key: 'IN_STARTER',
    tier: 'STARTER',
    name: 'Starter (India)',
    country: 'IN',
    currency: 'INR',
    priceMinor: 99900,
    monthlyPriceFormatted: '₹999/mo',
    originalPriceMinor: 199800,
    originalPriceFormatted: '₹1,998/mo',
    discountPercent: 50,
    tableLimit: 10,
    tableLimitLabel: 'Up to 10 tables',
    itemLimit: 50,
    imageCreditsMonthly: 15,
    aiQuestionsMonthly: 1000,
    allowCustomColors: false,
    allowUpsellingPairings: false,
    allowMultipleMenus: false,
    analyticsTier: 'BASIC',
  },
  IN_GROWTH: {
    key: 'IN_GROWTH',
    tier: 'GROWTH',
    name: 'Growth (India)',
    country: 'IN',
    currency: 'INR',
    priceMinor: 179900,
    monthlyPriceFormatted: '₹1,799/mo',
    originalPriceMinor: 359800,
    originalPriceFormatted: '₹3,598/mo',
    discountPercent: 50,
    tableLimit: 25,
    tableLimitLabel: 'Up to 25 tables',
    itemLimit: 100,
    imageCreditsMonthly: 40,
    aiQuestionsMonthly: 3000,
    allowCustomColors: true,
    allowUpsellingPairings: true,
    allowMultipleMenus: false,
    analyticsTier: 'ADVANCED',
  },
  IN_PRO: {
    key: 'IN_PRO',
    tier: 'PRO',
    name: 'Pro (India)',
    country: 'IN',
    currency: 'INR',
    priceMinor: 269900,
    monthlyPriceFormatted: '₹2,699/mo',
    originalPriceMinor: 539800,
    originalPriceFormatted: '₹5,398/mo',
    discountPercent: 50,
    tableLimit: 9999, // 30+ tables (unlimited fair use)
    tableLimitLabel: '30+ tables (Unlimited)',
    itemLimit: 9999, // fair use
    imageCreditsMonthly: 100,
    aiQuestionsMonthly: 6000,
    allowCustomColors: true,
    allowUpsellingPairings: true,
    allowMultipleMenus: true,
    analyticsTier: 'ADVANCED',
  },
  US_STARTER: {
    key: 'US_STARTER',
    tier: 'STARTER',
    name: 'Starter (US)',
    country: 'US',
    currency: 'USD',
    priceMinor: 2900,
    monthlyPriceFormatted: '$29/mo',
    originalPriceMinor: 5800,
    originalPriceFormatted: '$58/mo',
    discountPercent: 50,
    tableLimit: 10,
    tableLimitLabel: 'Up to 10 tables',
    itemLimit: 50,
    imageCreditsMonthly: 15,
    aiQuestionsMonthly: 1000,
    allowCustomColors: false,
    allowUpsellingPairings: false,
    allowMultipleMenus: false,
    analyticsTier: 'BASIC',
  },
  US_GROWTH: {
    key: 'US_GROWTH',
    tier: 'GROWTH',
    name: 'Growth (US)',
    country: 'US',
    currency: 'USD',
    priceMinor: 5900,
    monthlyPriceFormatted: '$59/mo',
    originalPriceMinor: 11800,
    originalPriceFormatted: '$118/mo',
    discountPercent: 50,
    tableLimit: 25,
    tableLimitLabel: 'Up to 25 tables',
    itemLimit: 100,
    imageCreditsMonthly: 40,
    aiQuestionsMonthly: 3000,
    allowCustomColors: true,
    allowUpsellingPairings: true,
    allowMultipleMenus: false,
    analyticsTier: 'ADVANCED',
  },
  US_PRO: {
    key: 'US_PRO',
    tier: 'PRO',
    name: 'Pro (US)',
    country: 'US',
    currency: 'USD',
    priceMinor: 11900,
    monthlyPriceFormatted: '$119/mo',
    originalPriceMinor: 23800,
    originalPriceFormatted: '$238/mo',
    discountPercent: 50,
    tableLimit: 9999, // 30+ tables (unlimited fair use)
    tableLimitLabel: '30+ tables (Unlimited)',
    itemLimit: 9999, // fair use
    imageCreditsMonthly: 100,
    aiQuestionsMonthly: 6000,
    allowCustomColors: true,
    allowUpsellingPairings: true,
    allowMultipleMenus: true,
    analyticsTier: 'ADVANCED',
  },
};

export function getPlansForCountry(country: 'IN' | 'US'): PlanDefinition[] {
  return Object.values(PLAN_CATALOG).filter((p) => p.country === country);
}

/** Resolve a paid catalog plan or trial plan for a given plan key and billing region. */
export function getPlanDefinitionByKey(
  planKey?: string | null,
  country: 'IN' | 'US' = 'IN'
): PlanDefinition | TrialPlanDefinition {
  if (!planKey || planKey === TRIAL_PLAN_KEY) {
    return TRIAL_PLAN;
  }
  const exact = PLAN_CATALOG[planKey as PlanKey];
  if (exact && exact.country === country) {
    return exact;
  }
  const tierSuffix = String(planKey).replace(/^(IN|US)_/, '');
  const regionalKey = `${country}_${tierSuffix}` as PlanKey;
  if (regionalKey in PLAN_CATALOG) {
    return PLAN_CATALOG[regionalKey];
  }
  return exact || TRIAL_PLAN;
}

/** Validate whether a restaurant can add `tablesToAdd` tables under its active plan. */
export function checkTableLimitAllowance(params: {
  planKey?: string | null;
  country?: string | null;
  currentTableCount: number;
  tablesToAdd: number;
}): {
  allowed: boolean;
  isUnlimited: boolean;
  limit: number;
  remaining: number;
  plan: PlanDefinition | TrialPlanDefinition;
  error?: string;
} {
  const billingCountry: 'IN' | 'US' =
    String(params.country || '').toUpperCase() === 'US' ? 'US' : 'IN';
  const plan = getPlanDefinitionByKey(params.planKey, billingCountry);
  const isUnlimited = plan.tableLimit > 1000;

  if (isUnlimited) {
    return {
      allowed: true,
      isUnlimited: true,
      limit: plan.tableLimit,
      remaining: 9999,
      plan,
    };
  }

  const remaining = Math.max(0, plan.tableLimit - params.currentTableCount);
  if (params.currentTableCount + params.tablesToAdd > plan.tableLimit) {
    return {
      allowed: false,
      isUnlimited: false,
      limit: plan.tableLimit,
      remaining,
      plan,
      error: `Your ${plan.name} plan supports up to ${plan.tableLimit} tables (${params.currentTableCount}/${plan.tableLimit} used). Upgrade your plan in Billing for 25 or 30+ tables.`,
    };
  }

  return {
    allowed: true,
    isUnlimited: false,
    limit: plan.tableLimit,
    remaining,
    plan,
  };
}

export function formatCurrencyMinor(minor: number, currency: string = 'INR'): string {
  const amount = minor / 100;
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

