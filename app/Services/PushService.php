<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Send push notifications via Firebase Cloud Messaging.
 *
 * Prefers the modern HTTP v1 API (service-account JWT credentials from .env).
 * Falls back to the legacy server-key API when only FIREBASE_SERVER_KEY is set.
 */
class PushService
{
    /**
     * Send a notification to a single FCM device token.
     */
    public function send(string $token, string $title, string $body, array $data = [], array $options = []): bool
    {
        $config = config('services.firebase');

        if (($config['project_id'] ?? null) && ($config['client_email'] ?? null) && ($config['private_key'] ?? null)) {
            return $this->sendV1($token, $title, $body, $data, $options, $config);
        }

        if ($config['server_key'] ?? null) {
            return $this->sendLegacy($token, $title, $body, $data, $config);
        }

        return false;
    }

    protected function sendV1(string $token, string $title, string $body, array $data, array $options, array $config): bool
    {
        try {
            $accessToken = $this->accessToken($config);

            $payload = [
                'message' => [
                    'token' => $token,
                    'notification' => [
                        'title' => $title,
                        'body'  => $body,
                    ],
                    'data' => array_merge($data, ['title' => $title, 'message' => $body]),
                    'webpush' => array_merge([
                        'notification' => ['title' => $title, 'body' => $body, 'icon' => '/favicon.svg'],
                    ], $options['webpush'] ?? []),
                ],
            ];

            $response = Http::withToken($accessToken)
                ->acceptJson()
                ->post("https://fcm.googleapis.com/v1/projects/{$config['project_id']}/messages:send", $payload);

            if ($response->failed()) {
                Log::warning('FCM v1 send failed: ' . $response->body());
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('FCM v1 send exception: ' . $e->getMessage());
            return false;
        }
    }

    protected function sendLegacy(string $token, string $title, string $body, array $data, array $config): bool
    {
        try {
            $response = Http::withHeaders([
                'Authorization' => 'key=' . $config['server_key'],
                'Content-Type'  => 'application/json',
            ])->post('https://fcm.googleapis.com/fcm/send', [
                'to' => $token,
                'notification' => ['title' => $title, 'body' => $body, 'icon' => '/favicon.svg'],
                'data' => $data,
            ]);

            if ($response->failed()) {
                Log::warning('FCM legacy send failed: ' . $response->body());
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('FCM legacy send exception: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Mint a short-lived OAuth access token for the FCM HTTP v1 API using the
     * service-account credentials (RS256-signed JWT exchanged at the token endpoint).
     */
    protected function accessToken(array $config): string
    {
        $now = time();
        $aud = 'https://oauth2.googleapis.com/token';
        $scope = 'https://www.googleapis.com/auth/firebase.messaging';

        $header = $this->b64url(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->b64url(json_encode([
            'iss'   => $config['client_email'],
            'scope' => $scope,
            'aud'   => $aud,
            'iat'   => $now,
            'exp'   => $now + 3600,
        ]));

        $privateKey = openssl_pkey_get_private($config['private_key']);
        if (!$privateKey) {
            throw new \RuntimeException('Invalid FCM private key');
        }

        openssl_sign("{$header}.{$claims}", $signature, $privateKey, OPENSSL_ALGO_SHA256);
        $jwt = "{$header}.{$claims}." . $this->b64url($signature);

        $response = Http::asForm()->post($aud, [
            'grant_type'    => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion'     => $jwt,
        ]);

        if ($response->failed() || !$response->json('access_token')) {
            throw new \RuntimeException('Failed to obtain FCM access token: ' . $response->body());
        }

        return $response->json('access_token');
    }

    protected function b64url(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
