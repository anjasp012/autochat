import { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    BookOpen,
    ChevronRight,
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
    onPreviewSwitchClick?: () => void;
}

interface ArticleCategoryGroup {
    category: string;
    articles: HelpArticleItem[];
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
            const categoryMatch = (article.category || 'Umum').toLowerCase().includes(q);
            const contentMatch = article.content.toLowerCase().includes(q);
            return titleMatch || categoryMatch || contentMatch;
        });
    }, [articles, searchQuery]);

    const groupedCategories = useMemo<ArticleCategoryGroup[]>(() => {
        const groups = new Map<string, HelpArticleItem[]>();

        filteredArticles.forEach((article) => {
            const categoryName = article.category?.trim() || 'Umum';
            const existing = groups.get(categoryName) || [];
            existing.push(article);
            groups.set(categoryName, existing);
        });

        return Array.from(groups.entries()).map(([category, items]) => ({
            category,
            articles: items,
        }));
    }, [filteredArticles]);

    const activeArticle =
        currentSelectedId !== null
            ? articles.find((article) => article.id === currentSelectedId) ?? null
            : null;

    if (activeArticle) {
        return (
            <div className="flex flex-1 min-h-0 flex-col bg-white">
                {/* Clean white top bar with back arrow */}
                <div className="shrink-0 bg-white px-4 py-3 border-b border-neutral-100 flex items-center">
                    <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="flex size-8 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                        title="Kembali ke Daftar Bantuan"
                    >
                        <ArrowLeft className="size-4.5" />
                    </button>
                </div>

                {/* Article Reader Body */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-white">
                    <article className="space-y-3">
                        <h2 className="text-base sm:text-lg font-bold text-neutral-900 leading-snug">
                            {activeArticle.title}
                        </h2>

                        <div className="text-xs sm:text-[13px] text-neutral-700 leading-relaxed break-words">
                            <ChatMarkdown content={activeArticle.content} />
                        </div>
                    </article>

                    {/* Bottom CTA Card */}
                    <div className="rounded-2xl bg-slate-100/90 px-4 py-5 text-center space-y-3">
                        <p className="text-xs font-bold text-neutral-900">
                            Masih butuh bantuan?
                        </p>
                        <button
                            type="button"
                            onClick={onStartChat}
                            disabled={!onStartChat}
                            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-xs transition-opacity hover:opacity-90 disabled:opacity-75 cursor-pointer"
                            style={{ backgroundColor: accentColor, color: accentTextColor }}
                        >
                            <MessageSquare className="size-3.5" />
                            <span>Chat dengan kami</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-1 min-h-0 flex-col bg-white">
            {/* Colored Header matching Screenshot 2 */}
            <div
                className="shrink-0 px-4 pt-3.5 pb-4 space-y-3"
                style={{ backgroundColor: accentColor, color: accentTextColor }}
            >
                <h2
                    className="text-center text-sm sm:text-base font-bold tracking-tight"
                    style={{ color: accentTextColor }}
                >
                    Bantuan
                </h2>

                <div className="relative">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari bantuan"
                        className="w-full h-10 rounded-xl bg-white pl-3.5 pr-10 text-xs text-neutral-900 placeholder:text-neutral-500 shadow-xs focus:outline-none focus:ring-2 focus:ring-black/15"
                    />
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-neutral-500" />
                </div>
            </div>

            {/* Category-grouped Article List */}
            <div className="flex-1 overflow-y-auto bg-white p-4 sm:p-5 space-y-5">
                {articles.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3">
                        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                            <BookOpen className="size-5" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-sm font-bold text-neutral-900">
                                Belum ada artikel bantuan
                            </h3>
                            <p className="text-xs text-neutral-500 leading-relaxed max-w-xs mx-auto">
                                {emptyDescription ||
                                    `Belum ada artikel bantuan untuk ${appName}. Silakan langsung hubungi tim kami lewat chat.`}
                            </p>
                        </div>
                        {onStartChat && (
                            <button
                                type="button"
                                onClick={onStartChat}
                                className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition-opacity hover:opacity-90 cursor-pointer"
                                style={{ backgroundColor: accentColor, color: accentTextColor }}
                            >
                                <MessageSquare className="size-3.5" />
                                <span>Chat dengan kami</span>
                            </button>
                        )}
                    </div>
                ) : groupedCategories.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                        <p className="text-xs text-neutral-500">
                            Tidak ada artikel bantuan yang cocok dengan "{searchQuery}".
                        </p>
                        {onStartChat && (
                            <button
                                type="button"
                                onClick={onStartChat}
                                className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition-opacity hover:opacity-90 cursor-pointer"
                                style={{ backgroundColor: accentColor, color: accentTextColor }}
                            >
                                <MessageSquare className="size-3.5" />
                                <span>Chat dengan kami</span>
                            </button>
                        )}
                    </div>
                ) : (
                    groupedCategories.map((group) => (
                        <section key={group.category} className="space-y-1.5">
                            <div className="flex items-baseline gap-2 px-1 pb-1">
                                <h3 className="text-xs sm:text-[13px] font-bold text-neutral-900">
                                    {group.category}
                                </h3>
                                <span className="text-[11px] font-normal text-neutral-400">
                                    {group.articles.length} artikel
                                </span>
                            </div>

                            <div className="divide-y divide-neutral-100">
                                {group.articles.map((article) => (
                                    <button
                                        key={article.id}
                                        type="button"
                                        onClick={() => setSelectedId(article.id)}
                                        className="w-full flex items-center justify-between gap-3 py-3 px-1.5 rounded-lg text-left hover:bg-neutral-50 transition-colors cursor-pointer group"
                                    >
                                        <span className="text-xs sm:text-[13px] font-normal text-neutral-800 group-hover:text-neutral-950 leading-snug">
                                            {article.title}
                                        </span>
                                        <ChevronRight className="size-4 text-neutral-400 group-hover:text-neutral-700 shrink-0 transition-transform group-hover:translate-x-0.5" />
                                    </button>
                                ))}
                            </div>
                        </section>
                    ))
                )}
            </div>
        </div>
    );
}
