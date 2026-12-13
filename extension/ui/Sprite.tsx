// Pixel sprites drawn with box-shadow: each row string is the left half, mirrored for the right.
import { memo } from 'react';
import type { PackKind } from '../lib/types';

const SPRITES: Record<PackKind, { c: Record<string, string>; r: string[] }> = {
  goblin: { c: { m: '#5fa83a', d: '#3a6b24', l: '#9be05a', e: '#f5e663', a: '#efe9d6' }, r: ['........', '........', 'k.......', 'kk...kkk', 'klk.kmmm', '.kmkkmmm', '.kmmmmmm', '..kmmekm', '..kmmmmm', '..kmmkaa', '..kdmkkk', '...kdddd', '..kmkddd', '.kmmkddd', '..kk.kdd', '....kk.k'] },
  wraith: { c: { m: '#8a6cd1', d: '#5a3f99', l: '#c3b2f0', e: '#7ff2ff' }, r: ['........', '.....kkk', '....kllm', '...klmmm', '...kmmmm', '..kmmeem', '..kmmeem', '..kmmmmm', '..kmmmkk', '.kmmmmkk', '.kdmmmmm', '.kddmmmm', 'kdddmdmm', 'kddkdddm', 'kdk.kddk', 'kk...kk.'] },
  siren: { c: { m: '#2fb5a8', d: '#1d756d', l: '#7fe8d8', s: '#ecd9c6', a: '#ff5c8a' }, r: ['....kkkk', '...kllmm', '..klmmmm', '..kmmkkk', '.kmmksss', '.kmkssks', '.kmkssss', '.kmkssaa', '.kmmmkss', 'kmmmmmks', 'kmdmkmmm', 'kmdkmmll', 'kddkmmmm', '.kk.kmmm', '....kddd', '....kkkk'] },
  golem: { c: { m: '#8a7f74', d: '#5b534c', l: '#b8ad9e', e: '#f5c451', a: '#f0883e' }, r: ['........', '...kkkkk', '..kllmmm', '..klmmmm', '..kmmeek', '..kmmmmm', 'kkkdmaam', 'klmkdddd', 'klmmkmmm', 'klmmkmam', 'kdmmkmmm', 'kdkkmmmm', '.k.kdmmd', '...kdmkk', '...kddk.', '...kkkk.'] },
  imp: { c: { m: '#e8643c', d: '#a33a1f', l: '#ffa36b', e: '#fff2b0', a: '#f5e663' }, r: ['........', '........', '...k....', '..klk...', '..kmkkkk', '...kmmmm', '..kmmmmm', '..kmmekm', '..kmmmmm', '..kmmkaa', '...kmmmm', '..kdkmmm', '.kd.kddd', '....kddd', '....kk.k', '........'] },
  mimic: { c: { m: '#a8642e', d: '#6b3d1a', l: '#d9914a', a: '#f5c451', e: '#efe9d6', t: '#e5484d' }, r: ['........', '........', '........', '.kkkkkkk', 'kaammmmm', 'kammlekm', 'kaammmmm', 'kkkkkkkk', 'kekekeke', 'kttttttt', 'kkekekek', 'kaammmmm', 'kammmmmm', 'kaaddddd', 'kkkkkkkk', '........'] },
  guardian: { c: { m: '#4c6fd9', d: '#2d4494', l: '#8fa8ff', e: '#7ff2ff', a: '#f5e3b0', b: '#8a5a2b' }, r: ['....kkkk', '...kmmmm', '..kmmmmm', '..kmkkkk', '.kmkkkek', '.kmkkkkk', '.kmmkkkk', 'kmmmmmmm', 'kmlmbbbb', 'kmlmbaaa', 'kmmmbaaa', 'kmmmbbbb', 'kdmmmmmm', 'kddmmmmm', 'kdddmmmm', 'kkkkkkkk'] },
  wisp: { c: { m: '#f5c451', l: '#fff2b0', d: '#e8843c' }, r: ['........', '.......k', '......kl', '.....klm', '.....klm', '....klmm', '...klmmm', '...kmmmm', '..kmmkmm', '..kmmkmm', '..kdmmmm', '..kdmmmm', '...kddmm', '....kddd', '.....kkk', '........'] },
  hydra: { c: { m: '#c4314b', d: '#7a1d30', l: '#ff6b81', e: '#f5e663', a: '#efe9d6' }, r: ['..kkk.......', '.kmmmk......', 'kmlmekk.....', 'kmmmmaak....', 'kmmmkk..kkkk', '.kmmk..kmmmm', '..kmk.kmlmmm', '..kmk.kmmekm', '..kmmkkmmmmm', '...kmmkmkaka', '...kmmmkmmmm', '...kdmmmkmmm', '..kdmmmmmmmm', '.kdmmlmmmmmm', '.kdmllmmmmmm', 'kddmmmmmmmmm', 'kddkmmmdmmmm', 'kdk.kdddkddd', 'kk..kddk.kdd', '....kkk...kk'] },
};

export const KIND_COLOR: Record<PackKind, string> = {
  goblin: '#5fa83a', wraith: '#8a6cd1', siren: '#2fb5a8', golem: '#8a7f74', imp: '#e8643c', mimic: '#a8642e', guardian: '#4c6fd9', wisp: '#f5c451', hydra: '#ff6b81',
};

export const Sprite = memo(function Sprite({ kind, px = 4, className }: { kind: PackKind; px?: number; className?: string }) {
  const s = SPRITES[kind] ?? SPRITES.goblin;
  const rows = s.r.map((h) => h + [...h].reverse().join(''));
  const parts: string[] = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const col = ch === 'k' ? '#07040c' : s.c[ch];
      if (col) parts.push(`${(x + 1) * px}px ${(y + 1) * px}px 0 0 ${col}`);
    }),
  );
  return (
    <div className={className} style={{ position: 'relative', width: (rows[0]?.length ?? 16) * px, height: rows.length * px, flex: 'none' }} aria-hidden="true">
      <div style={{ position: 'absolute', left: -px, top: -px, width: px, height: px, boxShadow: parts.join(',') }} />
    </div>
  );
});
