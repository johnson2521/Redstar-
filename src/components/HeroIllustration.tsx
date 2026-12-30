interface HeroIllustrationProps {
  compact?: boolean;
}

export function HeroIllustration({ compact = false }: HeroIllustrationProps) {
  return (
    <div className={`relative w-full mx-auto select-none ${compact ? 'max-w-[290px]' : 'max-w-[540px]'}`}>
      <svg
        viewBox="0 0 600 410"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto drop-shadow-[0_22px_40px_rgba(12,12,14,0.12)]"
        role="img"
        aria-label="Laptop displaying a red microphone and soundwaves with a graduation cap"
      >
        {/* Soft blush curved backdrop matching reference */}
        <path
          d="M70 190C80 95 210 38 355 56C470 70 555 125 568 235C582 350 475 390 305 380C160 372 58 310 70 190Z"
          fill="#FCECEF"
          fillOpacity="0.88"
        />

        {/* Subtle floating sound arc hints */}
        <ellipse cx="305" cy="346" rx="225" ry="20" fill="#141417" fillOpacity="0.14" />

        {/* Laptop lid outer bezel (angled 3/4 view matching reference) */}
        <g transform="rotate(-3.2 315 210)">
          <rect
            x="150"
            y="84"
            width="326"
            height="218"
            rx="18"
            fill="#141417"
            stroke="#09090B"
            strokeWidth="4"
          />
          {/* Screen rim highlight */}
          <rect
            x="154"
            y="88"
            width="318"
            height="210"
            rx="14"
            stroke="#2C2C32"
            strokeWidth="1.5"
          />
          {/* Webcam dot */}
          <circle cx="313" cy="96" r="2.6" fill="#3A3A42" />

          {/* Crisp white screen */}
          <rect x="166" y="106" width="294" height="178" rx="6" fill="#FFFFFF" />

          {/* Faint pink waveform glow inside screen */}
          <ellipse cx="313" cy="196" rx="92" ry="62" fill="#FFF3F4" />

          {/* Left soundwave bars (bright red matching reference) */}
          <rect x="234" y="185" width="5.5" height="24" rx="2.75" fill="#E10D19" />
          <rect x="245" y="170" width="5.5" height="54" rx="2.75" fill="#E10D19" />
          <rect x="256" y="179" width="5.5" height="36" rx="2.75" fill="#E10D19" />
          <rect x="267" y="164" width="5.5" height="66" rx="2.75" fill="#E10D19" />
          <rect x="278" y="189" width="5.5" height="16" rx="2.75" fill="#E10D19" />

          {/* Right soundwave bars */}
          <rect x="342" y="189" width="5.5" height="16" rx="2.75" fill="#E10D19" />
          <rect x="353" y="164" width="5.5" height="66" rx="2.75" fill="#E10D19" />
          <rect x="364" y="179" width="5.5" height="36" rx="2.75" fill="#E10D19" />
          <rect x="375" y="170" width="5.5" height="54" rx="2.75" fill="#E10D19" />
          <rect x="386" y="185" width="5.5" height="24" rx="2.75" fill="#E10D19" />

          {/* Center Red Microphone Icon */}
          <rect x="295" y="142" width="36" height="68" rx="18" fill="#E10D19" />
          {/* Subtle highlight on mic capsule */}
          <rect x="303" y="150" width="6" height="28" rx="3" fill="#FF5C65" fillOpacity="0.45" />
          {/* U-shaped mic cradle */}
          <path
            d="M286 191C286 207.5 298.1 221 313 221C327.9 221 340 207.5 340 191"
            stroke="#E10D19"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Mic stand stem & base */}
          <line x1="313" y1="221" x2="313" y2="242" stroke="#E10D19" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="295" y1="242" x2="331" y2="242" stroke="#E10D19" strokeWidth="6.5" strokeLinecap="round" />
        </g>

        {/* Laptop keyboard base deck */}
        <path
          d="M150 295L482 280L538 338C542 342 539 348 533 348L62 348C56 348 53 341 58 336L150 295Z"
          fill="#1B1B1F"
        />
        <path
          d="M58 336L538 338L534 352C532 356 528 358 523 358L71 358C65 358 60 355 58 350L58 336Z"
          fill="#0C0C0F"
        />
        {/* Keyboard row lines */}
        <path d="M168 302L464 290" stroke="#35353D" strokeWidth="5" strokeLinecap="round" />
        <path d="M148 313L482 302" stroke="#35353D" strokeWidth="5" strokeLinecap="round" />
        <path d="M126 324L500 315" stroke="#35353D" strokeWidth="5" strokeLinecap="round" />
        {/* Trackpad */}
        <path d="M248 329L362 325L372 341L242 341Z" fill="#2A2A31" />
        {/* Front thumb notch */}
        <rect x="276" y="346" width="58" height="4" rx="2" fill="#32323A" />

        {/* Graduation Cap resting on top-right corner of laptop (black & red matching reference) */}
        <g transform="translate(422, 16) rotate(22)">
          {/* Lower skull cap band */}
          <path d="M14 58C14 58 18 82 54 84C90 86 96 62 96 62L92 40L18 38L14 58Z" fill="#17171B" />
          {/* Red band trim */}
          <path d="M15 62C24 72 42 75 54 75C68 75 84 72 95 62L94 70C84 79 68 83 54 83C42 83 24 79 14 70L15 62Z" fill="#E10D19" />
          {/* Diamond mortarboard top */}
          <path d="M55 4L118 33L55 58L-8 31L55 4Z" fill="#E10D19" />
          {/* Slight dark underside sheen for depth */}
          <path d="M55 8L111 33L55 54L-1 31L55 8Z" fill="#CC0A15" />
          {/* Center button */}
          <ellipse cx="55" cy="31" rx="5" ry="3.2" fill="#111114" />
          {/* Tassel string */}
          <path
            d="M55 31C72 34 88 46 93 66L95 89"
            stroke="#111114"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          {/* Tassel bob */}
          <path d="M90 88H100L103 108H87L90 88Z" fill="#111114" />
          <path d="M89 86H101V91H89V86Z" fill="#E10D19" />
        </g>
      </svg>
    </div>
  );
}
