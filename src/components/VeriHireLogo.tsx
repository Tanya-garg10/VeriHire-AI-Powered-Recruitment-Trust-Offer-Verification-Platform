import React from 'react';

interface VeriHireLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  variant?: 'dark' | 'light';
}

export const VeriHireLogo: React.FC<VeriHireLogoProps> = ({
  className = '',
  size = 'md',
  showWordmark = true,
  variant = 'dark',
}) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-base' : 'text-sm';
  const wordmarkColor = variant === 'light' ? 'text-[#F5F3EA]' : 'text-[#111A35]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <path
          d="M18 2L5 6.8V16.8C5 25.1 10.6 31.8 18 34C25.4 31.8 31 25.1 31 16.8V6.8L18 2Z"
          fill={variant === 'light' ? '#C5F36A' : '#111A35'}
          stroke={variant === 'light' ? '#F5F3EA' : '#111A35'}
          strokeWidth="1.6"
        />
        <path
          d="M12.2 10H19.8L23.8 14V25H12.2V10Z"
          fill={variant === 'light' ? '#111A35' : '#FFFFFF'}
          stroke={variant === 'light' ? '#111A35' : '#111A35'}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M19.8 10V14H23.8"
          fill={variant === 'light' ? '#DCD6FF' : '#C5F36A'}
          stroke="#111A35"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M14.4 18.8L16.9 21.2L21.9 15.8"
          stroke={variant === 'light' ? '#C5F36A' : '#345BFF'}
          strokeWidth="2.3"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-extrabold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 ${wordmarkColor} ${textSize}`}
        >
          VERIHIRE
        </span>
      )}
    </span>
  );
};
