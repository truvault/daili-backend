<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\InventoryService;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    public function __construct(private readonly InventoryService $service) {}

    public function index(Request $request): JsonResponse
    {
        $data = $this->service->list($request->user());

        return response()->json([
            'items'             => $data['items']->values(),
            'total_value_kobo'  => $data['total_value_kobo'],
            'low_stock_count'   => $data['low_stock_count'],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'                => 'required|string|max:120',
            'sku'                 => 'nullable|string|max:60',
            'unit'                => 'nullable|string|max:20',
            'cost_price'          => 'nullable|numeric|min:0',
            'sale_price'          => 'nullable|numeric|min:0',
            'quantity'            => 'nullable|integer|min:0',
            'low_stock_threshold' => 'nullable|integer|min:0',
        ]);

        $item = $this->service->create($request->user(), $data);

        return response()->json(['item' => $item], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'name'                => 'sometimes|string|max:120',
            'sku'                 => 'nullable|string|max:60',
            'unit'                => 'nullable|string|max:20',
            'cost_price'          => 'sometimes|nullable|numeric|min:0',
            'sale_price'          => 'sometimes|nullable|numeric|min:0',
            'low_stock_threshold' => 'sometimes|nullable|integer|min:0',
        ]);

        $item = $this->service->update($request->user(), $id, $data);

        return response()->json(['item' => $item]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->service->destroy($request->user(), $id);
        return response()->json(['message' => 'Item removed.']);
    }

    public function restock(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'quantity'    => 'required|integer|min:1',
            'cost_price'  => 'nullable|numeric|min:0.01',
        ]);

        $item = $this->service->restock($request->user(), $id, $data['quantity'], $data['cost_price'] ?? null);

        return response()->json(['item' => $item], 201);
    }

    public function sell(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'quantity'    => 'required|integer|min:1',
            'unit_price'  => 'nullable|numeric|min:0.01',
            'note'        => 'nullable|string|max:255',
        ]);

        $entry = $this->service->sell($request->user(), $id, $data['quantity'], $data['unit_price'] ?? null, $data['note'] ?? null);

        return response()->json(['entry' => $entry], 201);
    }

    public function adjust(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'quantity'    => 'required|integer|min:0',
            'note'        => 'nullable|string|max:255',
        ]);

        $item = $this->service->adjust($request->user(), $id, $data['quantity'], $data['note'] ?? null);

        return response()->json(['item' => $item]);
    }

    public function lots(Request $request, string $id): JsonResponse
    {
        $data = $this->service->lots($request->user(), $id);
        return response()->json($data);
    }
}
