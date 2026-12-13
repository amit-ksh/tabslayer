// The OpenUI library the model writes against. Model props are identity and flavor only
// (pack id, name, lore, a hint); every live number comes from the engine store.
import { createLibrary, createStreamingParser, defineAction, defineComponent, useTriggerAction, type ElementNode } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import { useGame } from './store';
import { Sprite, KIND_COLOR } from './Sprite';
import { Segments, SpellIcon } from './bits';
import * as engine from '../lib/engine';
import type { Pack, SpellId } from '../lib/types';

const spellEnum = z.enum(['silence', 'hibernate', 'portal', 'archive']);

export const castSpell = defineAction({
  name: 'CastSpell',
  description: 'The player casts a spell on an enemy pack. The game engine checks it before anything happens.',
  params: z.object({ spellId: spellEnum, packId: z.string() }),
});

export const targetPack = defineAction({
  name: 'Target',
  description: 'The player picks an enemy pack as the target of the selected spell.',
  params: z.object({ packId: z.string() }),
});

/**
 * Fire one of our library actions. OpenUI delivers library actions (defineAction) only as an
 * action plan with a custom_action step; a bare { type, params } for them is ignored on purpose.
 */
function useFire() {
  const trigger = useTriggerAction();
  return (label: string, name: 'Target' | 'CastSpell', params: Record<string, unknown>) =>
    void trigger(label, undefined, { steps: [{ type: 'custom_action', name, params }] });
}

function usePack(packId: string): Pack | undefined {
  return useGame((s) => s.battle?.packs.find((p) => p.id === packId));
}

