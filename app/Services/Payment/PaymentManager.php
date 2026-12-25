<?php

namespace App\Services\Payment;

use App\Services\Payment\Anchor\AnchorProvider;

class PaymentManager
{
    public function driver(?string $provider = null): PaymentProviderInterface
    {
        $provider ??= config('services.payment_provider', 'anchor');

        return match ($provider) {
            'paystack' => app(PaystackProvider::class),
            'flutterwave' => app(FlutterwaveProvider::class),
            'anchor' => app(AnchorProvider::class),
            default => throw new \InvalidArgumentException("Unknown payment provider: {$provider}"),
        };
    }
}
