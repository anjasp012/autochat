import type { ComponentType } from 'react';
import type { ChatLayoutModel } from '@/types/chat-template';
import { Theme1Home, Theme1Preview } from './theme1';
import { Theme2Home, Theme2Preview } from './theme2';
import type { ChatThemeHomeProps, ChatThemePreviewProps } from './types';

export interface ChatThemeDefinition {
    id: ChatLayoutModel;
    isDarkBeranda: boolean;
    ctaLabel: string;
    Home: ComponentType<ChatThemeHomeProps>;
    Preview: ComponentType<ChatThemePreviewProps>;
}

export const CHAT_THEMES: Record<ChatLayoutModel, ChatThemeDefinition> = {
    theme1: {
        id: 'theme1',
        isDarkBeranda: false,
        ctaLabel: 'Kirim Pesan',
        Home: Theme1Home,
        Preview: Theme1Preview,
    },
    theme2: {
        id: 'theme2',
        isDarkBeranda: true,
        ctaLabel: 'Mulai Obrolan',
        Home: Theme2Home,
        Preview: Theme2Preview,
    },
};

export function getChatTheme(themeKey: ChatLayoutModel): ChatThemeDefinition {
    return CHAT_THEMES[themeKey] ?? CHAT_THEMES.theme1;
}
