import { useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    Bot,
    Check,
    CheckCheck,
    Clock,
    ExternalLink,
    FileText,
    Film,
    HelpCircle,
    Home as HomeIcon,
    Loader2,
    MessageSquare,
    Paperclip,
    RotateCcw,
    Search,
    Send,
    Shield,
    Sparkles,
    User as UserIcon,
    UserCheck,
    X,
} from 'lucide-react';
import ChatMarkdown from '@/components/chat-markdown';
import { HelpCenterView } from '@/components/help-center-view';
import InChatForm from '@/components/in-chat-form';
import { InitialAvatar } from '@/components/initial-avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { echo } from '@/echo';
import { formatCurrentWibDateTime, formatWibDateTime } from '@/lib/datetime';
import { getChatScrollbarStyle } from '@/lib/scrollbar-theme';
import {
    DEFAULT_CHAT_TEMPLATES,
    PRESET_AVATARS,
    resolveChatLayoutModel,
    resolveCsProfiles,
    type ChatTemplate,
    type PresetAvatar,
} from '@/types/chat-template';
import type { HelpArticleItem } from '@/types/help-article';

interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'admin' | 'system';
    sender_name?: string | null;
    content: string;
    media_url?: string | null;
    media_type?: 'image' | 'video' | null;
    created_at?: string;
    status?: 'sending' | 'sent' | 'failed';
    error?: string;
}

interface ApplicationData {
    id: number;
    app_id: string;
    name: string;
    description?: string | null;
    welcome_message?: string | null;
    theme?: string;
    chat_settings?: Record<string, any> | null;
    is_active: boolean;
}

interface Props {
    application: ApplicationData;
    helpArticles?: HelpArticleItem[];
    sessionTimeoutMinutes?: number;
}

interface QuickButton {
    id?: string;
    title: string;
    type: 'query' | 'link';
    value: string;
    show_on_home?: boolean;
    show_in_chat?: boolean;
}

