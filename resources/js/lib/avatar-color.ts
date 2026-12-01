import type { CSSProperties } from 'react';

const AVATAR_GRADIENTS = [
    'linear-gradient(135deg, #f43f5e 0%, #db2777 100%)', // Rose -> Pink
    'linear-gradient(135deg, #f97316 0%, #d97706 100%)', // Orange -> Amber
    'linear-gradient(135deg, #10b981 0%, #0d9488 100%)', // Emerald -> Teal
    'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)', // Sky -> Blue
    'linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)', // Indigo -> Violet
    'linear-gradient(135deg, #a855f7 0%, #c026d3 100%)', // Purple -> Fuchsia
    'linear-gradient(135deg, #14b8a6 0%, #0284c7 100%)', // Teal -> Sky
    'linear-gradient(135deg, #ef4444 0%, #ea580c 100%)', // Red -> Orange
    'linear-gradient(135deg, #ec4899 0%, #9333ea 100%)', // Pink -> Purple
    'linear-gradient(135deg, #06b6d4 0%, #4f46e5 100%)', // Cyan -> Indigo
    'linear-gradient(135deg, #22c55e 0%, #059669 100%)', // Green -> Emerald
    'linear-gradient(135deg, #d946ef 0%, #e11d48 100%)', // Fuchsia -> Rose
];

/**
 * Extract the single leading initial character from a user name or identifier.
 */
export function getAvatarInitial(name?: string | null, fallback = 'U'): string {
    const trimmed = (name || '').trim();
    if (!trimmed) {
        return (Array.from(fallback.trim())[0] || 'U').toUpperCase();
    }

    const match = trimmed.match(/[\p{L}\p{N}]/u);
    const firstChar = match ? match[0] : Array.from(trimmed)[0];

    return (firstChar || fallback).toUpperCase();
}

/**
 * Deterministic hash so each user/visitor consistently keeps the same vibrant gradient.
 */
export function getAvatarGradient(seed?: string | null): string {
    const normalized = (seed || 'user').trim().toLowerCase() || 'user';
    let hash = 2166136261;

    for (let i = 0; i < normalized.length; i++) {
        hash ^= normalized.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    const index = Math.abs(hash) % AVATAR_GRADIENTS.length;
    return AVATAR_GRADIENTS[index];
}

export function getAvatarStyle(seed?: string | null): CSSProperties {
    return {
        backgroundImage: getAvatarGradient(seed),
        color: '#ffffff',
        textShadow: '0 1px 1px rgba(0, 0, 0, 0.18)',
    };
}
