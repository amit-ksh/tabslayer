import { useState } from 'react';
import { useGame } from '../store';
import { Sprite } from '../Sprite';
import { BigButton, GhostButton, Pixel } from '../bits';
import * as engine from '../../lib/engine';
import type { Privacy } from '../../lib/types';

export function Onboarding() {
  const finish = useGame((s) => s.finishOnboarding);
  const [privacy, setPrivacy] = useState<Privacy>('titles');
  const rules = [
    'Your open tabs become monsters. Duplicates, noisy tabs and forgotten ones fight hardest.',
    'Spells change real tabs: mute, sleep, group, or archive and close.',
    'Nothing closes without your OK. Closed tabs are saved as bookmarks and can be reopened.',
  ];
  const options: { id: Privacy; title: string; text: string }[] = [
    { id: 'titles', title: 'Site names and cleaned titles', text: 'Best monster names. No links, paths or search terms.' },
    { id: 'domains', title: 'Site names only', text: 'More private, less personal lore.' },
  ];
  return (
    <main className="min-h-screen p-5 pt-6 flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3">
        <Sprite kind="mimic" px={4} />
        <h1 className="m-0 font-pixel text-[15px] text-gold text-center leading-relaxed">WELCOME, SLAYER</h1>
      </div>
      <ol className="m-0 p-0 list-none flex flex-col gap-3.5">
        {rules.map((r, i) => (
          <li key={i} className="flex gap-3 items-start">
            <span className="font-pixel text-[11px] text-crypt bg-gold w-[26px] h-[26px] flex items-center justify-center flex-none">{i + 1}</span>
            <span className="text-[15px] leading-snug">{r}</span>
          </li>
        ))}
      </ol>
      <fieldset className="m-0 border-2 border-edge bg-crypt px-3.5 pt-3 pb-3.5 flex flex-col gap-2.5">
        <legend className="font-pixel text-[9px] text-mist px-1.5">WHAT THE AI SEES</legend>
        {options.map((o) => (
          <label key={o.id} className="flex gap-2.5 items-start cursor-pointer">
            <input type="radio" name="privacy" checked={privacy === o.id} onChange={() => setPrivacy(o.id)} className="accent-gold w-[18px] h-[18px] mt-0.5" />
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-bold">{o.title}</span>
              <span className="text-[13px] text-mist">{o.text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="m-0 text-[13px] text-mist leading-normal">
        Chrome asked to let TABSLAYER read your tabs and change bookmarks. That is how it finds monsters and saves what you close.
      </p>
      <div className="mt-auto flex flex-col gap-2.5">
        <BigButton onClick={() => finish(privacy, true)}>PRACTICE BATTLE</BigButton>
        <GhostButton onClick={() => finish(privacy, false)} className="text-[15px] text-parchment">
          Skip to my real tabs
        </GhostButton>
        <p className="m-0 text-xs text-mist text-center">Practice uses pretend tabs, so your own stay untouched.</p>
      </div>
    </main>
  );
}

export function Title() {
  const { scout, profile, enter, setPref, toast } = useGame();
  const lv = engine.levelOf(profile.xp);
  const otherScope = profile.scope === 'window' ? 'all' : 'window';
  const facts = scout
    ? [scout.duplicates && `${scout.duplicates} duplicate${scout.duplicates === 1 ? '' : 's'}`, scout.audible && `${scout.audible} playing audio`, scout.stale && `${scout.stale} untouched for 2+ days`].filter(Boolean).join(' · ')
    : '';
  const relic = profile.relics[profile.relics.length - 1];
  return (
    <main className="min-h-screen p-5 pt-7 flex flex-col gap-5">
      <div className="flex flex-col items-center gap-2.5 pt-2">
        <h1 className="m-0 font-pixel text-[28px] text-gold [text-shadow:3px_3px_0_#7a1d30]">TABSLAYER</h1>
        <p className="m-0 text-[15px] text-mist">The browser tab RPG</p>
      </div>

      <div className="bg-[#120e1c] border-2 border-stone px-3 pt-4 pb-3.5 flex flex-col items-center gap-3.5">
        <div className="flex items-end gap-1.5">
          {(['wisp', 'goblin', 'hydra', 'siren', 'wraith'] as const).map((k, i) => (
            <div key={k} className="bob" style={{ animationDelay: `${i * 0.2}s`, opacity: i === 2 ? 1 : i % 4 === 0 ? 0.55 : 0.75 }}>
              <Sprite kind={k} px={k === 'hydra' ? 4 : 3} />
            </div>
          ))}
        </div>
        <p className="m-0 text-[22px] font-bold text-center">{scout ? `${scout.total} souls stir ${profile.scope === 'window' ? 'in this window' : 'across your windows'}` : 'Listening to the tabs...'}</p>
        {facts && <p className="m-0 text-sm text-mist text-center">{facts}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Pixel className="text-[9px] text-mist">BATTLEFIELD</Pixel>
        <div className="grid grid-cols-2 gap-1.5">
          {(['window', 'all'] as const).map((s) => (
            <GhostButton key={s} selected={profile.scope === s} onClick={() => setPref({ scope: s })}>
              {s === 'window' ? 'This window' : 'All windows'}
              {scout ? ` · ${s === profile.scope ? scout.total : scout.otherScopeTotal}` : ''}
            </GhostButton>
          ))}
        </div>
        <Pixel className="text-[9px] text-mist mt-1.5">DIFFICULTY</Pixel>
        <div className="grid grid-cols-3 gap-1.5">
          {(['apprentice', 'adventurer', 'nightmare'] as const).map((d) => (
            <GhostButton key={d} selected={profile.difficulty === d} onClick={() => setPref({ difficulty: d })}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </GhostButton>
          ))}
        </div>
      </div>

      <div className="bg-crypt border-2 border-edge p-3 flex gap-3 items-center">
        <div className="w-11 h-11 bg-stone border-2 border-gold flex items-center justify-center font-pixel text-xs text-gold flex-none">{lv.level}</div>
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div className="flex justify-between gap-2">
            <span className="text-[15px] font-bold">{engine.titleFor(lv.level)}</span>
            <span className="text-xs text-mist whitespace-nowrap">
              {lv.into} / {lv.need} XP
            </span>
          </div>
          <div className="h-2 bg-stone">
            <div className="h-2 bg-gold" style={{ width: `${Math.round((lv.into / lv.need) * 100)}%` }} />
          </div>
          <span className="text-xs text-mist">{relic && engine.RELICS[relic] ? `Relic: ${engine.RELICS[relic].name} · ${engine.RELICS[relic].text}` : 'No relics yet. Bosses drop them.'}</span>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-3">
        {toast && <p className="m-0 text-sm text-glow text-center">{toast}</p>}
        <BigButton onClick={() => enter(false)} disabled={!scout?.total}>
          <span className="blink">▶</span> ENTER THE DUNGEON
        </BigButton>
        <div className="flex justify-between text-[13px] text-mist">
          <span>Nothing closes without your OK.</span>
          <button className="underline cursor-pointer" onClick={() => enter(true)}>
            Practice
          </button>
        </div>
        <span className="sr-only">Other battlefield: {otherScope}</span>
      </div>
    </main>
  );
}
