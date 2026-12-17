import { useState } from 'react'
import { MapPin } from 'lucide-react'

interface DestinationImageProps {
  src: string
  alt: string
  label?: string
  gradient?: string
  className?: string
  aspectClass?: string
  priority?: boolean
}

/**
 * Responsive destination image with explicit aspect ratio to prevent layout shift
 * and an automatic branded gradient fallback so image containers are never empty.
 */
export function DestinationImage({
  src,
  alt,
  label,
  gradient = 'from-primary to-accent',
  className = '',
  aspectClass = 'aspect-video',
  priority = false,
}: DestinationImageProps) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${aspectClass} ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          width={1600}
          height={900}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-all duration-500 ${
            loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
          }`}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center gap-1 p-4 text-white"
        >
          <MapPin size={24} aria-hidden="true" />
          <span className="text-sm font-semibold">{label ?? alt}</span>
        </div>
      )}
    </div>
  )
}
