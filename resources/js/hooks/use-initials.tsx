import { useCallback } from 'react';
import { getAvatarInitial } from '@/lib/avatar-color';

export type GetInitialsFn = (fullName: string) => string;

export function useInitials(): GetInitialsFn {
    return useCallback((fullName: string): string => {
        return getAvatarInitial(fullName, '');
    }, []);
}
