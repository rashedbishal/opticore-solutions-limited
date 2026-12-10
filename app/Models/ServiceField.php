<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One question of a service's draft order form.
 *
 * @property string $key
 * @property string $label
 * @property string $type text|number|choice|file|date
 * @property bool $required
 * @property array<int, array<string, mixed>>|null $options
 * @property array<string, mixed>|null $config
 */
class ServiceField extends Model
{
    use Auditable, HasUlids;

    public const TYPES = ['text', 'number', 'choice', 'file', 'date'];

    protected $fillable = [
        'service_id', 'key', 'label', 'type', 'required', 'help_text', 'options', 'config',
        'show_if_field', 'show_if_equals', 'position',
    ];

    protected function casts(): array
    {
        return ['required' => 'boolean', 'options' => 'array', 'config' => 'array', 'position' => 'integer'];
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
