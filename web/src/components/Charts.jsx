function formatBucketLabel(iso, range) {
  const date = new Date(iso);
  if (range === "30d") {
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function TimeSeriesChart({ data = [], range = "24h", height = 210 }) {
  if (!data.length) {
    return (
      <div className="page-state" style={{ minHeight: "140px" }}>
        <strong>No time-series data yet</strong>
        <p>Send errors from the Node or Browser SDK to populate the TimescaleDB graph.</p>
      </div>
    );
  }

  const width = 760;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(1, ...data.map((d) => d.total));
  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? padLeft + plotW / 2 : padLeft + idx * stepX;
    const y = padTop + plotH - (d.total / maxVal) * plotH;
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${padTop + plotH} L ${points[0].x.toFixed(1)} ${padTop + plotH} Z`
      : "";

  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", display: "block" }}>
      {[0, 0.5, 1].map((ratio) => {
        const y = padTop + plotH * (1 - ratio);
        const val = Math.round(maxVal * ratio);
        return (
          <g key={ratio}>
            <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#202627" strokeWidth="1" />
            <text x={padLeft - 8} y={y + 4} textAnchor="end" fill="#68726f" fontSize="10" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}

      {areaPath && <path d={areaPath} fill="rgba(223, 113, 75, 0.16)" />}
      {points.length > 1 && <path d={linePath} fill="none" stroke="#df714b" strokeWidth="2.2" />}

      {points.map((p, idx) => (
        <g key={p.bucket}>
          <circle cx={p.x} cy={p.y} r="3.5" fill="#df714b" stroke="#101314" strokeWidth="1.5">
            <title>{`${formatBucketLabel(p.bucket, range)}: ${p.total} events`}</title>
          </circle>
          {(idx % labelStep === 0 || idx === points.length - 1) && (
            <text
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              fill="#68726f"
              fontSize="10"
              fontFamily="monospace"
            >
              {formatBucketLabel(p.bucket, range)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function StackedSdkBarChart({ data = [], range = "24h", height = 210 }) {
  if (!data.length) {
    return (
      <div className="page-state" style={{ minHeight: "140px" }}>
        <strong>No SDK breakdown yet</strong>
        <p>Server and Browser SDK ingestion counts will appear here.</p>
      </div>
    );
  }

  const width = 760;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(1, ...data.map((d) => d.server + d.browser));
  const slotW = plotW / data.length;
  const barW = Math.min(28, Math.max(6, slotW * 0.55));
  const labelStep = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div>
      <div style={{ display: "flex", gap: "16px", marginBottom: "8px", fontSize: "11px", color: "#9ba5a2" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span style={{ width: 10, height: 10, background: "#df714b", display: "inline-block" }} />
          Server SDK
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span style={{ width: 10, height: 10, background: "#83bd9a", display: "inline-block" }} />
          Browser SDK
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          return (
            <g key={ratio}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#202627" strokeWidth="1" />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" fill="#68726f" fontSize="10" fontFamily="monospace">
                {Math.round(maxVal * ratio)}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          const serverH = (d.server / maxVal) * plotH;
          const browserH = (d.browser / maxVal) * plotH;
          const serverY = padTop + plotH - serverH;
          const browserY = serverY - browserH;

          return (
            <g key={d.bucket}>
              {d.server > 0 && (
                <rect x={x} y={serverY} width={barW} height={serverH} fill="#df714b" rx="2">
                  <title>{`Server: ${d.server}`}</title>
                </rect>
              )}
              {d.browser > 0 && (
                <rect x={x} y={browserY} width={barW} height={browserH} fill="#83bd9a" rx="2">
                  <title>{`Browser: ${d.browser}`}</title>
                </rect>
              )}
              {(idx % labelStep === 0 || idx === data.length - 1) && (
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#68726f"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {formatBucketLabel(d.bucket, range)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HorizontalBarChart({ items = [], color = "#df714b", emptyText = "No data yet" }) {
  if (!items.length) {
    return <p style={{ color: "#68726f", fontSize: "12px", margin: "12px 0" }}>{emptyText}</p>;
  }

  const max = Math.max(1, ...items.map((item) => item.count));

  return (
    <div style={{ display: "grid", gap: "10px", paddingTop: "6px" }}>
      {items.map((item) => {
        const pct = Math.max(3, Math.round((item.count / max) * 100));
        return (
          <div key={item.label} style={{ display: "grid", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "#edf1ee", fontFamily: "monospace" }}>{item.label}</span>
              <span style={{ color: "#9ba5a2", fontFamily: "monospace" }}>{item.count}</span>
            </div>
            <div style={{ height: "8px", background: "#1d2223", borderRadius: "4px", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: "4px" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DonutChart({ items = [] }) {
  const total = items.reduce((acc, item) => acc + item.count, 0);
  if (total === 0) {
    return <p style={{ color: "#68726f", fontSize: "12px", margin: "12px 0" }}>No SDK events recorded yet.</p>;
  }

  const palette = {
    server: "#df714b",
    browser: "#83bd9a",
  };
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce((acc, item) => {
    const startOffset = acc.length ? acc[acc.length - 1].nextOffset : 0;
    const dash = (item.count / total) * circumference;
    acc.push({
      ...item,
      dash,
      dashOffset: -startOffset,
      nextOffset: startOffset + dash,
    });
    return acc;
  }, []);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "24px", flexWrap: "wrap", paddingTop: "8px" }}>
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#1d2223" strokeWidth="18" />
        {segments.map((seg) => (
          <circle
            key={seg.label}
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={palette[seg.label] || "#7aa2f7"}
            strokeWidth="18"
            strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
            strokeDashoffset={seg.dashOffset}
            transform="rotate(-90 70 70)"
          />
        ))}
        <text x="70" y="67" textAnchor="middle" fill="#edf1ee" fontSize="18" fontWeight="700" fontFamily="monospace">
          {total}
        </text>
        <text x="70" y="83" textAnchor="middle" fill="#68726f" fontSize="10" fontFamily="monospace">
          EVENTS
        </text>
      </svg>

      <div style={{ display: "grid", gap: "8px" }}>
        {items.map((item) => {
          const pct = Math.round((item.count / total) * 100);
          return (
            <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "2px",
                  background: palette[item.label] || "#7aa2f7",
                  display: "inline-block",
                }}
              />
              <span style={{ color: "#edf1ee", textTransform: "capitalize" }}>{item.label} SDK</span>
              <span style={{ color: "#9ba5a2", fontFamily: "monospace" }}>
                {item.count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
