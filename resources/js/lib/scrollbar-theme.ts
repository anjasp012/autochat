import type { CSSProperties } from 'react';

interface RgbColor {
    r: number;
    g: number;
    b: number;
}

function parseHexColor(color?: string | null): RgbColor | null {
    if (!color) {
        return null;
    }

    const cleaned = color.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(cleaned)) {
        return {
            r: parseInt(cleaned[0] + cleaned[0], 16),
            g: parseInt(cleaned[1] + cleaned[1], 16),
            b: parseInt(cleaned[2] + cleaned[2], 16),
        };
    }

    if (/^[0-9a-f]{6}$/i.test(cleaned)) {
        return {
            r: parseInt(cleaned.slice(0, 2), 16),
            g: parseInt(cleaned.slice(2, 4), 16),
            b: parseInt(cleaned.slice(4, 6), 16),
        };
    }

    return null;
}

function colorDistance(a: RgbColor, b: RgbColor): number {
    return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function toRgba(rgb: RgbColor, alpha: number): string {
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function getChatScrollbarStyle(
    headerColor?: string | null,
    bgColor?: string | null,
    fallbackThumbColor?: string | null
): CSSProperties {
    const trackColor = bgColor?.trim() || '#FFF9E6';
    const trackRgb = parseHexColor(trackColor);
    const headerRgb = parseHexColor(headerColor);
    const fallbackRgb = parseHexColor(fallbackThumbColor);

    let thumbBase = headerRgb;
    if (thumbBase && trackRgb && colorDistance(thumbBase, trackRgb) < 42) {
        thumbBase = fallbackRgb || { r: 100, g: 116, b: 139 };
    }

    const thumb = thumbBase
        ? toRgba(thumbBase, 0.72)
        : headerColor?.trim() || 'rgba(115, 115, 115, 0.45)';
    const thumbHover = thumbBase
        ? toRgba(thumbBase, 0.95)
        : headerColor?.trim() || 'rgba(115, 115, 115, 0.72)';

    return {
        '--chat-scroll-track': trackColor,
        '--chat-scroll-thumb': thumb,
        '--chat-scroll-thumb-hover': thumbHover,
    } as CSSProperties;
}
