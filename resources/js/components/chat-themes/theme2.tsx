import { useState } from 'react';
import {
    ArrowRight,
    ArrowUpRight,
    ExternalLink,
    HelpCircle,
    Search,
    Sparkles,
} from 'lucide-react';
import ChatMarkdown from '@/components/chat-markdown';
import { getChatScrollbarStyle } from '@/lib/scrollbar-theme';
import type { ChatThemeHomeProps, ChatThemePreviewProps } from './types';

export function Theme2Home({
    headerTitle,
    headerColor,
    customIconUrl,
    bannerBadge,
    bannerTitle,
    bannerDesc,
    bannerImageUrl,
    isPhotoBanner,
    defaultWelcomeMessage,
    activeProfiles,
    csAgentName,
    csAvatarUrl,
    homeButtons,
    isSessionExpired,
    hasSubmittedForm,
    onOpenChat,
    onStartNewChat,
    onOpenHelp,
}: ChatThemeHomeProps) {
    const [hoveredBtn, setHoveredBtn] = useState<number | null>(null);

    return (
        <div className="flex flex-col min-h-full bg-[#10121a] text-white">
            {/* Edge-to-Edge Hero Banner + Floating Brand & CS Avatars */}
            <div className="relative w-full overflow-hidden shrink-0">
                <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-4 pt-3.5">
                    <div className="inline-flex items-center gap-2 rounded-full bg-black/50 backdrop-blur-md border border-white/15 px-3 py-1.5 min-w-0 max-w-[60%]">
                        {customIconUrl ? (
                            <img
                                src={customIconUrl}
                                alt="Logo"
                                className="h-4 w-auto max-w-[64px] object-contain shrink-0"
                            />
                        ) : (
                            <Sparkles className="size-3.5 shrink-0" style={{ color: headerColor }} />
                        )}
                        <span className="text-[11px] font-extrabold tracking-wide uppercase truncate text-white">
                            {headerTitle}
                        </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 px-2 py-1 shrink-0">
                        <div className="flex items-center -space-x-2">
                            {activeProfiles.slice(0, 4).map((av, idx) => (
                                <img
                                    key={av.id || idx}
                                    src={av.url}
                                    alt={av.name}
                                    className="size-6 rounded-full object-cover ring-1.5 ring-neutral-900 bg-neutral-800"
                                    onError={(e) => {
                                        (e.target as any).src = '/images/avatars/cs-1.png';
                                    }}
                                />
                            ))}
                        </div>
                        <span className="relative flex size-2 shrink-0" title="Online 24/7">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                        </span>
                    </div>
                </div>

                {isPhotoBanner ? (
                    <div className="relative w-full">
                        <img
                            src={bannerImageUrl}
                            alt={bannerTitle || 'Banner'}
                            className="w-full max-h-56 object-cover block"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10121a] via-transparent to-black/45" />
                    </div>
                ) : (
                    <div className="relative overflow-hidden bg-gradient-to-br from-neutral-950 via-[#181b28] to-neutral-900 px-5 pt-16 pb-10 text-center">
                        <div
                            className="pointer-events-none absolute -top-10 right-4 size-36 rounded-full blur-3xl opacity-25"
                            style={{ backgroundColor: headerColor }}
                        />
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-bold tracking-wide text-white mb-2.5">
                            <Sparkles className="size-3" style={{ color: headerColor }} />
                            <span>{bannerBadge}</span>
                        </div>
                        <h3
                            className="text-2xl font-black tracking-wide uppercase"
                            style={{ color: headerColor }}
                        >
                            {bannerTitle}
                        </h3>
                        <p className="text-xs text-neutral-300 mt-1.5 line-clamp-2 max-w-sm mx-auto leading-relaxed">
                            {bannerDesc}
                        </p>
                    </div>
                )}
            </div>

            {/* Overlapping Dark-Glass Content Sheet */}
            <div className="relative z-10 -mt-4 flex-1 rounded-t-3xl bg-[#10121a] px-4 sm:px-6 pt-4 pb-5 space-y-3.5 border-t border-white/10">
                {/* Assistant Row + Welcome Content Card */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 space-y-3 backdrop-blur-xs">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative shrink-0">
                                <img
                                    src={csAvatarUrl}
                                    alt={csAgentName}
                                    className="size-9 rounded-full object-cover ring-2 ring-white/20 bg-neutral-800"
                                    onError={(e) => {
                                        (e.target as any).src = '/images/avatars/cs-1.png';
                                    }}
                                />
                                <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-400 ring-2 ring-[#10121a]" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold tracking-wide text-white uppercase truncate">
                                    {headerTitle} ASSISTANT
                                </p>
                                <p className="text-[11px] text-neutral-400 truncate">
                                    {csAgentName} • Siap membantu 24/7
                                </p>
                            </div>
                        </div>
                        <span
                            className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{ backgroundColor: `${headerColor}22`, color: headerColor }}
                        >
                            ONLINE
                        </span>
                    </div>

                    <div className="text-xs leading-relaxed text-neutral-200 [&_strong]:text-white [&_a]:font-semibold [&_a]:underline">
                        <ChatMarkdown content={defaultWelcomeMessage} />
                    </div>
                </div>

                {/* Quick Action Pills */}
                {homeButtons.length > 0 && (
                    <div
                        className={`grid gap-2 ${homeButtons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
                    >
                        {homeButtons.map((item, idx) => {
                            const isHovered = hoveredBtn === idx;
                            const cardStyle = isHovered
                                ? { borderColor: headerColor, backgroundColor: `${headerColor}1a` }
                                : undefined;

                            if (item.type === 'link') {
                                return (
                                    <a
                                        key={idx}
                                        href={item.value || '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onMouseEnter={() => setHoveredBtn(idx)}
                                        onMouseLeave={() => setHoveredBtn(null)}
                                        style={cardStyle}
                                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-left transition-all cursor-pointer"
                                    >
                                        <span className="text-xs font-semibold text-white truncate">
                                            {item.title || `Tombol ${idx + 1}`}
                                        </span>
                                        <ExternalLink
                                            className="size-3.5 text-neutral-400 shrink-0"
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
                                    style={cardStyle}
                                    onClick={() => {
                                        if (isSessionExpired) {
                                            onStartNewChat();
                                        } else {
                                            onOpenChat(hasSubmittedForm ? item.value : undefined);
                                        }
                                    }}
                                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-left transition-all cursor-pointer"
                                >
                                    <span className="text-xs font-semibold text-white truncate">
                                        {item.title || `Tombol ${idx + 1}`}
                                    </span>
                                    <ArrowUpRight
                                        className="size-3.5 text-neutral-400 shrink-0"
                                        style={isHovered ? { color: headerColor } : {}}
                                    />
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Tombol Bantuan ke Daftar Artikel */}
                <button
                    type="button"
                    onClick={onOpenHelp}
                    className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] hover:bg-white/[0.09] px-3.5 py-2.5 text-left text-xs text-neutral-300 transition-colors cursor-pointer"
                >
                    <span className="flex items-center gap-2.5">
                        <Search className="size-4 text-neutral-400 shrink-0" />
                        <span>Cari bantuan</span>
                    </span>
                    <HelpCircle className="size-3.5 text-neutral-400 shrink-0" />
                </button>
            </div>
        </div>
    );
}

export function Theme2Preview({
    headerTitle,
    headerColor,
    headerTextColor,
    bgColor,
    customIconUrl,
    bannerBadge,
    bannerTitle,
    bannerDescription,
    bannerImageUrl,
    isImageBannerActive,
    welcomeOpening,
    currentAvatars,
    primaryCsAvatarUrl,
    homeQuickButtons,
}: ChatThemePreviewProps) {
    return (
        <div className="w-1/2 bg-[#10121a] text-white flex flex-col h-full overflow-hidden shadow-md">
            <div
                className="flex-1 overflow-y-auto chat-mini-scrollbar"
                style={getChatScrollbarStyle(headerColor, bgColor, headerTextColor || '#0a0a0a')}
            >
                {/* Edge-to-Edge Hero Banner */}
                <div className="relative w-full overflow-hidden">
                    <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1 px-2 pt-2">
                        <div className="inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-xs border border-white/15 px-2 py-0.5 max-w-[55%]">
                            {customIconUrl ? (
                                <img
                                    src={customIconUrl}
                                    alt="Logo"
                                    className="h-3 w-auto object-contain shrink-0"
                                />
                            ) : (
                                <Sparkles className="size-2.5 shrink-0" style={{ color: headerColor }} />
                            )}
                            <span className="text-[8px] font-extrabold uppercase truncate text-white">
                                {headerTitle}
                            </span>
                        </div>
                        <div className="inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-xs border border-white/15 px-1.5 py-0.5">
                            <div className="flex items-center -space-x-1">
                                {currentAvatars.slice(0, 4).map((url, idx) => (
                                    <img
                                        key={idx}
                                        src={url}
                                        alt={`CS ${idx + 1}`}
                                        className="size-3.5 rounded-full object-cover ring-1 ring-neutral-900"
                                    />
                                ))}
                            </div>
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                        </div>
                    </div>

                    {isImageBannerActive ? (
                        <div className="relative">
                            <img
                                src={bannerImageUrl}
                                alt="Hero Preview"
                                className="w-full max-h-28 object-cover block"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10121a] via-transparent to-black/35" />
                        </div>
                    ) : (
                        <div className="bg-gradient-to-br from-neutral-950 via-[#181b28] to-neutral-900 px-3 pt-9 pb-5 text-center">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[7px] font-bold text-white">
                                {bannerBadge}
                            </span>
                            <h5
                                className="text-xs font-black uppercase mt-1"
                                style={{ color: headerColor }}
                            >
                                {bannerTitle}
                            </h5>
                            <p className="text-[8px] text-neutral-300 line-clamp-1 mt-0.5">
                                {bannerDescription}
                            </p>
                        </div>
                    )}
                </div>

                {/* Dark-Glass Assistant & Actions Sheet */}
                <div className="relative z-10 -mt-2 rounded-t-2xl bg-[#10121a] px-2.5 pt-2.5 pb-3 space-y-2 border-t border-white/10">
                    <div className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <img
                                    src={primaryCsAvatarUrl}
                                    alt="Assistant"
                                    className="size-5 rounded-full object-cover ring-1 ring-white/20 shrink-0"
                                />
                                <span className="text-[9px] font-bold text-white uppercase truncate">
                                    {headerTitle} ASSISTANT
                                </span>
                            </div>
                            <span
                                className="rounded-full px-1.5 py-0.5 text-[7px] font-bold"
                                style={{
                                    backgroundColor: `${headerColor}24`,
                                    color: headerColor,
                                }}
                            >
                                ONLINE
                            </span>
                        </div>
                        <p className="text-[8px] text-neutral-300 line-clamp-3 whitespace-pre-line leading-relaxed">
                            {welcomeOpening}
                        </p>
                    </div>

                    {homeQuickButtons.length > 0 && (
                        <div
                            className={`grid gap-1.5 ${homeQuickButtons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
                        >
                            {homeQuickButtons.map((btn, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1.5"
                                >
                                    <span className="text-[8px] font-semibold text-white truncate">
                                        {btn.title || `Tombol ${idx + 1}`}
                                    </span>
                                    <ArrowUpRight className="size-2.5 text-neutral-400 shrink-0" />
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 flex items-center justify-between text-[8px] text-neutral-300">
                        <span className="flex items-center gap-1">
                            <Search className="size-2.5 text-neutral-400" />
                            <span>Cari bantuan</span>
                        </span>
                        <HelpCircle className="size-2.5 text-neutral-400" />
                    </div>
                </div>
            </div>

            {/* CTA Footer */}
            <div className="border-t border-white/10 bg-[#10121a] px-2.5 py-2 shrink-0">
                <div
                    className="w-full flex items-center justify-center gap-1 rounded-lg font-bold py-1.5 text-[9px] shadow-xs"
                    style={{
                        backgroundColor: headerColor,
                        color: headerTextColor || '#0a0a0a',
                    }}
                >
                    <span>Mulai Obrolan</span>
                    <ArrowRight className="size-2.5" />
                </div>
            </div>
        </div>
    );
}
