import { useEffect, useRef, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    Bot,
    Check,
    CheckCircle2,
    Copy,
    Edit,
    Eye,
    Globe,
    GripVertical,
    Hash,
    HelpCircle,
    Home as HomeIcon,
    Image as ImageIcon,
    Layout,
    Lock,
    MessageSquare,
    MessageSquareCode,
    Palette,
    Plus,
    RotateCcw,
    Save,
    Search,
    Sliders,
    Sparkles,
    Trash2,
    Upload,
    Users,
    Zap,
} from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import ChatMarkdown from '@/components/chat-markdown';
import { getChatScrollbarStyle } from '@/lib/scrollbar-theme';
import type { ApplicationDetail } from '@/types/application';
import {
    DEFAULT_CANNED_RESPONSES,
    type CannedResponse,
} from '@/types/canned-response';
import {
    CHAT_LAYOUT_MODELS,
    DEFAULT_CHAT_TEMPLATES,
    PRESET_AVATARS,
    resolveChatLayoutModel,
    resolveCsProfiles,
    type ChatTemplate,
    type PresetAvatar,
} from '@/types/chat-template';

interface Props {
    application: ApplicationDetail;
    canManageTheme?: boolean;
}

interface QuickButton {
    id?: string;
    title: string;
    type: 'query' | 'link';
    value: string;
    show_on_home?: boolean;
    show_in_chat?: boolean;
}

