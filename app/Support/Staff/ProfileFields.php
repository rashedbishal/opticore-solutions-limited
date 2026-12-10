<?php

namespace App\Support\Staff;

use App\Models\Employee;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * The extra fields HR has defined, with one employee's answers.
 */
class ProfileFields
{
    /**
     * @return array<int, array{id: int, label: string, value: string}>
     */
    public static function for(Employee $employee): array
    {
        $values = DB::connection('admin')->table('profile_field_values')->where('employee_id', $employee->id)->pluck('value', 'profile_field_id');

        return DB::connection('admin')->table('profile_fields')->orderBy('id')->get()->map(fn (object $f): array => [
            'id' => (int) $f->id,
            'label' => (string) $f->label,
            'value' => isset($values[$f->id]) ? Crypt::decryptString($values[$f->id]) : '',
        ])->all();
    }

    /**
     * @param  array<int|string, string|null>  $answers  field id => value
     */
    public static function save(Employee $employee, array $answers): void
    {
        $known = DB::connection('admin')->table('profile_fields')->pluck('id')->all();

        foreach ($answers as $fieldId => $value) {
            if (! in_array((int) $fieldId, array_map('intval', $known), true)) {
                continue;
            }

            $key = ['profile_field_id' => (int) $fieldId, 'employee_id' => $employee->id];
            $table = DB::connection('admin')->table('profile_field_values');

            if (blank($value)) {
                $table->where($key)->delete();

                continue;
            }

            $table->updateOrInsert($key, ['value' => Crypt::encryptString((string) $value), 'created_at' => now(), 'updated_at' => now()]);
        }
    }
}
