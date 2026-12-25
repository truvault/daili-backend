<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CreateSupportAgent extends Command
{
    protected $signature = 'support:agent
        {email=support@daililife.site : Agent login email}
        {--name=DAILI Support : Display name}
        {--phone=09000000000 : Unique phone number for the agent account}
        {--password= : Password to set; generated when omitted}';

    protected $description = 'Create or promote a support agent account';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $phone = trim((string) $this->option('phone'));
        $password = (string) ($this->option('password') ?: 'Support-'.Str::random(10).'!');

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('The supplied email is not valid.');

            return self::FAILURE;
        }

        $user = User::where('email', $email)->first();

        if (! $user) {
            $phoneTaken = User::where('phone', $phone)->exists();

            if ($phoneTaken) {
                $this->error("Phone {$phone} is already assigned to another user. Pass --phone=... to choose another.");

                return self::FAILURE;
            }

            $user = User::create([
                'full_name' => (string) $this->option('name'),
                'email' => $email,
                'phone' => $phone,
                'password' => Hash::make($password),
                'is_active' => true,
                'is_support_agent' => true,
                'phone_verified_at' => now(),
            ]);
        } else {
            $user->forceFill([
                'is_support_agent' => true,
                'is_active' => true,
                'password' => Hash::make($password),
            ])->save();
        }

        $this->info('Support agent ready.');
        $this->line('Email: '.$user->email);
        $this->line('Password: '.$password);
        $this->line('Agent inbox: /support/inbox');

        return self::SUCCESS;
    }
}
