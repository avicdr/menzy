import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  checkTableLimitAllowance,
  getPlansForCountry,
  LAUNCH_OFFER,
  PLAN_CATALOG,
} from '../src/lib/payments/plans';
import { PricingCardsClient } from '../src/components/marketing/PricingCardsClient';

describe('Table-Based Pricing Tiers (10, 25, 30+ Tables) & 50% Launch Offer', () => {
  it('defines exact 10, 25, and 30+ table tiers with doubled original prices for both IN and US', () => {
    expect(LAUNCH_OFFER.discountPercent).toBe(50);
    expect(LAUNCH_OFFER.maxRestaurants).toBe(250);

    for (const region of ['IN', 'US'] as const) {
      const plans = getPlansForCountry(region);
      expect(plans.map((p) => p.tableLimit)).toEqual([10, 25, 9999]);
      expect(plans.map((p) => p.tableLimitLabel)).toEqual([
        'Up to 10 tables',
        'Up to 25 tables',
        '30+ tables (Unlimited)',
      ]);
      for (const plan of plans) {
        expect(plan.discountPercent).toBe(50);
        expect(plan.originalPriceMinor).toBe(plan.priceMinor * 2);
      }
    }

    expect(PLAN_CATALOG.IN_STARTER.originalPriceFormatted).toBe('₹1,998/mo');
    expect(PLAN_CATALOG.IN_STARTER.monthlyPriceFormatted).toBe('₹999/mo');
    expect(PLAN_CATALOG.IN_GROWTH.originalPriceFormatted).toBe('₹3,598/mo');
    expect(PLAN_CATALOG.IN_GROWTH.monthlyPriceFormatted).toBe('₹1,799/mo');
    expect(PLAN_CATALOG.IN_PRO.originalPriceFormatted).toBe('₹5,398/mo');
    expect(PLAN_CATALOG.IN_PRO.monthlyPriceFormatted).toBe('₹2,699/mo');

    expect(PLAN_CATALOG.US_STARTER.originalPriceFormatted).toBe('$58/mo');
    expect(PLAN_CATALOG.US_STARTER.monthlyPriceFormatted).toBe('$29/mo');
    expect(PLAN_CATALOG.US_GROWTH.originalPriceFormatted).toBe('$118/mo');
    expect(PLAN_CATALOG.US_GROWTH.monthlyPriceFormatted).toBe('$59/mo');
    expect(PLAN_CATALOG.US_PRO.originalPriceFormatted).toBe('$238/mo');
    expect(PLAN_CATALOG.US_PRO.monthlyPriceFormatted).toBe('$119/mo');
  });

  it('enforces 10-table Starter cap, 25-table Growth/Trial cap, and allows 30+ tables on Pro', () => {
    const starterOk = checkTableLimitAllowance({
      planKey: 'IN_STARTER',
      country: 'IN',
      currentTableCount: 9,
      tablesToAdd: 1,
    });
    expect(starterOk.allowed).toBe(true);
    expect(starterOk.remaining).toBe(1);

    const starterBlocked = checkTableLimitAllowance({
      planKey: 'IN_STARTER',
      country: 'IN',
      currentTableCount: 10,
      tablesToAdd: 1,
    });
    expect(starterBlocked.allowed).toBe(false);
    expect(starterBlocked.limit).toBe(10);
    expect(starterBlocked.error).toContain('up to 10 tables');

    const growthOk = checkTableLimitAllowance({
      planKey: 'US_GROWTH',
      country: 'US',
      currentTableCount: 20,
      tablesToAdd: 5,
    });
    expect(growthOk.allowed).toBe(true);

    const growthBlocked = checkTableLimitAllowance({
      planKey: 'US_GROWTH',
      country: 'US',
      currentTableCount: 24,
      tablesToAdd: 2,
    });
    expect(growthBlocked.allowed).toBe(false);
    expect(growthBlocked.limit).toBe(25);

    const proUnlimited = checkTableLimitAllowance({
      planKey: 'IN_PRO',
      country: 'IN',
      currentTableCount: 45,
      tablesToAdd: 15,
    });
    expect(proUnlimited.allowed).toBe(true);
    expect(proUnlimited.isUnlimited).toBe(true);
  });

  it('renders slashed doubled prices, 50% off for first 250 restaurants, and 10/25/30+ table labels', () => {
    const html = renderToStaticMarkup(
      React.createElement(PricingCardsClient, {
        authoritativeGeo: true,
        initialPlans: getPlansForCountry('IN'),
        freeTrialEnabled: true,
        sectionId: 'pricing',
      })
    );

    expect(html).toContain('First 250 restaurants');
    expect(html).toContain('50% OFF');
    expect(html).toContain('Up to 10 tables');
    expect(html).toContain('Up to 25 tables');
    expect(html).toContain('30+ tables');
    expect(html).toContain('₹1,998/mo');
    expect(html).toContain('₹999');
    expect(html).toContain('₹3,598/mo');
    expect(html).toContain('₹1,799');
    expect(html).toContain('₹5,398/mo');
    expect(html).toContain('₹2,699');
  });
});
