<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
     * @return array<int, array{label: string, answer: string}>
     */
    public function answerSummary(): array
    {
        $rows = [];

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

            $rows[] = ['label' => $field['label'], 'answer' => implode(', ', array_map('strval', $values))];
        }

        return $rows;
    }
}
