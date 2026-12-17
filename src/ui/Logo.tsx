import React from 'react';

export const Logo: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="ObNazorat"
    className="shrink-0"
  >
    <defs>
      <linearGradient id="obGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#0d9488" />
      </linearGradient>
    </defs>
    <path
      d="M20 3.5C20 3.5 8.5 16.2 8.5 24.2C8.5 30.8 13.65 36 20 36C26.35 36 31.5 30.8 31.5 24.2C31.5 16.2 20 3.5 20 3.5Z"
      fill="url(#obGrad)"
    />
    <path
      d="M14.5 24.2L18.3 28L26 19.5"
      stroke="#FFFFFF"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
