<?php

namespace App\Support;

class CustomerWording
{
    public static function clean(?string $text): ?string
    {
        if ($text === null) {
            return null;
        }

        $clean = (string) preg_replace_callback('/\b(Anchor|Monnify)\b/i', function (array $m) use ($text): string {
            return stripos($text, $m[0]) === 0 ? 'Bank' : 'your bank';
        }, $text);

        $clean = (string) preg_replace('/\s*\(?Local Test\)?\s*/i', ' ', $clean);

        return trim((string) preg_replace('/\s{2,}/', ' ', $clean));
    }
}
