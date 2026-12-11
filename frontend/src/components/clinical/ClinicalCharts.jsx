import { useId } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import useLiveReducedMotion from "../useLiveReducedMotion";
import { ClinicalEmpty } from "./ClinicalShell";
export const CLINICAL_CHART_COLORS=["#2563eb","#7c3aed","#0d9488","#d97706","#dc2626","#0284c7","#64748b"];

function TruncatedYAxisTick({ x, y, payload }) {
  const full = String(payload?.value || "");
  const short = full.length > 16 ? `${full.slice(0, 15)}…` : full;
  return (
    <g transform={`translate(${x},${y})`}>
      <title>{full}</title>
      <text x={-6} y={0} dy={4} textAnchor="end" fill="var(--ci-text)" fontSize={12} fontWeight={500}>
        {short}
      </text>
    </g>
  );
}

export function ClinicalDonut({ rows = [], label = "hồ sơ" }) {
  const reduced=useLiveReducedMotion(), values=rows.filter(r=>Number.isFinite(r.value)&&r.value>0),total=values.reduce((s,r)=>s+r.value,0);
  if(!total)return <ClinicalEmpty title="Chưa có số liệu" description="Biểu đồ xuất hiện khi có dữ liệu trong phạm vi của bạn."/>;
  return <div className="ci-donut-layout"><div className="ci-donut" role="img" aria-label={`${label}: ${values.map(r=>`${r.name} ${r.value}`).join(", ")}`}><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{width:152,height:152}}><PieChart><Pie data={values} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={2.5} stroke="none" isAnimationActive={!reduced} animationDuration={280}>{values.map((r,i)=><Cell key={r.name} fill={CLINICAL_CHART_COLORS[i%CLINICAL_CHART_COLORS.length]}/>)}</Pie><Tooltip contentStyle={{background:"var(--ci-surface)",border:"1px solid var(--ci-border)",borderRadius:10,color:"var(--ci-text)",fontSize:12}}/></PieChart></ResponsiveContainer><div className="ci-donut-label"><strong className="ci-tabular">{total}</strong><small>{label}</small></div></div><ul className="ci-chart-legend">{values.map((r,i)=><li key={r.name} title={`${r.name}: ${r.value}`}><i style={{background:CLINICAL_CHART_COLORS[i%CLINICAL_CHART_COLORS.length]}}/><span className="ci-legend-name">{r.name}</span><strong className="ci-tabular">{r.value}</strong></li>)}</ul></div>;
}

