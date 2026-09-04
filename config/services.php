<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    */

    'mailgun'  => ['domain' => env('MAILGUN_DOMAIN'), 'secret' => env('MAILGUN_SECRET'), 'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net')],
    'postmark' => ['token' => env('POSTMARK_TOKEN')],
    'ses'      => ['key' => env('AWS_ACCESS_KEY_ID'), 'secret' => env('AWS_SECRET_ACCESS_KEY'), 'region' => env('AWS_DEFAULT_REGION', 'us-east-1')],

    /*
    |--------------------------------------------------------------------------
    | Payment Providers
    |--------------------------------------------------------------------------
    */

    'payment_provider' => env('PAYMENT_PROVIDER', 'monnify'),

    'paystack' => [
        'public_key'    => env('PAYSTACK_PUBLIC_KEY'),
        'secret_key'    => env('PAYSTACK_SECRET_KEY'),
        'payment_url'   => env('PAYSTACK_PAYMENT_URL', 'https://api.paystack.co'),
        'merchant_email'=> env('PAYSTACK_MERCHANT_EMAIL'),
    ],

    'flutterwave' => [
        'public_key'  => env('FLW_PUBLIC_KEY'),
        'secret_key'  => env('FLW_SECRET_KEY'),
        'secret_hash' => env('FLW_SECRET_HASH'),
    ],

    'monnify' => [
        'base_url'        => env('MONNIFY_BASE_URL', 'https://sandbox.monnify.com'),
        'api_key'         => env('MONNIFY_API_KEY'),
        'secret_key'      => env('MONNIFY_SECRET_KEY'),
        'client_secret'   => env('MONNIFY_CLIENT_SECRET'),
        'contract_code'   => env('MONNIFY_CONTRACT_CODE'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
    ],

    /*
    |--------------------------------------------------------------------------
    | AI Coach (Anthropic Claude)
    |--------------------------------------------------------------------------
    */

    'anthropic' => [
        'key'   => env('ANTHROPIC_API_KEY'),
        'model' => env('ANTHROPIC_MODEL', 'claude-sonnet-4-20250514'),
    ],

    /*
    |--------------------------------------------------------------------------
    | SMS (Termii)
    |--------------------------------------------------------------------------
    */

    'termii' => [
        'api_key'   => env('TERMII_API_KEY'),
        'sender_id' => env('TERMII_SENDER_ID', 'DAILI'),
        'base_url'  => 'https://api.ng.termii.com/api',
    ],

    /*
    |--------------------------------------------------------------------------
    | Firebase (Push Notifications)
    |--------------------------------------------------------------------------
    */

    'firebase' => [
        'server_key'   => env('FIREBASE_SERVER_KEY'),
        'project_id'   => env('FCM_PROJECT_ID'),
        'client_email' => env('FCM_CLIENT_EMAIL'),
        'private_key'  => env('FCM_PRIVATE_KEY'),
    ],

];
