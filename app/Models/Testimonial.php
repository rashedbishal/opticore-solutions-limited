<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

class Testimonial extends Model
{
    use Auditable;

    protected $fillable = [
        'name',
        'company',
        'role',
        'image_path',
        'rating',
        'comment',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'rating' => 'integer',
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];
}
