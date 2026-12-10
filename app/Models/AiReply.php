<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $conversation_id
 * @property string $question
 * @property string|null $answer
 * @property bool $failed
 */
class AiReply extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['failed' => 'boolean'];
    }
}
