import React, { useState, useEffect } from 'react';
import { Camera } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  className?: string;
  aspectRatioClass?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt = 'Photography Asset',
  fallbackTitle = 'Visuna 影像资产',
  className = '',
  aspectRatioClass = 'aspect-[3/4]',
  ...rest
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={`w-full ${aspectRatioClass} bg-muted border border-border flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <div className="w-10 h-10 rounded-[2px] bg-secondary flex items-center justify-center text-muted-foreground mb-2">
          <Camera className="w-5 h-5" />
        </div>
        <p className="text-xs text-foreground font-medium truncate max-w-[85%]">{fallbackTitle}</p>
        <p className="text-xs text-muted-foreground mt-0.5">High-Resolution Visual Reference</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      {...rest}
    />
  );
};
