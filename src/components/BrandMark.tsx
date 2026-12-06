import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * WinMaid Option 02 — Origami W-Sweep (Pure transparent freeform silhouette, no square tile).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 256 256"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="wmUiLeft" x1="36" y1="54" x2="132" y2="210" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#93C5FD" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
      <linearGradient id="wmUiMid" x1="90" y1="90" x2="174" y2="210" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </linearGradient>
      <linearGradient id="wmUiWing" x1="140" y1="42" x2="230" y2="206" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="55%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </linearGradient>
    </defs>
    <path
      d="M36 74 C32 58 54 48 68 60 L108 166 C113 180 98 202 82 200 C66 198 58 184 54 168 Z"
      fill="url(#wmUiLeft)"
    />
    <path
      d="M84 198 L122 104 C128 90 144 90 150 104 L182 184 C188 198 168 212 154 200 L132 146 L108 200 C102 212 80 210 84 198 Z"
      fill="url(#wmUiMid)"
    />
    <path
      d="M154 198 C166 206 184 200 192 184 L230 82 C238 60 218 40 198 52 C182 62 178 82 172 104 L154 164 Z"
      fill="url(#wmUiWing)"
    />
    <path
      d="M196 66 C206 58 218 66 214 80 L182 166"
      stroke="#EFF6FF"
      strokeWidth="7"
      strokeLinecap="round"
      opacity="0.78"
    />
    <path
      d="M136 22 L145 45 L168 54 L145 63 L136 86 L127 63 L104 54 L127 45 Z"
      fill="currentColor"
      className="text-sky-400"
    />
    <circle cx="198" cy="204" r="10" fill="#F59E0B" />
  </svg>
);
