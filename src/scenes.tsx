// Original pixel art. Each letter is one pixel, coloured from PALETTE.
const PALETTE: Record<string, string> = {
  k: 'var(--ink)', w: 'var(--cloud)', s: 'var(--sun)', y: 'var(--pencil)', e: 'var(--eraser)',
  b: 'var(--wood)', r: 'var(--pin)', g: 'var(--moss)', m: 'var(--line-strong)',
};

const PENCIL = ['..eee..', '..eee..', '.mmmmm.', '.yyyyy.', '.ykyky.', '.yyyyy.', '.eyyye.', '.yyyyy.', '.bbbbb.', '..bbb..', '...k...'];
const CLOUD = ['.....wwww.....', '...wwwwwww....', '.wwwwwwwwwww..', 'wwwwwwwwwwwwww'];
const SUN = ['..sss..', '.sssss.', 'sssssss', 'sssssss', 'sssssss', '.sssss.', '..sss..'];
const FLOWER = ['.r.', 'rsr', '.r.', '.g.', 'gg.'];
const BALL = ['..rr..', '.rrrr.', 'rrrrrr', 'rrrrrr', '.rrrr.', '..rr..'];

function Sprite({ art, className }: { art: string[]; className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${art[0].length} ${art.length}`} shapeRendering="crispEdges" aria-hidden="true">
      {art.flatMap((row, y) => [...row].map((c, x) =>
        c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={PALETTE[c]} />))}
    </svg>
  );
}

// The little landscape in the header
export function Strip() {
  return (
    <div className="strip" aria-hidden="true">
      <Sprite art={SUN} className="sun" />
      {[1, 2, 3].map((n) => <Sprite key={n} art={CLOUD} className={`cloud cloud-${n}`} />)}
      {[1, 2, 3, 4].map((n) => <Sprite key={n} art={FLOWER} className={`flower flower-${n}`} />)}
      <span className="walker"><Sprite art={PENCIL} className="pencil" /></span>
    </div>
  );
}

// Empty state: a ball bouncing on a sheet, next to a pencil
export function Flipbook() {
  return (
    <span className="flipbook" aria-hidden="true">
      <span className="page"><Sprite art={BALL} className="ball" /></span>
      <Sprite art={PENCIL} className="pencil" />
    </span>
  );
}
