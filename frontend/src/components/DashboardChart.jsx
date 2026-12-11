import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildMeasurementPlot, prepareHealthChartData } from "./healthChartData";
import useLiveReducedMotion from "./useLiveReducedMotion";
import "../CSS/measurement-studio.css";

export const HEALTH_METRICS = [
  { key: "glucose", label: "Đường huyết", unit: "mg/dL", lines: [{ key: "glucose", label: "Đường huyết", color: "#2563eb" }] },
  { key: "pressure", label: "Huyết áp", unit: "mmHg", lines: [{ key: "systolic", label: "Tâm thu", color: "#2563eb" }, { key: "diastolic", label: "Tâm trương", color: "#7c3aed" }] },
  { key: "bmi", label: "BMI", unit: "kg/m²", lines: [{ key: "bmi", label: "BMI", color: "#0d9488" }] },
  { key: "heartRate", label: "Nhịp tim", unit: "bpm", lines: [{ key: "heartRate", label: "Nhịp tim", color: "#e11d48" }] },
];

function MeasurementTooltip({ active, payload, metric }) {
  if (!active || !payload?.length) return null;
  const seen = new Set();
  const unique = payload.filter((item) => {
    if (!item || item.value == null || seen.has(item.name)) return false;
    seen.add(item.name);
    return true;
  });
  if (!unique.length) return null;
  return <div className="measurement-tooltip ci-chart-tooltip"><time>{new Date(unique[0].payload.timestamp).toLocaleString("vi-VN")}</time>{unique.map((item) => <div key={item.dataKey}><i style={{ background: item.color }} /><span>{item.name}</span><strong className="ci-tabular">{item.value} {metric.unit}</strong></div>)}</div>;
}

function EmptyChartIllustration() {
  return (
    <svg className="ci-empty-chart-svg" width="64" height="44" viewBox="0 0 64 44" fill="none" aria-hidden="true">
      <rect x="2" y="4" width="60" height="36" rx="8" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M10 30 L22 22 L33 26 L46 14 L54 17" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="22" r="2.5" fill="currentColor" fillOpacity="0.55" />
      <circle cx="46" cy="14" r="3" fill="currentColor" />
    </svg>
  );
}

export function MeasurementPlot({ data, metric = HEALTH_METRICS[0], mode = "time", compact = false }) {
  const reduced = useLiveReducedMotion();
  const gradPrefix = useId().replace(/:/g, "");
  const { rows, segments, gaps } = buildMeasurementPlot(data, metric.lines.map((line) => line.key), mode);
  const hasValues = rows.some((row) => metric.lines.some((line) => segments.some((segment) => row[`s${segment}_${line.key}`] != null)));
  if (!rows.length || !hasValues) {
    return (
      <div className="measurement-empty ci-measurement-empty" role="status">
        <EmptyChartIllustration />
        <span>Chưa có dữ liệu {metric.label.toLowerCase()} trong khoảng đã chọn.</span>
      </div>
    );
  }
  const first = rows[0].plotX;
  const last = rows[rows.length - 1].plotX;
  const domain = first === last ? [first - (mode === "time" ? 3600000 : 1), last + (mode === "time" ? 3600000 : 1)] : ["dataMin", "dataMax"];
  const dotRadius = rows.length === 1 ? 5 : rows.length > 70 ? 2 : 3.5;
  return <>
    <div className={`measurement-plot ${compact ? "is-compact" : ""}`} role="img" aria-label={`Biểu đồ ${metric.label}, ${metric.unit}, ${mode === "time" ? "theo thời gian" : "theo thứ tự lần đo"}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 480, height: compact ? 220 : 250 }}>
        <ComposedChart data={rows} margin={{ top: 14, right: 16, left: -6, bottom: 8 }}>
          <defs>
            {metric.lines.map((line) => (
              <linearGradient key={line.key} id={`ci-area-${gradPrefix}-${line.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={line.color} stopOpacity={0.26} />
                <stop offset="95%" stopColor={line.color} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke="var(--ci-chart-grid, #e2e8f0)" strokeDasharray="3 4" vertical={false} />
          <XAxis type="number" dataKey="plotX" scale={mode === "time" ? "time" : "linear"} domain={domain} allowDecimals={false} axisLine={false} tickLine={false} minTickGap={32} tick={{ fill: "var(--ci-muted, #64748b)", fontSize: 11.5 }} tickFormatter={(value) => {
            if (mode === "readings") return Number.isInteger(value) && value >= 1 && value <= rows.length ? `#${value}` : "";
            const date = new Date(value);
            return last - first < 86400000 ? date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : `${date.getDate()}/${date.getMonth() + 1}`;
          }} />
          <YAxis width={52} domain={["auto", "auto"]} allowDecimals={metric.key === "bmi"} axisLine={false} tickLine={false} tick={{ fill: "var(--ci-muted, #64748b)", fontSize: 11.5 }} />
          <Tooltip content={<MeasurementTooltip metric={metric} />} cursor={{ stroke: "var(--ci-primary, #2563eb)", strokeOpacity: 0.3, strokeDasharray: "3 4" }} />
          {segments.flatMap((segment) => metric.lines.map((line, lineIdx) => (
            lineIdx === 0 ? (
              <Area
                key={`area_${segment}_${line.key}`}
                dataKey={`s${segment}_${line.key}`}
                name={line.label}
                type="monotone"
                stroke="none"
                fill={`url(#ci-area-${gradPrefix}-${line.key})`}
                connectNulls={false}
                isAnimationActive={!reduced}
                animationDuration={360}
                animationEasing="ease-out"
                tooltipType="none"
              />
            ) : null
          )))}
          {segments.flatMap((segment) => metric.lines.map((line) => (
            <Line
              key={`${segment}_${line.key}`}
              dataKey={`s${segment}_${line.key}`}
              name={line.label}
              type="monotone"
              stroke={line.color}
              strokeWidth={2.4}
              dot={{ r: dotRadius, fill: line.color, stroke: "var(--ci-surface, #fff)", strokeWidth: rows.length === 1 ? 2.5 : 1.5 }}
              activeDot={{ r: 5.5, fill: line.color, stroke: "var(--ci-surface, #fff)", strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={!reduced}
              animationDuration={380}
              animationEasing="ease-out"
            />
          )))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <div className="measurement-legend">{metric.lines.map((line) => <span key={line.key}><i style={{ background: line.color }} />{line.label} · {metric.unit}</span>)}</div>
    {mode === "time" ? <p className="measurement-caption">{gaps ? `${gaps} khoảng thiếu dữ liệu. ` : ""}Đường nối ngắt khi hai lần đo cách nhau hơn 7 ngày.</p> : <p className="measurement-caption">Các điểm cách đều theo lần đo; khoảng cách không biểu thị thời gian. Xem ngày giờ thật trong tooltip.</p>}
  </>;
}

export default function DashboardChart({ data = [], compact = false, loading = false, error = false }) {
  if (loading) return <div className="measurement-empty" role="status">Đang tải lịch sử đo…</div>;
  if (error) return <div className="measurement-empty" role="alert">Không tải được lịch sử sức khỏe. Vui lòng thử lại sau.</div>;
  return <MeasurementPlot data={prepareHealthChartData(data)} compact={compact} />;
}
