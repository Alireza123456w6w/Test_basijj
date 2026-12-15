import { useEffect, useState, type ReactNode } from 'react';
import { ImageOff } from 'lucide-react';

interface FramedImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  backdropClassName?: string;
  children?: ReactNode;
}

export function FramedImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  backdropClassName = '',
  children,
}: FramedImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-light-primary/90 ${className}`.trim()}>
      {!failed && src ? (
        <>
          <img
            src={src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-55 brightness-90 pointer-events-none select-none ${backdropClassName}`.trim()}
          />
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`relative z-[1] w-full h-full object-contain ${imgClassName}`.trim()}
          />
        </>
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="w-full h-full bg-light-surface-container flex flex-col items-center justify-center gap-1 p-gutter-sm text-center text-light-on-surface-variant"
        >
          <ImageOff className="w-6 h-6 opacity-60 shrink-0" aria-hidden="true" />
          <span className="font-label text-label-sm line-clamp-2 max-w-xs">{alt}</span>
        </div>
      )}
      {children}
    </div>
  );
}
