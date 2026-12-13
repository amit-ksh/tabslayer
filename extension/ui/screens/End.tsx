import { useState } from 'react';
import { useGame } from '../store';
import { Sprite } from '../Sprite';
import { BigButton, GhostButton, Pixel } from '../bits';
import * as engine from '../../lib/engine';

export function End() {
  const { battle, reward, chronicle, profile, toCamp, undoBanish, names, toast } = useGame();
  const [copied, setCopied] = useState(false);
  if (!battle || !reward) return null;
  const s = battle.stats;
  const win = battle.outcome === 'victory';
  const boss = battle.packs.find((p) => p.boss);
  const bossDown = boss && battle.defeatedPacks.includes(boss.id);
  const before = profile.xp - reward.xp;
  const lvBefore = engine.levelOf(before);
  const lvNow = engine.levelOf(profile.xp);
  const heading = win ? 'VICTORY' : battle.outcome === 'defeat' ? 'DEFEAT' : 'RETREAT';
  const line = win
    ? bossDown
      ? `${names[boss!.id] ?? boss!.fallbackName} falls. The window goes quiet.`
      : 'The window goes quiet.'
    : battle.outcome === 'defeat'
      ? 'Your Focus broke, but every change you made stays.'
      : 'You step back. Every change you made stays.';
  const stats = [
    { n: s.archived, label: 'archived', color: '#F5C451' },
    { n: s.grouped, label: 'grouped', color: '#9be05a' },
    { n: s.asleep, label: 'asleep', color: '#c3b2f0' },
    { n: s.silenced, label: 'silenced', color: '#7FF2FF' },
  ];
  const oldPct = Math.round((lvBefore.into / lvBefore.need) * 100);
  const newPct = lvNow.level > lvBefore.level ? 100 - oldPct : Math.round((lvNow.into / lvNow.need) * 100) - oldPct;

  return (
    <main className="min-h-screen px-[18px] pt-6 pb-[18px] flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2">
        <p className={`m-0 font-pixel text-[26px] ${win ? 'text-gold blink' : 'text-mist'} [text-shadow:3px_3px_0_#7a1d30]`}>{heading}</p>
        <p className="m-0 text-base text-center">{line}</p>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {stats.map((x) => (
          <div key={x.label} className="bg-crypt border-2 border-edge py-2.5 px-1 flex flex-col items-center gap-1">
            <span className="font-pixel text-base" style={{ color: x.color }}>
              {x.n}
            </span>
            <span className="text-xs text-mist">{x.label}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-[13px]">
          <span>{lvNow.level > lvBefore.level ? `Level ${lvBefore.level} → ${lvNow.level}` : `Level ${lvNow.level}`}</span>
          <span className="text-gold">+{reward.xp} XP</span>
        </div>
        <div className="h-2.5 bg-stone flex">
          <div style={{ width: `${oldPct}%` }} className="bg-[#a8761a]" />
          <div style={{ width: `${Math.max(0, newPct)}%` }} className="bg-gold" />
        </div>
      </div>

      {(reward.relics.length > 0 || s.archived > 0) && (
        <div className="flex flex-col gap-2">
          <Pixel className="text-[9px] text-mist">LOOT</Pixel>
          {reward.relics.map((id) => (
            <div key={id} className="bg-[#2a0f18] border-2 border-[#ff6b81] p-2.5 flex gap-3 items-center">
              <div className="w-11 h-11 bg-[#3a1420] flex items-center justify-center flex-none">
                <Sprite kind={id === 'hydra_fang' ? 'hydra' : 'siren'} px={2} />
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[15px] font-bold">
                  {engine.RELICS[id]?.name} <span className="font-pixel text-[8px] text-[#ff6b81]">NEW RELIC</span>
                </span>
                <span className="text-[13px] text-[#d9c4c8]">{engine.RELICS[id]?.text}</span>
              </div>
            </div>
          ))}
          {s.archived > 0 && (
            <div className="bg-crypt border-2 border-edge p-2.5 flex gap-3 items-center">
              <div className="w-11 h-11 bg-stone flex items-center justify-center flex-none">
                <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 3h14v18l-7-5-7 5z" fill="#F5C451" />
                </svg>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[15px] font-bold">Archive Tome</span>
                <span className="text-[13px] text-mist">
                  {battle.practice ? 'Practice: nothing was really closed.' : `${s.archived} tabs in Bookmarks › TABSLAYER Archive › ${battle.lastArchive?.folderTitle ?? `Battle ${battle.battleNo}`}`}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 min-h-[110px] bg-[#120e1c] border-2 border-stone p-3 flex flex-col gap-2">
        <Pixel className="text-[9px] text-mist">CHRONICLE</Pixel>
        <p className="m-0 text-sm leading-normal">{chronicle ?? 'The scribe is writing...'}</p>
      </div>

      {toast && <p className="m-0 text-[13px] text-glow text-center">{toast}</p>}
      <div className="flex flex-col gap-2">
        <BigButton onClick={toCamp}>RETURN TO CAMP</BigButton>
        <div className="grid grid-cols-2 gap-2">
          <GhostButton onClick={undoBanish} className="text-parchment">
            {battle.lastArchive ? 'Undo last banish' : 'Nothing to undo'}
          </GhostButton>
          <GhostButton
            className="text-parchment"
            onClick={async () => {
              await navigator.clipboard.writeText(chronicle ?? '');
              setCopied(true);
            }}
          >
            {copied ? 'Copied' : 'Copy chronicle'}
          </GhostButton>
        </div>
      </div>
    </main>
  );
}
