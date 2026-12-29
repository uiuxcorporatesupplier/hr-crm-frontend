import styles from './Charts.module.css';

export interface Series { name: string; color: string }
export interface Group { label: string; values: number[] }

const niceMax = (max: number) => {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((m) => m >= max)!;
};

/** Stacked columns with a shared scale, hover/focus tooltip and a table for screen readers. */
export function ColumnChart({ groups, series, format = String, title }: { groups: Group[]; series: Series[]; format?: (n: number) => string; title: string }) {
  const totals = groups.map((g) => g.values.reduce((a, b) => a + b, 0));
  const max = niceMax(Math.max(...totals, 0));
  const ticks = [max, max / 2, 0];
  return (
    <figure className={styles.figure}>
      {series.length > 1 && <ul className={styles.legend} aria-hidden>{series.map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}</li>)}</ul>}
      <div className={styles.plot} aria-hidden>
        <div className={styles.axis}>{ticks.map((t) => <span key={t}>{format(t)}</span>)}</div>
        <div className={styles.columns}>
          {ticks.map((t) => <hr key={t} style={{ bottom: `${(t / max) * 100}%` }} />)}
          {groups.map((g, i) => (
            <div key={g.label} className={styles.column}>
              <div className={styles.stack} style={{ height: `${(totals[i]! / max) * 100}%` }}>
                {g.values.map((v, j) => v > 0 && <i key={series[j]!.name} style={{ flexGrow: v, background: series[j]!.color }} />).reverse()}
              </div>
              <div className={styles.tooltip}><strong>{g.label}</strong>{series.map((s, j) => <span key={s.name}><i style={{ background: s.color }} />{s.name}: {format(g.values[j]!)}</span>)}</div>
            </div>
          ))}
        </div>
        <div className={styles.labels}>{groups.map((g) => <span key={g.label}>{g.label}</span>)}</div>
      </div>
      <table className="sr-only"><caption>{title}</caption>
        <thead><tr><th>Period</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
        <tbody>{groups.map((g) => <tr key={g.label}><th>{g.label}</th>{g.values.map((v, j) => <td key={j}>{format(v)}</td>)}</tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Horizontal bars where every value is labelled, so no axis is needed. */
export function BarList({ rows }: { rows: { label: string; value: number; display: string; note?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className={styles.bars}>
      {rows.map((r) => (
        <li key={r.label}>
          <div><span>{r.label}{r.note && <small> · {r.note}</small>}</span><strong>{r.display}</strong></div>
          <div className={styles.track} aria-hidden><i style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
