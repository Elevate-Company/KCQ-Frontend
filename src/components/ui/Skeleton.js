import React from 'react';

/**
 * Skeleton placeholders: use these while data loads instead of full-page spinners.
 * <Skeleton width="70%" />            a text line
 * <Skeleton variant="tile" />         36px icon tile
 * <Skeleton variant="value" />        stat value
 * <SkeletonRows rows={5} cols={5} />  table body rows (inside <tbody>)
 * <SkeletonStatTiles count={4} />     stat tiles (inside .kcq-grid-stats)
 */
export function Skeleton({ width, height, variant, className = '', style }) {
  const cls = ['kcq-skel', variant ? `is-${variant}` : '', className].filter(Boolean).join(' ');
  return <span className={cls} style={{ width, height, ...style }} aria-hidden="true" />;
}

const WIDTHS = ['70%', '60%', '80%', '65%', '50%', '75%'];

export function SkeletonRows({ rows = 5, cols = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} aria-busy="true">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} style={{ height: 48 }}>
              <Skeleton width={WIDTHS[(r + c) % WIDTHS.length]} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SkeletonStatTiles({ count = 4 }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="kcq-stat-tile" aria-busy="true" style={{ gap: 18 }}>
          <div className="kcq-stat-head">
            <Skeleton width={90} />
            <Skeleton variant="tile" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton variant="value" />
            <Skeleton width={60} height={10} />
          </div>
        </div>
      ))}
    </>
  );
}

export default Skeleton;
