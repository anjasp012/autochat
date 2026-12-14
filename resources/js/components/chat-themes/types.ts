import type { PresetAvatar } from '@/types/chat-template';

export interface ChatThemeQuickButton {
    id?: string;
    title: string;
    type: 'query' | 'link';
    value: string;
    show_on_home?: boolean;
    show_in_chat?: boolean;
}

export interface ChatThemeHomeProps {
    headerTitle: string;
    headerColor: string;
    headerTextColor: string;
    customIconUrl?: string;
    splashTitle: string;
    splashDescription: string;
    bannerBadge: string;
    bannerTitle: string;
    bannerDesc: string;
    bannerImageUrl: string;
    isPhotoBanner: boolean;
    defaultWelcomeMessage: string;
    activeProfiles: PresetAvatar[];
    csAgentName: string;
    csAvatarUrl: string;
    homeButtons: ChatThemeQuickButton[];
    isSessionExpired: boolean;
    hasSubmittedForm: boolean;
    onOpenChat: (initialMessage?: string) => void;
    onStartNewChat: () => void;
    onOpenHelp: () => void;
}

export interface ChatThemePreviewProps {
    headerTitle: string;
    headerColor: string;
    headerTextColor: string;
    bgColor: string;
    customIconUrl?: string;
    splashTitle: string;
    splashDescription: string;
    bannerBadge: string;
    bannerTitle: string;
    bannerDescription: string;
    bannerImageUrl: string;
    isImageBannerActive: boolean;
    welcomeOpening: string;
    currentAvatars: string[];
    primaryCsAvatarUrl: string;
    homeQuickButtons: ChatThemeQuickButton[];
}
