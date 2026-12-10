<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string|null $name
 * @property bool $is_group
 * @property Carbon|null $last_message_at
 */
class StaffChatRoom extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_group' => 'boolean', 'last_message_at' => 'datetime'];
    }

    /**
     * @return BelongsToMany<Employee, $this>
     */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(Employee::class, 'staff_chat_members')->withPivot('last_read_message_id')->withTimestamps();
    }

    /**
     * @return HasMany<StaffChatMessage, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(StaffChatMessage::class);
    }

    /**
     * A group shows its name; a one-to-one chat shows the other person.
     */
    public function titleFor(int $employeeId): string
    {
        return $this->name ?? ($this->members->firstWhere('id', '!=', $employeeId)->full_name ?? 'Chat');
    }
}
