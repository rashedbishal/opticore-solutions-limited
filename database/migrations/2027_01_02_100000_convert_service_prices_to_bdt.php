<?php

use App\Support\Checkout\ServiceCheckout;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    /**
     * A service's price is in Bangladeshi taka from now on; until now it was in US dollars. Every saved price is converted once,
     * at the live rate of that moment, rounded to whole taka. The old values are kept in a file beside the backups
     * (storage/app/private/backups/service-prices-usd-before-bdt.json), so the change can be undone by hand.
     *
     * Without a rate nothing is changed and the migration stops, so it can be run again later.
     */
    public function up(): void
    {
        $rows = DB::table('services')->whereNotNull('price')->where('price', '!=', '')->get(['id', 'price']);

        if ($rows->isEmpty()) {
            return;
        }

        Cache::forget('exchange_rate_usd_bdt');
        Cache::forget('exchange_rate_usd_bdt_failed');
        $rate = ServiceCheckout::bdtRate();

        if ($rate === null) {
            throw new RuntimeException('The USD to BDT rate could not be fetched, so the service prices were not converted. Run the migration again when the rate service answers.');
        }

        $backup = [];

        foreach ($rows as $row) {
            $amount = str_replace([',', '$', ' '], '', (string) $row->price);

            // a value that is not a plain amount was never charged; it is left as it is
            if (preg_match('/^\d+(\.\d+)?$/', $amount) !== 1) {
                continue;
            }

            $backup[$row->id] = $row->price;
            DB::table('services')->where('id', $row->id)->update(['price' => (string) round((float) $amount * $rate)]);
        }

        Storage::disk('local')->put('backups/service-prices-usd-before-bdt.json', json_encode(['rate' => $rate, 'converted_at' => now()->toIso8601String(), 'old_usd_prices' => $backup], JSON_PRETTY_PRINT));
    }

    public function down(): void
    {
        // the old dollar amounts are in the backup file; restoring them by hand is deliberate, a rollback must not guess a rate
    }
};
