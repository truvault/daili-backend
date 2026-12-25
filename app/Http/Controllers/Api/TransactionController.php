<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\CustomerWording;
use Illuminate\Http\{JsonResponse, Request};

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['type' => 'nullable|in:deposit,withdrawal,save,unsave,auto_save,transfer']);

        $query = $request->user()->transactions();

        if ($request->type) {
            $query->where('type', $request->type);
        }

        $transactions = $query->paginate(20);

        $items = collect($transactions->items())->map(function ($tx) {
            $data = $tx->toArray();
            $data['description'] = CustomerWording::clean($data['description'] ?? null);

            return $data;
        })->values()->all();

        return response()->json([
            'transactions' => $items,
            'pagination' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'total' => $transactions->total(),
            ],
        ]);
    }
}