<?php

namespace App\Models;

use App\Support\Orders\OrderFiles;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * One more service in an order request that holds several.
 *
 * @property int $id
 * @property string $order_request_id
 * @property string $service_id
 * @property string $service_form_version_id
 * @property array<string, mixed> $answers
 */
class OrderRequestItem extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['answers' => 'array'];
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class)->withTrashed();
    }

    /**
     * @return BelongsTo<ServiceFormVersion, $this>
     */
    public function formVersion(): BelongsTo
    {
        return $this->belongsTo(ServiceFormVersion::class, 'service_form_version_id');
    }

    /**
     * @return array<int, array{label: string, answer: string, file: ?string}>
     */
    public function answerSummary(): array
    {
        $rows = [];

        // (the form this was answered on is gone: the answers are still shown, under their own keys)
        if ($this->formVersion === null) {
            foreach ($this->answers ?? [] as $key => $value) {
                $rows[] = ['label' => Str::headline((string) $key), 'answer' => is_array($value) ? implode(', ', array_map('strval', $value)) : (string) $value, 'file' => null];
            }

            return $rows;
        }

        foreach ($this->formVersion->form()->fields() as $field) {
            if (! array_key_exists($field['key'], $this->answers)) {
                continue;
            }

            $value = $this->answers[$field['key']];
            $values = is_array($value) ? $value : [$value];

            if ($field['type'] === 'choice') {
                $labels = array_column($field['options'], 'label', 'value');
                $values = array_map(fn ($item): string => (string) ($labels[$item] ?? $item), $values);
            }

            // (a file answer shows the file's name; 'file' is the question key to download it by)
            $isFile = $field['type'] === 'file';
            $rows[] = ['label' => $field['label'], 'answer' => $isFile ? OrderFiles::displayName((string) $value) : implode(', ', array_map('strval', $values)), 'file' => $isFile ? $field['key'] : null];
        }

        return $rows;
    }

    /** The stored path of a file answer, or null when the question is not a file question or has no file. */
    public function filePath(string $key, string $companyId): ?string
    {
        $field = collect($this->formVersion?->form()->fields() ?? [])->first(fn (array $f): bool => $f['key'] === $key && $f['type'] === 'file');
        $path = $field === null ? null : ($this->answers[$key] ?? null);

        return is_string($path) && $path !== '' && OrderFiles::belongsTo($path, $companyId) ? $path : null;
    }
}
