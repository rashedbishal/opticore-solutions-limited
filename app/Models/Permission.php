<?php

namespace App\Models;

use Spatie\Permission\Models\Permission as SpatiePermission;

/** A permission of the CMS (guard "admin"), stored in the admin database. */
class Permission extends SpatiePermission
{
    protected $connection = 'admin';
}
