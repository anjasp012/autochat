import { useState } from 'react';
import {
    ArrowRight,
    ArrowUpRight,
    ExternalLink,
    Globe,
    HelpCircle,
    Home as HomeIcon,
    MessageSquare,
    Search,
    Sparkles,
} from 'lucide-react';
import { getChatScrollbarStyle } from '@/lib/scrollbar-theme';
import type { ChatThemeHomeProps, ChatThemePreviewProps } from './types';

export function Theme1Home({
    headerColor,
    bannerBadge,
    bannerTitle,
    bannerDesc,
    bannerImageUrl,
    isPhotoBanner,
    homeButtons,
    isSessionExpired,
    hasSubmittedForm,
    onOpenChat,
    onStartNewChat,
    onOpenHelp,
}: ChatThemeHomeProps) {
    const [hoveredBtn, setHoveredBtn] = useState<number | null>(null);

    return (
        <div className="space-y-4">
            {/* Banner Beranda: Foto Penuh atau Kartu Teks Promosi */}
            {isPhotoBanner ? (
                <div className="relative overflow-hidden rounded-2xl shadow-sm w-full">
                    <img
                        src={bannerImageUrl}
                        alt={bannerTitle || 'Banner'}
                        className="w-full h-auto rounded-2xl block"
                    />
                </div>
            ) : (
                <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-neutral-950 via-neutral-900 to-amber-950 p-6 text-white shadow-md border border-amber-500/40 text-center">
                    <div className="absolute -right-8 -top-8 size-28 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />
                    <div className="absolute -left-8 -bottom-8 size-28 rounded-full bg-yellow-500/10 blur-xl pointer-events-none" />

                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-[10px] font-bold text-amber-300 border border-amber-500/30 mb-2">
                        <Sparkles className="size-3" /> {bannerBadge}
                    </div>

                    <h3 className="text-2xl font-black tracking-wider text-transparent bg-clip-text bg-linear-to-r from-amber-200 via-yellow-400 to-amber-200 drop-shadow-sm uppercase">
                        {bannerTitle}
                    </h3>

                    <p className="text-xs text-neutral-300 mt-2 line-clamp-3 leading-relaxed">
                        {bannerDesc}
                    </p>
                </div>
            )}

            {/* Tombol Cepat Dinamis Beranda */}
            {homeButtons.length > 0 && (
                <div className="rounded-2xl border border-neutral-200/80 bg-white p-3 shadow-2xs">
                    <div
                        className={`grid gap-2.5 ${homeButtons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
                    >
                        {homeButtons.map((item, idx) => {
                            const isHovered = hoveredBtn === idx;
                            const hoverStyle = isHovered
                                ? {
                                    borderColor: headerColor,
                                    backgroundColor: `${headerColor}1f`,
                                }
                                : {};

                            if (item.type === 'link') {
                                return (
                                    <a
                                        key={idx}
                                        href={item.value || '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onMouseEnter={() => setHoveredBtn(idx)}
                                        onMouseLeave={() => setHoveredBtn(null)}
                                        style={hoverStyle}
                                        className="flex items-center justify-between rounded-xl border border-neutral-100 bg-slate-50/80 hover:bg-slate-100/70 p-3 text-left transition-all cursor-pointer group"
                                    >
                                        <span className="text-xs font-semibold text-neutral-800 truncate">
                                            {item.title || `Tombol ${idx + 1}`}
                                        </span>
                                        <ExternalLink
                                            className="size-3.5 text-neutral-400 transition-colors shrink-0"
                                            style={isHovered ? { color: headerColor } : {}}
                                        />
                                    </a>
                                );
                            }

                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    onMouseEnter={() => setHoveredBtn(idx)}
                                    onMouseLeave={() => setHoveredBtn(null)}
                                    style={hoverStyle}
                                    onClick={() => {
                                        if (isSessionExpired) {
                                            onStartNewChat();
                                        } else {
                                            onOpenChat(hasSubmittedForm ? item.value : undefined);
                                        }
                                    }}
                                    className="flex items-center justify-between rounded-xl border border-neutral-100 bg-slate-50/80 hover:bg-slate-100/70 p-3 text-left transition-all cursor-pointer group"
                                >
                                    <span className="text-xs font-semibold text-neutral-800 truncate">
                                        {item.title || `Tombol ${idx + 1}`}
                                    </span>
                                    <ArrowUpRight
                                        className="size-3.5 text-neutral-400 transition-colors shrink-0"
                                        style={isHovered ? { color: headerColor } : {}}
                                    />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tombol Bantuan di Beranda */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-2.5 shadow-2xs">
                <button
                    type="button"
                    onClick={onOpenHelp}
                    className="w-full flex items-center gap-2.5 rounded-xl bg-slate-50/90 hover:bg-slate-100 px-3.5 py-2.5 text-left text-xs text-neutral-500 transition-colors cursor-pointer"
                >
                    <Search className="size-4 text-neutral-500 shrink-0" />
                    <span>Cari bantuan</span>
                </button>
            </div>
        </div>
    );
}

export function Theme1Preview({
    headerTitle,
    headerColor,
    headerTextColor,
    bgColor,
    customIconUrl,
    splashTitle,
    splashDescription,
    bannerBadge,
    bannerTitle,
    bannerDescription,
    bannerImageUrl,
    isImageBannerActive,
    currentAvatars,
    homeQuickButtons,
}: ChatThemePreviewProps) {
    return (
        <div className="w-1/2 bg-white flex flex-col h-full overflow-hidden shadow-md">
            {/* HEADER ATAS */}
            <div
                className="px-3 py-2.5 shrink-0 border-b border-black/10 transition-colors"
                style={{
                    backgroundColor: headerColor,
                    color: headerTextColor || '#0a0a0a',
                }}
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <div className="flex items-center shrink-0">
                            {customIconUrl ? (
                                <img
                                    src={customIconUrl}
                                    alt="Icon"
                                    className="h-5 w-auto max-w-[80px] object-contain"
                                />
                            ) : (
                                <Sparkles className="size-3" />
                            )}
                        </div>
                        <span
                            className="font-extrabold text-[11px] truncate uppercase"
                            style={{ color: headerTextColor || '#0a0a0a' }}
                        >
                            {headerTitle}
                        </span>
                    </div>

                    <div className="flex items-center -space-x-1.5 overflow-visible pl-0.5 shrink-0">
                        {currentAvatars.map((url, idx) => (
                            <div
                                key={idx}
                                className="relative size-6 rounded-full ring-1.5 ring-white shadow-2xs overflow-hidden shrink-0 bg-neutral-200"
                                style={{ zIndex: 10 - idx }}
                            >
                                <img
                                    src={url}
                                    alt={`CS ${idx + 1}`}
                                    className="size-full object-cover"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="mt-1.5">
                    <p
                        className="text-[8px] font-medium line-clamp-1 opacity-80"
                        style={{ color: headerTextColor || '#0a0a0a' }}
                    >
                        {splashTitle}
                    </p>
                    <p
                        className="text-[9px] font-bold line-clamp-1"
                        style={{ color: headerTextColor || '#0a0a0a' }}
                    >
                        {splashDescription}
                    </p>
                </div>
            </div>

            {/* BODY BERANDA */}
            <div
                className="flex-1 overflow-y-auto p-2.5 space-y-2.5 bg-slate-50/70 chat-mini-scrollbar"
                style={getChatScrollbarStyle(headerColor, bgColor, headerTextColor || '#0a0a0a')}
            >
                {isImageBannerActive ? (
                    <div className="relative overflow-hidden rounded-xl shadow-2xs w-full">
                        <img
                            src={bannerImageUrl}
                            alt="Banner Preview"
                            className="w-full h-auto rounded-xl block"
                        />
                    </div>
                ) : (
                    <div className="relative overflow-hidden rounded-xl bg-linear-to-br from-neutral-950 via-neutral-900 to-amber-950 p-2.5 text-white shadow-2xs border border-amber-500/30 text-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[8px] font-bold text-amber-300 border border-amber-500/30">
                            <Sparkles className="size-2" />
                            {bannerBadge}
                        </span>
                        <h5 className="text-xs font-black tracking-wide text-transparent bg-clip-text bg-linear-to-r from-amber-200 via-yellow-400 to-amber-200 mt-1 uppercase">
                            {bannerTitle}
                        </h5>
                        <p className="text-[8px] text-neutral-300 line-clamp-2 mt-0.5">
                            {bannerDescription}
                        </p>
                    </div>
                )}

                {homeQuickButtons.length > 0 && (
                    <div
                        className={`grid gap-1.5 ${homeQuickButtons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
                    >
                        {homeQuickButtons.map((btn, idx) => (
                            <div
                                key={idx}
                                className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white p-2 text-left shadow-2xs"
                            >
                                <span className="text-[9px] font-bold text-neutral-800 truncate">
                                    {btn.title || `Tombol ${idx + 1}`}
                                </span>
                                {btn.type === 'link' ? (
                                    <Globe className="size-2.5 text-emerald-600 shrink-0" />
                                ) : (
                                    <ArrowUpRight className="size-2.5 text-neutral-400 shrink-0" />
                                )}
                            </div>
                        ))}
                    </div>
                )}

                <div className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 flex items-center gap-1.5 text-[9px] text-neutral-400">
                    <Search className="size-2.5 shrink-0" />
                    <span>Cari bantuan</span>
                </div>

                <div
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg font-bold py-1.5 text-[10px] shadow-2xs"
                    style={{
                        backgroundColor: headerColor,
                        color: headerTextColor || '#0a0a0a',
                    }}
                >
                    <span>Kirim Pesan</span>
                    <ArrowRight className="size-3" />
                </div>
            </div>

            {/* BOTTOM NAV TABS */}
            <div className="border-t border-neutral-200 bg-white px-3 py-1 shrink-0 flex items-center justify-around text-[8px] text-neutral-500 font-medium">
                <div className="flex flex-col items-center text-amber-600 font-bold">
                    <HomeIcon className="size-3" />
                    <span>Beranda</span>
                </div>
                <div className="flex flex-col items-center">
                    <MessageSquare className="size-3" />
                    <span>Pesan</span>
                </div>
                <div className="flex flex-col items-center">
                    <HelpCircle className="size-3" />
                    <span>Bantuan</span>
                </div>
            </div>
        </div>
    );
}
