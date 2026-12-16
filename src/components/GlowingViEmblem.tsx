import React, { useId, useState } from 'react';

interface GlowingViEmblemProps {
  size?: 'badge' | 'showcase';
  className?: string;
}

export const GlowingViEmblem: React.FC<GlowingViEmblemProps> = ({
  size = 'badge',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const uid = useId().replace(/:/g, '');
  const isShowcase = size === 'showcase';

  const containerSize = isShowcase
    ? 'w-20 h-20 rounded-[22px]'
    : 'w-5 h-5 rounded-[6px]';

  const glowShadow = isShowcase
    ? 'drop-shadow-[0_10px_22px_rgba(190,24,93,0.34)]'
    : 'drop-shadow-[0_2px_6px_rgba(190,24,93,0.32)]';

  const imgSrc = isShowcase
    ? '/assets/aistudio/1797095262457_d362723b.png'
    : '/pwa-192x192.png';

  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden shrink-0 select-none ${containerSize} ${glowShadow} ${className}`}
      aria-hidden="true"
    >
      {!imgFailed ? (
        <img
          src={imgSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id={`vi-grad-${uid}`}
              x1="60"
              y1="24"
              x2="60"
              y2="96"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="45%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="#140622" />
          <path
            d="M24 30 H44 L40 35 L52 75 L64 35 L60 30 H76 L72 35 L55 92 H47 L30 35 Z"
            fill={`url(#vi-grad-${uid})`}
          />
          <path
            d="M78 30 H96 L93 35 V87 L96 92 H78 L81 87 V35 Z"
            fill={`url(#vi-grad-${uid})`}
          />
        </svg>
      )}
    </span>
  );
};
