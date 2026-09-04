<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class ChangePasswordController extends Controller
{
    public function changePin(Request $request): JsonResponse
    {
        $request->validate([
            'current_pin' => 'required|string|size:6',
            'pin' => 'required|string|size:6|confirmed',
        ]);

        $user = $request->user();

        // Verify current PIN
        if (!$user->verifyPin($request->current_pin)) {
            return response()->json([
                'message' => 'Current PIN is incorrect.'
            ], 422);
        }

        // Update PIN
        $user->update([
            'pin_hash' => Hash::make($request->pin)
        ]);

        return response()->json([
            'message' => 'PIN changed successfully!'
        ]);
    }
}