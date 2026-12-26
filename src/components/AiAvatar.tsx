import { useState } from 'react';
import { Bot } from 'lucide-react';

export const AI_AVATAR_SRC = '/assets/aistudio/image_4269ba54__1__a7c4ac0b.jpg';

interface AiAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'card';
  active?: boolean;
  crunchMode?: boolean;
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<NonNullable<AiAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-full',
  sm: 'h-9 w-9 rounded-full',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
  card: 'h-48 w-full max-w-[260px] rounded-2xl',
};

export function AiAvatar({
  size = 'sm',
  active = false,
  crunchMode = false,
  className = '',
  alt = 'مِداد — رفيق المذاكرة الذكي',
}: AiAvatarProps) {
  const [failed, setFailed] = useState(false);

  const ringClass = active
    ? crunchMode
      ? 'ring-2 ring-rose-500 ring-offset-2 ring-offset-[var(--bg-surface)]'
      : 'ring-2 ring-sky-400 ring-offset-2 ring-offset-[var(--bg-surface)]'
    : 'border border-[var(--border-hairline)]';

  if (failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] ${SIZE_CLASSES[size]} ${ringClass} ${className}`}
      >
        <Bot className={size === 'xs' ? 'h-3.5 w-3.5' : size === 'card' ? 'h-12 w-12' : 'h-5 w-5'} />
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 overflow-hidden bg-[#111827] transition-all duration-200 ${SIZE_CLASSES[size]} ${ringClass} ${className}`}
    >
      <img
        src={AI_AVATAR_SRC}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${size === 'card' ? 'object-[50%_28%]' : 'object-[50%_22%] scale-[1.45]'}`}
      />
    </div>
  );
}
