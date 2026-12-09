<?php

namespace App\Models;

use App\Support\Catalogue\FormSchema;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * An immutable, published snapshot of a service's order form.
 *
 * @property string $id
 * @property int $version
 * @property array<string, mixed> $schema
 * @property Carbon $published_at
 */
class ServiceFormVersion extends Model
{
    use HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['schema' => 'array', 'published_at' => 'datetime', 'version' => 'integer'];
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function form(): FormSchema
    {
        return FormSchema::fromArray($this->schema);
    }
}
