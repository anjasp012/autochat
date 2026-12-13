<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->string('theme', 40)->default('split')->after('chat_settings');
        });

        DB::table('applications')
            ->select(['id', 'chat_settings'])
            ->orderBy('id')
            ->get()
            ->each(function (object $row): void {
                $settings = is_string($row->chat_settings)
                    ? json_decode($row->chat_settings, true)
                    : (is_array($row->chat_settings) ? $row->chat_settings : []);

                if (($settings['layout_model'] ?? null) === 'centered') {
                    DB::table('applications')
                        ->where('id', $row->id)
                        ->update(['theme' => 'centered']);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn('theme');
        });
    }
};
