const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const SHORT_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const WEEKDAY_EN_TO_IDX: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
};

const WIB_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

function extractWibParts(date: Date) {
    const parts = WIB_PARTS_FORMATTER.formatToParts(date);
    const map: Record<string, string> = {};
    for (const part of parts) {
        if (part.type !== 'literal') {
            map[part.type] = part.value;
        }
    }

    const weekdayIdx = WEEKDAY_EN_TO_IDX[map.weekday] ?? 0;
    const monthNum = Math.max(1, Math.min(12, parseInt(map.month || '1', 10) || 1));
    const dayNum = String(parseInt(map.day || '1', 10) || 1).padStart(2, '0');
    const year = map.year || String(date.getFullYear());
    const hour = map.hour === '24' ? '00' : String(map.hour || '00').padStart(2, '0');
    const minute = String(map.minute || '00').padStart(2, '0');

    return {
        dayName: DAYS_ID[weekdayIdx] ?? '',
        shortDayName: SHORT_DAYS_ID[weekdayIdx] ?? '',
        dayNum,
        monthName: MONTHS_ID[monthNum - 1] ?? '',
        year,
        time: `${hour}:${minute}`,
    };
}

/**
 * Format timestamp (ISO date, Date object, or already formatted string) into Indonesian WIB.
 * Example full: "Selasa, 01 Des 2026 • 13:48 WIB"
 * Example compact: "Sel, 01 Des • 13:48 WIB"
 */
export function formatWibDateTime(value?: string | Date | null, compact: boolean = false): string {
    if (!value) return '';

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return '';
        if (trimmed.includes('WIB')) {
            return trimmed;
        }
    }

    const parsed = value instanceof Date ? value : new Date(value);
    if (isNaN(parsed.getTime())) {
        return typeof value === 'string' ? value : '';
    }

    const p = extractWibParts(parsed);

    if (compact) {
        return `${p.shortDayName}, ${p.dayNum} ${p.monthName} • ${p.time} WIB`;
    }

    return `${p.dayName}, ${p.dayNum} ${p.monthName} ${p.year} • ${p.time} WIB`;
}

export function formatCurrentWibDateTime(compact: boolean = false): string {
    return formatWibDateTime(new Date(), compact);
}
