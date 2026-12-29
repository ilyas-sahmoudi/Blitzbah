// Évolution de l'Elo : un point par partie classée, de la plus ancienne à la plus récente.
export function EloCurve({ points }: { points: number[] }) {
  if (points.length < 2) return <p className="muted elo-curve-empty">Ta courbe d&apos;Elo apparaîtra après ta première partie classée.</p>;
  const W = 600, H = 110, PAD = 8;
  const min = Math.min(...points), max = Math.max(...points);
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => (max === min ? H / 2 : PAD + ((max - v) / (max - min)) * (H - 2 * PAD));
  const line = points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const diff = points[points.length - 1] - points[0];
  return (
    <figure className="elo-curve">
      <figcaption>
        <span>Évolution de ton Elo</span>
        <span className={diff > 0 ? 'up' : diff < 0 ? 'down' : ''}>{diff > 0 ? '+' : ''}{diff} sur {points.length - 1} partie{points.length > 2 ? 's' : ''}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Elo de ${points[0]} à ${points[points.length - 1]}, minimum ${min}, maximum ${max}`}>
        <polyline points={line} />
        <circle cx={x(points.length - 1)} cy={y(points[points.length - 1])} r="5" />
      </svg>
      <div className="elo-curve-range"><span>Plus bas : {min}</span><span>Plus haut : {max}</span></div>
    </figure>
  );
}
