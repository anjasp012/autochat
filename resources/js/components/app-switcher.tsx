import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Bot,
    Check,
    ChevronsUpDown,
    Copy,
    Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useIsMobile } from '@/hooks/use-mobile';
import type { ApplicationSummary } from '@/types/application';

export function AppSwitcher() {
    const { allApplications, applications, currentAppId, auth } = usePage().props as Record<string, any>;
    const { state } = useSidebar();
    const isMobile = useIsMobile();
    const canCreateApplications = auth?.user?.role === 'super_admin';

    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
    const [dupName, setDupName] = useState('');
    const [dupAppId, setDupAppId] = useState('');
    const [manualDupAppId, setManualDupAppId] = useState(false);
    const [dupProcessing, setDupProcessing] = useState(false);
    const [dupErrors, setDupErrors] = useState<Record<string, string>>({});

    const slugify = (text: string) =>
        text
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '-')
            .replace(/[^\w-]+/g, '')
            .replace(/--+/g, '-');

    const appList: ApplicationSummary[] = Array.isArray(allApplications)
        ? allApplications
        : Array.isArray(applications)
          ? applications
          : Array.isArray(applications?.data)
            ? applications.data
            : [];

    const currentApp = appList.find(
        (app: ApplicationSummary) => app.app_id === currentAppId
    ) || appList[0];

    const currentIcon =
        currentApp?.chat_settings?.custom_icon_url ||
        currentApp?.chat_settings?.favicon_url;

    const handleSwitchApp = (appId: string) => {
        if (appId === currentAppId) return;

        router.post(
            '/admin/applications/switch-current',
            { app_id: appId },
            { preserveScroll: true }
        );
    };

    const handleOpenDuplicate = () => {
        if (!currentApp) return;
        setDupName(`${currentApp.name} (Copy)`);
        setDupAppId(`${currentApp.app_id}-copy`);
        setManualDupAppId(false);
        setDupErrors({});
        setIsDuplicateOpen(true);
    };

    const handleSubmitDuplicate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentApp) return;
        setDupProcessing(true);
        setDupErrors({});

        router.post(
            `/admin/applications/${currentApp.id}/duplicate`,
            {
                name: dupName,
                app_id: dupAppId,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsDuplicateOpen(false);
                    setDupProcessing(false);
                },
                onError: (errors) => {
                    setDupErrors(errors);
                    setDupProcessing(false);
                },
            }
        );
    };

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground cursor-pointer rounded-lg hover:bg-sidebar-accent/50 p-2 transition-colors border-0 shadow-none bg-transparent"
                        >
                            {currentIcon ? (
                                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg overflow-hidden bg-white/10 p-0.5 shadow-xs">
                                    <img
                                        src={currentIcon}
                                        alt={currentApp.name}
                                        className="size-full object-contain"
                                    />
                                </div>
                            ) : (
                                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                    <Bot className="size-4" />
                                </div>
                            )}
                            <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="truncate font-semibold text-foreground text-sm tracking-tight">
                                        {currentApp?.name || 'Pilih Aplikasi'}
                                    </span>
                                </div>
                                <span className="truncate text-xs text-muted-foreground">
                                    {currentApp ? currentApp.app_id : 'Belum ada aplikasi'}
                                </span>
                            </div>
                            <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-xl p-1.5 shadow-lg"
                        align="start"
                        side={
                            isMobile
                                ? 'bottom'
                                : state === 'collapsed'
                                  ? 'right'
                                  : 'bottom'
                        }
                    >
                        <DropdownMenuLabel className="flex items-center justify-between text-[11px] font-medium text-muted-foreground px-2 py-1.5">
                            <span>Pilih Aplikasi Chatbot</span>
                            <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">
                                {appList.length}
                            </Badge>
                        </DropdownMenuLabel>

                        <DropdownMenuGroup className="max-h-56 overflow-y-auto space-y-0.5">
                            {appList.length === 0 ? (
                                <div className="p-3 text-center text-xs text-muted-foreground">
                                    Belum ada aplikasi terdaftar.
                                </div>
                            ) : (
                                appList.map((app: ApplicationSummary) => {
                                    const appIcon =
                                        app.chat_settings?.custom_icon_url ||
                                        app.chat_settings?.favicon_url;
                                    return (
                                        <DropdownMenuItem
                                            key={app.id}
                                            onClick={() => handleSwitchApp(app.app_id)}
                                            className="flex items-center justify-between cursor-pointer rounded-lg px-2 py-2 text-xs"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                {appIcon ? (
                                                    <div className="flex size-6 shrink-0 items-center justify-center rounded-md overflow-hidden bg-white/10 p-0.5 shadow-2xs">
                                                        <img
                                                            src={appIcon}
                                                            alt={app.name}
                                                            className="size-full object-contain"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div
                                                        className={`flex size-6 shrink-0 items-center justify-center rounded-md text-[10px] font-medium ${
                                                            app.app_id === currentApp?.app_id
                                                                ? 'bg-primary text-primary-foreground'
                                                                : 'bg-muted text-muted-foreground'
                                                        }`}
                                                    >
                                                        <Bot className="size-3.5" />
                                                    </div>
                                                )}
                                                <div className="flex flex-col min-w-0 text-left">
                                                    <span className="truncate font-medium text-foreground">
                                                        {app.name}
                                                    </span>
                                                    <span className="truncate text-[10px] text-muted-foreground">
                                                        {app.app_id}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 ml-2 shrink-0">
                                                {app.app_id === currentApp?.app_id && (
                                                    <Check className="size-3.5 text-primary" />
                                                )}
                                            </div>
                                        </DropdownMenuItem>
                                    );
                                })
                            )}
                        </DropdownMenuGroup>

                        {canCreateApplications && (
                            <>
                                <DropdownMenuSeparator className="my-1" />
                                <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-2 py-1.5 text-xs">
                                    <Link href="/admin/applications/create" className="flex items-center gap-2 text-foreground font-medium">
                                        <div className="flex size-5 items-center justify-center rounded-md bg-primary/10 text-primary">
                                            <Plus className="size-3.5" />
                                        </div>
                                        <span>Tambah Aplikasi Baru</span>
                                    </Link>
                                </DropdownMenuItem>

                                {currentApp && (
                                    <DropdownMenuItem
                                        onSelect={(e) => {
                                            e.preventDefault();
                                            setDropdownOpen(false);
                                            handleOpenDuplicate();
                                        }}
                                        className="flex items-center gap-2 cursor-pointer rounded-lg px-2 py-1.5 text-xs text-foreground font-medium"
                                    >
                                        <div className="flex size-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                            <Copy className="size-3.5" />
                                        </div>
                                        <span>Duplikat Aplikasi Ini</span>
                                    </DropdownMenuItem>
                                )}
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>

            <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen}>
                <DialogContent className="max-w-md rounded-2xl p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Copy className="size-4 text-amber-600" />
                            <span>Duplikat Aplikasi Chatbot</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Menyalin seluruh pengaturan bot, tampilan widget, topik chat, automate, knowledge base, serta file gambar (dengan nama dan URI file baru) dari{' '}
                            <strong className="text-foreground">{currentApp?.name}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitDuplicate} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="dup-app-name" className="text-xs font-semibold">
                                Nama Aplikasi Baru
                            </Label>
                            <Input
                                id="dup-app-name"
                                value={dupName}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setDupName(val);
                                    if (!manualDupAppId) {
                                        setDupAppId(slugify(val));
                                    }
                                }}
                                required
                                className="h-9 rounded-xl text-xs"
                                placeholder="Nama aplikasi baru"
                            />
                            {dupErrors.name && (
                                <p className="text-[11px] text-destructive">{dupErrors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="dup-app-id" className="text-xs font-semibold">
                                App ID (Slug URL Unik)
                            </Label>
                            <Input
                                id="dup-app-id"
                                value={dupAppId}
                                onChange={(e) => {
                                    setManualDupAppId(true);
                                    setDupAppId(slugify(e.target.value));
                                }}
                                required
                                className="h-9 rounded-xl text-xs font-mono"
                                placeholder="app-id-baru"
                            />
                            <p className="text-[11px] text-muted-foreground">
                                URL Chat baru: <code className="font-mono">/chat/{dupAppId || 'app-id'}</code>
                            </p>
                            {dupErrors.app_id && (
                                <p className="text-[11px] text-destructive">{dupErrors.app_id}</p>
                            )}
                        </div>

                        <DialogFooter className="pt-3 border-t border-border/60 gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsDuplicateOpen(false)}
                                className="rounded-xl text-xs font-semibold cursor-pointer"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={dupProcessing}
                                className="rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-xs cursor-pointer gap-1.5"
                            >
                                <Copy className="size-3.5" />
                                <span>{dupProcessing ? 'Menduplikat...' : 'Duplikat Sekarang'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </SidebarMenu>
    );
}
