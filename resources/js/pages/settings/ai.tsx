import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Eye, EyeOff, KeyRound, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'API Key Groq',
        href: '/settings/ai',
    },
];

interface AiSettingsProps {
    hasCustomKey: boolean;
    hasEnvKey: boolean;
    maskedKey: string | null;
}

export default function AiSettings({
    hasCustomKey,
    hasEnvKey,
    maskedKey,
}: AiSettingsProps) {
    const { flash } = usePage().props as { flash?: { status?: string } };
    const [showKey, setShowKey] = useState(false);

    const { data, setData, put, processing, errors, reset } = useForm({
        api_key: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/ai', {
            preserveScroll: true,
            onSuccess: () => reset('api_key'),
        });
    };

    const handleClear = () => {
        router.put(
            '/settings/ai',
            { api_key: '' },
            {
                preserveScroll: true,
                onSuccess: () => reset('api_key'),
            },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="API Key Groq" />

            <SettingsLayout>
                <div className="space-y-6 max-w-2xl">
                    <Heading
                        variant="small"
                        title="API Key Groq"
                        description="Kelola API Key Groq global untuk layanan AI. Hanya dapat diakses oleh Super Admin."
                    />

                    <div className="rounded-lg border bg-card p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-medium">
                                <KeyRound className="h-4 w-4 text-muted-foreground" />
                                <span>Status API Key Saat Ini</span>
                            </div>
                            {hasCustomKey ? (
                                <Badge variant="default">Kustom (Database)</Badge>
                            ) : hasEnvKey ? (
                                <Badge variant="secondary">Default (.env)</Badge>
                            ) : (
                                <Badge variant="destructive">Belum Dikonfigurasi</Badge>
                            )}
                        </div>

                        {hasCustomKey && maskedKey && (
                            <p className="text-xs text-muted-foreground font-mono">
                                Key tersimpan: {maskedKey}
                            </p>
                        )}

                        {!hasCustomKey && hasEnvKey && (
                            <p className="text-xs text-muted-foreground">
                                Menggunakan <code>LLM_API_KEY</code> dari file <code>.env</code>.
                            </p>
                        )}
                    </div>

                    {flash?.status && (
                        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                            {flash.status}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="api_key">API Key Groq Baru</Label>
                            <div className="relative">
                                <Input
                                    id="api_key"
                                    type={showKey ? 'text' : 'password'}
                                    value={data.api_key}
                                    onChange={(e) => setData('api_key', e.target.value)}
                                    placeholder="gsk_..."
                                    autoComplete="off"
                                    className="pr-10 font-mono"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowKey((prev) => !prev)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    aria-label={showKey ? 'Sembunyikan key' : 'Tampilkan key'}
                                >
                                    {showKey ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                            <InputError message={errors.api_key} />
                            <p className="text-xs text-muted-foreground">
                                Nilai disimpan terenkripsi di database dan langsung dipakai oleh AI tanpa perlu restart server.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <Button type="submit" disabled={processing || !data.api_key.trim()}>
                                {processing ? 'Menyimpan...' : 'Simpan API Key'}
                            </Button>

                            {hasCustomKey && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleClear}
                                    disabled={processing}
                                    className="text-destructive hover:text-destructive"
                                >
                                    <Trash2 className="mr-1.5 h-4 w-4" />
                                    Hapus Key Kustom
                                </Button>
                            )}
                        </div>
                    </form>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
