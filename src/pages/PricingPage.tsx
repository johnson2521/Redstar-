import { Check } from 'lucide-react';
import { PricingWaveBackground } from '../components/WaveBackgrounds';
import type { PlanId } from '../lib/types';

interface PricingPageProps {
  onSelectPlan: (plan: PlanId) => void;
}

const PRICING_PLANS: Array<{
  id: PlanId;
  name: string;
  price: string;
  features: string[];
  popular?: boolean;
}> = [
  {
    id: 'free',
    name: 'Free Plan',
    price: '$0',
    features: ['Record up to 5 hours', 'Basic transcription', 'Access on web'],
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: '$9.99',
    popular: true,
    features: ['Unlimited recording', 'Advanced transcription', 'Priority support'],
  },
  {
    id: 'student',
    name: 'Student Plan',
    price: '$4.99',
    features: ['Record up to 20 hours', 'Premium features', 'Student support'],
  },
];

export function PricingPage({ onSelectPlan }: PricingPageProps) {
  return (
    <section className="relative bg-white min-h-[calc(100vh-76px)] overflow-hidden pb-36 pt-14 md:pt-16">
      <PricingWaveBackground />

      <div className="relative z-10 max-w-[1120px] mx-auto px-6 md:px-10">
        <div className="text-center max-w-[620px] mx-auto mb-14">
          <h1 className="font-display font-extrabold tracking-[-0.03em] text-[36px] sm:text-[44px] text-[#0E0E10] leading-[1.1]">
            Simple, Transparent Pricing
          </h1>
          <p className="mt-3 text-[17px] text-[#27272A]">
            Choose the plan that fits your learning needs.
          </p>
        </div>

        {/* EXACT 3-COLUMN ORDER: Free Plan | Pro Plan (Most Popular) | Student Plan */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8 items-stretch">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col bg-white rounded-2xl px-8 py-9 transition-shadow ${
                plan.popular
                  ? 'border-2 border-[#E10D19] shadow-[0_18px_40px_rgba(225,13,25,0.12)] md:-mt-2 md:mb-2'
                  : 'border border-neutral-200 shadow-[0_10px_28px_rgba(12,12,14,0.06)]'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className="inline-block px-5 py-1 rounded-full bg-[#E10D19] text-white text-[13px] font-bold whitespace-nowrap shadow-[0_6px_14px_rgba(225,13,25,0.28)]">
                    Most Popular
                  </span>
                </div>
              )}

              <div>
                <h2 className="font-display font-bold text-[22px] text-[#111113]">{plan.name}</h2>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-display font-extrabold text-[40px] leading-none tracking-[-0.03em] text-[#0E0E10] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-[16px] font-semibold text-[#18181B]">/month</span>
                </div>
              </div>

              <ul className="mt-7 mb-9 space-y-4 flex-1">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-3 text-[15px] text-[#27272A]">
                    <Check className="w-5 h-5 text-[#E10D19] shrink-0" strokeWidth={2.8} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onSelectPlan(plan.id)}
                className={`cursor-pointer w-full py-3 rounded-xl font-bold text-[15px] transition-colors ${
                  plan.popular
                    ? 'bg-[#E10D19] hover:bg-[#C30B16] text-white shadow-[0_8px_18px_rgba(225,13,25,0.24)]'
                    : 'bg-white hover:bg-neutral-50 text-[#111113] border border-[#1F1F23]'
                }`}
              >
                Get Started
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
