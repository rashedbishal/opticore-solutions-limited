<?php

namespace App\Support\Orders;

use App\Models\OrderDraft;
use App\Rules\GenuineUpload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Files a client attaches to a 'file' question of a service order form. They sit on the private disk under
 * `order-uploads/{company}/{draft}/`; the answer holds that path. A draft's answers are written by the client, so a
 * path is only believed if it lies in the client's own company folder.
 */
class OrderFiles
{
    public const DISK = 'local';

    /** @return array<string, array<int, mixed>> the rules for one uploaded file */
    public static function rules(): array
    {
        return ['file' => ['required', 'file', 'extensions:'.implode(',', config('uploads.order_form.extensions')), new GenuineUpload, 'max:'.config('uploads.order_form.max_kb')]];
    }

    /** Stores the file for a draft and returns its path. */
    public function store(OrderDraft $draft, UploadedFile $file): string
    {
        $extension = strtolower($file->getClientOriginalExtension());
        $name = Str::random(10).'-'.(Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'file').($extension !== '' ? ".{$extension}" : '');

        return (string) $file->storeAs("order-uploads/{$draft->company_id}/{$draft->id}", $name, self::DISK);
    }

    /** What the person sees: the file's name without the random start. */
    public static function displayName(string $path): string
    {
        return (string) preg_replace('/^[A-Za-z0-9]{10}-/', '', basename($path));
    }

    /** A path is believed only inside the company's own folder (and without ..). */
    public static function belongsTo(string $path, string $companyId): bool
    {
        return str_starts_with($path, "order-uploads/{$companyId}/") && ! str_contains($path, '..');
    }

    public static function exists(string $path): bool
    {
        return Storage::disk(self::DISK)->exists($path);
    }

    public function delete(string $path, string $companyId): void
    {
        if (self::belongsTo($path, $companyId)) {
            Storage::disk(self::DISK)->delete($path);
        }
    }
}
