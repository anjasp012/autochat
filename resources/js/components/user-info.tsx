import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { getAvatarStyle } from '@/lib/avatar-color';
import type { User } from '@/types';

export function UserInfo({
    user,
    showEmail = false,
}: {
    user: User;
    showEmail?: boolean;
}) {
    const getInitials = useInitials();
    const fallbackStyle = getAvatarStyle(user.email || user.name);

    return (
        <>
            <Avatar className="h-8 w-8 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback
                    style={fallbackStyle}
                    className="rounded-full font-bold text-white"
                >
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                {showEmail && (
                    <span className="truncate text-xs text-muted-foreground">
                        {user.email}
                    </span>
                )}
            </div>
        </>
    );
}
