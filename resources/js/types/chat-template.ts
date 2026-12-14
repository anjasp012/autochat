export type ChatLayoutModel = 'theme1' | 'theme2';

export const CHAT_LAYOUT_MODELS: ReadonlyArray<{
    id: ChatLayoutModel;
    label: string;
    description: string;
}> = [
    {
        id: 'theme1',
        label: 'Theme 1: Klasik',
        description: 'Header solid terang & kartu putih bersih',
    },
    {
        id: 'theme2',
        label: 'Theme 2: Modern Hero',
        description: 'Hero banner penuh di atas & panel dark glass',
    },
];

export function resolveChatLayoutModel(
    themeOrSettings?: string | Record<string, any> | null,
    chatSettings?: Record<string, any> | null
): ChatLayoutModel {
    if (typeof themeOrSettings === 'string') {
        if (themeOrSettings === 'theme2' || themeOrSettings === 'modern' || themeOrSettings === 'centered') {
            return 'theme2';
        }
        if (themeOrSettings === 'theme1' || themeOrSettings === 'split') {
            return 'theme1';
        }
    }

    const fallbackSettings =
        typeof themeOrSettings === 'object' && themeOrSettings !== null
            ? themeOrSettings
            : chatSettings;

    const fallback = fallbackSettings?.layout_model;
    return fallback === 'theme2' || fallback === 'modern' || fallback === 'centered'
        ? 'theme2'
        : 'theme1';
}

export interface ChatTemplate {
    id: string;
    topic: string;
    bot_reply: string;
    trigger_keywords?: string;
    show_in_select?: boolean;
    form_type?: 'none' | 'deposit_status' | 'withdraw_status';
    route_to?: 'ai' | 'cs';
}

export interface PresetAvatar {
    id: string;
    url: string;
    name: string;
}

export const PRESET_AVATARS: PresetAvatar[] = [
    {
        id: 'cs1',
        url: '/images/avatars/cs-1.png',
        name: 'Rahma',
    },
    {
        id: 'cs2',
        url: '/images/avatars/cs-2.png',
        name: 'Nindy',
    },
    {
        id: 'cs3',
        url: '/images/avatars/cs-3.png',
        name: 'Rosa',
    },
    {
        id: 'cs4',
        url: '/images/avatars/cs-4.png',
        name: 'Intan',
    },
];

export function resolveCsProfiles(chatSettings?: Record<string, any> | null): PresetAvatar[] {
    const raw = Array.isArray(chatSettings?.cs_profiles) ? chatSettings.cs_profiles : [];

    return PRESET_AVATARS.map((defaultAv, index) => {
        const candidate = raw.find((item: any) => item && item.id === defaultAv.id) || raw[index];
        const name =
            candidate && typeof candidate.name === 'string' && candidate.name.trim() !== ''
                ? candidate.name.trim()
                : defaultAv.name;
        const url =
            candidate && typeof candidate.url === 'string' && candidate.url.trim() !== ''
                ? candidate.url.trim()
                : defaultAv.url;

        return {
            id: defaultAv.id,
            name,
            url,
        };
    });
}

export const DEFAULT_CHAT_TEMPLATES: ChatTemplate[] = [
    {
        id: 'tpl-1',
        topic: 'Deposit',
        bot_reply: 'Silakan isi data di form yang muncul ya Bosku, biar saya cek status depositnya.',
        form_type: 'deposit_status',
        trigger_keywords: 'deposit, depo, setor dana',
        show_in_select: true,
    },
    {
        id: 'tpl-2',
        topic: 'Withdraw',
        bot_reply: 'Silakan isi data di form yang muncul ya Bosku, biar saya cek status withdraw-nya.',
        form_type: 'withdraw_status',
        trigger_keywords: 'withdraw, wd, tarik dana',
        show_in_select: true,
    },
    {
        id: 'tpl-3',
        topic: 'Klaim Bonus & Promo',
        bot_reply: 'Hallo bosku 👋 {waktu}, ada yang bisa dibantu terkait klaim bonus atau promonya, Bosku?',
        form_type: 'none',
        trigger_keywords: 'bonus, promo, cashback, turnover',
        show_in_select: true,
    },
    {
        id: 'tpl-4',
        topic: 'Kendala Login & Akun',
        bot_reply: 'Hallo bosku 👋 {waktu}, ada kendala saat login atau lupa password akunnya, Bosku? Mohon infokan kendalanya ya.',
        form_type: 'none',
        trigger_keywords: 'login, password, lupa sandi, akun terkunci',
        show_in_select: true,
    },
    {
        id: 'tpl-5',
        topic: 'Prediksi & Pasaran Togel',
        bot_reply: 'Hallo bosku 👋 {waktu}, ingin info prediksi pasaran togel apa hari ini, Bosku?',
        form_type: 'none',
        trigger_keywords: 'prediksi, togel, pasaran, angka keluar',
        show_in_select: true,
    },
    {
        id: 'tpl-6',
        topic: 'Bocoran Slot Gacor',
        bot_reply: 'Hallo bosku 👋 {waktu}, sedang mencari bocoran slot gacor provider apa hari ini, Bosku?',
        form_type: 'none',
        trigger_keywords: 'slot, gacor, rtp, bocoran',
        show_in_select: true,
    },
    {
        id: 'tpl-7',
        topic: 'Lainnya',
        bot_reply: 'Hallo bosku 👋 {waktu}, ada yang bisa kami bantu hari ini, Bosku?',
        form_type: 'none',
        trigger_keywords: '',
        show_in_select: true,
    },
    {
        id: 'tpl-thanks',
        topic: 'Ucapan Terima Kasih',
        bot_reply: 'Sama-sama Bosku! Senang bisa membantu Anda. Jika ada pertanyaan atau kendala lain, jangan ragu untuk hubungi kami kembali ya. Semoga hari Anda menyenangkan dan hoki selalu! 🙏✨',
        form_type: 'none',
        trigger_keywords: 'terimakasih, terima kasih, makasih, makasi, thank you, thanks, thx, ty',
        show_in_select: false,
    },
];
