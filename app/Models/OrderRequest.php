<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use App\Support\Orders\OrderFiles;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * A submitted order form waiting for, or being handled by, a counselor.
 *
 * @property string $id
 * @property string $reference
 * @property string $company_id
 * @property string $service_form_version_id
 * @property array<string, mixed> $answers
 * @property string $status new|assigned|closed
 * @property bool $is_quick_response
 * @property int|null $counselor_admin_id
 * @property string|null $counselor_name
 * @property Carbon $submitted_at
 */
class OrderRequest extends Model
{
    use Auditable, BelongsToCompany, HasUlids, SoftDeletes;

    public const NEW = 'new';

    public const ASSIGNED = 'assigned';

    public const CLOSED = 'closed';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'answers' => 'array',
            'is_quick_response' => 'boolean',
            'submitted_at' => 'datetime',
            'assigned_at' => 'datetime',
        ];
    }

    /**
     * The answers with their questions, in form order, as the client gave them.
     *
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

    /**
     * @return HasMany<Quotation, $this>
     */
    /**
     * The extra services when the order holds several (the first stays on the request itself).
     *
     * @return HasMany<OrderRequestItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderRequestItem::class);
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class)->oldest();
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
     * @return BelongsTo<Company, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class)->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by_user_id')->withTrashed();
    }

    /** The stored path of a file answer, or null when the question is not a file question or has no file. */
    public function filePath(string $key): ?string
    {
        $field = collect($this->formVersion?->form()->fields() ?? [])->first(fn (array $f): bool => $f['key'] === $key && $f['type'] === 'file');
        $path = $field === null ? null : ($this->answers[$key] ?? null);

        return is_string($path) && $path !== '' && OrderFiles::belongsTo($path, (string) $this->company_id) ? $path : null;
    }
}
