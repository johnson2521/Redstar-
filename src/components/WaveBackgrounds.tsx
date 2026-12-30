export function LandingWaveBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Subtle left edge red vertical ribbon */}
      <svg
        viewBox="0 0 120 560"
        fill="none"
        className="hidden md:block absolute left-0 top-12 w-12 lg:w-16 h-[72%]"
        preserveAspectRatio="none"
      >
        <path d="M0 0L42 150C54 205 18 290 0 360V0Z" fill="#E10D19" fillOpacity="0.92" />
      </svg>

      {/* Bottom sweeping black & red wave curves matching the landing mockup */}
      <svg
        viewBox="0 0 1440 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 left-0 w-full h-[180px] md:h-[235px]"
        preserveAspectRatio="none"
      >
        {/* Right rising bright red curve */}
        <path
          d="M930 280C1060 225 1230 100 1440 16V280H930Z"
          fill="#E10D19"
        />
        {/* Soft lower red highlight sweep */}
        <path
          d="M680 280C930 250 1160 218 1440 148V280H680Z"
          fill="#C90A14"
        />
        {/* Bottom-left sweeping black wave */}
        <path
          d="M0 72C125 155 245 236 470 255C695 274 960 262 1190 280H0V72Z"
          fill="#0B0B0D"
        />
        {/* Bottom-left inner crimson accent ribbon */}
        <path
          d="M0 204C90 232 165 256 300 280H0V204Z"
          fill="#E10D19"
          fillOpacity="0.92"
        />
      </svg>
    </div>
  );
}

export function PricingWaveBackground() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[150px] overflow-hidden select-none" aria-hidden="true">
      <svg
        viewBox="0 0 1440 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        preserveAspectRatio="none"
      >
        {/* Bottom-left black curve */}
        <path
          d="M0 10C155 82 325 130 560 124C860 116 1160 55 1440 34V160H0V10Z"
          fill="#0D0D10"
        />
        {/* Sweeping bright red wave ribbon across bottom */}
        <path
          d="M0 132C195 140 385 132 610 108C850 82 1100 62 1440 94V160H0V132Z"
          fill="#E10D19"
        />
      </svg>
    </div>
  );
}

export function AuthWaveBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden select-none -z-0" aria-hidden="true">
      {/* Left bottom diagonal red & black wave */}
      <svg
        viewBox="0 0 640 380"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 left-0 w-[62%] max-w-[780px] h-auto"
        preserveAspectRatio="xMinYMax slice"
      >
        <path d="M0 40C140 135 280 230 580 380H0V40Z" fill="#0B0B0E" />
        <path d="M0 190C110 210 210 270 390 380H0V190Z" fill="#E10D19" />
      </svg>

      {/* Right bottom red corner wave */}
      <svg
        viewBox="0 0 560 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 right-0 w-[44%] max-w-[580px] h-auto"
        preserveAspectRatio="xMaxYMax slice"
      >
        <path d="M560 60C430 165 250 220 40 280H560V60Z" fill="#E10D19" />
        <path d="M560 175C470 215 360 245 240 280H560V175Z" fill="#0B0B0E" />
      </svg>
    </div>
  );
}
