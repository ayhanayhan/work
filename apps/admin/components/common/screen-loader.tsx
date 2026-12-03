'use client';

import { useAdminBrandIcon } from '@/components/common/admin-brand-icon';

export function ScreenLoader() {
  const icon = useAdminBrandIcon();
  return (
    <div className="flex flex-col items-center gap-2 justify-center fixed inset-0 z-50 transition-opacity duration-700 ease-in-out bg-background">
      <div className="h-[36px] w-[36px]">
        {icon && <img className="h-[36px] w-[36px] object-contain max-w-none" src={icon} alt="Ticarti" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />}
      </div>
      <div className="text-muted-foreground font-medium text-sm">Yükleniyor...</div>
    </div>
  );
}
