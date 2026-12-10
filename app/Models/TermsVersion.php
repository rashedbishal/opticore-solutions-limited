<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $version
 * @property string $body
 * @property string $published_by_name
 */
class TermsVersion extends Model
{
    use Auditable;

    protected $guarded = [];
}
