<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PushService;
use Illuminate\Http\Request;

class PushController extends Controller
{
    public function send(Request $request, PushService $push)
    {
        $request->validate([
            'title' => 'required|string|max:200',
            'body'  => 'required|string|max:2000',
            'data'  => 'nullable|array',
            'token' => 'nullable|string',
        ]);

        $token = $request->input('token') ?: $request->user()->fcm_token;

        if (!$token) {
            return response()->json(['message' => 'No device token registered.'], 422);
        }

        $sent = $push->send($token, $request->input('title'), $request->input('body'), $request->input('data', []));

        return response()->json([
            'sent' => $sent,
            'message' => $sent ? 'Push sent.' : 'Push delivery unavailable (check FCM credentials).',
        ], $sent ? 200 : 502);
    }
}
