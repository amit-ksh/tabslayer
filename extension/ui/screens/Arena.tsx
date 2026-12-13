import { useEffect, useRef } from 'react';
import { Renderer } from '@openuidev/react-lang';
import { useGame } from '../store';
import { arenaLibrary } from '../library';
import { Segments, SpellIcon } from '../bits';
import * as engine from '../../lib/engine';
import { cleanTitle } from '../../lib/intel';
import type { SpellId } from '../../lib/types';

export function ArenaScreen() {
  const { battle, program, streaming, selected, select, target, cast, rest, flee, toast, busy, confirm } = useGame();
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [battle?.log.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useGame.getState().confirm) return;
      const i = ['1', '2', '3', '4'].indexOf(e.key);
      if (i >= 0) select(engine.SPELL_ORDER[i]);
      if (e.key === 'Escape') select(undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select]);

  if (!battle) return null;
  const alive = engine.alivePacks(battle).length;
  const souls = Object.values(battle.tabs).filter((t) => t.status === 'live').length;

  return (
    <main className="h-screen flex flex-col overflow-hidden">
      <header key={battle.focus} className={`bg-crypt border-b-2 border-edge px-3.5 py-2.5 flex flex-col gap-1.5 ${battle.focus < battle.maxFocus ? 'strike' : ''}`}>
        <div className="flex items-center gap-2">
          <span className="font-pixel text-[8px] text-focus w-11">FOCUS</span>
          <div className="flex-1">
            <Segments total={10} filled={Math.ceil(battle.focus / 10)} color="#E5484D" height={10} />
          </div>
          <span className="font-pixel text-[8px] w-11 text-right">{battle.focus}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-pixel text-[8px] text-mana w-11">MANA</span>
          <div className="flex-1 flex gap-[7px] pl-[3px]" aria-label={`${battle.mana} of ${battle.maxMana} mana`}>
            {Array.from({ length: battle.maxMana }, (_, i) => (
              <div key={i} className={`w-[9px] h-[9px] rotate-45 box-border ${i < battle.mana ? 'bg-mana' : 'border-2 border-edge'}`} />
            ))}
          </div>
          <span className="font-pixel text-[8px] text-gold w-11 text-right">T{battle.turn}</span>
        </div>
      </header>

      <div className="px-3.5 pt-2 flex justify-between items-baseline text-xs text-mist">
        <span>
          {souls} souls · {alive} pack{alive === 1 ? '' : 's'} left{battle.practice ? ' · practice' : ''}
        </span>
        <button onClick={flee} className="underline cursor-pointer hover:text-parchment">
          Leave battle
        </button>
      </div>

      <section className="px-3.5 pt-1.5 overflow-y-auto flex-[1_1_auto] min-h-0" aria-label="Enemies">
        <Renderer
          response={program}
          library={arenaLibrary}
          isStreaming={streaming}
          onAction={(event) => {
            const p = event.params as { packId?: string; spellId?: SpellId };
            if (event.type === 'Target' && p.packId) void target(p.packId);
            if (event.type === 'CastSpell' && p.packId && p.spellId) void cast(p.spellId, p.packId);
          }}
          onError={(errors) => errors.length && console.warn('OpenUI errors', errors)}
        />
      </section>

      <div ref={logRef} aria-live="polite" className="mx-3.5 mt-2 h-[92px] flex-none overflow-y-auto bg-[#120e1c] border-2 border-stone px-2.5 py-2 flex flex-col gap-1 text-xs leading-snug">
        {battle.log.slice(-30).map((l, i, arr) => (
          <span key={i} className={i === arr.length - 1 ? (l.tone === 'warn' ? 'text-[#ff8a8f]' : l.tone === 'win' ? 'text-gold' : 'text-parchment') : 'text-mist'}>
            T{l.turn} · {l.text}
          </span>
        ))}
      </div>

      {toast && <p className="mx-3.5 mt-1.5 mb-0 text-[13px] text-glow">{toast}</p>}

      <footer className="mt-2 bg-crypt border-t-2 border-edge px-3.5 pt-2.5 pb-3 flex flex-col gap-2">
        <div className="flex justify-between text-xs text-mist">
          <span>{selected ? `${engine.SPELLS[selected].name}: ${engine.SPELLS[selected].hint} Pick a target.` : 'Pick a spell, then a glowing enemy.'}</span>
          <button onClick={rest} disabled={busy} className="underline cursor-pointer hover:text-parchment whitespace-nowrap ml-2">
            Rest (+2 mana)
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {engine.SPELL_ORDER.map((id, i) => {
            const cost = engine.spellCost(battle, id);
            const on = selected === id;
            const afford = battle.mana >= cost;
            return (
              <button
                key={id}
                onClick={() => select(id)}
                disabled={busy}
                aria-pressed={on}
                aria-keyshortcuts={String(i + 1)}
                className={`border-2 py-2 px-0.5 flex flex-col items-center gap-1 cursor-pointer ${on ? 'bg-[#14203a] border-mana shadow-[0_0_0_2px_#7FF2FF]' : 'bg-crypt border-edge'} ${afford ? '' : 'opacity-45'}`}
              >
                <SpellIcon spell={id} />
                <span className="text-xs font-bold">{engine.SPELLS[id].name}</span>
                <span className="font-pixel text-[7px] text-mana">
                  {cost} · [{i + 1}]
                </span>
              </button>
            );
          })}
        </div>
      </footer>

      {confirm && <ConfirmSheet />}
    </main>
  );
}