export default function AdminSettings({ application, canManageTheme }: Props) {
    const { auth, flash } = usePage().props as Record<string, any>;
    const user = auth?.user;
    const isSuperAdmin =
        user?.role === 'admin' ||
        user?.role === 'super_admin' ||
        (Boolean(user?.is_admin) && !user?.role);
    const canChangeTheme = typeof canManageTheme === 'boolean'
        ? canManageTheme
        : user?.role === 'super_admin';
    const currentSettings = application.chat_settings || {};

    const initialCsProfiles: PresetAvatar[] = resolveCsProfiles(currentSettings);

    // Inisialisasi avatar yang dipilih (filter out unsplash lama)
    const sanitizedAvatars = (Array.isArray(currentSettings.selected_avatars) ? currentSettings.selected_avatars : [])
        .filter((url: string) => typeof url === 'string' && !url.includes('unsplash.com'));

    const initialAvatars: string[] =
        sanitizedAvatars.length >= 1
            ? sanitizedAvatars
            : initialCsProfiles.map((a) => a.url);

    // Inisialisasi tombol cepat dinamis
    const initialQuickButtons: QuickButton[] =
        Array.isArray(currentSettings.quick_buttons) && currentSettings.quick_buttons.length > 0
            ? currentSettings.quick_buttons
            : [
                {
                    id: 'btn-1',
                    title: currentSettings.btn_1_title || 'Prediksi Togel',
                    type: 'query',
                    value:
                        currentSettings.btn_1_query ||
                        'Halo CS, bisa berikan bocoran prediksi togel dan pasaran hari ini?',
                    show_on_home: true,
                    show_in_chat: true,
                },
                {
                    id: 'btn-2',
                    title: currentSettings.btn_2_title || 'Rtp Slot Gacor',
                    type: 'query',
                    value:
                        currentSettings.btn_2_query ||
                        'Halo CS, apa saja daftar RTP slot yang lagi gacor hari ini?',
                    show_on_home: true,
                    show_in_chat: true,
                },
                {
                    id: 'btn-3',
                    title: currentSettings.btn_3_title || 'Download APK',
                    type: 'link',
                    value: currentSettings.btn_3_query || 'https://kiamkiam.site/cvtogel1',
                    show_on_home: true,
                    show_in_chat: true,
                },
                {
                    id: 'btn-4',
                    title: currentSettings.btn_4_title || 'Promosi',
                    type: 'query',
                    value:
                        currentSettings.btn_4_query ||
                        'Bisa jelaskan promo dan bonus deposit / new member terbaru yang sedang aktif?',
                    show_on_home: true,
                    show_in_chat: true,
                },
            ];

    const iconInputRef = useRef<HTMLInputElement>(null);
    const faviconInputRef = useRef<HTMLInputElement>(null);
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const csPhotoInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

    const initialTheme = resolveChatLayoutModel(application.theme, currentSettings);

    const { data, setData, put, processing, errors } = useForm({
        name: application.name,
        app_id: application.app_id,
        description: application.description || '',
        welcome_message: application.welcome_message || '',
        theme: initialTheme,
        system_prompt: application.system_prompt,
        model: application.model || 'openai/gpt-oss-120b',
        temperature: application.temperature ?? 0.7,
        max_tokens: application.max_tokens ?? 2048,
        is_active: application.is_active,

        // Kustomisasi Lengkap Tampilan Livechat
        chat_settings: {
            layout_model: initialTheme,
            bg_color: currentSettings.bg_color || '#FFF9E6',
            text_color: currentSettings.text_color || '#171717',
            header_color: currentSettings.header_color || '#FFD200',
            header_text_color: currentSettings.header_text_color || '#0a0a0a',
            custom_icon_url: currentSettings.custom_icon_url || '',
            favicon_url: currentSettings.favicon_url || '',
            splash_title: currentSettings.splash_title || `Selamat Datang di Livechat ${application.name} 😊`,
            splash_subtitle: currentSettings.splash_subtitle || `CHAT DENGAN TIM ${application.name.toUpperCase()}`,
            splash_description: currentSettings.splash_description || 'Ada yang Bisa Kami Bantu, Bosku?',
            header_title: currentSettings.header_title || application.name,
            cs_profiles: initialCsProfiles,
            selected_avatars: initialAvatars,
            cs_agent_name: currentSettings.cs_agent_name || initialCsProfiles[0].name,
            cs_avatar_url: currentSettings.cs_avatar_url || initialCsProfiles[0].url,
            chat_templates: Array.isArray(currentSettings.chat_templates) && currentSettings.chat_templates.length > 0
                ? currentSettings.chat_templates
                : DEFAULT_CHAT_TEMPLATES,
            canned_responses: Array.isArray(currentSettings.canned_responses)
                ? currentSettings.canned_responses
                : DEFAULT_CANNED_RESPONSES,
            banner_type: currentSettings.banner_type || (currentSettings.banner_image_url ? 'image' : 'text'),
            banner_badge: currentSettings.banner_badge || 'OFFICIAL 24/7 SUPPORT',
            banner_title: currentSettings.banner_title || application.name,
            banner_description:
                currentSettings.banner_description ||
                'Pusat Bantuan Resmi & Layanan Member 24 Jam Nonstop. Proses Deposit & WD Tercepat, Promo & Event Menarik!',
            banner_image_url: currentSettings.banner_image_url || '',
            quick_buttons: initialQuickButtons,
            welcome_opening:
                currentSettings.welcome_opening ||
                application.welcome_message ||
                `Selamat Datang di CS ${application.name.replace(/^CS\s+/i, '')}\n\n🔥 Link Alternatif Anti Nawala Resmi:\n👉 https://kiamkiam.site/cvtogel1\n👉 https://kiamkiam.site/cvtogel2\n\n📱 Layanan Kontak Resmi (WAJIB DI SIMPAN):\n💬 WHATSAPP: https://kiamkiam.site/wacvtogel\n✈️ TELEGRAM: https://kiamkiam.site/telecvtogel`,
        },
    });

    const slugify = (text: string) => {
        return text
            .toString()
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '-')
            .replace(/[^\w-]+/g, '')
            .replace(/--+/g, '-');
    };

    const updateChatSetting = (key: string, value: any) => {
        setData('chat_settings', {
            ...data.chat_settings,
            [key]: value,
        });
    };

    // Toggle pilihan avatar (bisa aktif semua avatar, minimal 1)
    const handleToggleAvatar = (url: string) => {
        const currentList: string[] = [...(data.chat_settings.selected_avatars || [])];
        const index = currentList.indexOf(url);

        if (index > -1) {
            if (currentList.length <= 1) return;
            currentList.splice(index, 1);
        } else {
            currentList.push(url);
        }

        updateChatSetting('selected_avatars', currentList);
    };

    const currentCsProfiles: PresetAvatar[] =
        Array.isArray(data.chat_settings.cs_profiles) && data.chat_settings.cs_profiles.length > 0
            ? data.chat_settings.cs_profiles
            : PRESET_AVATARS;

    const handleUpdateCsName = (id: string, nextName: string) => {
        setData((prev) => {
            const profiles: PresetAvatar[] = Array.isArray(prev.chat_settings.cs_profiles)
                ? prev.chat_settings.cs_profiles
                : PRESET_AVATARS;
            const nextProfiles = profiles.map((p) => (p.id === id ? { ...p, name: nextName } : p));
            const firstProfileName = nextProfiles[0]?.name || prev.chat_settings.cs_agent_name;

            return {
                ...prev,
                chat_settings: {
                    ...prev.chat_settings,
                    cs_profiles: nextProfiles,
                    cs_agent_name: id === profiles[0]?.id ? nextName : firstProfileName,
                },
            };
        });
    };

    const readResizedAvatarDataUrl = (file: File): Promise<string> => {
        return new Promise((resolve) => {
            const readRaw = () => {
                const reader = new FileReader();
                reader.onload = (ev) => resolve(String(ev.target?.result || ''));
                reader.readAsDataURL(file);
            };

            if (file.type === 'image/svg+xml' || typeof document === 'undefined') {
                readRaw();
                return;
            }

            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                try {
                    const maxSize = 256;
                    const scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize));
                    const targetW = Math.max(1, Math.round(img.width * scale));
                    const targetH = Math.max(1, Math.round(img.height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = targetW;
                    canvas.height = targetH;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) {
                        URL.revokeObjectURL(objectUrl);
                        readRaw();
                        return;
                    }
                    ctx.drawImage(img, 0, 0, targetW, targetH);
                    const mime = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
                    const out = canvas.toDataURL(mime, 0.88);
                    URL.revokeObjectURL(objectUrl);
                    resolve(out);
                } catch {
                    URL.revokeObjectURL(objectUrl);
                    readRaw();
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                readRaw();
            };
            img.src = objectUrl;
        });
    };

    const handleCsPhotoUpload = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        const nextUrl = await readResizedAvatarDataUrl(file);
        if (!nextUrl) return;

        setData((prev) => {
            const profiles: PresetAvatar[] = Array.isArray(prev.chat_settings.cs_profiles)
                ? prev.chat_settings.cs_profiles
                : PRESET_AVATARS;
            const target = profiles.find((p) => p.id === id);
            if (!target) return prev;

            const oldUrl = target.url;
            const nextProfiles = profiles.map((p) => (p.id === id ? { ...p, url: nextUrl } : p));
            const prevSelected: string[] = Array.isArray(prev.chat_settings.selected_avatars)
                ? prev.chat_settings.selected_avatars
                : [];
            const nextSelected = prevSelected.includes(oldUrl)
                ? prevSelected.map((u) => (u === oldUrl ? nextUrl : u))
                : prevSelected;

            return {
                ...prev,
                chat_settings: {
                    ...prev.chat_settings,
                    cs_profiles: nextProfiles,
                    selected_avatars: nextSelected,
                    cs_avatar_url:
                        prev.chat_settings.cs_avatar_url === oldUrl
                            ? nextUrl
                            : prev.chat_settings.cs_avatar_url,
                },
            };
        });
    };

    const handleResetSingleCsProfile = (id: string) => {
        const defaultPreset = PRESET_AVATARS.find((p) => p.id === id);
        if (!defaultPreset) return;

        setData((prev) => {
            const profiles: PresetAvatar[] = Array.isArray(prev.chat_settings.cs_profiles)
                ? prev.chat_settings.cs_profiles
                : PRESET_AVATARS;
            const target = profiles.find((p) => p.id === id);
            const oldUrl = target?.url;
            const nextProfiles = profiles.map((p) => (p.id === id ? { ...defaultPreset } : p));
            const prevSelected: string[] = Array.isArray(prev.chat_settings.selected_avatars)
                ? prev.chat_settings.selected_avatars
                : [];
            const nextSelected =
                oldUrl && prevSelected.includes(oldUrl)
                    ? prevSelected.map((u) => (u === oldUrl ? defaultPreset.url : u))
                    : prevSelected;

            return {
                ...prev,
                chat_settings: {
                    ...prev.chat_settings,
                    cs_profiles: nextProfiles,
                    selected_avatars: nextSelected,
                },
            };
        });
    };

    const handleResetAllCsProfiles = () => {
        setData((prev) => {
            const profiles: PresetAvatar[] = Array.isArray(prev.chat_settings.cs_profiles)
                ? prev.chat_settings.cs_profiles
                : PRESET_AVATARS;
            const prevSelected: string[] = Array.isArray(prev.chat_settings.selected_avatars)
                ? prev.chat_settings.selected_avatars
                : [];
            const urlMap = new Map<string, string>();
            profiles.forEach((p, idx) => {
                if (PRESET_AVATARS[idx]) {
                    urlMap.set(p.url, PRESET_AVATARS[idx].url);
                }
            });
            const nextSelected = prevSelected
                .map((u) => urlMap.get(u) ?? u)
                .filter((v, i, arr) => arr.indexOf(v) === i);

            return {
                ...prev,
                chat_settings: {
                    ...prev.chat_settings,
                    cs_profiles: [...PRESET_AVATARS],
                    selected_avatars: nextSelected.length > 0 ? nextSelected : PRESET_AVATARS.map((p) => p.url),
                    cs_agent_name: PRESET_AVATARS[0].name,
                    cs_avatar_url: PRESET_AVATARS[0].url,
                },
            };
        });
    };

    // Handler Template Chat & Topik Formulir Awal
    const handleAddTemplate = () => {
        const current = [...(data.chat_settings.chat_templates || [])];
        current.push({
            id: `tpl-${Date.now()}`,
            topic: '',
            trigger_keywords: '',
            show_in_select: true,
            bot_reply: 'Hallo bosku 👋 {waktu}, ada yang bisa dibantu, Bosku?',
            form_type: 'none',
            route_to: 'ai',
        });
        updateChatSetting('chat_templates', current);
    };

    const handleRemoveTemplate = (id: string) => {
        const current = (data.chat_settings.chat_templates || []).filter((t: ChatTemplate) => t.id !== id);
        updateChatSetting('chat_templates', current);
    };

    const handleUpdateTemplate = (id: string, field: keyof ChatTemplate, val: any) => {
        const current = (data.chat_settings.chat_templates || []).map((t: ChatTemplate) => {
            if (t.id === id) {
                return { ...t, [field]: val };
            }
            return t;
        });
        updateChatSetting('chat_templates', current);
    };

    const [draggedTemplateIndex, setDraggedTemplateIndex] = useState<number | null>(null);
    const [dragOverTemplateIndex, setDragOverTemplateIndex] = useState<number | null>(null);
    const [dragHandleIndex, setDragHandleIndex] = useState<number | null>(null);

    const handleResetTemplates = () => {
        updateChatSetting('chat_templates', DEFAULT_CHAT_TEMPLATES);
    };

    const handleReorderTemplates = (fromIndex: number, toIndex: number) => {
        const current = [...(data.chat_settings.chat_templates || [])];
        if (
            fromIndex === toIndex ||
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= current.length ||
            toIndex >= current.length
        ) {
            return;
        }
        const [moved] = current.splice(fromIndex, 1);
        current.splice(toIndex, 0, moved);
        updateChatSetting('chat_templates', current);
    };

    // Tab Aktif Pengaturan (Merapikan halaman agar tidak scroll ke bawah terlalu panjang)
    const [activeSettingsTab, setActiveSettingsTab] = useState<'identity' | 'branding' | 'welcome' | 'automate'>('identity');
    const hasIdentityError = Boolean(
        errors.name || errors.app_id || errors.description || errors.model || errors.temperature || errors.max_tokens || errors.system_prompt
    );

    // State Filter & Form untuk Automate / Canned Responses
    const [cannedSearch, setCannedSearch] = useState('');
    const [editingCannedId, setEditingCannedId] = useState<string | null>(null);
    const [savingCanned, setSavingCanned] = useState(false);
    const [cannedSavedMessage, setCannedSavedMessage] = useState<string | null>(null);
    const [cannedErrorMessage, setCannedErrorMessage] = useState<string | null>(null);
    const [cannedDialogError, setCannedDialogError] = useState<string | null>(null);
    const [cannedForm, setCannedForm] = useState<{
        shortcut: string;
        content: string;
        scope: 'shared' | 'private';
    }>({
        shortcut: '',
        content: '',
        scope: 'shared',
    });
    const [isCannedDialogOpen, setIsCannedDialogOpen] = useState(false);

    useEffect(() => {
        const nextList = Array.isArray(application.chat_settings?.canned_responses)
            ? application.chat_settings.canned_responses
            : DEFAULT_CANNED_RESPONSES;
        setData((prev) => ({
            ...prev,
            chat_settings: {
                ...prev.chat_settings,
                canned_responses: nextList,
            },
        }));
        setCannedSavedMessage(null);
        setCannedErrorMessage(null);
    }, [application.id]);

    const sanitizeCannedForPayload = (items: CannedResponse[]) =>
        items.map((item) => ({
            id: item.id != null && String(item.id).trim() !== '' ? String(item.id).trim() : undefined,
            shortcut: String(item.shortcut || '')
                .trim()
                .replace(/^#+\s*/, '')
                .toLowerCase(),
            content: String(item.content || '').trim(),
            scope: item.scope === 'private' ? 'private' : 'shared',
            created_by:
                item.created_by != null && String(item.created_by).trim() !== ''
                    ? String(item.created_by).trim().slice(0, 100)
                    : undefined,
            updated_at:
                item.updated_at != null && String(item.updated_at).trim() !== ''
                    ? String(item.updated_at).trim().slice(0, 100)
                    : undefined,
        }));

    const persistOperatorCanned = (
        nextCanned: CannedResponse[],
        successText: string,
        rollbackCanned?: CannedResponse[]
    ) => {
        setSavingCanned(true);
        setCannedSavedMessage(null);
        setCannedErrorMessage(null);
        router.put(
            `/admin/applications/${application.id}`,
            {
                chat_settings: {
                    canned_responses: sanitizeCannedForPayload(nextCanned),
                },
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCannedSavedMessage(successText);
                },
                onError: (errBag) => {
                    if (rollbackCanned) {
                        updateChatSetting('canned_responses', rollbackCanned);
                    }
                    const firstErr = Object.values(errBag || {})[0];
                    setCannedErrorMessage(
                        typeof firstErr === 'string' && firstErr
                            ? firstErr
                            : 'Gagal menyimpan automate. Pastikan shortcut dan isi pesan valid.'
                    );
                },
                onFinish: () => {
                    setSavingCanned(false);
                },
            }
        );
    };

    // Handlers Automate / Canned Responses
    const handleOpenAddCanned = () => {
        setEditingCannedId(null);
        setCannedDialogError(null);
        setCannedForm({
            shortcut: '',
            content: '',
            scope: 'shared',
        });
        setIsCannedDialogOpen(true);
    };

    const handleOpenEditCanned = (cr: CannedResponse) => {
        setEditingCannedId(cr.id);
        setCannedDialogError(null);
        setCannedForm({
            shortcut: cr.shortcut,
            content: cr.content,
            scope: cr.scope || 'shared',
        });
        setIsCannedDialogOpen(true);
    };

    const handleSaveCanned = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const cleanShortcut = cannedForm.shortcut.trim().replace(/^#+\s*/, '').toLowerCase();
        const cleanContent = cannedForm.content.trim();

        if (!cleanShortcut || !cleanContent) {
            setCannedDialogError('Shortcut hashtag dan isi pesan automate wajib diisi.');
            return;
        }

        setCannedDialogError(null);
        const current = [...(data.chat_settings.canned_responses || [])];
        const authorLabel = user?.name || (isSuperAdmin ? 'Admin ' + application.name : 'CS');
        const dateLabel = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
        let nextCanned: CannedResponse[];

        if (editingCannedId) {
            nextCanned = current.map((item: CannedResponse) => {
                if (item.id === editingCannedId) {
                    return {
                        ...item,
                        shortcut: cleanShortcut,
                        content: cleanContent,
                        scope: cannedForm.scope || 'shared',
                        updated_at: dateLabel,
                    };
                }
                return item;
            });
        } else {
            const newItem: CannedResponse = {
                id: `cr-${Date.now()}`,
                shortcut: cleanShortcut,
                content: cleanContent,
                scope: cannedForm.scope || 'shared',
                created_by: authorLabel,
                updated_at: dateLabel,
            };
            nextCanned = [newItem, ...current];
        }

        updateChatSetting('canned_responses', nextCanned);
        setIsCannedDialogOpen(false);

        if (!isSuperAdmin) {
            persistOperatorCanned(
                nextCanned,
                editingCannedId ? 'Automate berhasil diperbarui.' : 'Automate berhasil ditambahkan.',
                current
            );
        }
    };

    const handleRemoveCanned = (id: string) => {
        const previous = [...(data.chat_settings.canned_responses || [])];
        const current = previous.filter((cr: CannedResponse) => cr.id !== id);
        updateChatSetting('canned_responses', current);

        if (!isSuperAdmin) {
            persistOperatorCanned(current, 'Automate berhasil dihapus.', previous);
        }
    };

    const filteredCannedResponses = (data.chat_settings.canned_responses || []).filter((cr: CannedResponse) => {
        if (cannedSearch.trim()) {
            const q = cannedSearch.toLowerCase().replace(/^#/, '');
            const matchShortcut = (cr.shortcut || '').toLowerCase().includes(q);
            const matchContent = (cr.content || '').toLowerCase().includes(q);
            return matchShortcut || matchContent;
        }
        return true;
    });

    // Handler Tambah, Hapus, dan Edit Tombol Cepat Dinamis
    const handleAddButton = () => {
        const list = [...(data.chat_settings.quick_buttons || [])];
        list.push({
            id: `btn-${Date.now()}`,
            title: '',
            type: 'query',
            value: '',
            show_on_home: true,
            show_in_chat: true,
        });
        updateChatSetting('quick_buttons', list);
    };

    const handleRemoveButton = (index: number) => {
        const list = [...(data.chat_settings.quick_buttons || [])];
        list.splice(index, 1);
        updateChatSetting('quick_buttons', list);
    };

    const handleUpdateButton = (index: number, key: string, val: any) => {
        const list = [...(data.chat_settings.quick_buttons || [])];
        list[index] = {
            ...list[index],
            [key]: val,
        };
        updateChatSetting('quick_buttons', list);
    };

    // Handle upload file ke base64 Data URL untuk Icon, Favicon, Banner
    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, settingKey: string) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const base64 = event.target?.result as string;
            updateChatSetting(settingKey, base64);
        };
        reader.readAsDataURL(file);
    };

    // State untuk tab Pesan Pembuka (Editor vs Preview)
    const [openingTab, setOpeningTab] = useState<'editor' | 'preview'>('editor');

    const handleAutoFormatOpening = () => {
        const text = data.chat_settings.welcome_opening || '';
        const urls = text.match(/https?:\/\/[^\s\)\>\]]+/gi) || [];

        const appCleanName = application.name.replace(/^CS\s+/i, '');
        let formatted = `Selamat Datang di CS ${appCleanName}\n\n`;
        formatted += `🔥 Link Alternatif Anti Nawala Resmi:\n`;

        const antiNawalaUrls = urls.filter(
            (u: string) => !u.includes('wa') && !u.includes('tele') && !u.includes('t.me')
        );

        if (antiNawalaUrls.length > 0) {
            antiNawalaUrls.forEach((url: string) => {
                formatted += `👉 ${url}\n`;
            });
        } else {
            formatted += `👉 https://kiamkiam.site/cvtogel1\n👉 https://kiamkiam.site/cvtogel2\n`;
        }

        formatted += `\n📱 Layanan Kontak Resmi (WAJIB DI SIMPAN):\n`;
        const waUrl = urls.find((u: string) => u.includes('wa')) || 'https://kiamkiam.site/wacvtogel';
        const teleUrl =
            urls.find((u: string) => u.includes('tele') || u.includes('t.me')) ||
            'https://kiamkiam.site/telecvtogel';

        formatted += `💬 WHATSAPP: ${waUrl}\n`;
        formatted += `✈️ TELEGRAM: ${teleUrl}\n`;

        updateChatSetting('welcome_opening', formatted);
    };

    const handleInsertHelper = (snippet: string) => {
        const current = data.chat_settings.welcome_opening || '';
        updateChatSetting('welcome_opening', current ? `${current}\n${snippet}` : snippet);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isSuperAdmin) {
            persistOperatorCanned(
                data.chat_settings.canned_responses || [],
                'Daftar automate berhasil disimpan.'
            );
            return;
        }
        // Sinkronkan welcome_message dengan welcome_opening
        data.welcome_message = data.chat_settings.welcome_opening;
        put(`/admin/applications/${application.id}`);
    };

    const currentAvatars = data.chat_settings.selected_avatars || initialAvatars;
    const currentQuickButtons = data.chat_settings.quick_buttons || initialQuickButtons;
    const activeLayoutModel = resolveChatLayoutModel(data.theme, data.chat_settings);

    const handleSelectTheme = (nextTheme: 'split' | 'modern') => {
        if (!canChangeTheme) return;

        setData((prev) => ({
            ...prev,
            theme: nextTheme,
            chat_settings: {
                ...prev.chat_settings,
                layout_model: nextTheme,
            },
        }));
    };
    const isImageBannerActive =
        (data.chat_settings.banner_type === 'image' || (!data.chat_settings.banner_type && Boolean(data.chat_settings.banner_image_url))) &&
        Boolean(data.chat_settings.banner_image_url);

    const previewWidgetContent = (
        <>
            {/* HEADER ATAS */}
            <div
                className="px-3 py-2.5 shrink-0 border-b border-black/10 transition-colors"
                style={{
                    backgroundColor: data.chat_settings.header_color,
                    color: data.chat_settings.header_text_color || '#0a0a0a',
                }}
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <div className="flex items-center shrink-0">
                            {data.chat_settings.custom_icon_url ? (
                                <img
                                    src={data.chat_settings.custom_icon_url}
                                    alt="Icon"
                                    className="h-5 w-auto max-w-[80px] object-contain"
                                />
                            ) : (
                                <Sparkles className="size-3" />
                            )}
                        </div>
                        <span
                            className="font-extrabold text-[11px] truncate uppercase"
                            style={{ color: data.chat_settings.header_text_color || '#0a0a0a' }}
                        >
                            {data.chat_settings.header_title}
                        </span>
                    </div>

                    {/* FOTO AVATAR CS YANG TERPILIH (RAPI BERJEJER) */}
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
                        style={{ color: data.chat_settings.header_text_color || '#0a0a0a' }}
                    >
                        {data.chat_settings.splash_title}
                    </p>
                    <p
                        className="text-[9px] font-bold line-clamp-1"
                        style={{ color: data.chat_settings.header_text_color || '#0a0a0a' }}
                    >
                        {data.chat_settings.splash_description}
                    </p>
                </div>
            </div>

            {/* BODY BERANDA DENGAN BANNER & TOMBOL DINAMIS */}
            <div
                className="flex-1 overflow-y-auto p-2.5 space-y-2.5 bg-slate-50/70 chat-mini-scrollbar"
                style={getChatScrollbarStyle(
                    data.chat_settings.header_color,
                    data.chat_settings.bg_color,
                    data.chat_settings.header_text_color || '#0a0a0a'
                )}
            >
                {/* BANNER PROMOSI (FOTO PENUH ATAU KARTU TEKS) */}
                {isImageBannerActive ? (
                    <div className="relative overflow-hidden rounded-xl shadow-2xs w-full">
                        <img
                            src={data.chat_settings.banner_image_url}
                            alt="Banner Preview"
                            className="w-full h-auto rounded-xl block"
                        />
                    </div>
                ) : (
                    <div className="relative overflow-hidden rounded-xl bg-linear-to-br from-neutral-950 via-neutral-900 to-amber-950 p-2.5 text-white shadow-2xs border border-amber-500/30 text-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[8px] font-bold text-amber-300 border border-amber-500/30">
                            <Sparkles className="size-2" />
                            {data.chat_settings.banner_badge}
                        </span>
                        <h5 className="text-xs font-black tracking-wide text-transparent bg-clip-text bg-linear-to-r from-amber-200 via-yellow-400 to-amber-200 mt-1 uppercase">
                            {data.chat_settings.banner_title}
                        </h5>
                        <p className="text-[8px] text-neutral-300 line-clamp-2 mt-0.5">
                            {data.chat_settings.banner_description}
                        </p>
                    </div>
                )}

                {/* TOMBOL CEPAT DINAMIS (PREVIEW BERANDA) */}
                {currentQuickButtons.filter((btn: any) => btn.show_on_home !== false).length > 0 && (
                    <div
                        className={`grid gap-1.5 ${currentQuickButtons.filter((btn: any) => btn.show_on_home !== false).length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-2'
                            }`}
                    >
                        {currentQuickButtons
                            .filter((btn: any) => btn.show_on_home !== false)
                            .map((btn: any, idx: number) => (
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

                {/* TOMBOL BANTUAN CARI ARTIKEL */}
                <div className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 flex items-center gap-1.5 text-[9px] text-neutral-400">
                    <Search className="size-2.5 shrink-0" />
                    <span>Cari bantuan</span>
                </div>

                {/* TOMBOL KIRIM PESAN */}
                <div
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg font-bold py-1.5 text-[10px] shadow-2xs"
                    style={{
                        backgroundColor: data.chat_settings.header_color,
                        color: data.chat_settings.header_text_color || '#0a0a0a',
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
        </>
    );

    const automateCard = (
        <Card className="border border-border shadow-xs">
            <CardHeader className="pb-3 border-b border-border/50 bg-muted/15">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                            <Zap className="size-4 text-amber-500" />
                            <span>Automate</span>
                        </CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            {isSuperAdmin
                                ? 'Daftar respons cepat otomatis dengan hashtag shortcut (misal: #marketing, #telegram, #akunlimit). Bot AI akan otomatis mengenali kata kunci dari tag ini dan menjawab pertanyaan pengunjung.'
                                : 'Daftar respons cepat otomatis dengan hashtag shortcut (misal: #marketing, #telegram, #akunlimit) untuk balasan CS di panel chat.'}
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            type="button"
                            size="sm"
                            onClick={handleOpenAddCanned}
                            disabled={savingCanned}
                            className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer gap-1.5 shadow-xs"
                        >
                            <Plus className="size-3.5" />
                            <span>Tambah Automate</span>
                        </Button>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-3.5">
                {/* Search Bar & Count */}
                <div className="flex items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={cannedSearch}
                            onChange={(e) => setCannedSearch(e.target.value)}
                            placeholder="Cari tag #shortcut atau isi jawaban..."
                            className="h-8 pl-8 text-xs rounded-lg"
                        />
                    </div>
                    <div className="text-xs font-semibold text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-lg border border-border/40 shrink-0">
                        {filteredCannedResponses.length} automate
                    </div>
                </div>

                {/* Daftar Kartu Canned Response */}
                <div className="space-y-3">
                    {filteredCannedResponses.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-xs border border-dashed rounded-xl">
                            Tidak ada automate yang cocok dengan pencarian atau filter.
                        </div>
                    ) : (
                        filteredCannedResponses.map((cr: CannedResponse) => (
                            <div
                                key={cr.id}
                                className="p-4 rounded-xl border border-border/80 bg-card hover:border-amber-400/60 dark:hover:border-amber-500/40 transition-all shadow-2xs space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
                                        #{cr.shortcut}
                                    </span>

                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                navigator.clipboard.writeText(cr.content);
                                                alert(`Teks #${cr.shortcut} berhasil disalin ke clipboard!`);
                                            }}
                                            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                            title="Salin Teks"
                                        >
                                            <Copy className="size-3 mr-1" />
                                            <span>Salin</span>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleOpenEditCanned(cr)}
                                            disabled={savingCanned}
                                            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                            title="Edit Automate"
                                        >
                                            <Edit className="size-3 mr-1" />
                                            <span>Edit</span>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveCanned(cr.id)}
                                            disabled={savingCanned}
                                            className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                            title="Hapus Automate"
                                        >
                                            <Trash2 className="size-3.5" />
                                        </Button>
                                    </div>
                                </div>

                                <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed bg-muted/30 p-3 rounded-lg border border-border/40 font-normal">
                                    {cr.content}
                                </p>

                                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/30">
                                    <div className="flex items-center gap-1.5">
                                        <span className="size-2 rounded-full bg-emerald-500" />
                                        <span>Modified by {cr.created_by || 'Admin'}, {cr.updated_at || 'Hari ini'}</span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );

    return (
        <>
            <Head title={`Pengaturan ${application.name} - Admin`} />

            <div className="flex h-full flex-1 flex-col gap-6 p-6 overflow-y-auto">
                {/* Header Tanpa Tombol Kembali */}
                <div className="border-b border-border pb-4">
                    <h1 className="text-2xl font-bold tracking-tight">Pengaturan Bot</h1>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        {isSuperAdmin ? (
                            <>
                                Konfigurasi lengkap tampilan livechat pengunjung dan pengaturan sistem AI untuk{' '}
                                <strong>{application.name}</strong>.
                            </>
                        ) : (
                            <>
                                Kelola daftar balasan cepat hashtag (#shortcut) / automate untuk{' '}
                                <strong>{application.name}</strong>.
                            </>
                        )}
                    </p>
                </div>

                {!isSuperAdmin ? (
                    <form onSubmit={handleSubmit} className="max-w-4xl space-y-4">
                        {(cannedSavedMessage || flash?.success) && (
                            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="size-4 shrink-0" />
                                <span>{cannedSavedMessage || flash?.success}</span>
                            </div>
                        )}

                        {cannedErrorMessage && (
                            <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive">
                                <AlertCircle className="size-4 shrink-0" />
                                <span>{cannedErrorMessage}</span>
                            </div>
                        )}

                        {automateCard}

                        <div className="flex justify-end">
                            <Button
                                type="submit"
                                disabled={processing || savingCanned}
                                className="gap-2 cursor-pointer shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                            >
                                {(processing || savingCanned) && <Spinner />}
                                <Save className="size-4" />
                                Simpan Perubahan
                            </Button>
                        </div>
                    </form>
                ) : (
                    /* FORM TAMPILAN DAN KONFIGURASI JADI SATU DENGAN LIVE PREVIEW */
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        {/* KOLOM KIRI: SEMUA PENGATURAN (7 COLS) */}
                        <div className="xl:col-span-7 space-y-6">
                            {/* 1. INFORMASI UTAMA & STATUS BOT */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                                        <Sliders className="size-4 text-emerald-600" />
                                        <span>Identitas & Status Chatbot</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Nama aplikasi, alamat URL unik, dan status aktif.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <Label htmlFor="name" className="text-xs font-semibold">Nama Chatbot</Label>
                                            <Input
                                                id="name"
                                                value={data.name}
                                                onChange={(e) => {
                                                    setData('name', e.target.value);
                                                    updateChatSetting('header_title', e.target.value);
                                                }}
                                                required
                                                className="text-xs"
                                            />
                                            <InputError message={errors.name} />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="app_id" className="text-xs font-semibold">
                                                App ID (Slug URL /chat)
                                            </Label>
                                            <Input
                                                id="app_id"
                                                value={data.app_id}
                                                onChange={(e) => setData('app_id', slugify(e.target.value))}
                                                required
                                                className="font-mono text-xs"
                                            />
                                            <span className="text-[10px] text-muted-foreground block">
                                                URL Chatbot: <code className="font-mono">/chat/{data.app_id}</code>
                                            </span>
                                            <InputError message={errors.app_id} />
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <Label htmlFor="description" className="text-xs font-semibold">
                                            Deskripsi Singkat (Opsional)
                                        </Label>
                                        <Textarea
                                            id="description"
                                            value={data.description}
                                            onChange={(e) => setData('description', e.target.value)}
                                            rows={2}
                                            className="text-xs"
                                        />
                                        <InputError message={errors.description} />
                                    </div>

                                    <div className="flex items-center justify-between rounded-xl border border-border/80 bg-muted/20 p-3">
                                        <div className="space-y-0.5">
                                            <Label htmlFor="is_active" className="text-xs font-bold">Status Chatbot</Label>
                                            <p className="text-[11px] text-muted-foreground">
                                                {data.is_active ? 'Aplikasi aktif & dapat diakses publik.' : 'Aplikasi offline (nonaktif).'}
                                            </p>
                                        </div>
                                        <Switch
                                            id="is_active"
                                            checked={data.is_active}
                                            onCheckedChange={(checked) => setData('is_active', checked)}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 2. WARNA (KIRI & KANAN), FILE IKON & FAVICON */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                                        <Palette className="size-4 text-amber-500" />
                                        <span>Warna, Ikon & Favicon Brand</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Atur warna background kiri, teks kiri, bar header kanan, teks kanan, serta file ikon & favicon.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        {/* Warna Background (Kiri) */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">Warna Background (Kiri)</Label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={data.chat_settings.bg_color}
                                                    onChange={(e) => updateChatSetting('bg_color', e.target.value)}
                                                    className="size-8 rounded-lg border border-border cursor-pointer p-0.5 bg-background shrink-0"
                                                />
                                                <Input
                                                    value={data.chat_settings.bg_color}
                                                    onChange={(e) => updateChatSetting('bg_color', e.target.value)}
                                                    className="font-mono text-xs uppercase h-8"
                                                />
                                            </div>
                                        </div>

                                        {/* Warna Teks Kiri (Splash) */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">Warna Teks Kiri (Splash)</Label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={data.chat_settings.text_color}
                                                    onChange={(e) => updateChatSetting('text_color', e.target.value)}
                                                    className="size-8 rounded-lg border border-border cursor-pointer p-0.5 bg-background shrink-0"
                                                />
                                                <Input
                                                    value={data.chat_settings.text_color}
                                                    onChange={(e) => updateChatSetting('text_color', e.target.value)}
                                                    className="font-mono text-xs uppercase h-8"
                                                />
                                            </div>
                                        </div>

                                        {/* Warna Bar Header (Kanan) */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">Warna Header (Kanan)</Label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={data.chat_settings.header_color}
                                                    onChange={(e) => updateChatSetting('header_color', e.target.value)}
                                                    className="size-8 rounded-lg border border-border cursor-pointer p-0.5 bg-background shrink-0"
                                                />
                                                <Input
                                                    value={data.chat_settings.header_color}
                                                    onChange={(e) => updateChatSetting('header_color', e.target.value)}
                                                    className="font-mono text-xs uppercase h-8"
                                                />
                                            </div>
                                        </div>

                                        {/* Warna Teks Kanan (Header) */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">Warna Teks Kanan (Header)</Label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={data.chat_settings.header_text_color}
                                                    onChange={(e) => updateChatSetting('header_text_color', e.target.value)}
                                                    className="size-8 rounded-lg border border-border cursor-pointer p-0.5 bg-background shrink-0"
                                                />
                                                <Input
                                                    value={data.chat_settings.header_text_color}
                                                    onChange={(e) => updateChatSetting('header_text_color', e.target.value)}
                                                    className="font-mono text-xs uppercase h-8"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
                                        {/* Upload File Icon Brand */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold flex items-center justify-between">
                                                <span>File Ikon Brand (Logo)</span>
                                                {data.chat_settings.custom_icon_url && (
                                                    <button
                                                        type="button"
                                                        onClick={() => updateChatSetting('custom_icon_url', '')}
                                                        className="text-[10px] text-destructive hover:underline cursor-pointer flex items-center gap-0.5"
                                                    >
                                                        <Trash2 className="size-2.5" /> Hapus
                                                    </button>
                                                )}
                                            </Label>
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-10 rounded-xl border border-border flex items-center justify-center p-1 bg-muted/30 shrink-0">
                                                    {data.chat_settings.custom_icon_url ? (
                                                        <img
                                                            src={data.chat_settings.custom_icon_url}
                                                            alt="Icon"
                                                            className="size-full object-contain"
                                                        />
                                                    ) : (
                                                        <Sparkles className="size-5 text-amber-500" />
                                                    )}
                                                </div>
                                                <input
                                                    ref={iconInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={(e) => handleFileUpload(e, 'custom_icon_url')}
                                                    className="hidden"
                                                />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => iconInputRef.current?.click()}
                                                    className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
                                                >
                                                    <Upload className="size-3" />
                                                    <span>Pilih File Ikon</span>
                                                </Button>
                                            </div>
                                        </div>

                                        {/* Upload File Favicon */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold flex items-center justify-between">
                                                <span>Favicon Tab Browser</span>
                                                {data.chat_settings.favicon_url && (
                                                    <button
                                                        type="button"
                                                        onClick={() => updateChatSetting('favicon_url', '')}
                                                        className="text-[10px] text-destructive hover:underline cursor-pointer flex items-center gap-0.5"
                                                    >
                                                        <Trash2 className="size-2.5" /> Hapus
                                                    </button>
                                                )}
                                            </Label>
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-10 rounded-xl border border-border flex items-center justify-center p-1 bg-muted/30 shrink-0">
                                                    {data.chat_settings.favicon_url ? (
                                                        <img
                                                            src={data.chat_settings.favicon_url}
                                                            alt="Favicon"
                                                            className="size-full object-contain"
                                                        />
                                                    ) : (
                                                        <Globe className="size-5 text-neutral-400" />
                                                    )}
                                                </div>
                                                <input
                                                    ref={faviconInputRef}
                                                    type="file"
                                                    accept="image/*,.ico"
                                                    onChange={(e) => handleFileUpload(e, 'favicon_url')}
                                                    className="hidden"
                                                />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => faviconInputRef.current?.click()}
                                                    className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
                                                >
                                                    <Upload className="size-3" />
                                                    <span>Pilih File Favicon</span>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 3. JUDUL & SUBTITLE SAMBUTAN */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                                        <Layout className="size-4 text-amber-500" />
                                        <span>Judul & Subtitle Sambutan</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Teks yang tampil di kolom kiri dan header atas livechat.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold">Tagline Atas (Huruf Kapital)</Label>
                                        <Input
                                            value={data.chat_settings.splash_subtitle}
                                            onChange={(e) => updateChatSetting('splash_subtitle', e.target.value)}
                                            placeholder="Contoh: CHAT DENGAN TIM CVTOGEL"
                                            className="text-xs"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold">Judul Utama (Title)</Label>
                                        <Input
                                            value={data.chat_settings.splash_title}
                                            onChange={(e) => updateChatSetting('splash_title', e.target.value)}
                                            placeholder="Contoh: Selamat Datang di Livechat CVTOGEL 😊"
                                            className="text-xs"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold">Subtitle / Pertanyaan Pembuka</Label>
                                        <Input
                                            value={data.chat_settings.splash_description}
                                            onChange={(e) => updateChatSetting('splash_description', e.target.value)}
                                            placeholder="Contoh: Ada yang Bisa Kami Bantu, Bosku?"
                                            className="text-xs"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 4. GALERI FOTO & NAMA PROFIL CS (4 CS yang bisa diubah) */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                                            <Users className="size-4 text-amber-500" />
                                            <span>Foto & Nama Profil Customer Service (CS)</span>
                                        </CardTitle>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleResetAllCsProfiles}
                                                className="h-7 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                            >
                                                <RotateCcw className="size-3 mr-1" />
                                                Reset Default
                                            </Button>
                                            <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full">
                                                Terpilih di Header: {currentAvatars.length} / {currentCsProfiles.length} Foto
                                            </span>
                                        </div>
                                    </div>
                                    <CardDescription className="text-xs">
                                        Ubah foto dan nama masing-masing CS Bot, lalu klik avatar untuk memilih siapa saja yang ditampilkan di header livechat.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                                        <Sparkles className="size-4 text-amber-600 shrink-0" />
                                        <span>
                                            <strong>CS Aktif Otomatis:</strong> Nama & avatar CS yang membalas chat akan diacak secara otomatis dari avatar yang aktif pada setiap percakapan baru dan dikunci selama percakapan berlangsung.
                                        </span>
                                    </div>

                                    <div className="space-y-2 pt-1">
                                        <Label className="text-xs font-semibold text-muted-foreground block">
                                            Klik foto untuk tampil/sembunyikan di Header, atau edit nama & ganti foto masing-masing CS:
                                        </Label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            {currentCsProfiles.map((av, idx) => {
                                                const defaultPreset = PRESET_AVATARS[idx];
                                                const isSelected = currentAvatars.includes(av.url);
                                                const selectedIndex = currentAvatars.indexOf(av.url);
                                                const isModified =
                                                    Boolean(defaultPreset) &&
                                                    (av.url !== defaultPreset.url || av.name !== defaultPreset.name);

                                                return (
                                                    <div
                                                        key={av.id}
                                                        className={`relative flex flex-col items-center gap-2.5 p-3 rounded-2xl border-2 transition-all ${isSelected
                                                            ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/35 shadow-sm'
                                                            : 'border-border/70 bg-card opacity-85 hover:opacity-100'
                                                            }`}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleAvatar(av.url)}
                                                            title={isSelected ? 'Aktif di header (klik untuk nonaktifkan)' : 'Nonaktif (klik untuk tampilkan di header)'}
                                                            className="group relative size-16 rounded-full overflow-hidden ring-2 ring-background shadow-xs cursor-pointer"
                                                        >
                                                            <img
                                                                src={av.url}
                                                                alt={av.name || `CS ${idx + 1}`}
                                                                className="size-full object-cover"
                                                                onError={(e) => {
                                                                    if (defaultPreset?.url) {
                                                                        (e.currentTarget as HTMLImageElement).src = defaultPreset.url;
                                                                    }
                                                                }}
                                                            />
                                                            {isSelected ? (
                                                                <div className="absolute inset-0 bg-emerald-900/35 flex items-center justify-center">
                                                                    <div className="flex size-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                                                                        <Check className="size-3.5 stroke-3" />
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center" />
                                                            )}
                                                        </button>

                                                        <div className="w-full space-y-1.5">
                                                            <Input
                                                                value={av.name}
                                                                onChange={(e) => handleUpdateCsName(av.id, e.target.value)}
                                                                maxLength={40}
                                                                placeholder={defaultPreset?.name || `CS ${idx + 1}`}
                                                                aria-label={`Nama CS ${idx + 1}`}
                                                                className="h-7 text-center text-xs font-bold rounded-lg bg-background/90 px-2"
                                                            />

                                                            <input
                                                                ref={(el) => {
                                                                    csPhotoInputRefs.current[av.id] = el;
                                                                }}
                                                                type="file"
                                                                accept="image/*"
                                                                onChange={(e) => handleCsPhotoUpload(av.id, e)}
                                                                className="hidden"
                                                            />

                                                            <div className="flex items-center gap-1">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => csPhotoInputRefs.current[av.id]?.click()}
                                                                    className="h-7 px-2 text-[10px] font-semibold gap-1 rounded-lg cursor-pointer flex-1"
                                                                >
                                                                    <Upload className="size-3" />
                                                                    <span>Ganti Foto</span>
                                                                </Button>

                                                                {isModified && (
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        onClick={() => handleResetSingleCsProfile(av.id)}
                                                                        title="Reset ke foto & nama bawaan"
                                                                        className="size-7 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                                                                    >
                                                                        <RotateCcw className="size-3" />
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {isSelected && (
                                                            <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[9px] font-bold shadow-2xs">
                                                                #{selectedIndex + 1}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 5. TEMPLATE CHAT & TOPIK FORMULIR AWAL */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                                            <MessageSquareCode className="size-4 text-amber-500" />
                                            <span>Template Chat & Topik Formulir Awal</span>
                                        </CardTitle>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleResetTemplates}
                                                className="h-7 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                            >
                                                <RotateCcw className="size-3 mr-1" />
                                                Reset Default
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleAddTemplate}
                                                className="h-7 text-xs border-amber-400 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                                            >
                                                <Plus className="size-3 mr-1" />
                                                Tambah Topik
                                            </Button>
                                        </div>
                                    </div>
                                    <CardDescription className="text-xs">
                                        Atur pilihan topik pada dropdown &quot;Pertanyaan yang bisa kami bantu&quot;, ubah urutan lewat drag &amp; drop atau nomor urut, atur kata kunci pemicu, dan toggle langsung dialihkan ke CS atau dijawab Bot AI.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3.5">
                                    <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                                        <p className="font-semibold flex items-center gap-1.5">
                                            <Sparkles className="size-3.5 text-amber-600 shrink-0" />
                                            Tag Dinamis yang Didukung:
                                        </p>
                                        <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                                            <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono text-[10px]">{"{waktu}"}</code>: Otomatis berubah menjadi <em>Selamat Pagi / Siang / Sore / Malam</em> sesuai waktu WIB.
                                            <br />
                                            <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono text-[10px]">{"{user_id}"}</code>: User ID yang dimasukkan pengunjung di formulir.
                                            <br />
                                            <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono text-[10px]">{"{app_name}"}</code>: Nama aplikasi ({application.name}).
                                        </p>
                                    </div>

                                    <div className="space-y-3">
                                        {(data.chat_settings.chat_templates || []).map((tpl: ChatTemplate, idx: number, allTemplates: ChatTemplate[]) => {
                                            const isDirectCs = tpl.route_to === 'cs';
                                            const isDragging = draggedTemplateIndex === idx;
                                            const isDragTarget = dragOverTemplateIndex === idx && draggedTemplateIndex !== idx;
                                            return (
                                            <div
                                                key={tpl.id || idx}
                                                draggable={dragHandleIndex === idx}
                                                onDragStart={(e) => {
                                                    setDraggedTemplateIndex(idx);
                                                    e.dataTransfer.effectAllowed = 'move';
                                                    e.dataTransfer.setData('text/plain', String(idx));
                                                }}
                                                onDragOver={(e) => {
                                                    if (draggedTemplateIndex === null) return;
                                                    e.preventDefault();
                                                    e.dataTransfer.dropEffect = 'move';
                                                    if (dragOverTemplateIndex !== idx) {
                                                        setDragOverTemplateIndex(idx);
                                                    }
                                                }}
                                                onDragLeave={() => {
                                                    if (dragOverTemplateIndex === idx) {
                                                        setDragOverTemplateIndex(null);
                                                    }
                                                }}
                                                onDrop={(e) => {
                                                    e.preventDefault();
                                                    if (draggedTemplateIndex !== null) {
                                                        handleReorderTemplates(draggedTemplateIndex, idx);
                                                    }
                                                    setDraggedTemplateIndex(null);
                                                    setDragOverTemplateIndex(null);
                                                    setDragHandleIndex(null);
                                                }}
                                                onDragEnd={() => {
                                                    setDraggedTemplateIndex(null);
                                                    setDragOverTemplateIndex(null);
                                                    setDragHandleIndex(null);
                                                }}
                                                className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                                                    isDragTarget
                                                        ? 'border-amber-500 ring-2 ring-amber-500/30 bg-amber-500/5'
                                                        : 'border-border/80 bg-muted/20 hover:bg-muted/30'
                                                } ${isDragging ? 'opacity-50 scale-[0.99]' : ''}`}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        role="button"
                                                        tabIndex={-1}
                                                        onMouseDown={() => setDragHandleIndex(idx)}
                                                        onMouseUp={() => setDragHandleIndex(null)}
                                                        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-grab active:cursor-grabbing shrink-0 select-none"
                                                        title="Tahan & geser (Drag & Drop) untuk atur urutan"
                                                    >
                                                        <GripVertical className="size-4" />
                                                    </div>
                                                    <select
                                                        value={idx}
                                                        onChange={(e) => handleReorderTemplates(idx, Number(e.target.value))}
                                                        aria-label={`Urutan topik ${idx + 1}`}
                                                        title="Pilih nomor urutan tampil di dropdown"
                                                        className="h-7 px-1.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-bold shrink-0 cursor-pointer"
                                                    >
                                                        {allTemplates.map((_, orderIdx) => (
                                                            <option key={orderIdx} value={orderIdx} className="bg-background text-foreground">
                                                                #{orderIdx + 1}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        <div>
                                                            <Input
                                                                value={tpl.topic}
                                                                onChange={(e) => handleUpdateTemplate(tpl.id, 'topic', e.target.value)}
                                                                placeholder="Pilihan Topik (misal: Deposit)"
                                                                className="h-8 text-xs font-semibold"
                                                            />
                                                        </div>
                                                        <div>
                                                            <select
                                                                value={tpl.form_type || 'none'}
                                                                onChange={(e) => handleUpdateTemplate(tpl.id, 'form_type', e.target.value)}
                                                                className="w-full h-8 px-2.5 text-xs rounded-md border border-input bg-background text-foreground font-medium"
                                                            >
                                                                <option value="none">Tanpa Form (Teks Saja)</option>
                                                                <option value="deposit_status">📋 Form Interaktif: Deposit Status</option>
                                                                <option value="withdraw_status">📋 Form Interaktif: Withdraw Status</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <span
                                                        className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                                            isDirectCs
                                                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                        }`}
                                                    >
                                                        {isDirectCs ? 'Langsung CS' : 'Dijawab AI'}
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleRemoveTemplate(tpl.id)}
                                                        className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 cursor-pointer"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>

                                                {/* Kata Kunci Pemicu */}
                                                <div className="pt-1 border-t border-border/40">
                                                    <Label className="text-[10px] font-semibold text-muted-foreground mb-1 block">
                                                        Kata Kunci Pemicu Konteks (untuk chat manual, pisahkan dengan koma)
                                                    </Label>
                                                    <Input
                                                        value={tpl.trigger_keywords || ''}
                                                        onChange={(e) => handleUpdateTemplate(tpl.id, 'trigger_keywords', e.target.value)}
                                                        placeholder="Contoh: deposit, depo, setor dana"
                                                        className="h-8 text-xs font-mono"
                                                    />
                                                </div>

                                                {/* Toggle Tampil di Select & Toggle Arahkan ke CS vs Dijawab AI */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                    <div className="flex items-center justify-between border border-border/60 rounded-lg px-3 py-1.5 bg-background/50">
                                                        <div className="space-y-0.5 pr-2">
                                                            <span className="text-xs font-semibold block text-foreground">
                                                                Tampil di Dropdown Select
                                                            </span>
                                                            <span className="text-[10px] text-muted-foreground block">
                                                                {tpl.show_in_select !== false ? 'Muncul di form awal' : 'Disembunyikan (Hanya via Chat/AI)'}
                                                            </span>
                                                        </div>
                                                        <Switch
                                                            checked={tpl.show_in_select !== false}
                                                            onCheckedChange={(checked) => handleUpdateTemplate(tpl.id, 'show_in_select', checked)}
                                                        />
                                                    </div>

                                                    <div
                                                        className={`flex items-center justify-between border rounded-lg px-3 py-1.5 transition-colors ${
                                                            isDirectCs
                                                                ? 'border-amber-500/40 bg-amber-500/10'
                                                                : 'border-border/60 bg-background/50'
                                                        }`}
                                                    >
                                                        <div className="space-y-0.5 pr-2">
                                                            <span className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                                                                {isDirectCs ? (
                                                                    <Users className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                                                ) : (
                                                                    <Bot className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                                )}
                                                                <span>{isDirectCs ? 'Langsung Arahkan ke CS' : 'Dijawab AI (Template)'}</span>
                                                            </span>
                                                            <span className="text-[10px] text-muted-foreground block">
                                                                {isDirectCs
                                                                    ? 'Langsung dialihkan ke Admin CS'
                                                                    : 'Dijawab AI dengan template yg ada'}
                                                            </span>
                                                        </div>
                                                        <Switch
                                                            checked={isDirectCs}
                                                            onCheckedChange={(checked) => handleUpdateTemplate(tpl.id, 'route_to', checked ? 'cs' : 'ai')}
                                                        />
                                                    </div>
                                                </div>

                                                <div>
                                                    <Label className="text-[11px] font-semibold text-muted-foreground mb-1 flex items-center justify-between gap-2">
                                                        <span>Template Balasan CS / Bot:</span>
                                                        {isDirectCs && (
                                                            <span className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                                                Saat mode CS aktif, percakapan langsung dialihkan ke CS
                                                            </span>
                                                        )}
                                                    </Label>
                                                    <Textarea
                                                        rows={2}
                                                        value={tpl.bot_reply}
                                                        onChange={(e) => handleUpdateTemplate(tpl.id, 'bot_reply', e.target.value)}
                                                        placeholder="Tulis balasan bot..."
                                                        className={`text-xs leading-relaxed ${isDirectCs ? 'opacity-65' : ''}`}
                                                    />
                                                </div>
                                            </div>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* AUTOMATE */}
                            {automateCard}

                            {/* 5. KARTU BANNER PROMOSI (PILIH GAMBAR ATAU TEKS) */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                                        <ImageIcon className="size-4 text-amber-500" />
                                        <span>Banner Promosi Beranda</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Pilih jenis banner yang ingin ditampilkan pada halaman beranda pengunjung: Foto banner penuh atau teks promosi.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* PILIHAN JENIS BANNER: GAMBAR ATAU TEKS */}
                                    <div className="flex rounded-lg bg-muted p-1 gap-1 border border-border/60">
                                        <button
                                            type="button"
                                            onClick={() => updateChatSetting('banner_type', 'image')}
                                            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${data.chat_settings.banner_type === 'image' || (!data.chat_settings.banner_type && data.chat_settings.banner_image_url)
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                        >
                                            <ImageIcon className="size-3.5" />
                                            <span>Gunakan Foto / Gambar Banner</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => updateChatSetting('banner_type', 'text')}
                                            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${data.chat_settings.banner_type === 'text' || (!data.chat_settings.banner_type && !data.chat_settings.banner_image_url)
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                        >
                                            <Layout className="size-3.5" />
                                            <span>Gunakan Teks & Badge Promosi</span>
                                        </button>
                                    </div>

                                    {/* KONTEN SESUAI PILIHAN BANNER */}
                                    {data.chat_settings.banner_type === 'image' || (!data.chat_settings.banner_type && data.chat_settings.banner_image_url) ? (
                                        /* PILIHAN 1: HANYA FORM FOTO BANNER */
                                        <div className="space-y-3 pt-1">
                                            {data.chat_settings.banner_image_url ? (
                                                <div className="relative rounded-2xl overflow-hidden border border-border shadow-xs group">
                                                    <img
                                                        src={data.chat_settings.banner_image_url}
                                                        alt="Banner Preview"
                                                        className="w-full h-auto rounded-2xl block"
                                                    />
                                                    <div className="absolute top-3 right-3 flex items-center gap-2">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => bannerInputRef.current?.click()}
                                                            className="h-8 text-xs font-semibold gap-1.5 cursor-pointer bg-white/90 hover:bg-white text-neutral-900 shadow-sm"
                                                        >
                                                            <Upload className="size-3" /> Ganti Foto
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => updateChatSetting('banner_image_url', '')}
                                                            className="h-8 text-xs gap-1 cursor-pointer shadow-sm"
                                                        >
                                                            <Trash2 className="size-3" /> Hapus
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div
                                                    onClick={() => bannerInputRef.current?.click()}
                                                    className="border-2 border-dashed border-border/80 hover:border-amber-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-muted/20 hover:bg-amber-50/20 space-y-2"
                                                >
                                                    <div className="flex size-10 items-center justify-center rounded-full bg-muted mx-auto text-muted-foreground">
                                                        <Upload className="size-5" />
                                                    </div>
                                                    <p className="text-xs font-bold text-foreground">Upload Foto Banner Penuh</p>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Klik untuk memilih gambar banner (JPG, PNG, WebP). Banner akan tampil penuh tanpa border/card.
                                                    </p>
                                                </div>
                                            )}
                                            <input
                                                ref={bannerInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleFileUpload(e, 'banner_image_url')}
                                                className="hidden"
                                            />
                                        </div>
                                    ) : (
                                        /* PILIHAN 2: HANYA FORM TEKS & BADGE PROMOSI */
                                        <div className="space-y-3.5 pt-1">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className="space-y-1">
                                                    <Label className="text-xs font-semibold">Teks Badge Banner</Label>
                                                    <Input
                                                        value={data.chat_settings.banner_badge}
                                                        onChange={(e) => updateChatSetting('banner_badge', e.target.value)}
                                                        placeholder="Contoh: OFFICIAL 24/7 SUPPORT"
                                                        className="text-xs"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label className="text-xs font-semibold">Judul Brand Banner</Label>
                                                    <Input
                                                        value={data.chat_settings.banner_title}
                                                        onChange={(e) => updateChatSetting('banner_title', e.target.value)}
                                                        placeholder="Contoh: CVTOGEL"
                                                        className="text-xs font-bold"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <Label className="text-xs font-semibold">Deskripsi Banner Promosi</Label>
                                                <Textarea
                                                    value={data.chat_settings.banner_description}
                                                    onChange={(e) => updateChatSetting('banner_description', e.target.value)}
                                                    rows={2}
                                                    placeholder="Pusat Bantuan Resmi & Layanan Member 24 Jam Nonstop..."
                                                    className="text-xs"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* 6. TOMBOL CEPAT DINAMIS */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                                            <ArrowUpRight className="size-4 text-amber-500" />
                                            <span>Tombol Cepat</span>
                                        </CardTitle>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleAddButton}
                                            className="h-8 text-xs font-semibold gap-1.5 cursor-pointer text-emerald-600 border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                        >
                                            <Plus className="size-3.5" />
                                            <span>Tambah Tombol</span>
                                        </Button>
                                    </div>
                                    <CardDescription className="text-xs">
                                        Atur tombol cepat secara fleksibel. Tentukan apakah tiap tombol muncul di Beranda, di Awal Chat (di bawah salam pembuka CS), atau keduanya.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3.5">
                                    {currentQuickButtons.length === 0 ? (
                                        <div className="text-center py-6 border border-dashed border-border rounded-xl space-y-2">
                                            <p className="text-xs text-muted-foreground">Belum ada tombol cepat.</p>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleAddButton}
                                                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
                                            >
                                                <Plus className="size-3.5" />
                                                <span>Tambah Tombol Sekarang</span>
                                            </Button>
                                        </div>
                                    ) : (
                                        currentQuickButtons.map((btn: any, idx: number) => (
                                            <div
                                                key={btn.id || idx}
                                                className="rounded-xl border border-border/80 bg-muted/10 p-3 space-y-3"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                                        <span className="flex size-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                                            {idx + 1}
                                                        </span>
                                                        <span>Tombol #{idx + 1}</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveButton(idx)}
                                                        className="text-muted-foreground hover:text-destructive text-xs cursor-pointer p-1 rounded-md transition-colors"
                                                        title="Hapus tombol ini"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="space-y-1">
                                                        <Label className="text-[11px] font-semibold text-muted-foreground">
                                                            Judul / Label Tombol
                                                        </Label>
                                                        <Input
                                                            value={btn.title}
                                                            onChange={(e) => handleUpdateButton(idx, 'title', e.target.value)}
                                                            placeholder="Contoh: Prediksi Togel atau WhatsApp CS"
                                                            className="text-xs"
                                                        />
                                                    </div>

                                                    <div className="space-y-1">
                                                        <Label className="text-[11px] font-semibold text-muted-foreground">
                                                            Aksi Saat Diklik
                                                        </Label>
                                                        <div className="flex rounded-lg bg-muted p-0.5 gap-0.5 border border-border/60 h-9">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleUpdateButton(idx, 'type', 'query')}
                                                                className={`flex-1 text-[11px] font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${btn.type === 'query'
                                                                    ? 'bg-background text-foreground shadow-xs'
                                                                    : 'text-muted-foreground hover:text-foreground'
                                                                    }`}
                                                            >
                                                                <MessageSquare className="size-3" />
                                                                <span>Pertanyaan</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleUpdateButton(idx, 'type', 'link')}
                                                                className={`flex-1 text-[11px] font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${btn.type === 'link'
                                                                    ? 'bg-background text-foreground shadow-xs'
                                                                    : 'text-muted-foreground hover:text-foreground'
                                                                    }`}
                                                            >
                                                                <Globe className="size-3" />
                                                                <span>Link URL</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-1">
                                                    <Label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                                                        {btn.type === 'link' ? (
                                                            <>
                                                                <Globe className="size-3 text-emerald-600" />
                                                                <span>Alamat URL Tujuan (Buka di Tab Baru)</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <MessageSquare className="size-3 text-amber-500" />
                                                                <span>Pesan / Pertanyaan Otomatis (Dikirim ke Chat)</span>
                                                            </>
                                                        )}
                                                    </Label>
                                                    <Input
                                                        value={btn.value}
                                                        onChange={(e) => handleUpdateButton(idx, 'value', e.target.value)}
                                                        placeholder={
                                                            btn.type === 'link'
                                                                ? 'https://wa.me/628123456789 atau https://kiamkiam.site/...'
                                                                : 'Halo CS, saya mau informasi bocoran pasaran hari ini...'
                                                        }
                                                        className={`text-xs ${btn.type === 'link' ? 'font-mono' : ''}`}
                                                    />
                                                </div>

                                                {/* LOKASI TAMPIL TOMBOL */}
                                                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-border/60">
                                                    <span className="text-[11px] font-semibold text-muted-foreground">Lokasi Tampil:</span>
                                                    <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                                                        <Checkbox
                                                            checked={btn.show_on_home !== false}
                                                            onCheckedChange={(checked) => handleUpdateButton(idx, 'show_on_home', Boolean(checked))}
                                                        />
                                                        <span>Tampil di Beranda</span>
                                                    </label>
                                                    <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                                                        <Checkbox
                                                            checked={btn.show_in_chat !== false}
                                                            onCheckedChange={(checked) => handleUpdateButton(idx, 'show_in_chat', Boolean(checked))}
                                                        />
                                                        <span>Tampil di Awal Chat</span>
                                                    </label>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </CardContent>
                            </Card>

                            {/* 7. PESAN PEMBUKA & LINK ANTI NAWALA */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-sm font-bold flex items-center gap-2">
                                                <MessageSquare className="size-4 text-amber-500" />
                                                <span>Pesan Pembuka & Link Resmi Anti Nawala</span>
                                            </CardTitle>
                                            <CardDescription className="text-xs mt-0.5">
                                                Pesan selamat datang yang muncul pertama kali di kartu informasi livechat.
                                            </CardDescription>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleAutoFormatOpening}
                                            className="px-3 py-1.5 text-xs font-bold text-amber-850 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/80 rounded-xl hover:bg-amber-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-95 shrink-0"
                                            title="Otomatis rapikan link & kontak ke format Markdown terbaik"
                                        >
                                            <Sparkles className="size-3.5 text-amber-600 dark:text-amber-400" />
                                            <span>Rapikan Otomatis</span>
                                        </button>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {/* Tab Selector: Editor vs Preview */}
                                    <div className="flex items-center justify-between border-b border-border pb-2.5">
                                        <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/60">
                                            <button
                                                type="button"
                                                onClick={() => setOpeningTab('editor')}
                                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${openingTab === 'editor'
                                                    ? 'bg-background text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                            >
                                                Editor Teks (Markdown)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setOpeningTab('preview')}
                                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${openingTab === 'preview'
                                                    ? 'bg-background text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                            >
                                                <Eye className="size-3 text-emerald-500" />
                                                <span>Pratinjau Hasil</span>
                                            </button>
                                        </div>

                                        {/* Quick helper buttons */}
                                        {openingTab === 'editor' && (
                                            <div className="hidden sm:flex items-center gap-1 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => handleInsertHelper('👉 [Link Alternatif](https://...)')}
                                                    className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                                >
                                                    + Link
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleInsertHelper('💬 [WhatsApp CS](https://wa.me/...)')}
                                                    className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 hover:bg-emerald-100 transition-colors cursor-pointer"
                                                >
                                                    + WhatsApp
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleInsertHelper('✈️ [Telegram CS](https://t.me/...)')}
                                                    className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-200/60 hover:bg-sky-100 transition-colors cursor-pointer"
                                                >
                                                    + Telegram
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleInsertHelper('**Teks Tebal**')}
                                                    className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground font-bold transition-colors cursor-pointer"
                                                >
                                                    B
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {openingTab === 'editor' ? (
                                        <div className="space-y-1.5">
                                            <Textarea
                                                value={data.chat_settings.welcome_opening}
                                                onChange={(e) => updateChatSetting('welcome_opening', e.target.value)}
                                                rows={7}
                                                className="font-mono text-xs leading-relaxed"
                                                placeholder="Selamat Datang di Link Alternatif Resmi..."
                                            />
                                            <span className="text-[11px] text-muted-foreground block">
                                                Format Markdown didukung: <code className="font-mono text-emerald-600">[Nama Link](https://...)</code>, <code className="font-mono text-amber-600">**teks tebal**</code>, atau klik tombol <strong>Rapikan Otomatis</strong> di atas.
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="p-4 rounded-xl border border-border bg-slate-50/70 dark:bg-neutral-900/40 min-h-[140px] space-y-2">
                                            <div className="flex items-center gap-2 font-bold text-xs text-neutral-800 dark:text-neutral-200 border-b border-border/60 pb-2">
                                                <Sparkles className="size-3.5 text-amber-500" />
                                                <span>Informasi Resmi & Link Alternatif (Pratinjau Livechat)</span>
                                            </div>
                                            <ChatMarkdown content={data.chat_settings.welcome_opening || ''} />
                                        </div>
                                    )}

                                    {/* Template Balasan Singkat Otomatis Formulir */}
                                    <div className="space-y-1.5 pt-3 border-t border-border">
                                        <Label className="text-xs font-bold text-foreground">
                                            Template Balasan Awal Formulir (Otomatis)
                                        </Label>
                                        <Input
                                            value={data.chat_settings.first_reply_template ?? ''}
                                            onChange={(e) => updateChatSetting('first_reply_template', e.target.value)}
                                            placeholder="Hallo bosku 👋 {waktu}, ada yang bisa dibantu terkait {topik}, Bosku?"
                                            className="text-xs font-mono"
                                        />
                                        <p className="text-[11px] text-muted-foreground">
                                            Tag dinamis: <code className="text-amber-600 font-mono">&#123;waktu&#125;</code> (Pagi/Siang/Sore/Malam), <code className="text-amber-600 font-mono">&#123;topik&#125;</code> (depositnya/klaim bonusnya/dll.), <code className="text-amber-600 font-mono">&#123;user_id&#125;</code>.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 8. PENGATURAN MODEL AI & SYSTEM PROMPT */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                                        <Bot className="size-4 text-emerald-600" />
                                        <span>Instruksi AI (System Prompt) & Model</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Atur perilaku, nada bicara, serta model AI untuk menjawab chat secara otomatis.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="space-y-1">
                                            <Label htmlFor="model" className="text-xs font-semibold">Model AI</Label>
                                            <Input
                                                id="model"
                                                value={data.model}
                                                onChange={(e) => setData('model', e.target.value)}
                                                required
                                                className="font-mono text-xs"
                                            />
                                            <InputError message={errors.model} />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="temperature" className="text-xs font-semibold">
                                                Temperature ({data.temperature})
                                            </Label>
                                            <Input
                                                id="temperature"
                                                type="number"
                                                step="0.05"
                                                min="0"
                                                max="2"
                                                value={data.temperature}
                                                onChange={(e) => setData('temperature', parseFloat(e.target.value))}
                                                className="text-xs"
                                            />
                                            <InputError message={errors.temperature} />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="max_tokens" className="text-xs font-semibold">
                                                Max Tokens
                                            </Label>
                                            <Input
                                                id="max_tokens"
                                                type="number"
                                                step="128"
                                                min="128"
                                                max="8192"
                                                value={data.max_tokens}
                                                onChange={(e) => setData('max_tokens', parseInt(e.target.value))}
                                                className="text-xs"
                                            />
                                            <InputError message={errors.max_tokens} />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="system_prompt" className="text-xs font-semibold">
                                            System Prompt (Karakter & Instruksi Bot)
                                        </Label>
                                        <Textarea
                                            id="system_prompt"
                                            value={data.system_prompt}
                                            onChange={(e) => setData('system_prompt', e.target.value)}
                                            rows={10}
                                            required
                                            className="font-mono text-xs leading-relaxed"
                                            placeholder="Kamu adalah asisten customer support profesional..."
                                        />
                                        <InputError message={errors.system_prompt} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* KOLOM KANAN: LIVE PREVIEW DARI SISI ADMIN (5 COLS - STICKY TOP-6) */}
                        <div className="xl:col-span-5 sticky top-6 space-y-3.5">
                            <div className="flex items-center justify-between px-1">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                                    <Eye className="size-4 text-amber-500" />
                                    <span>Pratinjau Langsung (Live Preview)</span>
                                </div>
                                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                    <CheckCircle2 className="size-3" /> Real-time
                                </span>
                            </div>

                            {/* PILIH MODEL THEME TAMPILAN USER CHAT (KHUSUS SUPER ADMIN) */}
                            {canChangeTheme ? (
                                <div className="rounded-2xl border border-border/80 bg-card p-2.5 shadow-2xs space-y-2">
                                    <div className="flex items-center justify-between px-0.5">
                                        <span className="text-[11px] font-semibold text-foreground">
                                            Pilih Theme Tata Letak Aplikasi
                                        </span>
                                        <span className="text-[10px] text-muted-foreground">
                                            Khusus Super Admin • Klik Simpan Perubahan
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {CHAT_LAYOUT_MODELS.map((modelOption) => {
                                            const isSelected = activeLayoutModel === modelOption.id;
                                            return (
                                                <button
                                                    key={modelOption.id}
                                                    type="button"
                                                    onClick={() => handleSelectTheme(modelOption.id)}
                                                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all cursor-pointer ${
                                                        isSelected
                                                            ? 'border-primary bg-primary/10 ring-1 ring-primary text-foreground'
                                                            : 'border-border bg-muted/30 hover:bg-muted/60 text-muted-foreground'
                                                    }`}
                                                >
                                                    {/* Mini wireframe schematic */}
                                                    <div
                                                        className="size-8 shrink-0 rounded-md border border-border/80 overflow-hidden flex p-0.5 gap-0.5"
                                                        style={{ backgroundColor: data.chat_settings.bg_color }}
                                                    >
                                                        {modelOption.id === 'split' ? (
                                                            <>
                                                                <div className="w-1/2 h-full rounded-[2px] border border-dashed border-black/15" />
                                                                <div className="w-1/2 h-full rounded-[2px] bg-white border border-black/15" />
                                                            </>
                                                        ) : (
                                                            <>
                                                                <div className="w-1/2 h-full rounded-[2px] border border-dashed border-black/15" />
                                                                <div className="w-1/2 h-full rounded-[2px] bg-neutral-900 border border-black/20 flex flex-col overflow-hidden">
                                                                    <div
                                                                        className="h-2.5 w-full"
                                                                        style={{ backgroundColor: data.chat_settings.header_color }}
                                                                    />
                                                                    <div className="flex-1 bg-neutral-900" />
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-[11px] font-bold text-foreground truncate">
                                                            {modelOption.label}
                                                        </div>
                                                        <div className="text-[9px] text-muted-foreground line-clamp-1">
                                                            {modelOption.description}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                                    <span className="flex items-center gap-1.5 font-medium text-foreground">
                                        <Lock className="size-3.5 text-amber-500 shrink-0" />
                                        <span>
                                            Theme Aktif:{' '}
                                            <strong>
                                                {CHAT_LAYOUT_MODELS.find((m) => m.id === activeLayoutModel)?.label || 'Model 1: Split 50/50'}
                                            </strong>
                                        </span>
                                    </span>
                                    <span className="text-[10px]">
                                        Diubah oleh Super Admin
                                    </span>
                                </div>
                            )}

                            {/* MOCKUP CONTAINER TETAP SPLIT KIRI-KANAN; BAGIAN KANAN BERUBAH SESUAI THEME */}
                            <div
                                className="rounded-3xl border-2 border-border shadow-xl overflow-hidden flex flex-col select-none transition-colors"
                                style={{ backgroundColor: data.chat_settings.bg_color }}
                            >
                                <div className="flex flex-row h-[520px] w-full overflow-hidden">
                                    {/* KIRI 50%: SPLASH SCREEN (SAMA UNTUK MODEL 1 & MODEL 2) */}
                                    <div
                                        className="w-1/2 p-5 flex flex-col justify-center space-y-3 border-r border-black/10 transition-colors"
                                        style={{ color: data.chat_settings.text_color }}
                                    >
                                        <div className="flex items-center">
                                            {data.chat_settings.custom_icon_url ? (
                                                <img
                                                    src={data.chat_settings.custom_icon_url}
                                                    alt="Logo"
                                                    className="h-9 w-auto max-w-[140px] object-contain drop-shadow-xs"
                                                />
                                            ) : (
                                                <Sparkles className="size-6" style={{ color: data.chat_settings.header_color }} />
                                            )}
                                        </div>

                                        <div className="space-y-1">
                                            <span className="text-[9px] font-bold uppercase tracking-wider opacity-75 block line-clamp-1">
                                                {data.chat_settings.splash_subtitle}
                                            </span>
                                            <h4 className="text-sm font-extrabold leading-tight line-clamp-2">
                                                {data.chat_settings.splash_title}
                                            </h4>
                                            <p className="text-[10px] font-medium pt-0.5 opacity-85 line-clamp-1">
                                                {data.chat_settings.splash_description}
                                            </p>
                                        </div>
                                    </div>

                                    {/* KANAN 50%: MODEL 1 (KLASIK) vs MODEL 2 (MODERN HERO) */}
                                    {activeLayoutModel === 'split' ? (
                                        <div className="w-1/2 bg-white flex flex-col h-full overflow-hidden shadow-md">
                                            {previewWidgetContent}
                                        </div>
                                    ) : (
                                        <div className="w-1/2 bg-[#10121a] text-white flex flex-col h-full overflow-hidden shadow-md">
                                            <div
                                                className="flex-1 overflow-y-auto chat-mini-scrollbar"
                                                style={getChatScrollbarStyle(
                                                    data.chat_settings.header_color,
                                                    data.chat_settings.bg_color,
                                                    data.chat_settings.header_text_color || '#0a0a0a'
                                                )}
                                            >
                                                {/* Edge-to-Edge Hero Banner */}
                                                <div className="relative w-full overflow-hidden">
                                                    <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1 px-2 pt-2">
                                                        <div className="inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-xs border border-white/15 px-2 py-0.5 max-w-[55%]">
                                                            {data.chat_settings.custom_icon_url ? (
                                                                <img
                                                                    src={data.chat_settings.custom_icon_url}
                                                                    alt="Logo"
                                                                    className="h-3 w-auto object-contain shrink-0"
                                                                />
                                                            ) : (
                                                                <Sparkles className="size-2.5 shrink-0" style={{ color: data.chat_settings.header_color }} />
                                                            )}
                                                            <span className="text-[8px] font-extrabold uppercase truncate text-white">
                                                                {data.chat_settings.header_title}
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
                                                                src={data.chat_settings.banner_image_url}
                                                                alt="Hero Preview"
                                                                className="w-full max-h-28 object-cover block"
                                                            />
                                                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10121a] via-transparent to-black/35" />
                                                        </div>
                                                    ) : (
                                                        <div className="bg-gradient-to-br from-neutral-950 via-[#181b28] to-neutral-900 px-3 pt-9 pb-5 text-center">
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[7px] font-bold text-white">
                                                                {data.chat_settings.banner_badge}
                                                            </span>
                                                            <h5
                                                                className="text-xs font-black uppercase mt-1"
                                                                style={{ color: data.chat_settings.header_color }}
                                                            >
                                                                {data.chat_settings.banner_title}
                                                            </h5>
                                                            <p className="text-[8px] text-neutral-300 line-clamp-1 mt-0.5">
                                                                {data.chat_settings.banner_description}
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
                                                                    src={currentCsProfiles[0]?.url || currentAvatars[0]}
                                                                    alt="Assistant"
                                                                    className="size-5 rounded-full object-cover ring-1 ring-white/20 shrink-0"
                                                                />
                                                                <span className="text-[9px] font-bold text-white uppercase truncate">
                                                                    {data.chat_settings.header_title} ASSISTANT
                                                                </span>
                                                            </div>
                                                            <span
                                                                className="rounded-full px-1.5 py-0.5 text-[7px] font-bold"
                                                                style={{
                                                                    backgroundColor: `${data.chat_settings.header_color}24`,
                                                                    color: data.chat_settings.header_color,
                                                                }}
                                                            >
                                                                ONLINE
                                                            </span>
                                                        </div>
                                                        <p className="text-[8px] text-neutral-300 line-clamp-3 whitespace-pre-line leading-relaxed">
                                                            {data.chat_settings.welcome_opening}
                                                        </p>
                                                    </div>

                                                    {currentQuickButtons.filter((btn: any) => btn.show_on_home !== false).length > 0 && (
                                                        <div
                                                            className={`grid gap-1.5 ${
                                                                currentQuickButtons.filter((btn: any) => btn.show_on_home !== false).length === 1
                                                                    ? 'grid-cols-1'
                                                                    : 'grid-cols-2'
                                                            }`}
                                                        >
                                                            {currentQuickButtons
                                                                .filter((btn: any) => btn.show_on_home !== false)
                                                                .map((btn: any, idx: number) => (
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
                                                        backgroundColor: data.chat_settings.header_color,
                                                        color: data.chat_settings.header_text_color || '#0a0a0a',
                                                    }}
                                                >
                                                    <span>Mulai Obrolan</span>
                                                    <ArrowRight className="size-2.5" />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* TOMBOL SIMPAN PERUBAHAN DI BAWAH PREVIEW (SESUAI REQUEST USER) */}
                            <Button
                                type="button"
                                onClick={handleSubmit}
                                disabled={processing}
                                className="w-full py-5 text-sm font-bold gap-2 cursor-pointer shadow-md bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all"
                            >
                                {processing && <Spinner />}
                                <Save className="size-4" />
                                Simpan Perubahan
                            </Button>

                            <p className="text-[11px] text-muted-foreground text-center">
                                Setiap perubahan warna, teks kiri/kanan, foto CS, banner, dan tombol cepat langsung tampil pada preview di atas secara real-time.
                            </p>
                        </div>
                    </form>
                )}
            </div>

            {/* Modal Dialog Tambah / Edit Automate */}
            <Dialog open={isCannedDialogOpen} onOpenChange={setIsCannedDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-sm font-bold flex items-center gap-2">
                            <Zap className="size-4 text-amber-500" />
                            <span>{editingCannedId ? 'Edit Automate' : 'Tambah Automate Baru'}</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Atur tag shortcut hashtag dan teks isi automate resmi. Bot AI akan otomatis menjawab berdasarkan informasi ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveCanned} className="space-y-3.5 py-2">
                        {cannedDialogError && (
                            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                                <AlertCircle className="size-3.5 shrink-0" />
                                <span>{cannedDialogError}</span>
                            </div>
                        )}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Shortcut Hashtag (#)</Label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-muted-foreground">
                                    #
                                </span>
                                <Input
                                    value={cannedForm.shortcut}
                                    onChange={(e) => setCannedForm((prev) => ({ ...prev, shortcut: e.target.value.replace(/^#\s*/, '') }))}
                                    placeholder="marketing / telegram / rekening"
                                    className="pl-7 text-xs font-mono"
                                    autoFocus
                                    required
                                />
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                                Gunakan satu kata atau tanda strip (misal: <code>marketing</code>, <code>telegram</code>, <code>akunlimit</code>).
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Isi Pesan Automate</Label>
                            <Textarea
                                rows={5}
                                value={cannedForm.content}
                                onChange={(e) => setCannedForm((prev) => ({ ...prev, content: e.target.value }))}
                                placeholder="Tuliskan teks informasi atau template automate resmi..."
                                className="text-xs leading-relaxed"
                                required
                            />
                        </div>

                        <DialogFooter className="pt-2 gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsCannedDialogOpen(false)}
                                className="text-xs cursor-pointer"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                                {editingCannedId ? 'Perbarui Automate' : 'Simpan Automate'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminSettings.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan Bot',
            href: '/setting',
        },
    ],
};
