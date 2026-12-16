import { useState } from 'react';
import { UserRound } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#EDF4EF] text-[#1B6B4A] ${className}`}
      >
        <UserRound className="w-8 h-8 opacity-75" />
        {fallbackLabel && (
          <span className="mt-1 text-xs font-medium text-[#4A6357]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      loading="lazy"
      decoding="async"
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
