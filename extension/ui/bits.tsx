import type { ReactNode } from 'react';
import type { SpellId } from '../lib/types';

export function Segments({ total, filled, color, empty = '#2A2238', height = 7, max = 16 }: { total: number; filled: number; color: string; empty?: string; height?: number; max?: number }) {
  // Many tabs: scale down to `max` segments so the bar stays readable.
  const n = Math.max(1, Math.min(total, max));
  const on = total ? Math.round((filled / total) * n) : 0;
  return (
    <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, height }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ background: i < on ? color : empty }} />
      ))}
    </div>
  );
}

export function Pixel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`font-pixel ${className}`}>{children}</span>;
}

export function BigButton({ children, onClick, tone = 'gold', disabled }: { children: ReactNode; onClick?: () => void; tone?: 'gold' | 'red'; disabled?: boolean }) {
  const style = tone === 'gold' ? 'bg-gold text-crypt shadow-[0_5px_0_#a8761a]' : 'bg-focus text-white shadow-[0_4px_0_#7a1d30]';
  return (
    <button disabled={disabled} onClick={onClick} className={`${style} font-pixel text-[11px] px-4 py-4 active:translate-y-[3px] active:shadow-none disabled:opacity-40 cursor-pointer`}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, selected, className = '' }: { children: ReactNode; onClick?: () => void; selected?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`border-2 px-2 py-2.5 text-sm cursor-pointer ${selected ? 'bg-stone border-gold text-parchment' : 'bg-transparent border-edge text-mist hover:text-parchment'} ${className}`}
    >
      {children}
    </button>
  );
}

export function SpellIcon({ spell, size = 22 }: { spell: SpellId; size?: number }) {
  switch (spell) {
    case 'silence':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="#7FF2FF" />
          <path d="M15 9l6 6M21 9l-6 6" stroke="#7FF2FF" strokeWidth="2" strokeLinecap="square" />
        </svg>
      );
    case 'hibernate':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3z" fill="#c3b2f0" />
        </svg>
      );
    case 'portal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="#9be05a" strokeWidth="2" fill="none" />
          <circle cx="12" cy="12" r="4" fill="#9be05a" />
        </svg>
      );
    case 'archive':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h18v5H3z" fill="#F5C451" />
          <path d="M5 9v11h14V9" stroke="#F5C451" strokeWidth="2" fill="none" />
          <path d="M10 13h4" stroke="#F5C451" strokeWidth="2" />
        </svg>
      );
  }
}
