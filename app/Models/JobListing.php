<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Database\Factories\JobListingFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JobListing extends Model
{
    /** @use HasFactory<JobListingFactory> */
    use Auditable, HasFactory;

    protected $fillable = [
        'title',
        'location',
        'type',
        'description',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];
}
