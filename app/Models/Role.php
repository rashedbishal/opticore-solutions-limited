<?php

namespace App\Models;

use Spatie\Permission\Models\Role as SpatieRole;

/** A named bundle of permissions that can be given to people, stored in the admin database. */
class Role extends SpatieRole
{
    protected $connection = 'admin';
}
