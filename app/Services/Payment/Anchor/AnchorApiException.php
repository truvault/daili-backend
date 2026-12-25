<?php

namespace App\Services\Payment\Anchor;

use Illuminate\Http\Client\Response;
use RuntimeException;

class AnchorApiException extends RuntimeException
{
    public function __construct(
        string $message,
        private readonly int $statusCode = 0,
        private readonly ?string $errorCode = null,
        ?\Throwable $previous = null,
        private readonly ?string $providerDetail = null,
    ) {
        parent::__construct($message, $statusCode, $previous);
    }

    public static function fromResponse(Response $response, string $action): self
    {
        $body = $response->json();
        $error = is_array($body) ? ($body['errors'][0] ?? $body) : [];

        $title = is_array($error) ? (string) ($error['title'] ?? $error['message'] ?? '') : '';
        $detail = is_array($error) ? (string) ($error['detail'] ?? '') : '';

        $message = trim("Anchor {$action} failed ({$response->status()})");
        if ($title !== '') {
            $message .= ": {$title}";
        }
        if ($detail !== '' && $detail !== $title) {
            $message .= " - {$detail}";
        }

        return new self(
            $message,
            $response->status(),
            is_array($error) && isset($error['status']) ? (string) $error['status'] : null,
            null,
            $detail !== '' ? $detail : null,
        );
    }

    public function statusCode(): int
    {
        return $this->statusCode;
    }

    public function errorCode(): ?string
    {
        return $this->errorCode;
    }

    public function providerDetail(): ?string
    {
        return $this->providerDetail;
    }
}
