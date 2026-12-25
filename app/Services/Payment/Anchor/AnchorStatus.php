<?php

namespace App\Services\Payment\Anchor;

final class AnchorStatus
{
    public const SUCCESS = 'success';

    public const PENDING = 'pending';

    public const FAILED = 'failed';

    public const REVERSED = 'reversed';

    public static function normalize(?string $status): string
    {
        return match (strtoupper(trim((string) $status))) {
            'COMPLETED', 'SUCCESS', 'SUCCESSFUL', 'PAID', 'APPROVED' => self::SUCCESS,
            'REVERSED' => self::REVERSED,
            'FAILED', 'EXPIRED', 'CANCELLED', 'DECLINED', 'ERROR', 'REJECTED' => self::FAILED,
            default => self::PENDING,
        };
    }

    public static function isFinal(string $status): bool
    {
        return in_array($status, [self::SUCCESS, self::FAILED, self::REVERSED], true);
    }
}