export default function ChatShow({
    application,
    helpArticles = [],
    sessionTimeoutMinutes = 10,
}: Props) {
    const storageKey = `autochat_session_${application.app_id}`;
    const formStorageKey = `autochat_form_${application.app_id}`;

    // Ambil kustomisasi chat yang diatur dari CMS
    const cs = application.chat_settings || {};

    const bgColor = cs.bg_color || '#FFF9E6';
    const textColor = cs.text_color || '#171717';
    const headerColor = cs.header_color || '#FFD200';
    const headerTextColor = cs.header_text_color || '#0a0a0a';
    const customIconUrl = cs.custom_icon_url || '';
    const faviconUrl = cs.favicon_url || cs.custom_icon_url || '';
    const splashTitle = cs.splash_title || `Selamat Datang di Livechat ${application.name} 😊`;
    const splashSubtitle = cs.splash_subtitle || `CHAT DENGAN TIM ${application.name.toUpperCase()}`;
    const splashDescription = cs.splash_description || 'Ada yang Bisa Kami Bantu, Bosku?';
    const headerTitle = cs.header_title || application.name;

    // 4 CS Avatars yang dapat dikustomisasi dari CMS Admin (default: Rahma, Nindy, Rosa, Intan)
    const csProfiles = resolveCsProfiles(cs);

    const selectedAvatarUrls: string[] =
        Array.isArray(cs.selected_avatars) && cs.selected_avatars.length > 0
            ? cs.selected_avatars.filter((url: string) => typeof url === 'string' && !url.includes('unsplash.com'))
            : [];

    const matchedProfiles =
        selectedAvatarUrls.length > 0
            ? csProfiles.filter((p) => selectedAvatarUrls.includes(p.url))
            : [];

    const activeProfiles: PresetAvatar[] =
        matchedProfiles.length > 0 ? matchedProfiles : csProfiles;

    const resolveLatestCsProfile = (saved?: Partial<PresetAvatar> | null): PresetAvatar | null => {
        if (!saved) return null;
        if (saved.id) {
            const byId = csProfiles.find((p) => p.id === saved.id);
            if (byId) return byId;
        }
        if (saved.name && saved.url) {
            return {
                id: saved.id || 'cs1',
                name: saved.name,
                url: saved.url,
            };
        }
        return null;
    };

    // CS Aktif diacak per percakapan baru dari avatar yang aktif dan dikunci untuk seluruh percakapan tersebut
    const [assignedCs, setAssignedCs] = useState<PresetAvatar>(() => {
        if (typeof window !== 'undefined') {
            try {
                const raw = localStorage.getItem(storageKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    const restored = resolveLatestCsProfile(parsed.assignedCs);
                    if (restored) {
                        return restored;
                    }
                }
            } catch (e) { }
        }
        return activeProfiles[Math.floor(Math.random() * activeProfiles.length)] || PRESET_AVATARS[0];
    });

    const csAgentName = assignedCs.name;
    const csAvatarUrl = assignedCs.url;

    // Template Chat & Topik Formulir Awal dari CMS Admin
    const chatTemplates: ChatTemplate[] =
        Array.isArray(cs.chat_templates) && cs.chat_templates.length > 0
            ? cs.chat_templates
            : DEFAULT_CHAT_TEMPLATES;

    const bannerBadge = cs.banner_badge || 'OFFICIAL 24/7 SUPPORT';
    const bannerTitle = cs.banner_title || application.name;
    const bannerDesc =
        cs.banner_description ||
        'Pusat Bantuan Resmi & Layanan Member 24 Jam Nonstop. Proses Deposit & WD Tercepat, Promo & Event Menarik!';
    const bannerImageUrl = cs.banner_image_url || '';
    const isPhotoBanner =
        (cs.banner_type === 'image' || (!cs.banner_type && Boolean(bannerImageUrl))) &&
        Boolean(bannerImageUrl);

    // Tombol Cepat Dinamis (Bisa 1, 2, atau berapapun, tipe pertanyaan atau link URL)
    const quickButtons: QuickButton[] =
        Array.isArray(cs.quick_buttons) && cs.quick_buttons.length > 0
            ? cs.quick_buttons
            : [
                {
                    title: cs.btn_1_title || 'Prediksi Togel',
                    type: 'query',
                    value:
                        cs.btn_1_query ||
                        'Halo CS, bisa berikan bocoran prediksi togel dan pasaran hari ini?',
                },
                {
                    title: cs.btn_2_title || 'Rtp Slot Gacor',
                    type: 'query',
                    value:
                        cs.btn_2_query ||
                        'Halo CS, apa saja daftar RTP slot yang lagi gacor hari ini?',
                },
                {
                    title: cs.btn_3_title || 'Download APK',
                    type: 'link',
                    value: cs.btn_3_query || 'https://kiamkiam.site/cvtogel1',
                },
                {
                    title: cs.btn_4_title || 'Promosi',
                    type: 'query',
                    value:
                        cs.btn_4_query ||
                        'Bisa jelaskan promo dan bonus deposit / new member terbaru yang sedang aktif?',
                },
            ];

    const homeButtons = quickButtons.filter((b) => b.show_on_home !== false && Boolean(b.title));
    const chatButtons = quickButtons.filter((b) => b.show_in_chat !== false && Boolean(b.title));

    // Default welcome promo message if none set in CMS
    const appCleanName = application.name.replace(/^CS\s+/i, '');
    const defaultWelcomeMessage =
        cs.welcome_opening ||
        application.welcome_message ||
        `Selamat Datang di ${appCleanName} Link ANTI NAWALA ${appCleanName}\n⭐ https://kiamkiam.site/cvtogel1\n⭐ https://kiamkiam.site/cvtogel2\n\nWHATSAPP\n⭐ https://kiamkiam.site/wacvtogel\nTELEGRAM\n⭐ https://kiamkiam.site/telecvtogel ( WAJIB DI SIMPAN )`;

    // Navigation tab: 'beranda' (Home) | 'pesan' (Messages) | 'bantuan' (Help)
    const [activeTab, setActiveTab] = useState<'beranda' | 'pesan' | 'bantuan'>('beranda');
    const [selectedHelpArticleId, setSelectedHelpArticleId] = useState<number | null>(null);

    // Pre-chat form data
    const [userId, setUserId] = useState('');
    const [questionTopic, setQuestionTopic] = useState('');
    const [hasSubmittedForm, setHasSubmittedForm] = useState(false);

    const [sessionUuid, setSessionUuid] = useState<string>('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [isTakenOver, setIsTakenOver] = useState(false);
    const [isWaitingAdmin, setIsWaitingAdmin] = useState(false);
    const isEmbed = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('embed') === '1';
    const [input, setInput] = useState('');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
    const [lightboxMedia, setLightboxMedia] = useState<{ url: string; type: 'image' | 'video' } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isSessionExpired, setIsSessionExpired] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Modal konfirmasi tutup percakapan
    const [showCloseConfirm, setShowCloseConfirm] = useState(false);

    // Hover state untuk tombol dan chip
    const [hoveredBtn, setHoveredBtn] = useState<number | null>(null);
    const [hoveredChip, setHoveredChip] = useState<number | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLInputElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading, activeTab]);

    // Jaga fokus agar selalu aktif di input chat, tidak perlu klik manual berulang kali
    useEffect(() => {
        if (activeTab === 'pesan' && hasSubmittedForm && application.is_active) {
            const timer = setTimeout(() => {
                textareaRef.current?.focus();
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [activeTab, hasSubmittedForm, isLoading, messages.length, application.is_active]);

    // Set browser title bersih tanpa '- AutoChat'
    useEffect(() => {
        const cleanTitle = headerTitle || application.name;
        if (cleanTitle) {
            document.title = cleanTitle;
            const interval = setInterval(() => {
                if (document.title !== cleanTitle) {
                    document.title = cleanTitle;
                }
            }, 250);
            return () => clearInterval(interval);
        }
    }, [headerTitle, application.name]);

    // Dynamically update browser tab favicon for this specific application
    useEffect(() => {
        const activeFavicon = faviconUrl || '/favicon.png?v=20261128b';
        const oldLinks = document.querySelectorAll("link[rel*='icon'], link[rel='apple-touch-icon']");
        oldLinks.forEach((el) => el.parentNode?.removeChild(el));

        const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
        rels.forEach((rel) => {
            const link = document.createElement('link');
            link.rel = rel;
            link.href = activeFavicon;
            document.head.appendChild(link);
        });
    }, [faviconUrl]);

    // Sync theme with parent window when embedded in iframe
    useEffect(() => {
        if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
            window.parent.postMessage(
                {
                    type: 'autochat-theme',
                    bgColor,
                    headerColor,
                    headerTextColor,
                },
                '*'
            );
        }
    }, [bgColor, headerColor, headerTextColor]);

    // UUID Generator
    const generateUuid = (): string => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    };

    const persistSession = (uuid: string, csToSave?: PresetAvatar) => {
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify({
                    uuid,
                    lastActivity: Date.now(),
                    assignedCs: csToSave || assignedCs,
                })
            );
        } catch (e) {
            console.error('Error persisting session to localStorage', e);
        }
    };

    // Helper to start fresh chat session
    const handleStartNewChat = () => {
        try {
            localStorage.removeItem(storageKey);
            localStorage.removeItem(formStorageKey);
        } catch (e) {
            console.error('Error removing session key', e);
        }
        const newUuid = generateUuid();
        const nextCs = activeProfiles[Math.floor(Math.random() * activeProfiles.length)] || PRESET_AVATARS[0];
        setAssignedCs(nextCs);
        setSessionUuid(newUuid);
        persistSession(newUuid, nextCs);
        setIsSessionExpired(false);
        setMessages([]);
        setHasSubmittedForm(false);
        setUserId('');
        setQuestionTopic('');
        setErrorMessage(null);
    };

    // Tutup percakapan dan kembali ke Beranda (mulai baru)
    const handleConfirmClose = () => {
        setShowCloseConfirm(false);
        if (sessionUuid && !isSessionExpired && (hasSubmittedForm || messages.length > 0)) {
            const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            void fetch(`/chat/${application.app_id}/end`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': token || '',
                },
                body: JSON.stringify({ uuid: sessionUuid }),
                keepalive: true,
            }).catch(() => { });
        }
        handleStartNewChat();
        setActiveTab('beranda');
    };

    // Initialize or restore session
    useEffect(() => {
        setSelectedHelpArticleId(null);
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.assignedCs && parsed.assignedCs.name && parsed.assignedCs.url) {
                    const restored = resolveLatestCsProfile(parsed.assignedCs);
                    if (restored) {
                        setAssignedCs(restored);
                    }
                }
                const lastActivity = Number(parsed.lastActivity) || 0;
                const timeoutMs = sessionTimeoutMinutes * 60 * 1000;
                const isExpired = Date.now() - lastActivity > timeoutMs;

                if (isExpired) {
                    setIsSessionExpired(true);
                    setSessionUuid(parsed.uuid || generateUuid());

                    // Prefill form values without locking user into submitted state
                    const savedForm = localStorage.getItem(formStorageKey);
                    if (savedForm) {
                        try {
                            const parsedForm = JSON.parse(savedForm);
                            if (parsedForm.userId) {
                                setUserId(parsedForm.userId);
                                setQuestionTopic(parsedForm.questionTopic || '');
                            }
                        } catch (e) { }
                    }
                    return;
                }

                // Active session restored
                setSessionUuid(parsed.uuid);
                fetchSessionMessages(parsed.uuid);

                const savedForm = localStorage.getItem(formStorageKey);
                if (savedForm) {
                    try {
                        const parsedForm = JSON.parse(savedForm);
                        if (parsedForm.userId) {
                            setUserId(parsedForm.userId);
                            setQuestionTopic(parsedForm.questionTopic || '');
                            setHasSubmittedForm(true);
                        }
                    } catch (e) { }
                }
                return;
            }
        } catch (e) {
            console.error('Error reading localStorage session', e);
        }

        // New visitor: create initial UUID
        const newUuid = generateUuid();
        const nextCs = activeProfiles[Math.floor(Math.random() * activeProfiles.length)] || PRESET_AVATARS[0];
        setAssignedCs(nextCs);
        setSessionUuid(newUuid);
        persistSession(newUuid, nextCs);
    }, [application.app_id]);

    // Realtime WebSocket listener via Laravel Reverb
    useEffect(() => {
        if (!sessionUuid) return;

        const channel = echo.channel(`conversation.${sessionUuid}`);
        const handleIncoming = (event: any) => {
            console.log('[Echo Visitor Chat] Received incoming event:', event);
            if (event.is_taken_over !== undefined) {
                setIsTakenOver(Boolean(event.is_taken_over));
                if (event.is_taken_over) {
                    setIsWaitingAdmin(false);
                }
            }
            if (event.is_waiting_admin !== undefined) {
                setIsWaitingAdmin(Boolean(event.is_waiting_admin));
            }
            if (event.ended_reason) {
                setIsSessionExpired(true);
            }

            if (event.role !== 'user') {
                setHasSubmittedForm(true);
                // If an admin or assistant reply arrives, clear waiting state
                if (event.role === 'admin' || (event.role === 'assistant' && event.is_taken_over)) {
                    setIsWaitingAdmin(false);
                }
                setMessages((prev) => {
                    const alreadyExists = prev.some((m) => String(m.id) === String(event.id));
                    if (alreadyExists) return prev;
                    return [
                        ...prev,
                        {
                            id: String(event.id),
                            role: event.role,
                            content: event.content,
                            media_url: event.media_url,
                            media_type: event.media_type,
                            created_at: event.created_at
                                ? formatWibDateTime(event.created_at)
                                : formatCurrentWibDateTime(),
                            status: 'sent',
                        },
                    ];
                });
            }
        };

        channel.listen('.MessageSent', handleIncoming);
        channel.listen('MessageSent', handleIncoming);

        return () => {
            channel.stopListening('.MessageSent');
            channel.stopListening('MessageSent');
        };
    }, [sessionUuid]);

    // Fallback sync polling: periodically sync in background so no message is ever delayed or lost
    useEffect(() => {
        if (!sessionUuid || isSessionExpired) return;

        const interval = setInterval(async () => {
            if (document.hidden) return;

            try {
                const res = await fetch(`/chat/${application.app_id}/session/${sessionUuid}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.expired) {
                        setIsSessionExpired(true);
                        return;
                    }
                    if (data.is_taken_over !== undefined) {
                        setIsTakenOver(Boolean(data.is_taken_over));
                    }
                    if (data.is_waiting_admin !== undefined) {
                        setIsWaitingAdmin(Boolean(data.is_waiting_admin));
                    }
                    if (data.messages && Array.isArray(data.messages)) {
                        setMessages((prev) => {
                            let hasNew = false;
                            const merged = [...prev];
                            for (const serverMsg of data.messages) {
                                const exists = merged.some(
                                    (m) =>
                                        String(m.id) === String(serverMsg.id) ||
                                        (m.role === serverMsg.role &&
                                            m.content === serverMsg.content &&
                                            (m.media_url === serverMsg.media_url || !m.media_url))
                                );
                                if (!exists) {
                                    hasNew = true;
                                    merged.push({
                                        ...serverMsg,
                                        status: 'sent',
                                    });
                                }
                            }
                            return hasNew ? merged : prev;
                        });
                    }
                }
            } catch (e) {
                // Ignore silent background sync errors
            }
        }, 3500);

        return () => clearInterval(interval);
    }, [sessionUuid, application.app_id, isSessionExpired]);

    // Fetch existing messages from backend for current active session
    const fetchSessionMessages = async (uuid: string) => {
        try {
            const res = await fetch(`/chat/${application.app_id}/session/${uuid}`);
            if (res.ok) {
                const data = await res.json();
                if (data.is_taken_over !== undefined) {
                    setIsTakenOver(Boolean(data.is_taken_over));
                }
                if (data.is_waiting_admin !== undefined) {
                    setIsWaitingAdmin(Boolean(data.is_waiting_admin));
                }
                if (data.expired) {
                    setIsSessionExpired(true);
                } else if (data.messages && data.messages.length > 0) {
                    setMessages(
                        data.messages.map((m: any) => ({
                            ...m,
                            status: 'sent',
                        }))
                    );
                    setHasSubmittedForm(true);
                }
            }
        } catch (e) {
            console.warn('Could not load prior session messages', e);
        }
    };

    const handleStartChatFromForm = (e: React.FormEvent) => {
        e.preventDefault();
        if (!userId.trim()) {
            setErrorMessage('Harap isi User ID Anda.');
            return;
        }

        // Jika sesi sebelumnya expired, bangkitkan UUID baru
        let activeUuid = sessionUuid;
        if (isSessionExpired || !activeUuid) {
            activeUuid = generateUuid();
            setSessionUuid(activeUuid);
            persistSession(activeUuid);
            setIsSessionExpired(false);
            setMessages([]);
        }

        const formData = {
            userId: userId.trim(),
            questionTopic: questionTopic || 'Lainnya',
        };

        try {
            localStorage.setItem(formStorageKey, JSON.stringify(formData));
        } catch (err) {
            console.error('Failed to save form data', err);
        }

        setHasSubmittedForm(true);
        setActiveTab('pesan');
        setErrorMessage(null);

        // Kirim topik pertanyaan dari formulir ke AI agar jawaban pertama langsung menjawab topik formulir
        const initialText = `Halo CS, User ID saya: ${formData.userId}. Saya ingin bantuan terkait: ${formData.questionTopic}.`;
        handleSendMessage(initialText, true);
    };

    const handleSendMessage = async (textToSend?: string, isFormInquiry: boolean = false) => {
        const text = (textToSend ?? input).trim();

        if ((!text && !selectedFile) || isLoading) return;

        if (isSessionExpired) {
            setErrorMessage('Sesi telah kedaluwarsa. Silakan klik Mulai Chat Baru.');
            return;
        }

        if (!application.is_active) {
            setErrorMessage('Chatbot ini sedang dinonaktifkan.');
            return;
        }

        const nowFormatted = formatCurrentWibDateTime();

        const tempUserMsgId = `temp-${Date.now()}`;
        const tempMediaUrl = selectedFile ? URL.createObjectURL(selectedFile) : null;
        const tempMediaType = selectedFile
            ? selectedFile.type.startsWith('video/')
                ? 'video'
                : 'image'
            : null;

        // Jika bukan formulir awal, render bubble chat user secara normal
        if (!isFormInquiry) {
            const tempUserMsg: ChatMessage = {
                id: tempUserMsgId,
                role: 'user',
                content: text,
                media_url: tempMediaUrl,
                media_type: tempMediaType,
                created_at: nowFormatted,
                status: 'sending',
            };
            setMessages((prev) => [...prev, tempUserMsg]);
        }

        const fileToSend = selectedFile;
        setSelectedFile(null);
        if (filePreviewUrl) {
            URL.revokeObjectURL(filePreviewUrl);
            setFilePreviewUrl(null);
        }

        setInput('');
        setIsLoading(true);
        setErrorMessage(null);
        persistSession(sessionUuid);

        try {
            const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

            let response: Response;

            if (fileToSend) {
                const formData = new FormData();
                formData.append('uuid', sessionUuid);
                if (text) formData.append('message', text);
                formData.append('attachment', fileToSend);
                if (isFormInquiry) {
                    formData.append('is_initial_form', '1');
                    if (userId) formData.append('user_id', userId);
                    if (questionTopic) formData.append('topic', questionTopic);
                }

                response = await fetch(`/chat/${application.app_id}/send`, {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': token || '',
                    },
                    body: formData,
                });
            } else {
                response = await fetch(`/chat/${application.app_id}/send`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': token || '',
                    },
                    body: JSON.stringify({
                        uuid: sessionUuid,
                        message: text,
                        is_initial_form: isFormInquiry,
                        user_id: userId,
                        topic: isFormInquiry ? questionTopic : null,
                    }),
                });
            }

            const data = await response.json();

            if (data.is_waiting_admin !== undefined) {
                setIsWaitingAdmin(Boolean(data.is_waiting_admin));
            }

            if (response.status === 422 && data.expired) {
                setIsSessionExpired(true);
                setErrorMessage(data.error || 'Sesi telah kedaluwarsa.');
                setIsLoading(false);
                return;
            }

            if (response.status === 422 && data.is_waiting_admin) {
                setErrorMessage(data.error || 'Percakapan sedang menunggu respon Admin CS.');
                setIsLoading(false);
                return;
            }

            if (!response.ok) {
                let errMsg = data.errors?.attachment?.[0] || data.error || data.message || 'Gagal mengirim pesan.';
                if (typeof errMsg === 'string' && (errMsg.includes('failed to upload') || errMsg.includes('lampiran'))) {
                    errMsg = 'File gagal diunggah: ukuran melebihi batas upload PHP server (upload_max_filesize).';
                }
                throw new Error(errMsg);
            }

            // Update ID temp user message jika ada response user_message
            if (data.user_message) {
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === tempUserMsgId
                            ? {
                                ...m,
                                id: String(data.user_message.id),
                                media_url: data.user_message.media_url || m.media_url,
                                media_type: data.user_message.media_type || m.media_type,
                                created_at: data.user_message.created_at
                                    ? formatWibDateTime(data.user_message.created_at)
                                    : m.created_at,
                                status: 'sent',
                            }
                            : m
                    )
                );
            } else {
                setMessages((prev) =>
                    prev.map((m) => (m.id === tempUserMsgId ? { ...m, status: 'sent' } : m))
                );
            }

            // Append assistant_message HANYA jika belum masuk dari WebSocket Reverb
            if (data.assistant_message) {
                setMessages((prev) => {
                    const astId = String(data.assistant_message.id);
                    if (prev.some((m) => String(m.id) === astId)) {
                        return prev;
                    }
                    return [
                        ...prev,
                        {
                            id: astId,
                            role: data.assistant_message.role,
                            content: data.assistant_message.content,
                            media_url: data.assistant_message.media_url,
                            media_type: data.assistant_message.media_type,
                            created_at: data.assistant_message.created_at
                                ? formatWibDateTime(data.assistant_message.created_at)
                                : formatCurrentWibDateTime(),
                            status: 'sent',
                        },
                    ];
                });
            }
        } catch (err: any) {
            console.error('Send message error:', err);
            const errText = err?.message || 'Maaf, terjadi kendala saat memproses pesan Anda.';
            setErrorMessage(errText);
            // Mark optimistic message as failed
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === tempUserMsgId
                        ? {
                            ...m,
                            status: 'failed',
                            error: errText,
                        }
                        : m
                )
            );
        } finally {
            setIsLoading(false);
            setTimeout(() => {
                textareaRef.current?.focus();
            }, 60);
        }
    };

    // Kondisi apakah sedang di halaman Beranda awal (belum mulai chat sama sekali)
    const isFirstTimeLanding =
        !isSessionExpired && activeTab === 'beranda' && !hasSubmittedForm && messages.length === 0;
    const layoutModel = resolveChatLayoutModel(application.theme, cs);
    const isModernTheme = layoutModel === 'modern';

    return (
        <div
            className="flex h-dvh min-h-0 w-full overflow-hidden transition-colors"
            style={{ backgroundColor: bgColor }}
        >
            <Head>
                <title>{headerTitle || application.name}</title>
                {faviconUrl && <link rel="icon" href={faviconUrl} />}
            </Head>

            {/* ============================================================== */}
            {/* LEFT SPLIT COLUMN: BRAND WELCOME SPLASH (TETAP 50% KIRI)        */}
            {/* ============================================================== */}
            {!isEmbed && (
                <div
                    className="hidden md:flex md:w-1/2 h-full flex-col justify-center items-center px-8 lg:px-16 xl:px-24 relative select-none transition-colors"
                    style={{ color: textColor }}
                >
                    <div className="w-full max-w-lg space-y-6">
                        {/* Brand Logo / Icon (Tanpa background & tanpa border rounded) */}
                        <div className="flex items-center">
                            {customIconUrl ? (
                                <img
                                    src={customIconUrl}
                                    alt="Logo"
                                    className="h-16 w-auto max-w-[240px] object-contain drop-shadow-xs"
                                />
                            ) : (
                                <Sparkles className="size-10" style={{ color: headerColor }} />
                            )}
                        </div>

                        <div className="space-y-2">
                            <span className="text-xs font-bold uppercase tracking-widest opacity-80 block">
                                {splashSubtitle}
                            </span>
                            <h1 className="text-3xl lg:text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight">
                                {splashTitle}
                            </h1>
                            <p className="text-base font-medium pt-1 opacity-90">
                                {splashDescription}
                            </p>
                        </div>

                        <p className="text-xs leading-relaxed max-w-md pt-2 opacity-75">
                            {application.description ||
                                'Layanan customer support resmi dan interaktif 24 jam nonstop untuk membantu semua kebutuhan dan kendala Anda.'}
                        </p>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* RIGHT COLUMN: INTERACTIVE LIVE CHAT WIDGET (50% KANAN)          */}
            {/* ============================================================== */}
            <div
                className={`flex flex-col w-full ${isEmbed ? 'h-full min-h-0' : 'md:w-1/2 h-full min-h-0'} ${
                    isModernTheme && activeTab === 'beranda'
                        ? 'bg-[#10121a] border-l border-white/10'
                        : 'bg-white border-l border-amber-200/80'
                } shadow-2xl overflow-hidden transition-colors`}
                style={getChatScrollbarStyle(headerColor, bgColor, headerTextColor)}
            >
                {/* ============================================================== */}
                {/* TOP HEADER BAR (UNTUK MODEL 1, ATAU TAB PESAN DI MODEL 2)       */}
                {/* ============================================================== */}
                {activeTab !== 'bantuan' && !(isModernTheme && activeTab === 'beranda') && (
                    <div
                        className="px-5 py-4 shrink-0 shadow-sm border-b border-black/10 transition-colors"
                        style={
                            isModernTheme
                                ? { backgroundColor: '#141722', color: '#ffffff' }
                                : { backgroundColor: headerColor, color: headerTextColor }
                        }
                    >
                        <div className="flex items-center justify-between">
                            {/* App Title & Brand (Tanpa background & tanpa border rounded) */}
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="flex items-center shrink-0">
                                    {customIconUrl ? (
                                        <img
                                            src={customIconUrl}
                                            alt="Logo"
                                            className="h-7 w-auto max-w-[120px] object-contain"
                                        />
                                    ) : (
                                        <Sparkles className="size-5 shrink-0" style={isModernTheme ? { color: headerColor } : undefined} />
                                    )}
                                </div>
                                <span
                                    className="font-extrabold text-sm tracking-wide uppercase truncate"
                                    style={isModernTheme ? { color: '#ffffff' } : { color: headerTextColor }}
                                >
                                    {headerTitle}
                                </span>
                            </div>

                            {/* KANAN ATAS: DI TAB CHAT UBAH JADI TOMBOL CLOSE, DI TAB BERANDA TETAP 3 PP ORANG */}
                            {activeTab === 'pesan' ? (
                                <button
                                    type="button"
                                    onClick={() => setShowCloseConfirm(true)}
                                    className={`flex size-8 items-center justify-center rounded-full transition-all cursor-pointer shrink-0 active:scale-95 ${
                                        isModernTheme
                                            ? 'bg-white/10 hover:bg-white/20 text-white'
                                            : 'bg-black/10 hover:bg-black/20 dark:bg-white/15 dark:hover:bg-white/25'
                                    }`}
                                    style={isModernTheme ? undefined : { color: headerTextColor }}
                                    title="Tutup Percakapan"
                                >
                                    <X className="size-4.5 stroke-2.5" />
                                </button>
                            ) : (
                                /* Customer Service Agent Avatars (Foto Profil Terpilih dari Galeri - TAMPIL DI BERANDA) */
                                <div className="flex items-center gap-2 shrink-0">
                                    <div className="flex items-center -space-x-2.5 overflow-visible pl-1 py-0.5">
                                        {activeProfiles.map((av, idx) => (
                                            <div
                                                key={av.id || idx}
                                                title={av.name}
                                                className="relative size-8 rounded-full ring-2 ring-white/95 shadow-xs overflow-hidden shrink-0 bg-neutral-200 transition-transform hover:scale-110 hover:z-20 cursor-default"
                                                style={{ zIndex: 10 - idx }}
                                            >
                                                <img
                                                    src={av.url}
                                                    alt={av.name || `CS Agent ${idx + 1}`}
                                                    className="size-full object-cover"
                                                    onError={(e) => {
                                                        (e.target as any).src = '/images/avatars/cs-1.png';
                                                    }}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                    {/* CS Online Status Indicator Dot */}
                                    <span className="relative flex size-2.5 shrink-0" title="CS Online 24/7">
                                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500 ring-1.5 ring-white" />
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Subtitle in Header (HANYA TAMPIL DI TAB BERANDA / HILANG DI TAB CHAT) */}
                        {activeTab !== 'pesan' && (
                            <div className="mt-3">
                                <p
                                    className="text-[11px] font-medium line-clamp-1 opacity-80"
                                    style={{ color: headerTextColor }}
                                >
                                    {splashTitle}
                                </p>
                                <h2
                                    className="text-sm font-bold line-clamp-1"
                                    style={{ color: headerTextColor }}
                                >
                                    {splashDescription}
                                </h2>
                            </div>
                        )}
                    </div>
                )}

                {/* Expired Session Alert with Button */}
                {isSessionExpired && (
                    <div className="border-b border-amber-500/20 bg-amber-500/15 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2 text-xs text-amber-950 font-medium">
                            <Clock className="size-4 text-amber-700 shrink-0" />
                            <span>Sesi kedaluwarsa setelah {sessionTimeoutMinutes} menit tanpa aktivitas.</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleStartNewChat}
                            className="shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                            style={{ backgroundColor: headerColor, color: headerTextColor }}
                        >
                            <RotateCcw className="size-3" />
                            <span>Mulai Chat Baru</span>
                        </button>
                    </div>
                )}

                {/* Error Banner */}
                {errorMessage && !isSessionExpired && (
                    <div className="border-b border-destructive/20 bg-destructive/10 px-4 py-1.5 shrink-0">
                        <div className="flex items-center gap-1.5 text-xs text-destructive">
                            <AlertCircle className="size-3.5 shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                    </div>
                )}

                {/* ============================================================== */}
                {/* BODY VIEW SWITCHER: BERANDA / PESAN / BANTUAN */}
                {/* ============================================================== */}
                {activeTab === 'bantuan' ? (
                    <HelpCenterView
                        articles={helpArticles}
                        appName={application.name}
                        bgColor={bgColor}
                        accentColor={headerColor}
                        accentTextColor={headerTextColor}
                        selectedArticleId={selectedHelpArticleId}
                        onSelectArticleId={setSelectedHelpArticleId}
                        onStartChat={() => setActiveTab('pesan')}
                    />
                ) : (
                    <div
                        className={`flex-1 overflow-y-auto chat-mini-scrollbar ${
                            isModernTheme && activeTab === 'beranda'
                                ? 'bg-[#10121a] p-0 space-y-0'
                                : 'bg-slate-50/70 p-4 sm:p-6 space-y-4'
                        }`}
                    >
                        {/* TAB 1: BERANDA */}
                        {activeTab === 'beranda' && (
                            isModernTheme ? (
                                /* MODEL 2: MODERN HERO HUB (DARK GLASS + FULL-BLEED HERO BANNER) */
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
                                                                    handleStartNewChat();
                                                                } else {
                                                                    setActiveTab('pesan');
                                                                    if (hasSubmittedForm) {
                                                                        handleSendMessage(item.value);
                                                                    }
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
                                            onClick={() => {
                                                setSelectedHelpArticleId(null);
                                                setActiveTab('bantuan');
                                            }}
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
                            ) : (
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
                                            className={`grid gap-2.5 ${homeButtons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                                                }`}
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
                                                                handleStartNewChat();
                                                            } else {
                                                                setActiveTab('pesan');
                                                                if (hasSubmittedForm) {
                                                                    handleSendMessage(item.value);
                                                                }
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

                                {/* Tombol Bantuan di Beranda -> Membuka Daftar Artikel Bantuan */}
                                <div className="rounded-2xl border border-neutral-200/80 bg-white p-2.5 shadow-2xs">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedHelpArticleId(null);
                                            setActiveTab('bantuan');
                                        }}
                                        className="w-full flex items-center gap-2.5 rounded-xl bg-slate-50/90 hover:bg-slate-100 px-3.5 py-2.5 text-left text-xs text-neutral-500 transition-colors cursor-pointer"
                                    >
                                        <Search className="size-4 text-neutral-500 shrink-0" />
                                        <span>Cari bantuan</span>
                                    </button>
                                </div>
                            </div>
                            )
                        )}

                        {/* TAB 2: PESAN (MESSAGES) */}
                        {activeTab === 'pesan' && (
                            <>
                                {/* IF HAS NOT SUBMITTED PRE-CHAT FORM: SHOW FORM VIEW */}
                                {!hasSubmittedForm && messages.length === 0 ? (
                                    <div className="space-y-4">
                                        {/* Welcome & Promotional Card (Tanpa Header Judul Ganda) */}
                                        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs text-xs leading-relaxed text-neutral-800">
                                            <ChatMarkdown content={defaultWelcomeMessage} />
                                        </div>

                                        {/* Pre-Chat Formulir Card */}
                                        <form
                                            onSubmit={handleStartChatFromForm}
                                            className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs space-y-3.5"
                                        >
                                            <p className="text-xs font-semibold text-neutral-700">
                                                Harap di isi dengan username yang benar !!!
                                            </p>

                                            <div className="space-y-1.5">
                                                <label className="text-[11px] font-bold text-neutral-700">
                                                    USER ID : <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    value={userId}
                                                    onChange={(e) => setUserId(e.target.value)}
                                                    placeholder="Masukkan User ID / Username..."
                                                    required
                                                    className="h-10 text-xs rounded-xl bg-slate-50 border-neutral-200 text-neutral-900 font-medium placeholder:text-neutral-400 focus:bg-white"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-[11px] font-bold text-neutral-700">
                                                    Pilih Pertanyaan yang bisa kami bantu bosku ?{' '}
                                                    <span className="text-destructive">*</span>
                                                </label>
                                                <select
                                                    value={questionTopic}
                                                    onChange={(e) => setQuestionTopic(e.target.value)}
                                                    required
                                                    className="w-full h-10 px-3 text-xs rounded-xl bg-slate-50 border border-neutral-200 text-neutral-900 font-medium focus:outline-none focus:ring-1 focus:ring-amber-400 focus:bg-white cursor-pointer"
                                                >
                                                    <option value="">Pilih...</option>
                                                    {chatTemplates
                                                        .filter((t) => t.show_in_select !== false)
                                                        .map((t) => (
                                                            <option key={t.id || t.topic} value={t.topic}>
                                                                {t.topic}
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>

                                            <button
                                                type="submit"
                                                className="w-full mt-2 flex items-center justify-center rounded-xl font-bold py-2.5 text-xs shadow-xs transition-transform active:scale-[0.99] cursor-pointer"
                                                style={{ backgroundColor: headerColor, color: headerTextColor }}
                                            >
                                                Mulai chat
                                            </button>
                                        </form>
                                    </div>
                                ) : (
                                    /* IF ACTIVE CHAT: SHOW CHAT STREAM */
                                    <div className="space-y-4">
                                        {/* Welcome Announcement Card (Tanpa Header Judul Ganda) */}
                                        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs text-xs leading-relaxed text-neutral-800">
                                            <ChatMarkdown content={defaultWelcomeMessage} />
                                        </div>

                                        {/* Formulir Card Ringkasan */}
                                        {userId && (
                                            <div className="rounded-2xl border border-amber-300 bg-white shadow-2xs overflow-hidden">
                                                <div
                                                    className="px-3.5 py-1.5 flex items-center gap-1.5 text-xs font-bold"
                                                    style={{ backgroundColor: headerColor, color: headerTextColor }}
                                                >
                                                    <FileText className="size-3.5" />
                                                    <span>Formulir</span>
                                                </div>
                                                <div className="p-3 text-[11px] space-y-1 text-neutral-700 bg-amber-50/20">
                                                    <p>
                                                        <span className="font-semibold text-neutral-900">USER ID : </span>
                                                        {userId}
                                                    </p>
                                                    <p>
                                                        <span className="font-semibold text-neutral-900">
                                                            Pilih Pertanyaan yang bisa kami bantu bosku ? :{' '}
                                                        </span>
                                                        {questionTopic || 'Lainnya'}
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Render Messages */}
                                        {messages
                                            .filter(
                                                (msg) =>
                                                    !(
                                                        msg.role === 'user' &&
                                                        (msg.content.startsWith('Halo CS, User ID saya:') ||
                                                            msg.content.startsWith('Formulir Bantuan:'))
                                                    )
                                            )
                                            .map((msg, idx, visibleMessages) => {
                                                if (msg.role === 'system') {
                                                    const isTakeover = msg.content.includes('diambil alih');
                                                    return (
                                                        <div key={msg.id} className="flex justify-center my-3">
                                                            <span
                                                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold border shadow-2xs text-center max-w-sm ${isTakeover
                                                                    ? 'bg-amber-100 border-amber-300 text-amber-900'
                                                                    : 'bg-slate-100 border-slate-200 text-slate-700'
                                                                    }`}
                                                            >
                                                                {isTakeover ? (
                                                                    <UserCheck className="size-3.5 text-amber-700 shrink-0" />
                                                                ) : (
                                                                    <Bot className="size-3.5 text-slate-600 shrink-0" />
                                                                )}
                                                                <span>{msg.content}</span>
                                                            </span>
                                                        </div>
                                                    );
                                                }

                                                const isUser = msg.role === 'user';
                                                const firstNonIndex = visibleMessages.findIndex((m) => m.role !== 'user' && m.role !== 'system');
                                                const firstAdminIndex = visibleMessages.findIndex((m) => m.role === 'admin');
                                                const isFirstGreeting = !isUser && (idx === firstNonIndex || (msg.role === 'admin' && idx === firstAdminIndex));
                                                const formMatch =
                                                    !isUser &&
                                                    msg.content.match(/\[FORM:(deposit_status|withdraw_status)\]/i);
                                                const formType = formMatch ? formMatch[1].toLowerCase() : null;
                                                const cleanContent = formMatch
                                                    ? msg.content
                                                        .replace(/\[FORM:(deposit_status|withdraw_status)\]\s*/gi, '')
                                                        .trim()
                                                    : msg.content;

                                                return (
                                                    <div
                                                        key={msg.id}
                                                        className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'
                                                            }`}
                                                    >
                                                        {/* Avatar Icon */}
                                                        {isUser ? (
                                                            <InitialAvatar
                                                                name={userId || 'User'}
                                                                seed={userId || sessionUuid || 'user'}
                                                                fallback="U"
                                                                className="size-7 text-xs"
                                                                title={userId || 'Anda'}
                                                            />
                                                        ) : (
                                                            <div className="relative size-8 shrink-0 rounded-full overflow-hidden border border-neutral-200 shadow-2xs bg-amber-100 flex items-center justify-center">
                                                                <img
                                                                    src={csAvatarUrl}
                                                                    alt={csAgentName}
                                                                    className="size-full object-cover"
                                                                    onError={(e) => {
                                                                        (e.target as any).src = '/images/avatars/cs-1.png';
                                                                    }}
                                                                />
                                                            </div>
                                                        )}

                                                        {/* Chat Bubble & In-Chat Form */}
                                                        <div
                                                            className={`flex flex-col space-y-1.5 max-w-[85%] ${isUser ? 'items-end' : 'items-start'
                                                                }`}
                                                        >
                                                            <span className="text-[11px] font-bold text-neutral-600 px-1">
                                                                {isUser ? 'Anda' : csAgentName}
                                                            </span>

                                                            {formType && (
                                                                <InChatForm
                                                                    type={formType}
                                                                    headerColor={headerColor}
                                                                    headerTextColor={headerTextColor}
                                                                    defaultUsername={userId}
                                                                    onSubmit={(summaryText) => handleSendMessage(summaryText)}
                                                                />
                                                            )}

                                                            {/* Media Attachment (Image or Video) */}
                                                            {msg.media_url && (
                                                                <div className="relative overflow-hidden rounded-2xl max-w-full shadow-2xs group">
                                                                    {msg.media_type === 'video' ? (
                                                                        <video
                                                                            src={msg.media_url}
                                                                            controls={msg.status !== 'sending'}
                                                                            playsInline
                                                                            className="max-h-60 max-w-full rounded-2xl bg-black"
                                                                        />
                                                                    ) : (
                                                                        <img
                                                                            src={msg.media_url}
                                                                            alt="Lampiran"
                                                                            onClick={() => msg.status !== 'sending' && setLightboxMedia({ url: msg.media_url!, type: 'image' })}
                                                                            className="max-h-60 max-w-full rounded-2xl object-contain cursor-pointer hover:opacity-95 transition-opacity bg-black/5"
                                                                        />
                                                                    )}

                                                                    {/* Uploading Overlay */}
                                                                    {msg.status === 'sending' && (
                                                                        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-1.5 p-3 animate-in fade-in duration-200">
                                                                            <Loader2 className="size-6 animate-spin text-amber-400" />
                                                                            <span className="text-xs font-semibold text-white tracking-wide">
                                                                                Mengunggah {msg.media_type === 'video' ? 'video' : 'foto'}...
                                                                            </span>
                                                                        </div>
                                                                    )}

                                                                    {/* Failed Overlay */}
                                                                    {msg.status === 'failed' && (
                                                                        <div className="absolute inset-0 bg-rose-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-1 p-2 text-center animate-in fade-in duration-200">
                                                                            <AlertCircle className="size-6 text-rose-400 mb-0.5" />
                                                                            <span className="text-xs font-bold text-rose-200">Gagal Terkirim</span>
                                                                            <span className="text-[10px] text-rose-300 max-w-[200px] leading-tight">
                                                                                {msg.error || 'Ukuran melebihi batas atau kendala jaringan'}
                                                                            </span>
                                                                        </div>
                                                                    )}

                                                                    {/* Sent Badge on Media */}
                                                                    {(msg.status === 'sent' || (!msg.status && isUser)) && (
                                                                        <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs shadow-xs">
                                                                            <CheckCheck className="size-3 text-emerald-400" />
                                                                            <span>Terkirim</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {(!formType || cleanContent) && cleanContent !== '[Gambar]' && cleanContent !== '[Video]' && (
                                                                <div
                                                                    className={`rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs leading-relaxed ${isUser
                                                                        ? 'rounded-tr-xs bg-neutral-900 text-white'
                                                                        : 'rounded-tl-xs bg-white border border-neutral-200/90 text-neutral-900'
                                                                        }`}
                                                                >
                                                                    {isUser ? (
                                                                        <div className="text-white [&_*]:text-white">
                                                                            <ChatMarkdown content={msg.content} />
                                                                        </div>
                                                                    ) : (
                                                                        <ChatMarkdown content={cleanContent} />
                                                                    )}
                                                                </div>
                                                            )}

                                                            {/* Tombol Cepat (Pill Buttons) di awal chat */}
                                                            {isFirstGreeting && chatButtons.length > 0 && (
                                                                <div className="flex flex-wrap gap-2 pt-1 w-full">
                                                                    {chatButtons.map((btn, bIdx) => {
                                                                        if (btn.type === 'link') {
                                                                            return (
                                                                                <a
                                                                                    key={bIdx}
                                                                                    href={btn.value || '#'}
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className="rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 px-3.5 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95"
                                                                                >
                                                                                    <span>{btn.title}</span>
                                                                                </a>
                                                                            );
                                                                        }
                                                                        return (
                                                                            <button
                                                                                key={bIdx}
                                                                                type="button"
                                                                                onClick={() => handleSendMessage(btn.value || btn.title)}
                                                                                className="rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 px-3.5 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95"
                                                                            >
                                                                                <span>{btn.title}</span>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}

                                                            {/* Status & Timestamp */}
                                                            <div className={`flex items-center gap-1.5 text-[10px] px-1 ${isUser ? 'justify-end text-neutral-500' : 'text-neutral-500'}`}>
                                                                {msg.created_at && <span>{formatWibDateTime(msg.created_at)}</span>}
                                                                {isUser && (
                                                                    msg.status === 'sending' ? (
                                                                        <span className="flex items-center gap-0.5 text-amber-500 font-medium">
                                                                            <Clock className="size-2.5 animate-spin" />
                                                                            <span>Mengirim...</span>
                                                                        </span>
                                                                    ) : msg.status === 'failed' ? (
                                                                        <span className="flex items-center gap-0.5 text-rose-500 font-bold">
                                                                            <AlertCircle className="size-2.5" />
                                                                            <span>Gagal</span>
                                                                        </span>
                                                                    ) : (
                                                                        <CheckCheck className="size-3 text-emerald-500" />
                                                                    )
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}

                                        {/* Loading / Typing indicator */}
                                        {isLoading && (
                                            <div className="flex items-start gap-2.5">
                                                <div
                                                    className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-2xs"
                                                    style={{ backgroundColor: headerColor, color: headerTextColor }}
                                                >
                                                    <Bot className="size-4" />
                                                </div>
                                                <div className="rounded-2xl rounded-tl-xs bg-white border border-neutral-200/90 px-4 py-3 shadow-2xs">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="size-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:-0.3s]" />
                                                        <span className="size-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:-0.15s]" />
                                                        <span className="size-1.5 animate-bounce rounded-full bg-amber-500" />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div ref={messagesEndRef} />
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* ============================================================== */}
                {/* BOTTOM CHAT INPUT BAR (TANPA TOMBOL +) */}
                {/* ============================================================== */}
                {!isSessionExpired && activeTab === 'pesan' && (hasSubmittedForm || messages.length > 0) && (
                    isWaitingAdmin ? (
                        <div className="border-t border-neutral-200 bg-amber-50/60 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-3 shrink-0">
                            <div className="flex items-center gap-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3 text-amber-950 shadow-2xs">
                                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700">
                                    <Clock className="size-4 animate-spin-slow" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-amber-950">Menunggu Respon Admin CS</p>
                                    <p className="text-[11px] text-amber-800 leading-snug">
                                        Percakapan Anda telah dialihkan ke Customer Service. Mohon menunggu sebentar ya Bosku 🙏
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="border-t border-neutral-200 bg-white p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-3 shrink-0">
                            {/* Attachment Preview Chip */}
                            {selectedFile && (
                                <div className="flex items-center gap-2 mb-2 p-1.5 px-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs w-fit max-w-full">
                                    {filePreviewUrl && selectedFile.type.startsWith('image/') ? (
                                        <img
                                            src={filePreviewUrl}
                                            alt="Preview"
                                            className="size-8 rounded-lg object-cover"
                                        />
                                    ) : (
                                        <Film className="size-5 text-neutral-500 shrink-0" />
                                    )}
                                    <span className="truncate max-w-[180px] font-medium text-[11px] text-neutral-700 dark:text-neutral-200">
                                        {selectedFile.name}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedFile(null);
                                            if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
                                            setFilePreviewUrl(null);
                                        }}
                                        className="p-1 rounded-full hover:bg-black/10 text-neutral-500 hover:text-neutral-800 cursor-pointer"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                </div>
                            )}

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSendMessage();
                                }}
                                className="flex items-center gap-2"
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime,video/ogg"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            if (file.size > 25 * 1024 * 1024) {
                                                setErrorMessage('Ukuran file maksimal 25 MB. Silakan pilih file yang lebih kecil.');
                                                e.target.value = '';
                                                return;
                                            }
                                            setSelectedFile(file);
                                            setFilePreviewUrl(URL.createObjectURL(file));
                                            setErrorMessage(null);
                                            setTimeout(() => textareaRef.current?.focus(), 50);
                                        }
                                        e.target.value = '';
                                    }}
                                />

                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={!application.is_active || isLoading}
                                    className="flex size-9 items-center justify-center rounded-full text-neutral-500 hover:text-neutral-800 hover:bg-black/5 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                                    title="Kirim Foto atau Video"
                                >
                                    <Paperclip className="size-4" />
                                </button>

                                <input
                                    ref={textareaRef}
                                    value={input}
                                    disabled={!application.is_active}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleSendMessage();
                                        }
                                    }}
                                    placeholder={
                                        !application.is_active
                                            ? 'Chatbot sedang offline...'
                                            : selectedFile
                                                ? 'Tambah keterangan (opsional)... (Tekan Enter untuk kirim)'
                                                : 'Tulis pesan...'
                                    }
                                    className="flex-1 h-9 px-3.5 text-xs rounded-full bg-slate-100 border-none text-neutral-900 focus:outline-none focus:ring-1 focus:ring-amber-400 placeholder:text-neutral-400"
                                />

                                <button
                                    type="submit"
                                    disabled={(!input.trim() && !selectedFile) || isLoading || !application.is_active}
                                    className="flex size-9 items-center justify-center rounded-full font-bold disabled:opacity-40 transition-colors cursor-pointer shrink-0 shadow-2xs"
                                    style={{ backgroundColor: headerColor, color: headerTextColor }}
                                    title="Kirim pesan (Enter)"
                                >
                                    {isLoading ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <Send className="size-3.5" />
                                    )}
                                </button>
                            </form>
                        </div>
                    )
                )}

                {/* ============================================================== */}
                {/* BOTTOM FOOTER SECTION */}
                {/* ============================================================== */}
                {isSessionExpired ? (
                    /* JIKA SESI KEDALUWARSA: TAMPILKAN TOMBOL MULAI CHAT BARU DI PALING BAWAH */
                    <div
                        className={`px-3 pt-3 pb-[calc(1.35rem+env(safe-area-inset-bottom))] md:p-4 shrink-0 border-t ${
                            isModernTheme && activeTab === 'beranda'
                                ? 'border-white/10 bg-[#10121a]'
                                : 'border-neutral-200 bg-white'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={handleStartNewChat}
                            className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-3.5 text-xs sm:text-sm shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
                            style={{ backgroundColor: headerColor, color: headerTextColor }}
                        >
                            <RotateCcw className="size-4" />
                            <span>Mulai Chat Baru</span>
                        </button>
                    </div>
                ) : isFirstTimeLanding ? (
                    /* JIKA PERTAMA KALI (BERANDA AWAL): TOMBOL MULAI CHAT / KIRIM PESAN */
                    <div
                        className={`px-3 pt-3 pb-[calc(1.35rem+env(safe-area-inset-bottom))] md:p-4 shrink-0 border-t ${
                            isModernTheme
                                ? 'border-white/10 bg-[#10121a]'
                                : 'border-neutral-200 bg-white'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                if (isSessionExpired) {
                                    handleStartNewChat();
                                } else {
                                    setActiveTab('pesan');
                                }
                            }}
                            className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-3.5 text-xs sm:text-sm shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
                            style={{ backgroundColor: headerColor, color: headerTextColor }}
                        >
                            <span>{isModernTheme ? 'Mulai Obrolan' : 'Kirim Pesan'}</span>
                            <ArrowRight className="size-4" />
                        </button>
                    </div>
                ) : (
                    /* JIKA SUDAH MULAI CHAT: MUNCULKAN 3 TAB (Beranda, Pesan, Bantuan) */
                    <div
                        className={`border-t px-6 pt-2.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] md:py-2.5 shrink-0 flex flex-col items-center gap-1.5 select-none ${
                            isModernTheme && activeTab === 'beranda'
                                ? 'border-white/10 bg-[#141722]'
                                : 'border-neutral-200 bg-white'
                        }`}
                    >
                        <div className="w-full flex items-center justify-around">
                            <button
                                type="button"
                                onClick={() => setActiveTab('beranda')}
                                className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${activeTab === 'beranda'
                                    ? 'text-amber-600 font-bold'
                                    : 'text-neutral-400 hover:text-neutral-600'
                                    }`}
                            >
                                <HomeIcon className="size-4.5" />
                                <span>Beranda</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('pesan')}
                                className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer relative ${activeTab === 'pesan'
                                    ? 'text-amber-600 font-bold'
                                    : 'text-neutral-400 hover:text-neutral-600'
                                    }`}
                            >
                                <MessageSquare className="size-4.5" />
                                <span>Pesan</span>
                                {activeTab === 'pesan' && (
                                    <span className="absolute -top-1 right-2 size-2 rounded-full bg-amber-500 animate-pulse" />
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('bantuan')}
                                className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${activeTab === 'bantuan'
                                    ? 'text-amber-600 font-bold'
                                    : 'text-neutral-400 hover:text-neutral-600'
                                    }`}
                            >
                                <HelpCircle className="size-4.5" />
                                <span>Bantuan</span>
                            </button>
                        </div>

                        <div className="text-[10px] text-neutral-400 font-medium">
                            Powered by <span className="font-bold text-neutral-600">AutoChat</span>
                        </div>
                    </div>
                )}
            </div>

            {/* MODAL KONFIRMASI TUTUP PERCAKAPAN */}
            {showCloseConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4 border border-neutral-100">
                        <div className="flex items-center gap-3">
                            <div
                                className="flex size-10 items-center justify-center rounded-full shrink-0 transition-colors"
                                style={{ backgroundColor: `${headerColor}25`, color: headerColor }}
                            >
                                <RotateCcw className="size-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-neutral-900">Tutup Percakapan?</h3>
                                <p className="text-xs text-neutral-500 mt-0.5">
                                    Sesi chat saat ini akan diakhiri. Anda harus memulai chat baru jika ingin bertanya lagi.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                            <button
                                type="button"
                                onClick={() => setShowCloseConfirm(false)}
                                className="px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmClose}
                                className="px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs hover:opacity-90 active:scale-95"
                                style={{ backgroundColor: headerColor, color: headerTextColor }}
                            >
                                Ya, Tutup Chat
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* LIGHTBOX MEDIA PREVIEW (IMAGE & VIDEO) */}
            {lightboxMedia && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm animate-in fade-in duration-150"
                    onClick={() => setLightboxMedia(null)}
                >
                    <button
                        type="button"
                        onClick={() => setLightboxMedia(null)}
                        className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 cursor-pointer transition-colors"
                        title="Tutup Preview"
                    >
                        <X className="size-6" />
                    </button>
                    <div
                        className="relative max-w-4xl max-h-[90vh] overflow-hidden flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {lightboxMedia.type === 'video' ? (
                            <video
                                src={lightboxMedia.url}
                                controls
                                autoPlay
                                className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl"
                            />
                        ) : (
                            <img
                                src={lightboxMedia.url}
                                alt="Pratinjau Foto"
                                className="max-h-[85vh] max-w-full object-contain rounded-2xl shadow-2xl"
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
