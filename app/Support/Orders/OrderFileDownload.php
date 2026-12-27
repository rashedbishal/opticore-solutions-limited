<?php

namespace App\Support\Orders;

use App\Models\OrderRequest;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Sends a file a client attached to an order request. Always as a download, never opened in the page.
 */
class OrderFileDownload
{
    public static function send(OrderRequest $request, string $key, ?int $itemId = null): StreamedResponse
    {
        $request->loadMissing('formVersion');

        if ($itemId !== null) {
            $item = $request->items()->with('formVersion')->whereKey($itemId)->first();
            $path = $item?->filePath($key, (string) $request->company_id);
        } else {
            $path = $request->filePath($key);
        }

        abort_if($path === null || ! Storage::disk(OrderFiles::DISK)->exists($path), 404);

        return Storage::disk(OrderFiles::DISK)->download($path, OrderFiles::displayName($path));
    }
}