function ConfirmSheet() {
  const { battle, confirm, names, toggleConfirm, confirmArchive, cancelConfirm, busy } = useGame();
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancelConfirm();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelConfirm]);
  if (!battle || !confirm) return null;
  const pack = battle.packs.find((p) => p.id === confirm.packId)!;
  const n = confirm.checked.length;
  const cost = engine.spellCost(battle, 'archive');
  const date = new Date().toISOString().slice(0, 10);
  const dupes = pack.kind === 'hydra' || pack.kind === 'mimic';
  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-end">
      <div className="absolute inset-0 bg-[rgba(7,4,12,.7)]" onClick={cancelConfirm} />
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="relative bg-crypt border-t-[3px] border-focus px-4 pt-5 pb-4 flex flex-col gap-3.5 max-h-[85vh]">
        <div className="flex gap-3 items-center">
          <div className="w-11 h-11 bg-[#3a1420] border-2 border-focus flex items-center justify-center flex-none">
            <SpellIcon spell="archive" size={24} />
          </div>
          <div className="flex flex-col gap-0.5">
            <h2 id="confirm-title" className="m-0 font-pixel text-xs">
              ARCHIVE BANISH
            </h2>
            <span className="text-sm text-mist">
              {n} of {confirm.tabIds.length} tabs will close · {cost} mana · {names[pack.id] ?? pack.fallbackName}
            </span>
          </div>
        </div>
        <p className="m-0 text-sm leading-normal">
          {dupes ? 'These are extra copies. The most recent copy of each page stays open. ' : ''}
          Every closed tab is saved to bookmarks first.{battle.practice ? ' (Practice: nothing real closes.)' : ''}
        </p>
        <div className="flex flex-col border-2 border-stone overflow-y-auto min-h-0">
          {confirm.tabIds.map((id) => {
            const t = battle.tabs[id];
            if (!t) return null;
            const on = confirm.checked.includes(id);
            return (
              <label key={id} className="flex gap-2.5 items-center p-2.5 border-b border-stone last:border-b-0 cursor-pointer">
                <input type="checkbox" checked={on} onChange={() => toggleConfirm(id)} className="accent-gold w-[18px] h-[18px] m-0 flex-none" />
                {t.favIconUrl ? (
                  <img src={t.favIconUrl} alt="" width={16} height={16} className="flex-none" />
                ) : (
                  <span className="w-4 h-4 bg-parchment text-night text-[10px] font-bold flex items-center justify-center flex-none">{t.domain[0]?.toUpperCase()}</span>
                )}
                <span className="flex flex-col min-w-0">
                  <span className={`text-sm truncate ${on ? '' : 'text-mist'}`}>{cleanTitle(t.title, t.domain)}</span>
                  <span className="text-[11px] text-mist">
                    {t.domain}
                    {t.copy ? ` · copy ${t.copy.index} of ${t.copy.total}` : ''}
                    {on ? '' : ' · unticked, stays open'}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="flex gap-2 items-center text-[13px] text-mist">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="flex-none">
            <path d="M3 1h8v12L7 10l-4 3z" fill="#F5C451" />
          </svg>
          <span>
            Saved to Bookmarks › TABSLAYER Archive › {date} Battle {battle.battleNo}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button ref={cancelRef} onClick={cancelConfirm} className="bg-transparent border-2 border-edge p-3.5 font-pixel text-[11px] cursor-pointer">
            CANCEL
          </button>
          <button onClick={confirmArchive} disabled={!n || busy} className="bg-focus text-white shadow-[0_4px_0_#7a1d30] p-3.5 font-pixel text-[11px] cursor-pointer disabled:opacity-40">
            BANISH {n}
          </button>
        </div>
      </div>
    </div>
  );
}
