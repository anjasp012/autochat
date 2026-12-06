export interface HelpArticleItem {
    id: number;
    application_id?: number;
    title: string;
    category?: string | null;
    content: string;
    sort_order?: number;
    is_published?: boolean;
    created_at?: string;
    updated_at?: string | null;
}