export function ClinicalBars({ rows = [], label = "Số bệnh nhân", orientation = "horizontal" }) {
  const reduced = useLiveReducedMotion();
  const gradId = useId().replace(/:/g, "");
  if (!rows.length) return <ClinicalEmpty title="Chưa có dữ liệu phân bổ"/>;
  const nonZero = rows.filter(r => Number(r.value) > 0);
  if (!nonZero.length) return <ClinicalEmpty title="Chưa có bệnh nhân phân bổ" description="Số liệu sẽ hiển thị ngay khi bác sĩ nhận hồ sơ phụ trách."/>;
  const zeroCount = rows.length - nonZero.length;
  const displayRows = nonZero;
  const maxVal = Math.max(1, ...displayRows.map(r => Number(r.value) || 0));
  const ticks = maxVal <= 6
    ? Array.from({ length: maxVal + 1 }, (_, i) => i)
    : [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];
  const horizontal = orientation !== "vertical";
  const dynamicHeight = horizontal ? Math.max(112, displayRows.length * 32 + 24) : 176;
  const clip = v => String(v || "").length > 16 ? `${String(v).slice(0, 15)}…` : String(v || "");

  return (
    <div className="ci-bars-wrap">
      <div
        className={`ci-bar-chart ${horizontal ? "is-horizontal" : ""}`}
        style={{ height: `${dynamicHeight}px` }}
        role="img"
        aria-label={`${label}: ${displayRows.map(r => `${r.name} ${r.value}`).join(", ")}`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 480, height: dynamicHeight }}>
          {horizontal ? (
            <BarChart data={displayRows} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 6 }}>
              <defs>
                <linearGradient id={`ci-bg-0-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#0d9488" />
                </linearGradient>
                <linearGradient id={`ci-bg-1-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#7c3aed" />
                  <stop offset="100%" stopColor="#2563eb" />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--ci-chart-grid)" horizontal={false} strokeDasharray="3 4" />
              <XAxis type="number" domain={[0, maxVal]} ticks={ticks} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--ci-muted)", fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={118} interval={0} axisLine={false} tickLine={false} tick={<TruncatedYAxisTick />} />
              <Tooltip cursor={{ fill: "var(--ci-soft-blue)" }} contentStyle={{ background: "var(--ci-surface)", border: "1px solid var(--ci-border)", borderRadius: 10, color: "var(--ci-text)", fontSize: 12 }} />
              <Bar dataKey="value" name={label} barSize={16} radius={[0, 8, 8, 0]} isAnimationActive={!reduced} animationDuration={320} animationEasing="ease-out">
                {displayRows.map((r, i) => <Cell key={r.name} fill={`url(#ci-bg-${i % 2}-${gradId})`} />)}
                <LabelList dataKey="value" position="right" fill="var(--ci-heading)" fontSize={12} fontWeight={700} offset={8} />
              </Bar>
            </BarChart>
          ) : (
            <BarChart data={displayRows} margin={{ top: 16, right: 8, bottom: 4, left: -24 }}>
              <CartesianGrid stroke="var(--ci-chart-grid)" vertical={false} strokeDasharray="3 4" />
              <XAxis dataKey="name" interval={0} axisLine={false} tickLine={false} tickFormatter={clip} tick={{ fill: "var(--ci-muted)", fontSize: 11 }} />
              <YAxis domain={[0, maxVal]} ticks={ticks} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--ci-muted)", fontSize: 11 }} />
              <Tooltip cursor={{ fill: "var(--ci-soft-blue)" }} contentStyle={{ background: "var(--ci-surface)", border: "1px solid var(--ci-border)", borderRadius: 10, color: "var(--ci-text)", fontSize: 12 }} />
              <Bar dataKey="value" name={label} maxBarSize={28} radius={[7, 7, 0, 0]} isAnimationActive={!reduced} animationDuration={320}>
                {displayRows.map((r, i) => <Cell key={r.name} fill={CLINICAL_CHART_COLORS[i % 3]} />)}
                <LabelList dataKey="value" position="top" fill="var(--ci-heading)" fontSize={11.5} fontWeight={700} />
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {zeroCount > 0 && <span className="ci-bars-zero-summary">+{zeroCount} bác sĩ khác hiện có 0 bệnh nhân phân công</span>}
    </div>
  );
}

export function ClinicalCapacityChart({ counters = [] }) {
  const reduced=useLiveReducedMotion();
  const rows=counters.filter(c=>[c.pendingWorkUnits,c.reservedWorkUnits,c.capacityUnits].every(Number.isFinite)).slice(-12).map(c=>({name:`${String(c.doctorId?._id||c.doctorId).slice(-6)} · ${c.shiftKey}`,used:c.pendingWorkUnits+c.reservedWorkUnits,limit:c.capacityUnits}));
  if(!rows.length)return <ClinicalEmpty title="Chưa có số liệu công suất theo ca"/>;
  return <><div className="ci-bar-chart" role="img" aria-label={`Công suất theo ca: ${rows.map(r=>`${r.name}: ${r.used}/${r.limit} đơn vị`).join(", ")}`}><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{width:600,height:200}}><BarChart data={rows} margin={{top:10,right:8,bottom:4,left:-16}}><CartesianGrid stroke="var(--ci-chart-grid)" vertical={false} strokeDasharray="3 4"/><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill:"var(--ci-muted)",fontSize:11}} tickFormatter={name=>name.split(" · ")[0]}/><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{fill:"var(--ci-muted)",fontSize:11.5}}/><Tooltip cursor={{fill:"var(--ci-soft-blue)"}} contentStyle={{background:"var(--ci-surface)",border:"1px solid var(--ci-border)",borderRadius:10,color:"var(--ci-text)",fontSize:12}}/><Bar dataKey="used" name="Công việc và chỗ giữ" fill="#2563eb" radius={[5,5,0,0]} maxBarSize={22} isAnimationActive={!reduced} animationDuration={260}/><Bar dataKey="limit" name="Giới hạn đơn vị theo ca" fill="#7c3aed" radius={[5,5,0,0]} maxBarSize={22} isAnimationActive={!reduced} animationDuration={260}/></BarChart></ResponsiveContainer></div><p className="ci-note">Xanh: công việc và chỗ giữ · Tím: giới hạn của ca. Tối đa 12 counter trong kết quả giám sát, có thể gồm nhiều ca của cùng bác sĩ. Xem ca và con số đầy đủ trong bảng; không dùng biểu đồ này làm kết luận về công suất rảnh hiện tại.</p></>;
}