/** Renders one pack with live engine data. Used by the model's cards and for packs the model skipped. */
export function PackView({ packId, name, lore }: { packId: string; name: string; lore: string }) {
  const pack = usePack(packId);
  const battle = useGame((s) => s.battle);
  const selected = useGame((s) => s.selected);
  const fx = useGame((s) => (s.fx?.packId === packId ? s.fx : undefined));
  const fire = useFire();
  if (!pack || !battle) return null;
  const live = engine.liveTabs(battle, pack);
  const total = pack.tabIds.length;
  const down = live.length === 0;
  const intent = engine.intentOf(battle, pack);
  const valid = selected ? engine.validate(battle, selected, pack.id).ok : false;
  const audible = live.filter((t) => t.audible && !t.muted).length;
  const sub = [`${live.length} of ${total} tab${total === 1 ? '' : 's'}`, audible ? `${audible} playing` : ''].filter(Boolean).join(' · ');
  const onClick = () => fire(`Target ${name}`, 'Target', { packId: pack.id });

  const intentChip = !down && (
    <span className={`self-start border-2 px-1.5 text-[11px] ${intent.type === 'drain' ? 'bg-[#14203a] border-mana' : 'bg-[#3a1420] border-focus'}`}>{intent.label}</span>
  );

  if (pack.boss) {
    return (
      <button
        onClick={onClick}
        disabled={down}
        aria-label={`${name}, boss, ${sub}${selected ? (valid ? ', valid target' : ', not a valid target') : ''}`}
        key={fx?.n}
        className={`relative w-full text-left bg-[#2a0f18] border-2 border-[#c4314b] p-2.5 flex gap-3 items-center cursor-pointer disabled:opacity-40 ${valid ? 'target' : ''} ${fx ? 'hit' : ''}`}
      >
        {fx && <FxText text={fx.text} />}
        <div className={down ? 'grayscale' : 'bob'}>
          <Sprite kind={pack.kind} px={4} />
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex justify-between items-center">
            <span className="font-pixel text-[8px] text-[#ff6b81]">{down ? 'BOSS · DEFEATED' : 'BOSS'}</span>
            <span className="text-xs text-mist">{sub}</span>
          </div>
          <span className="text-[17px] font-bold leading-tight">{name}</span>
          <span className="text-xs text-[#d9c4c8] leading-snug">{lore}</span>
          <Segments total={total} filled={live.length} color="#ff6b81" height={8} />
          {intentChip}
        </div>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      disabled={down}
      aria-label={`${name}, ${sub}${selected ? (valid ? ', valid target' : ', not a valid target') : ''}`}
      key={fx?.n}
      className={`relative text-left border-2 p-2 flex flex-col gap-1.5 cursor-pointer disabled:opacity-40 ${valid ? 'target bg-[#10262a] border-glow' : 'bg-crypt border-edge'} ${selected && !valid && !down ? 'opacity-60' : ''} ${fx ? 'hit' : ''}`}
    >
      {fx && <FxText text={fx.text} />}
      <div className="flex gap-2 items-center">
        <div className={down ? 'grayscale' : valid ? 'bob' : ''}>
          <Sprite kind={pack.kind} px={3} />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-sm font-bold leading-tight">{down ? <s>{name}</s> : name}</span>
          <span className="text-[11px] text-mist">{sub}</span>
        </div>
      </div>
      <span className="text-[11px] text-mist leading-snug line-clamp-2">{lore}</span>
      <Segments total={total} filled={live.length} color={KIND_COLOR[pack.kind]} />
      {intentChip}
    </button>
  );
}

function FxText({ text }: { text: string }) {
  return (
    <span aria-hidden="true" className="fx-float absolute left-1/2 top-2 -translate-x-1/2 font-pixel text-[10px] text-gold [text-shadow:2px_2px_0_#07040c] whitespace-nowrap pointer-events-none z-10">
      {text}
    </span>
  );
}

export const EnemyCard = defineComponent({
  name: 'EnemyCard',
  description: 'One enemy pack. Shows live tab counts and attacks from the game engine.',
  props: z.object({
    packId: z.string().describe('A packId from the input, exactly as given'),
    name: z.string().describe('Playful monster name, 2-28 characters, inspired by the pack domains and titles'),
    lore: z.string().describe('One witty flavor line, at most 70 characters, about what these tabs are'),
  }),
  component: ({ props }) => <PackView packId={props.packId} name={props.name} lore={props.lore} />,
});

export const BossCard = defineComponent({
  name: 'BossCard',
  description: 'The boss: only for the pack with boss=true.',
  props: z.object({
    packId: z.string().describe('The packId of the boss pack'),
    name: z.string().describe('Grand boss name, 2-28 characters'),
    lore: z.string().describe('One dramatic flavor line, at most 70 characters'),
  }),
  component: ({ props }) => <PackView packId={props.packId} name={props.name} lore={props.lore} />,
});

export const Oracle = defineComponent({
  name: 'Oracle',
  description: 'A hint suggesting the best first move. The player decides whether to follow it.',
  props: z.object({
    text: z.string().describe('Short in-world advice, at most 80 characters'),
    spellId: spellEnum.describe('Suggested spell'),
    packId: z.string().describe('Suggested target packId'),
  }),
  component: ({ props }) => <OracleView text={props.text} spellId={props.spellId} packId={props.packId} />,
});

function OracleView({ text, spellId, packId }: { text: string; spellId: SpellId; packId: string }) {
  const battle = useGame((s) => s.battle);
  const names = useGame((s) => s.names);
  const fire = useFire();
  if (!battle || battle.outcome) return null;
  // The model's hint is shown only while it is still a legal move; otherwise the engine's own hint.
  let hint = { text, spellId, packId };
  if (!engine.validate(battle, spellId, packId).ok) {
    const s = engine.suggest(battle);
    if (!s) return <OracleBox text="Out of mana. Rest to gather more." />;
    const p = battle.packs.find((x) => x.id === s.packId)!;
    hint = { text: `Try ${engine.SPELLS[s.spell].name} on ${names[p.id] ?? p.fallbackName}.`, spellId: s.spell, packId: s.packId };
  }
  return (
    <OracleBox text={hint.text}>
      <button
        onClick={() => fire(hint.text, 'CastSpell', { spellId: hint.spellId, packId: hint.packId })}
        className="ml-auto flex items-center gap-1 border-2 border-glow px-1.5 py-0.5 text-xs cursor-pointer hover:bg-[#10262a]"
      >
        <SpellIcon spell={hint.spellId} size={14} /> Cast
      </button>
    </OracleBox>
  );
}

function OracleBox({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="border-2 border-dashed border-glow px-2.5 py-1.5 flex gap-2 items-center">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="flex-none">
        <path d="M8 1l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#7FF2FF" />
      </svg>
      <span className="text-[13px] leading-snug">Oracle: {text}</span>
      {children}
    </div>
  );
}

const packIdOf = (n: unknown) => ((n as ElementNode | undefined)?.props?.packId as string | undefined) ?? undefined;

export const Arena = defineComponent({
  name: 'Arena',
  description: 'The battlefield root. List every non-boss pack exactly once.',
  props: z.object({
    title: z.string().describe('Dungeon name, 2-32 characters, inspired by the tabs'),
    enemies: z.array(EnemyCard.ref).describe('One EnemyCard per non-boss pack'),
    oracle: Oracle.ref,
    boss: z.optional(BossCard.ref),
  }),
  component: ({ props, renderNode }) => <ArenaView props={props as ArenaProps} renderNode={renderNode} />,
});

interface ArenaProps {
  title: string;
  enemies?: unknown[];
  oracle?: unknown;
  boss?: unknown;
}

function ArenaView({ props, renderNode }: { props: ArenaProps; renderNode: (v: unknown) => React.ReactNode }) {
  const battle = useGame((s) => s.battle);
  const streaming = useGame((s) => s.streaming);
  if (!battle) return null;
  const enemies = (props.enemies ?? []).filter((n) => battle.packs.some((p) => p.id === packIdOf(n) && !p.boss));
  const seen = new Set([...enemies.map(packIdOf), packIdOf(props.boss)]);
  const bossPack = battle.packs.find((p) => p.boss);
  const missing = streaming ? [] : battle.packs.filter((p) => !seen.has(p.id) && !(p.boss && props.boss));
  return (
    <div className="flex flex-col gap-2.5">
      <h1 className="m-0 text-[15px] font-bold text-gold">{props.title || battle.title}</h1>
      {bossPack && props.boss ? renderNode(props.boss) : null}
      {missing.filter((p) => p.boss).map((p) => <PackView key={p.id} packId={p.id} name={p.fallbackName} lore={p.fallbackLore} />)}
      <div className="grid grid-cols-2 gap-2">
        {renderNode(enemies)}
        {missing.filter((p) => !p.boss).map((p) => <PackView key={p.id} packId={p.id} name={p.fallbackName} lore={p.fallbackLore} />)}
      </div>
      {props.oracle ? renderNode(props.oracle) : null}
    </div>
  );
}

export const arenaLibrary = createLibrary({
  components: [Arena, BossCard, EnemyCard, Oracle],
  actions: [castSpell, targetPack],
  root: 'Arena',
});

/** packId -> display name, read from a finished program. Used for the log and the chronicle. */
export function extractNames(program: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!program) return out;
  try {
    const parser = createStreamingParser(arenaLibrary.toJSONSchema(), arenaLibrary.root);
    const res = parser.set(program, true);
    const root = res.root as ElementNode | null;
    const nodes = [...((root?.props?.enemies as ElementNode[] | undefined) ?? []), root?.props?.boss as ElementNode | undefined];
    for (const n of nodes) {
      const id = n?.props?.packId;
      const name = n?.props?.name;
      if (typeof id === 'string' && typeof name === 'string' && name.length <= 40) out[id] = name;
    }
  } catch (e) {
    console.warn('Could not read names', e);
  }
  return out;
}
