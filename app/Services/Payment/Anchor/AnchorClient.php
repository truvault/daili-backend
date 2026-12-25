<?php

namespace App\Services\Payment\Anchor;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class AnchorClient
{
    public function __construct(
        private readonly string $baseUrl,
        private readonly string $apiKey,
        private readonly ?string $webhookToken = null,
        private readonly int $timeout = 20,
    ) {
        if ($this->baseUrl === '') {
            throw new RuntimeException('Anchor base URL is not configured.');
        }

        if ($this->apiKey === '') {
            throw new RuntimeException('Anchor API key is not configured.');
        }
    }

    public static function fromConfig(): self
    {
        $baseUrl = rtrim((string) config('services.anchor.base_url', ''), '/');
        $apiKey = (string) config('services.anchor.api_key', '');
        $webhookToken = config('services.anchor.webhook_token');
        $timeout = (int) config('services.anchor.timeout', 20);

        if ($baseUrl === '') {
            throw new RuntimeException('Anchor base URL is not configured.');
        }

        if ($apiKey === '') {
            throw new RuntimeException('Anchor API key is not configured.');
        }

        $isSandbox = str_contains($baseUrl, 'sandbox');

        if (app()->environment('production') && $isSandbox) {
            throw new RuntimeException('Refusing to use the Anchor sandbox API in production.');
        }

        if (! app()->environment('production') && ! $isSandbox && ! (app()->environment('local') && config('services.anchor.allow_local_production'))) {
            throw new RuntimeException('Refusing to use the Anchor production API outside production.');
        }

        return new self($baseUrl, $apiKey, $webhookToken ?: null, $timeout);
    }

    public function baseUrl(): string
    {
        return $this->baseUrl;
    }

    public function webhookToken(): ?string
    {
        return $this->webhookToken;
    }

    public function get(string $path, array $query = []): array
    {
        return $this->send('GET', $path, $query, retry: true);
    }

    public function post(string $path, array $payload, array $headers = []): array
    {
        return $this->send('POST', $path, $payload, headers: $headers, retry: false);
    }

    private function send(
        string $method,
        string $path,
        array $data = [],
        array $headers = [],
        bool $retry = false,
    ): array {
        $url = $this->baseUrl.'/'.ltrim($path, '/');
        $attempts = $retry ? 3 : 1;
        $lastException = null;

        for ($attempt = 1; $attempt <= $attempts; $attempt++) {
            try {
                $request = Http::withHeaders(array_merge([
                    'x-anchor-key' => $this->apiKey,
                    'Accept' => 'application/json',
                ], $headers))
                    ->timeout($this->timeout)
                    ->acceptJson();

                $response = $method === 'GET'
                    ? $request->get($url, $data)
                    : $request->asJson()->post($url, $data);

                if ($response->successful() || $response->status() === 202) {
                    return $this->decode($response);
                }

                if ($retry && $response->serverError() && $attempt < $attempts) {
                    continue;
                }

                throw AnchorApiException::fromResponse($response, strtolower($method).' '.$path);
            } catch (ConnectionException $e) {
                $lastException = $e;

                if (! $retry || $attempt >= $attempts) {
                    throw new AnchorApiException(
                        'Anchor API is unreachable: '.$e->getMessage(),
                        0,
                        'connection_error',
                        $e,
                    );
                }
            }
        }

        throw new AnchorApiException(
            'Anchor API is unreachable.',
            0,
            'connection_error',
            $lastException,
        );
    }

    private function decode(Response $response): array
    {
        if ($response->status() === 204) {
            return [];
        }

        $body = $response->json();

        return is_array($body) ? $body : [];
    }
}
