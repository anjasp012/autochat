<?php

namespace App\Support;

use Carbon\CarbonInterface;

class WibDate
{
    /**
     * @var array<int, string>
     */
    private const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    /**
     * @var array<int, string>
     */
    private const SHORT_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    /**
     * @var array<int, string>
     */
    private const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    /**
     * Format a date/time into full Indonesian day, date, and HH:mm WIB.
     */
    public static function formatDateTime(?CarbonInterface $date): string
    {
        if (! $date) {
            return '';
        }

        $wib = $date->copy()->timezone('Asia/Jakarta');
        $dayName = self::DAYS[$wib->dayOfWeek] ?? '';
        $monthName = self::MONTHS[$wib->month - 1] ?? $wib->format('M');

        return sprintf(
            '%s, %02d %s %s • %s WIB',
            $dayName,
            $wib->day,
            $monthName,
            $wib->format('Y'),
            $wib->format('H:i'),
        );
    }

    /**
     * Format a compact Indonesian day, date, and HH:mm WIB label.
     */
    public static function formatCompact(?CarbonInterface $date): string
    {
        if (! $date) {
            return '';
        }

        $wib = $date->copy()->timezone('Asia/Jakarta');
        $dayName = self::SHORT_DAYS[$wib->dayOfWeek] ?? '';
        $monthName = self::MONTHS[$wib->month - 1] ?? $wib->format('M');

        return sprintf(
            '%s, %02d %s • %s WIB',
            $dayName,
            $wib->day,
            $monthName,
            $wib->format('H:i'),
        );
    }
}
