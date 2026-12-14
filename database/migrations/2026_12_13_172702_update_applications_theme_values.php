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
            $table->string('theme', 40)->default('theme1')->change();
        });

        DB::table('applications')
            ->whereIn('theme', ['split', ''])
            ->orWhereNull('theme')
            ->update(['theme' => 'theme1']);

        DB::table('applications')
            ->whereIn('theme', ['modern', 'centered'])
            ->update(['theme' => 'theme2']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('applications')->where('theme', 'theme1')->update(['theme' => 'split']);
        DB::table('applications')->where('theme', 'theme2')->update(['theme' => 'modern']);

        Schema::table('applications', function (Blueprint $table) {
            $table->string('theme', 40)->default('split')->change();
        });
    }
};
