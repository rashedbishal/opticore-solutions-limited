<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Support\Security\TwoFactor;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('admin:reset-two-factor {email} {--stop-requiring : Also stop requiring it of everyone}')]
#[Description('Rescue: switch two-factor sign-in off for one staff account that is locked out.')]
class ResetTwoFactor extends Command
{
    public function handle(TwoFactor $twoFactor): int
    {
        $admin = Admin::query()->where('email', $this->argument('email'))->first();

        if ($admin === null) {
            $this->error('No staff account has that email.');

            return self::FAILURE;
        }

        $twoFactor->disable($admin);

        if ($this->option('stop-requiring')) {
            TwoFactor::setRequired(false);
        }

        $this->info("Two-factor sign-in is off for {$admin->email}.");

        return self::SUCCESS;
    }
}
