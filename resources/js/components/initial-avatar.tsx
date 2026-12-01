import type { ReactNode } from 'react';
import { getAvatarInitial, getAvatarStyle } from '@/lib/avatar-color';

interface InitialAvatarProps {
    name?: string | null;
    seed?: string | null;
    fallback?: string;
    className?: string;
    title?: string;
    children?: ReactNode;
}

export function InitialAvatar({
    name,
    seed,
    fallback = 'U',
    className = 'size-8 text-xs',
    title,
    children,
}: InitialAvatarProps) {
    const initial = getAvatarInitial(name, fallback);
    const style = getAvatarStyle(seed || name || fallback);

    return (
        <div
            style={style}
            title={title || name || undefined}
            aria-label={name || undefined}
            className={`relative flex shrink-0 items-center justify-center rounded-full font-bold uppercase select-none shadow-2xs ring-1 ring-black/10 dark:ring-white/15 ${className}`}
        >
            <span>{initial}</span>
            {children}
        </div>
    );
}
