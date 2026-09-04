<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CoachService;
use Illuminate\Http\{JsonResponse, Request};

class CoachController extends Controller
{
    public function __construct(private readonly CoachService $coachService) {}

    public function message(Request $request): JsonResponse
    {
        $trigger = $request->input('trigger', 'default');
        $message = $this->coachService->getMessage($request->user(), $trigger);

        return response()->json(['message' => $message]);
    }
}