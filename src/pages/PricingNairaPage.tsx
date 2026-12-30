import { Check } from 'lucide-react';
import { PricingWaveBackground } from '../components/WaveBackgrounds';
import { NIGERIAN_PLANS, type SubscriptionTier } from '../lib/redstarTypes';

interface PricingNairaPageProps {
  currentPlan?: SubscriptionTier;
  onSelectPlan: (plan: SubscriptionTier) => void;
}

export function PricingNairaPage({ currentPlan, onSelectPlan }: PricingNairaPageProps) {
  return (
    <section className="relative bg-white min-h-[calc(100vh-140px)] overflow-hidden pt-14 md:pt-18 pb-36">
      <PricingWaveBackground />

      <div className="relative z-10 max-w-[1120px] mx-auto px-5 md:px-10">
        <div className="text-center max-w-[600px] mx-auto mb-14 space-y-3">
          <h1 className="font-display font-extrabold tracking-[-0.03em] text-[36px] sm:text-[46px] text-[#0E0E10] leading-[1.08]">
            Simple pricing in <span className="text-[#E10D19]">Naira</span>
          </h1>
          <p className="text-[16px] text-[#52525B]">
            Affordable plans made for Nigerian students — start free and upgrade anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8 items-stretch">
          {NIGERIAN_PLANS.map((plan) => {
            const isActive = currentPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`relative bg-white rounded-2xl px-8 py-9 flex flex-col transition-shadow ${
                  plan.popular
                    ? 'border-2 border-[#E10D19] shadow-[0_20px_44px_rgba(225,13,25,0.14)] md:-mt-2 md:mb-2'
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
                  <h2 className="font-display font-bold text-[22px] text-[#0E0E10]">{plan.name}</h2>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display font-extrabold text-[38px] leading-none tracking-[-0.03em] text-[#0E0E10] tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-[15px] font-medium text-[#52525B]">{plan.cadence}</span>
                  </div>
                </div>

                <ul className="mt-7 mb-9 space-y-3.5 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-3 text-[15px] text-[#27272A]">
                      <Check className="w-5 h-5 text-[#E10D19] shrink-0" strokeWidth={2.7} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className={`cursor-pointer w-full py-3.5 rounded-full font-bold text-[15px] transition-colors ${
                    isActive
                      ? 'bg-[#0E0E10] text-white'
                      : plan.popular
                        ? 'bg-[#E10D19] hover:bg-[#C30B16] text-white shadow-[0_8px_20px_rgba(225,13,25,0.24)]'
                        : 'bg-white hover:bg-neutral-50 text-[#111113] border-[1.5px] border-[#1F1F23]'
                  }`}
                >
                  {isActive ? 'Current Plan' : plan.buttonLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
