<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\{JsonResponse, Request};

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['type' => 'nullable|in:deposit,withdrawal,save,unsave,auto_save']);

        $query = $request->user()->transactions();

        if ($request->type) {
            $query->where('type', $request->type);
        }

        $transactions = $query->paginate(20);

        return response()->json([
            'transactions' => $transactions->items(),
            'pagination' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'total' => $transactions->total(),
            ],
        ]);
    }
}