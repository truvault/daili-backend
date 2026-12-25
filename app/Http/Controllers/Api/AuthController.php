<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Streak;
use App\Models\User;
use App\Services\OtpService;
use App\Services\WalletService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;

class AuthController extends Controller
{
    public function __construct(
        private readonly OtpService $otpService,
        private readonly WalletService $walletService,
    ) {}

    public function requestOtp(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'intent' => 'nullable|in:login,registration',
        ]);

        $userExists = User::where('email', $request->email)->exists();
        $intent = $request->input('intent', $userExists ? 'login' : 'registration');

        if ($intent === 'login' && ! $userExists) {
            return response()->json(['message' => 'No account found with this email. Please register first.'], 422);
        }

        if ($intent === 'registration' && $userExists) {
            return response()->json(['message' => 'An account already exists with this email. Please log in.'], 422);
        }

        $purpose = $userExists ? 'login' : 'registration';
        $this->otpService->generate($request->email, $purpose);

        return response()->json(['message' => 'OTP sent to your email.', 'purpose' => $purpose]);
    }

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'nullable|string',
            'pin' => 'nullable|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if (! $user) {
            return response()->json(['message' => 'No account found with this email. Please register first.'], 422);
        }

        $viaPin = ! empty($request->pin) && $user->verifyPin($request->pin);
        $viaPassword = ! empty($request->password) && ! empty($user->password)
            && \Hash::check($request->password, $user->password);

        if (! $viaPin && ! $viaPassword) {
            return response()->json(['message' => 'Incorrect login details. Please try again.'], 401);
        }

        // A PIN is a strong secondary credential, so PIN quick-login skips 2FA.
        // Password logins for 2FA-enabled accounts must confirm their authenticator code.
        $this->prepareForAnchorRekyc($user);

        if ($user->twoFactorEnabled() && ! $viaPin) {
            $tempToken = encrypt([
                'user_id' => $user->id,
                'expires' => now()->addMinutes(10)->timestamp,
            ]);

            return response()->json([
                'two_factor_required' => true,
                'temp_token' => $tempToken,
            ]);
        }

        $this->prepareForAnchorRekyc($user);

        $token = $user->createToken('mobile')->plainTextToken;
        $user->update(['phone_verified_at' => now()]);

        return response()->json([
            'token' => $token,
            'user' => $user->load('wallet', 'streak'),
        ]);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'code' => 'required|string|size:6',
            'purpose' => 'required|in:registration,login',
        ]);

        if (! $this->otpService->verify($request->email, $request->code, $request->purpose)) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        if ($request->purpose === 'login') {
            $user = User::where('email', $request->email)->firstOrFail();
            $user->update(['phone_verified_at' => now()]);
            $this->prepareForAnchorRekyc($user);
            $token = $user->createToken('mobile')->plainTextToken;

            return response()->json(['token' => $token, 'user' => $user->load('wallet', 'streak')]);
        }

        $tempToken = encrypt(['email' => $request->email, 'expires' => now()->addMinutes(10)->timestamp]);

        return response()->json(['temp_token' => $tempToken]);
    }

    public function google(Request $request): JsonResponse
    {
        $request->validate(['google_id_token' => 'required|string']);

        $payload = $this->verifyGoogleIdToken($request->google_id_token);
        if (! $payload) {
            return response()->json(['message' => 'Invalid Google token.'], 401);
        }

        $email = $payload['email'] ?? null;
        if (! $email || ! ($payload['email_verified'] ?? false)) {
            return response()->json(['message' => 'Google account must have a verified email.'], 422);
        }

        $user = User::where('email', $email)->first();

        if (! $user) {
            $user = DB::transaction(function () use ($email, $payload) {
                $user = User::create([
                    'full_name' => $payload['name'] ?? '',
                    'email' => $email,
                    'phone_verified_at' => now(),
                ]);

                $this->walletService->getOrCreate($user);
                Streak::create(['user_id' => $user->id]);

                return $user;
            });
        } elseif (empty($user->full_name)) {
            $user->update(['full_name' => $payload['name'] ?? '']);
        }

        $this->prepareForAnchorRekyc($user);

        $token = $user->createToken('mobile')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->load('wallet', 'virtualAccount', 'streak'),
        ]);
    }

    private function prepareForAnchorRekyc(User $user): void
    {
        if ($user->requiresAnchorRekyc()) {
            $user->resetKycForAnchor();
        }
    }

    private function verifyGoogleIdToken(string $idToken): ?array
    {
        try {
            $response = Http::get('https://oauth2.googleapis.com/tokeninfo', [
                'id_token' => $idToken,
            ]);

            if ($response->failed()) {
                return null;
            }
            $payload = $response->json();
            if (! is_array($payload)) {
                return null;
            }

            $clientId = config('services.google.client_id');
            if (! empty($clientId) && ($payload['aud'] ?? '') !== $clientId) {
                return null;
            }

            if (isset($payload['exp']) && ((int) $payload['exp']) < time()) {
                return null;
            }

            return $payload;
        } catch (\Throwable $e) {
            \Log::error('Google token verification error: '.$e->getMessage());

            return null;
        }
    }

    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'full_name' => 'required|string|min:2|max:100',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'phone' => 'required|string|min:10|max:15|unique:users,phone',
            'pin' => 'nullable|string|size:6',
            'preferred_language' => 'nullable|string|max:30',
            'temp_token' => 'required|string',
        ]);

        try {
            $verified = decrypt($request->temp_token);
        } catch (\Throwable) {
            return response()->json(['message' => 'Email verification is required. Please verify your email first.'], 422);
        }

        $email = strtolower($request->email);
        if (($verified['email'] ?? null) !== $email) {
            return response()->json(['message' => 'Please verify the email address you are registering with.'], 422);
        }

        if (($verified['expires'] ?? 0) < now()->timestamp) {
            return response()->json(['message' => 'Email verification expired. Please request a new code.'], 422);
        }

        try {
            $user = DB::transaction(function () use ($request) {
                $user = User::create([
                    'full_name' => $request->full_name,
                    'email' => strtolower($request->email),
                    'phone' => $request->phone,
                    'password' => Hash::make($request->password),
                    'pin_hash' => $request->filled('pin') ? Hash::make($request->pin) : null,
                    'preferred_language' => $request->input('preferred_language', 'pidgin'),
                    'phone_verified_at' => now(),
                ]);

                $this->walletService->getOrCreate($user);
                Streak::create(['user_id' => $user->id]);

                return $user;
            });
        } catch (UniqueConstraintViolationException $e) {
            return response()->json([
                'message' => 'This phone number is already registered. Please log in or use a different phone number.',
            ], 422);
        }

        $token = $user->createToken('mobile')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->load('wallet', 'virtualAccount', 'streak'),
        ], 201);
    }

    public function setPin(Request $request): JsonResponse
    {
        $request->validate([
            'pin' => 'required|string|size:6',
        ]);

        $user = $request->user();
        $user->update(['pin_hash' => Hash::make($request->pin)]);

        return response()->json([
            'message' => 'PIN set successfully.',
            'user' => $user->load('wallet', 'virtualAccount', 'streak'),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out.']);
    }
}
