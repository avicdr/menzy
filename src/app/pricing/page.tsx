import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import { headers } from 'next/headers';
import { getPlansForCountry, type PlanDefinition } from '@/lib/payments/plans';
import { resolveVisitorRegion } from '@/lib/geo/region-server';
import { generateSEOMetadata } from '@/lib/seo';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema, buildSoftwareApplicationSchema } from '@/lib/seo-schema';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { PricingCardsClient } from '@/components/marketing/PricingCardsClient';
import { SUPPORT_EMAIL_DISPLAY } from '@/lib/support/contact';
import { getFreeTrialEnabled } from '@/lib/billing/subscription-access';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Digital Menu Software Pricing (10, 25 & 30+ Tables) — Menzy',
  description: 'Simple table-based pricing for 10 tables, 25 tables, and 30+ tables — 50% off for the first 250 restaurants. Zero per-order commissions and regional INR/USD billing.',
  path: '/pricing',
  keywords: ['digital menu software pricing', 'qr menu software pricing', 'restaurant table ordering pricing', 'Menzy plans'],
});

const PRICING_FAQS = [
  { question: 'How does the 50% off offer for the first 250 restaurants work?', answer: 'Our launch offer gives the first 250 restaurants 50% off standard monthly rates across all table tiers — Starter (10 tables), Growth (25 tables), and Pro (30+ tables). Standard prices are slashed in half on every plan card.' },
  { question: 'How does the 14-day free Trial plan work?', answer: 'Every new venue signup or claimed demo starts automatically on our 14-day free Trial plan with up to 25 tables and zero card required. Once the 14 days end, ordering and dashboard features pause until you activate a paid subscription inside Billing.' },
  { question: 'Does Menzy charge per-order commission fees?', answer: 'No. Menzy operates strictly on predictable flat monthly plans billed via Razorpay based on table count (10, 25, or 30+ tables). You keep 100% of every table order placed through your digital menu.' },
  { question: 'Who can I contact for setup or onboarding queries?', answer: `For setup assistance, demo menu migration, or billing help, email our setup support team at ${SUPPORT_EMAIL_DISPLAY}.` },
  { question: 'Are canonical 3D dish illustrations counted against monthly image credits?', answer: 'No. Reusing verified food artwork from the shared canonical library is included across all plans. Monthly custom 3D credits are only used when generating bespoke new illustrations.' },
  { question: 'Can we upgrade as we add more tables?', answer: 'Yes. Start on 10 tables (Starter), move up to 25 tables (Growth), or unlock 30+ / unlimited tables (Pro) anytime inside your owner console Billing tab.' },
];

const tierNotes = [
  ['Starter · Up to 10 tables', '50% off launch offer for cafes and small dining rooms with up to 10 tables: 50 dishes, signed QR & NFC tents, and essential analytics.'],
  ['Growth · Up to 25 tables', '50% off launch offer for busy dining rooms with up to 25 tables: 100 dishes, custom brand controls, pairing recommendations, and advanced insights.'],
  ['Pro · 30+ tables', '50% off launch offer for larger restaurants and hospitality groups with 30+ tables: unlimited tables, unlimited dishes, multiple menus, and top AI allowances.'],
];

export default async function PricingPage() {
  const geo = await resolveVisitorRegion(await headers());
  const initialPlans: PlanDefinition[] | null = geo.authoritative ? getPlansForCountry(geo.region) : null;
  const freeTrialEnabled = await getFreeTrialEnabled();
  const pricingFaqs = freeTrialEnabled
    ? PRICING_FAQS
    : [
        { question: 'Can I start a free trial?', answer: 'Free trials are currently paused. Create your workspace and choose Starter, Growth, or Pro in Billing to publish and operate your menu.' },
        ...PRICING_FAQS.slice(1),
      ];

  return (
    <div className="marketing-site pricing-page">
      <JsonLd data={[buildSoftwareApplicationSchema({ urlPath: '/pricing', pricingPlans: initialPlans || undefined }), buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Pricing', path: '/pricing' }]), buildFaqSchema(pricingFaqs)]} />
      <MarketingHeader />
      <main id="main-content">
        <section className="pricing-hero" data-enter>
          <div className="marketing-frame pricing-hero-grid">
            <div className="pricing-hero-copy">
              <nav aria-label="Breadcrumb" className="subpage-breadcrumb"><Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true" /><span>Pricing</span></nav>
              <p className="eyebrow"><span className="eyebrow-mark" /> Plans for real service teams</p>
              <h1>Priced for 10, 25,<br /><em>or 30+ tables.</em></h1>
              <p>50% off for the first 250 restaurants in INR and USD, with zero per-order commission.</p>
            </div>
            <div className="subpage-signal" aria-label="Menzy pricing overview">
              <div className="signal-head"><span>Menzy pricing</span><span>50% OFF • First 250</span></div>
              <div className="signal-line" />
              <div className="signal-cards-grid">
                <div className="signal-card">
                  <div className="signal-card-top">
                    <span className="signal-index">01</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </div>
                  <b>{freeTrialEnabled ? '50% off first 250' : '50% off launch offer'}</b>
                  <small>{freeTrialEnabled ? 'Standard rates slashed in half, plus 14-day free trial with no card needed.' : 'Regular rates crossed out for the first 250 restaurants.'}</small>
                </div>
                <div className="signal-card">
                  <div className="signal-card-top">
                    <span className="signal-index">02</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </div>
                  <b>Zero commission</b>
                  <small>Keep 100% of order revenue with flat monthly pricing.</small>
                </div>
                <div className="signal-card">
                  <div className="signal-card-top">
                    <span className="signal-index">03</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </div>
                  <b>Scale by table count</b>
                  <small>Pick 10 tables, 25 tables, or 30+ tables and upgrade anytime.</small>
                </div>
              </div>
            </div>
          </div>
        </section>
        <PricingCardsClient authoritativeGeo={geo.authoritative} initialPlans={initialPlans} freeTrialEnabled={freeTrialEnabled} sectionId="pricing-catalog" asH1 heading="" subheading="" eyebrow="" />
        <section className="pricing-tier-section"><div className="marketing-frame"><div className="subpage-section-heading"><p className="section-kicker">What changes as you grow</p><div><h2>One operating system, three sensible steps.</h2><p className="section-intro">Pick the allowance that matches the menu and service you run today.</p></div></div><div className="pricing-tier-list">{tierNotes.map(([name, detail], index) => <div key={name}><span>{String(index + 1).padStart(2, '0')}</span><h3>{name}</h3><p>{detail}</p></div>)}</div></div></section>
        <section className="pricing-faq"><div className="marketing-frame faq-grid"><div><p className="section-kicker">Pricing questions</p><h2>Clear answers before you commit.</h2></div><div className="faq-list">{pricingFaqs.map((faq) => <details key={faq.question}><summary>{faq.question}<ChevronDown size={18} /></summary><p>{faq.answer}</p></details>)}</div></div></section>
      </main>
      <MarketingFooter />
    </div>
  );
}
