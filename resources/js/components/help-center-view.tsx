import { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    BookOpen,
    ChevronRight,
    FileText,
    HelpCircle,
    MessageSquare,
    Search,
} from 'lucide-react';
import ChatMarkdown from '@/components/chat-markdown';
import type { HelpArticleItem } from '@/types/help-article';

interface HelpCenterViewProps {
    articles: HelpArticleItem[];
    appName: string;
    accentColor?: string;
    accentTextColor?: string;
    onStartChat?: () => void;
    selectedArticleId?: number | null;
    onSelectArticleId?: (id: number | null) => void;
    emptyDescription?: string;
}

function stripMarkdownPreview(markdown: string): string {
    return markdown
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[#>*_`~-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function HelpCenterView({
    articles,
    appName,
    accentColor = '#FFD200',
    accentTextColor = '#0a0a0a',
    onStartChat,
    selectedArticleId,
    onSelectArticleId,
    emptyDescription,
}: HelpCenterViewProps) {
    const [internalSelectedId, setInternalSelectedId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const isControlled = selectedArticleId !== undefined && onSelectArticleId !== undefined;
    const currentSelectedId = isControlled ? selectedArticleId : internalSelectedId;
    const setSelectedId = (id: number | null) => {
        if (isControlled) {
            onSelectArticleId(id);
        } else {
            setInternalSelectedId(id);
        }
    };

    useEffect(() => {
        setSearchQuery('');
    }, [appName]);

    const filteredArticles = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return articles;
        }
        return articles.filter((article) => {
            const titleMatch = article.title.toLowerCase().includes(q);
            const categoryMatch = (article.category || '').toLowerCase().includes(q);
            const contentMatch = article.content.toLowerCase().includes(q);
            return titleMatch || categoryMatch || contentMatch;
        });
    }, [articles, searchQuery]);

    // When only 1 published article exists, render it directly without requiring an extra click.
    const singleArticle = articles.length === 1 ? articles[0] : null;
    const activeArticle =
        singleArticle ??
        articles.find((article) => article.id === currentSelectedId) ??
        null;

    if (articles.length === 0) {
        return (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xs space-y-3 text-center">
                <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                    <BookOpen className="size-5" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-sm font-bold text-neutral-900">
                        Pusat Bantuan {appName}
                    </h3>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                        {emptyDescription ||
                            `Belum ada artikel bantuan yang ditayangkan untuk ${appName}. Silakan gunakan tab Pesan untuk bertanya langsung ke tim kami.`}
                    </p>
                </div>
                {onStartChat && (
                    <button
                        type="button"
                        onClick={onStartChat}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-2xs transition-opacity hover:opacity-90 cursor-pointer"
                        style={{ backgroundColor: accentColor, color: accentTextColor }}
                    >
                        <MessageSquare className="size-3.5" />
                        <span>Tanya di Chat</span>
                    </button>
                )}
            </div>
        );
    }

    if (activeArticle) {
        return (
            <div className="space-y-3">
                {articles.length > 1 && (
                    <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors shadow-2xs cursor-pointer"
                    >
                        <ArrowLeft className="size-3.5" />
                        <span>Kembali ke Daftar Bantuan</span>
                    </button>
                )}

                <article className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
                    <div className="space-y-2 border-b border-neutral-100 pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-500">
                                <HelpCircle className="size-3.5 text-amber-500 shrink-0" />
                                <span>Pusat Bantuan</span>
                            </div>
                            {activeArticle.category && (
                                <span
                                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                                    style={{
                                        backgroundColor: `${accentColor}30`,
                                        color: '#171717',
                                    }}
                                >
                                    {activeArticle.category}
                                </span>
                            )}
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-neutral-900 leading-snug">
                            {activeArticle.title}
                        </h3>
                        {activeArticle.updated_at && (
                            <p className="text-[10px] text-neutral-400">
                                Diperbarui: {activeArticle.updated_at}
                            </p>
                        )}
                    </div>

                    <div className="text-xs sm:text-[13px] text-neutral-800 leading-relaxed break-words">
                        <ChatMarkdown content={activeArticle.content} />
                    </div>
                </article>

                {onStartChat && (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-2xs">
                        <span className="text-xs text-neutral-600 font-medium">
                            Masih membutuhkan bantuan lebih lanjut?
                        </span>
                        <button
                            type="button"
                            onClick={onStartChat}
                            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold shadow-2xs transition-opacity hover:opacity-90 cursor-pointer"
                            style={{ backgroundColor: accentColor, color: accentTextColor }}
                        >
                            <MessageSquare className="size-3.5" />
                            <span>Chat CS</span>
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                    <div className="flex items-center gap-2 font-bold text-neutral-900 text-sm">
                        <HelpCircle className="size-4 text-amber-500 shrink-0" />
                        <span>Artikel Bantuan</span>
                    </div>
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                        {articles.length} topik
                    </span>
                </div>

                {articles.length > 2 && (
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari judul atau topik bantuan..."
                            className="w-full h-9 rounded-xl border border-neutral-200 bg-slate-50 pl-8 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                        />
                    </div>
                )}

                {filteredArticles.length === 0 ? (
                    <p className="py-4 text-center text-xs text-neutral-500">
                        Tidak ada artikel yang cocok dengan kata kunci tersebut.
                    </p>
                ) : (
                    <div className="space-y-2">
                        {filteredArticles.map((article) => {
                            const preview = stripMarkdownPreview(article.content);
                            return (
                                <button
                                    key={article.id}
                                    type="button"
                                    onClick={() => setSelectedId(article.id)}
                                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-neutral-200/80 bg-slate-50/70 hover:bg-white hover:border-neutral-300 p-3 text-left transition-all cursor-pointer group"
                                >
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {article.category && (
                                                <span className="inline-flex items-center rounded-md bg-neutral-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-700">
                                                    {article.category}
                                                </span>
                                            )}
                                            <span className="text-xs font-bold text-neutral-900 truncate">
                                                {article.title}
                                            </span>
                                        </div>
                                        {preview && (
                                            <p className="text-[11px] text-neutral-500 line-clamp-2 leading-relaxed">
                                                {preview}
                                            </p>
                                        )}
                                    </div>
                                    <ChevronRight className="size-4 text-neutral-400 group-hover:text-neutral-700 shrink-0 transition-transform group-hover:translate-x-0.5" />
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {onStartChat && (
                <button
                    type="button"
                    onClick={onStartChat}
                    className="w-full flex items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 shadow-2xs transition-colors cursor-pointer"
                >
                    <FileText className="size-3.5 text-neutral-500" />
                    <span>Tidak menemukan jawaban? Mulai Chat CS</span>
                </button>
            )}
        </div>
    );
}
