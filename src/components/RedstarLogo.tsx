interface RedstarLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function RedstarLogo({ variant = 'dark', size = 'md', className = '' }: RedstarLogoProps) {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-[22px]';
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0E0E10]';

  return (
    <span className={`inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M18 3.2L22.35 12.6L32.65 13.75L25.05 20.7L27.1 30.85L18 25.75L8.9 30.85L10.95 20.7L3.35 13.75L13.65 12.6L18 3.2Z"
          stroke="#E10D19"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M18 3.2L22.35 12.6L32.65 13.75L25.05 20.7L27.1 30.85L18 25.75V3.2Z"
          fill={variant === 'light' ? '#E10D19' : 'rgba(225, 13, 25, 0.14)'}
          fillOpacity={variant === 'light' ? 0.35 : 1}
        />
        <circle cx="18" cy="18.2" r="2.2" fill="#E10D19" />
      </svg>
      <span className={`font-display font-extrabold tracking-[-0.03em] leading-none ${textSize} ${textColor}`}>
        Redstar
      </span>
    </span>
  );
}
