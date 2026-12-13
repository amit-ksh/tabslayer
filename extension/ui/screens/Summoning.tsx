import { useEffect, useRef } from 'react';
import { useGame } from '../store';
import { Sprite } from '../Sprite';
import { Segments } from '../bits';

export function Summoning() {
  const { battle, program, streaming, source, profile } = useGame();
  const codeRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    codeRef.current?.scrollTo({ top: codeRef.current.scrollHeight });
  }, [program]);
  if (!battle) return null;
  const tabs = Object.values(battle.tabs);
  const dup = battle.packs.filter((p) => p.kind === 'hydra' || p.kind === 'mimic').reduce((n, p) => n + p.tabIds.length, 0);
  const audio = battle.packs.find((p) => p.kind === 'siren')?.tabIds.length ?? 0;
  const named = (program.match(/=\s*(EnemyCard|BossCard)\(/g) ?? []).length;
  const kinds = battle.packs.map((p) => p.kind).slice(0, 6);
  const rows = [
    [`Counted tabs ${battle.practice ? 'on the training ground' : profile.scope === 'window' ? 'in this window' : 'in all windows'}`, `${tabs.length} ✓`],
    ['Found duplicate copies', `${dup} ✓`],
    ['Heard tabs singing', `${audio} ✓`],
    ['Grouped into packs', `${battle.packs.length} ✓`],
  ];
  return (
    <main className="min-h-screen p-5 pt-8 flex flex-col gap-5">
      <div className="flex flex-col items-center gap-2">
        <p className="m-0 font-pixel text-sm text-gold">SUMMONING</p>
        <p className="m-0 text-[15px] text-mist">{streaming ? 'The oracle names your foes...' : 'Your foes are named.'}</p>
      </div>
      <div className="bg-[#120e1c] border-2 border-stone px-2.5 py-5 grid grid-cols-3 gap-3 justify-items-center items-end">
        {kinds.map((k, i) => (
          <div key={i} className={i < Math.max(named, streaming ? 0 : 6) ? 'bob' : ''} style={{ animationDelay: `${i * 0.3}s`, filter: i < Math.max(named, streaming ? 0 : 6) ? undefined : 'brightness(0) invert(.18)' }}>
            <Sprite kind={k} px={k === 'hydra' ? 4 : 3} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 text-sm">
        {rows.map(([a, b]) => (
          <div key={a} className="flex justify-between">
            <span>{a}</span>
            <span className="text-[#9be05a]">{b}</span>
          </div>
        ))}
        <div className="flex justify-between">
          <span>The oracle names your foes</span>
          <span className={streaming ? 'text-gold' : 'text-[#9be05a]'}>
            {Math.min(named, battle.packs.length)} / {battle.packs.length}
            {streaming ? '' : ' ✓'}
          </span>
        </div>
        <Segments total={12} filled={Math.round((Math.min(named, battle.packs.length) / battle.packs.length) * 12)} color="#F5C451" height={10} />
      </div>
      <div className="flex-1 min-h-[160px] bg-[#07040c] border-2 border-stone px-3 py-2.5 flex flex-col gap-1">
        <span className="font-pixel text-[7px] text-mist mb-1">
          OPENUI LANG · {streaming ? 'STREAMING' : source === 'ai' ? 'WRITTEN BY THE MODEL' : source === 'cache' ? 'FROM MEMORY' : 'TEMPLATE'}
        </span>
        <pre ref={codeRef} className="m-0 flex-1 overflow-auto max-h-[240px] font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
          {program}
          {streaming && <span className="blink bg-parchment text-[#07040c]">&nbsp;</span>}
        </pre>
      </div>
      <p className="m-0 text-xs text-mist text-center">
        {battle.practice
          ? 'Practice tabs are pretend. Nothing real will change.'
          : profile.privacy === 'titles'
            ? 'Only site names and cleaned titles were sent. Full URLs stay on this computer.'
            : 'Only site names were sent. Titles and URLs stay on this computer.'}
      </p>
    </main>
  );
}
