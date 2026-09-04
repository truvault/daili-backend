<?php

namespace App\Services\Payment;

class PaymentManager
{
    public function driver(?string $provider = null): PaymentProviderInterface
    {
        $provider ??= config('services.payment_provider', 'monnify');

        return match ($provider) {
            'paystack' => app(PaystackProvider::class),
            'flutterwave' => app(FlutterwaveProvider::class),
            'monnify' => app(MonnifyProvider::class),
            default => throw new \InvalidArgumentException("Unknown payment provider: {$provider}"),
        };
    }
}