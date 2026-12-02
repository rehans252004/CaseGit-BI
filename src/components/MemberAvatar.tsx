import { useState } from 'react';
import type { TeamMember } from '../types/spreadsheet';

interface MemberAvatarProps {
  member?: Pick<TeamMember, 'name' | 'initials' | 'avatarUrl' | 'accentColor'>;
  size?: 'xs' | 'sm' | 'md';
}

export function MemberAvatar({ member, size = 'sm' }: MemberAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'md'
        ? 'w-9 h-9 text-xs'
        : 'w-6 h-6 text-[11px]';

  if (!member) {
    return (
      <span
        className={`${dims} rounded-full bg-slate-200 text-slate-600 font-semibold inline-flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        ?
      </span>
    );
  }

  if (member.avatarUrl && !imgError) {
    return (
      <img
        src={member.avatarUrl}
        alt={member.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100`}
      />
    );
  }

  return (
    <span
      className={`${dims} rounded-full font-semibold text-white inline-flex items-center justify-center shrink-0 tracking-tight`}
      style={{ backgroundColor: member.accentColor || '#4F46E5' }}
      aria-label={member.name}
    >
      {member.initials}
    </span>
  );
}
