import { useEffect, useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    BookOpen,
    Bot,
    Edit2,
    Eye,
    FileText,
    HelpCircle,
    Plus,
    Search,
    Sparkles,
    Trash2,
} from 'lucide-react';
import HelpArticleController from '@/actions/App/Http/Controllers/Admin/HelpArticleController';
import ChatMarkdown from '@/components/chat-markdown';
import Heading from '@/components/heading';
import { HelpCenterView } from '@/components/help-center-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { HelpArticleItem } from '@/types/help-article';

interface ActiveAppInfo {
    id: number;
    app_id: string;
    name: string;
    is_active: boolean;
    chat_settings?: {
        header_color?: string;
        header_text_color?: string;
        header_title?: string;
    };
}

interface Props {
    application: ActiveAppInfo;
    articles: HelpArticleItem[];
    canManageHelp: boolean;
}

export default function AdminHelpIndex({
    application,
    articles,
    canManageHelp,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [previewArticleId, setPreviewArticleId] = useState<number | null>(null);

    // Editor dialog state
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingArticle, setEditingArticle] = useState<HelpArticleItem | null>(null);
    const [editorTab, setEditorTab] = useState<'editor' | 'preview'>('editor');
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('');
    const [content, setContent] = useState('');
    const [isPublished, setIsPublished] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Delete dialog state
    const [articleToDelete, setArticleToDelete] = useState<HelpArticleItem | null>(null);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);

    useEffect(() => {
        setSearchQuery('');
        setPreviewArticleId(null);
        setIsDialogOpen(false);
        setIsDeleteOpen(false);
    }, [application.id]);

    const publishedArticles = useMemo(
        () => articles.filter((article) => article.is_published !== false),
        [articles]
    );

    const filteredArticles = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return articles;
        }
        return articles.filter((article) => {
            return (
                article.title.toLowerCase().includes(q) ||
                (article.category || '').toLowerCase().includes(q) ||
                article.content.toLowerCase().includes(q)
            );
        });
    }, [articles, searchQuery]);

    const headerColor = application.chat_settings?.header_color || '#FFD200';
    const headerTextColor = application.chat_settings?.header_text_color || '#0a0a0a';
    const headerTitle = application.chat_settings?.header_title || application.name;

    const handleOpenCreate = () => {
        setEditingArticle(null);
        setTitle('');
        setCategory('');
        setContent('');
        setIsPublished(true);
        setEditorTab('editor');
        setErrors({});
        setIsDialogOpen(true);
    };

    const handleOpenEdit = (article: HelpArticleItem) => {
        setEditingArticle(article);
        setTitle(article.title);
        setCategory(article.category || '');
        setContent(article.content);
        setIsPublished(article.is_published !== false);
        setEditorTab('editor');
        setErrors({});
        setIsDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManageHelp) return;

        setProcessing(true);
        setErrors({});

        const payload = {
            application_id: application.id,
            title,
            category: category.trim() || null,
            content,
            is_published: isPublished,
        };

        if (editingArticle) {
            router.put(HelpArticleController.update.url(editingArticle.id), payload, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsDialogOpen(false);
                    setProcessing(false);
                },
                onError: (err) => {
                    setErrors(err);
                    setProcessing(false);
                },
            });
            return;
        }

        router.post(HelpArticleController.store.url(), payload, {
            preserveScroll: true,
            onSuccess: () => {
                setIsDialogOpen(false);
                setProcessing(false);
            },
            onError: (err) => {
                setErrors(err);
                setProcessing(false);
            },
        });
    };

    const handleTogglePublish = (article: HelpArticleItem) => {
        if (!canManageHelp) return;
        router.patch(
            HelpArticleController.toggleStatus.url(article.id),
            {},
            { preserveScroll: true }
        );
    };

    const handleMove = (article: HelpArticleItem, direction: 'up' | 'down') => {
        if (!canManageHelp) return;
        router.post(
            HelpArticleController.move.url(article.id),
            { direction },
            { preserveScroll: true }
        );
    };

    const handleConfirmDelete = () => {
        if (!articleToDelete || !canManageHelp) return;

        setProcessing(true);
        router.delete(HelpArticleController.destroy.url(articleToDelete.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (previewArticleId === articleToDelete.id) {
                    setPreviewArticleId(null);
                }
                setIsDeleteOpen(false);
                setArticleToDelete(null);
                setProcessing(false);
            },
            onError: () => {
                setProcessing(false);
            },
        });
    };

    return (
        <>
            <Head title={`Bantuan - ${application.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-7xl w-full mx-auto">
                {/* HEADER */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="gap-1.5 font-semibold text-xs py-0.5 px-2.5">
                                <Bot className="size-3.5 text-primary" />
                                <span>{application.name}</span>
                            </Badge>
                            <Badge variant="secondary" className="font-mono text-[11px]">
                                {application.app_id}
                            </Badge>
                        </div>
                        <Heading
                            title="Artikel Pusat Bantuan"
                            description={`Kelola artikel panduan & bantuan yang tampil pada tab Bantuan pengunjung untuk aplikasi ${application.name}.`}
                        />
                    </div>

                    {canManageHelp && (
                        <Button
                            onClick={handleOpenCreate}
                            className="rounded-xl gap-1.5 font-semibold shadow-xs cursor-pointer shrink-0 self-start sm:self-center"
                        >
                            <Plus className="size-4" />
                            <span>Tambah Artikel</span>
                        </Button>
                    )}
                </div>

                {!canManageHelp && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                        <AlertCircle className="size-4 shrink-0" />
                        <span>
                            Mode baca saja: hanya Admin atau Super Admin yang dapat menambah, mengubah, atau menghapus artikel bantuan.
                        </span>
                    </div>
                )}

                {/* MAIN SPLIT GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* LEFT: ARTICLES LIST */}
                    <div className="lg:col-span-7 space-y-4">
                        <Card className="border-border shadow-xs">
                            <CardHeader className="pb-3 border-b border-border/50 bg-muted/15">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                                            <BookOpen className="size-4 text-primary" />
                                            <span>Daftar Artikel ({articles.length})</span>
                                        </CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            Setiap aplikasi memiliki daftar artikel bantuan terpisah. Hanya artikel berstatus Tayang yang muncul ke user.
                                        </CardDescription>
                                    </div>
                                    <Badge variant="secondary" className="text-[11px] self-start sm:self-center">
                                        {publishedArticles.length} Tayang
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="p-4 space-y-3">
                                {articles.length > 0 && (
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                                        <Input
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Cari artikel bantuan berdasarkan judul, kategori, atau isi..."
                                            className="pl-8 h-9 text-xs rounded-xl"
                                        />
                                    </div>
                                )}

                                {articles.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-12 px-4 text-center space-y-3">
                                        <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                                            <FileText className="size-5 text-muted-foreground" />
                                        </div>
                                        <div className="space-y-1 max-w-sm">
                                            <p className="text-sm font-semibold text-foreground">
                                                Belum ada artikel bantuan
                                            </p>
                                            <p className="text-xs text-muted-foreground leading-relaxed">
                                                Tambahkan artikel bantuan untuk aplikasi <span className="font-semibold text-foreground">{application.name}</span> guna menggantikan tampilan Bantuan di halaman chat user.
                                            </p>
                                        </div>
                                        {canManageHelp && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleOpenCreate}
                                                className="rounded-xl gap-1.5 text-xs font-semibold cursor-pointer"
                                            >
                                                <Plus className="size-3.5" />
                                                <span>Buat Artikel Pertama</span>
                                            </Button>
                                        )}
                                    </div>
                                ) : filteredArticles.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-muted-foreground">
                                        Tidak ada artikel yang sesuai dengan pencarian "{searchQuery}".
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {filteredArticles.map((article) => {
                                            const actualIndex = articles.findIndex((a) => a.id === article.id);
                                            const isFirst = actualIndex === 0;
                                            const isLast = actualIndex === articles.length - 1;
                                            const isPreviewFocused = previewArticleId === article.id;

                                            return (
                                                <div
                                                    key={article.id}
                                                    className={`rounded-2xl border p-4 transition-all space-y-2.5 ${
                                                        isPreviewFocused
                                                            ? 'border-primary/60 bg-primary/5'
                                                            : 'border-border bg-card hover:border-border/80'
                                                    }`}
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0 flex-1 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <Badge
                                                                    variant={article.is_published !== false ? 'default' : 'secondary'}
                                                                    className={`text-[10px] py-0 px-2 ${
                                                                        article.is_published !== false
                                                                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                                            : ''
                                                                    }`}
                                                                >
                                                                    {article.is_published !== false ? 'Tayang' : 'Draft'}
                                                                </Badge>
                                                                {article.category && (
                                                                    <Badge variant="outline" className="text-[10px] py-0 px-2">
                                                                        {article.category}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <h3 className="text-sm font-bold text-foreground leading-snug">
                                                                {article.title}
                                                            </h3>
                                                        </div>

                                                        {canManageHelp && (
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <Switch
                                                                    checked={article.is_published !== false}
                                                                    onCheckedChange={() => handleTogglePublish(article)}
                                                                    title={article.is_published !== false ? 'Sembunyikan (Draft)' : 'Tayangkan Artikel'}
                                                                    className="cursor-pointer"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>

                                                    <p className="text-xs text-muted-foreground line-clamp-2 whitespace-pre-line leading-relaxed">
                                                        {article.content}
                                                    </p>

                                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
                                                        <span className="text-[11px] text-muted-foreground">
                                                            Diperbarui: {article.updated_at || '-'}
                                                        </span>

                                                        <div className="flex items-center gap-1.5">
                                                            {article.is_published !== false && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setPreviewArticleId(article.id)}
                                                                    className="h-7 px-2 text-xs gap-1 cursor-pointer"
                                                                >
                                                                    <Eye className="size-3.5" />
                                                                    <span>Preview</span>
                                                                </Button>
                                                            )}

                                                            {canManageHelp && (
                                                                <>
                                                                    {articles.length > 1 && !searchQuery.trim() && (
                                                                        <>
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                disabled={isFirst}
                                                                                onClick={() => handleMove(article, 'up')}
                                                                                title="Naikkan urutan"
                                                                                className="size-7 cursor-pointer"
                                                                            >
                                                                                <ArrowUp className="size-3.5" />
                                                                            </Button>
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                disabled={isLast}
                                                                                onClick={() => handleMove(article, 'down')}
                                                                                title="Turunkan urutan"
                                                                                className="size-7 cursor-pointer"
                                                                            >
                                                                                <ArrowDown className="size-3.5" />
                                                                            </Button>
                                                                        </>
                                                                    )}

                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        onClick={() => handleOpenEdit(article)}
                                                                        className="h-7 px-2.5 text-xs gap-1 rounded-lg cursor-pointer"
                                                                    >
                                                                        <Edit2 className="size-3" />
                                                                        <span>Edit</span>
                                                                    </Button>

                                                                    <Button
                                                                        type="button"
                                                                        variant="destructive"
                                                                        size="sm"
                                                                        onClick={() => {
                                                                            setArticleToDelete(article);
                                                                            setIsDeleteOpen(true);
                                                                        }}
                                                                        className="h-7 px-2.5 text-xs gap-1 rounded-lg cursor-pointer"
                                                                    >
                                                                        <Trash2 className="size-3" />
                                                                        <span>Hapus</span>
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* RIGHT: LIVE USER HELP PREVIEW */}
                    <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-3">
                        <Card className="border-border shadow-xs overflow-hidden">
                            <CardHeader className="pb-3 border-b border-border/50 bg-muted/15">
                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                    <Sparkles className="size-4 text-amber-500" />
                                    <span>Preview Tab Bantuan User</span>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Simulasi tampilan tab <strong>Bantuan</strong> di halaman chat pengunjung <span className="font-mono">/chat/{application.app_id}</span>.
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="p-0">
                                <div
                                    className="px-4 py-3 border-b border-black/10 flex items-center gap-2"
                                    style={{ backgroundColor: headerColor, color: headerTextColor }}
                                >
                                    <HelpCircle className="size-4 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold truncate">{headerTitle}</p>
                                        <p className="text-[10px] opacity-80 truncate">Tab Bantuan Pengunjung</p>
                                    </div>
                                </div>

                                <div className="bg-slate-50/90 p-4 max-h-[540px] overflow-y-auto">
                                    <HelpCenterView
                                        articles={publishedArticles}
                                        appName={application.name}
                                        accentColor={headerColor}
                                        accentTextColor={headerTextColor}
                                        selectedArticleId={previewArticleId}
                                        onSelectArticleId={setPreviewArticleId}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            {/* CREATE / EDIT DIALOG */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <HelpCircle className="size-4 text-primary" />
                            <span>
                                {editingArticle
                                    ? 'Edit Artikel Bantuan'
                                    : `Tambah Artikel Bantuan (${application.name})`}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Artikel yang ditayangkan akan tampil di tab Bantuan halaman chat user khusus untuk aplikasi <strong>{application.name}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2 space-y-1.5">
                                <Label htmlFor="help-title" className="text-xs font-semibold">
                                    Judul Artikel
                                </Label>
                                <Input
                                    id="help-title"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="misal: Panduan Cara Transaksi / Ketentuan Layanan"
                                    required
                                    className="h-9 rounded-xl text-xs"
                                />
                                {errors.title && (
                                    <p className="text-[11px] text-destructive">{errors.title}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="help-category" className="text-xs font-semibold">
                                    Kategori (Opsional)
                                </Label>
                                <Input
                                    id="help-category"
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    placeholder="misal: Panduan"
                                    className="h-9 rounded-xl text-xs"
                                />
                                {errors.category && (
                                    <p className="text-[11px] text-destructive">{errors.category}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="help-content" className="text-xs font-semibold">
                                    Isi Artikel
                                </Label>
                                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setEditorTab('editor')}
                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                            editorTab === 'editor'
                                                ? 'bg-background text-foreground shadow-2xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Editor
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditorTab('preview')}
                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                            editorTab === 'preview'
                                                ? 'bg-background text-foreground shadow-2xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Preview
                                    </button>
                                </div>
                            </div>

                            {editorTab === 'editor' ? (
                                <Textarea
                                    id="help-content"
                                    rows={10}
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder={'Tulis artikel bantuan lengkap di sini...\n\nContoh format:\n### Langkah-langkah:\n1. Buka menu **Akun Saya**\n2. Lengkapi data yang diminta\n3. Hubungi CS jika butuh bantuan lebih lanjut: https://contoh.com'}
                                    required
                                    className="rounded-xl text-xs leading-relaxed"
                                />
                            ) : (
                                <div className="min-h-[210px] max-h-[340px] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-900">
                                    {content.trim() ? (
                                        <ChatMarkdown content={content} />
                                    ) : (
                                        <p className="text-neutral-400 italic">
                                            Belum ada isi artikel untuk dipratinjau.
                                        </p>
                                    )}
                                </div>
                            )}

                            <p className="text-[11px] text-muted-foreground">
                                Mendukung teks biasa &amp; format Markdown ringan (<code>**tebal**</code>, <code>### Judul</code>, daftar angka/poin, serta tautan URL).
                            </p>
                            {errors.content && (
                                <p className="text-[11px] text-destructive">{errors.content}</p>
                            )}
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5">
                            <div className="space-y-0.5">
                                <Label htmlFor="help-publish" className="text-xs font-semibold cursor-pointer">
                                    Tayangkan di Halaman Bantuan User
                                </Label>
                                <p className="text-[11px] text-muted-foreground">
                                    Jika nonaktif, artikel tersimpan sebagai Draft dan tidak tampil ke pengunjung.
                                </p>
                            </div>
                            <Switch
                                id="help-publish"
                                checked={isPublished}
                                onCheckedChange={setIsPublished}
                                className="cursor-pointer"
                            />
                        </div>

                        <DialogFooter className="pt-3 border-t border-border/60 gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsDialogOpen(false)}
                                className="rounded-xl text-xs font-semibold cursor-pointer"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                            >
                                {processing && <Spinner />}
                                <span>{editingArticle ? 'Simpan Perubahan' : 'Simpan Artikel'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* DELETE CONFIRMATION DIALOG */}
            <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-destructive">
                            Hapus Artikel Bantuan?
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed">
                            Anda yakin ingin menghapus artikel{' '}
                            <span className="font-semibold text-foreground">
                                {articleToDelete?.title}
                            </span>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsDeleteOpen(false)}
                            className="rounded-xl text-xs font-semibold cursor-pointer"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={processing}
                            onClick={handleConfirmDelete}
                            className="rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                        >
                            {processing && <Spinner />}
                            <span>Ya, Hapus Artikel</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminHelpIndex.layout = {
    breadcrumbs: [
        {
            title: 'Bantuan',
            href: '/help',
        },
    ],
};
