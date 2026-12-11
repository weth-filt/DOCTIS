import { lazy, Suspense, useMemo, useState } from "react";
import { FiActivity, FiArrowRight, FiCalendar, FiCheckCircle, FiClock, FiHeart, FiPlus, FiTrendingUp } from "react-icons/fi";
import { FaTint, FaWeight } from "react-icons/fa";
import { ClinicalAIEmblem, ClinicalCard, ClinicalEmpty, ClinicalSparkline, CountUpNumber, CLINICAL_ASSETS } from "./ClinicalShell";
import OperationsPreview from "../premium/OperationsPreview";
import ModelPrediction from "../ModelPrediction";
import { AppointmentCountdown } from "../studio/AppointmentCalendar";
import { HEALTH_METRICS, MeasurementPlot } from "../DashboardChart";
import { filterMeasurementRange, formatMeasurement, prepareHealthChartData } from "../healthChartData";
import { useStudioPreferences } from "../studio/StudioPreferences";
import useLiveReducedMotion from "../useLiveReducedMotion";
const ChartDepth = lazy(()=>import("../3d/ChartDepth"));

function classifyVitalStatus(key, latest) {
  if (!latest) return { text: "Chưa đo", tone: "neutral" };
  if (key === "glucose") {
    const g = Number(latest.glucose);
    if (!Number.isFinite(g) || g <= 0) return { text: "Chưa đo", tone: "neutral" };
    if (g < 70) return { text: "Thấp", tone: "warning" };
    if (g < 140) return { text: "Ổn định", tone: "safe" };
    if (g < 200) return { text: "Cần lưu ý", tone: "warning" };
    return { text: "Cao", tone: "danger" };
  }
  if (key === "pressure") {
    const sys = Number(latest.systolic), dia = Number(latest.diastolic);
    if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys <= 0 || dia <= 0) return { text: "Chưa đo", tone: "neutral" };
    if (sys < 90 || dia < 60) return { text: "Thấp", tone: "warning" };
    if (sys < 130 && dia < 85) return { text: "Ổn định", tone: "safe" };
    if (sys < 140 && dia < 90) return { text: "Cần lưu ý", tone: "warning" };
    return { text: "Cao", tone: "danger" };
  }
  if (key === "heartRate") {
    const hr = Number(latest.heartRate);
    if (!Number.isFinite(hr) || hr <= 0) return { text: "Chưa đo", tone: "neutral" };
    if (hr < 60) return { text: "Chậm", tone: "warning" };
    if (hr <= 100) return { text: "Ổn định", tone: "safe" };
    return { text: "Nhanh", tone: "warning" };
  }
  if (key === "bmi") {
    const bmi = Number(latest.bmi);
    if (!Number.isFinite(bmi) || bmi <= 0) return { text: "Chưa đo", tone: "neutral" };
    if (bmi < 18.5) return { text: "Thấp", tone: "warning" };
    if (bmi < 25) return { text: "Bình thường", tone: "safe" };
    if (bmi < 30) return { text: "Cần lưu ý", tone: "warning" };
    return { text: "Cao", tone: "danger" };
  }
  return { text: "Chưa đo", tone: "neutral" };
}

function VitalCompletionRing({ completed, total = 4 }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, completed / total));
  const offset = c * (1 - pct);
  return (
    <div className="ci-radial-goal" title={`Đã ghi nhận ${completed}/${total} nhóm chỉ số sinh hiệu trong lần đo gần nhất`}>
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
        <circle className="ci-radial-track" cx="22" cy="22" r={r} fill="none" strokeWidth="4" />
        <circle
          className="ci-radial-fill"
          cx="22"
          cy="22"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c.toFixed(1)}
          strokeDashoffset={offset.toFixed(1)}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <span className="ci-radial-value ci-tabular">{completed}/{total}</span>
    </div>
  );
}

export default function ClinicalPatientOverview({displayName,latest,data,risk,analysisData=[],nextAppointment,nutritionPlan,loading,error,navigate,formatDate,formatTime,appointmentStatusLabel}) {
  const [metricKey,setMetricKey]=useState("glucose"),[days,setDays]=useState(0),[mode,setMode]=useState("readings"),[depth,setDepth]=useState(false);
  const reduced=useLiveReducedMotion(),{simpleUI}=useStudioPreferences();
  const records=useMemo(()=>prepareHealthChartData(data),[data]);
  const filtered=useMemo(()=>filterMeasurementRange(records,days),[records,days]);
  const metric=HEALTH_METRICS.find(m=>m.key===metricKey)||HEALTH_METRICS[0];
  const metricLatest=[...filtered].reverse().find(row=>metric.lines.some(line=>formatMeasurement(row[line.key])!=="—"));
  const actualDepth=depth&&!reduced&&!simpleUI;
  const recorded=latest?.createdAt?`${formatDate(latest.createdAt)} · ${formatTime(latest.createdAt)}`:"Chưa có lần đo";
  const seriesByKey=useMemo(()=>({
    glucose:filtered.map(r=>Number(r.glucose)).filter(v=>Number.isFinite(v)&&v>0),
    pressure:filtered.map(r=>Number(r.systolic)).filter(v=>Number.isFinite(v)&&v>0),
    heartRate:filtered.map(r=>Number(r.heartRate)).filter(v=>Number.isFinite(v)&&v>0),
    bmi:filtered.map(r=>Number(r.bmi)).filter(v=>Number.isFinite(v)&&v>0),
  }),[filtered]);
  const metrics=[
    {key:"glucose",label:"Đường huyết",raw:Number(latest?.glucose)>0?Number(latest.glucose):null,decimals:0,display:null,unit:"mg/dL",Icon:FaTint,tone:"blue"},
    {key:"pressure",label:"Huyết áp",raw:null,decimals:0,display:latest?.systolic&&latest?.diastolic?`${latest.systolic}/${latest.diastolic}`:null,unit:"mmHg",Icon:FiActivity,tone:"purple"},
    {key:"heartRate",label:"Nhịp tim",raw:Number(latest?.heartRate)>0?Number(latest.heartRate):null,decimals:0,display:null,unit:"bpm",Icon:FiHeart,tone:"rose"},
    {key:"bmi",label:"BMI",raw:Number(latest?.bmi)>0?Number(latest.bmi):null,decimals:2,display:null,unit:"kg/m²",Icon:FaWeight,tone:"teal"},
  ];
  const completedVitals = metrics.filter(m => m.raw !== null || m.display !== null).length;
  const riskTone=risk?.className==="risk-danger"?"danger":risk?.className==="risk-medium"?"warning":"safe";
  return <div className="ci-patient-overview patient-overview" data-design-version="clinical-intelligence-5">
    <div className="ci-dashboard-greeting">
      <div className="ci-greeting-main">
        <div className="ci-greeting-title-row">
          <h2>Xin chào, {displayName}</h2>
          {latest?.createdAt&&<span className="ci-updated-pill"><FiClock aria-hidden="true"/> Cập nhật {recorded}</span>}
        </div>
        <p>Tổng quan chỉ số sinh hiệu, lịch hẹn khám và kế hoạch chăm sóc hằng ngày của bạn.</p>
      </div>
      <div className="ci-greeting-actions">
        <div className="ci-goal-chip">
          <VitalCompletionRing completed={completedVitals} total={4} />
          <div className="ci-goal-copy">
            <strong>Độ đầy đủ sinh hiệu</strong>
            <span>{completedVitals === 4 ? "Đủ 4 nhóm chỉ số gần nhất" : `Đã đo ${completedVitals}/4 nhóm chỉ số`}</span>
          </div>
        </div>
        <button type="button" className="ci-button" onClick={()=>navigate("health")}><FiPlus aria-hidden="true"/> Ghi nhận chỉ số</button>
      </div>
    </div>
    <div className="ci-patient-grid">
      <ClinicalCard className="ci-anatomy-card ci-hover-lift" style={{"--ci-stagger":0}} title="Cơ thể & chỉ số">
        <div className="ci-anatomy-visual">
          <span className="ci-anatomy-halo"/>
          <img src={CLINICAL_ASSETS.anatomy} width="1086" height="1448" alt="Mô hình giải phẫu giáo dục 3D, chỉ dùng minh họa" fetchPriority="high"/>
          {[["heartRate","Nhịp tim","heart"],["pressure","Huyết áp","pressure"],["glucose","Chuyển hóa","glucose"]].map(([key,label,position])=><button type="button" className={`ci-anatomy-point ${position}`} key={key} aria-label={`Xem chỉ số ${label}`} aria-pressed={metricKey===key} onClick={()=>setMetricKey(key)}><i/><span>{label}</span></button>)}
        </div>
        <div className={`ci-anatomy-reading ci-reading-${riskTone}`}>
          <FiHeart aria-hidden="true"/>
          <div><span>Đánh giá chỉ số hiện có</span><strong>{latest?risk?.label||"Chưa có đánh giá":"Chưa có đánh giá"}</strong></div>
        </div>
        <p className="ci-note">Minh họa giáo dục y khoa, không biểu thị tổn thương cơ quan hay kết luận chẩn đoán.</p>
      </ClinicalCard>
      <div className="ci-patient-center">
        <div className="ci-health-kpis" aria-label="Chỉ số gần nhất">{metrics.map(({key,label,raw,decimals,display,unit,Icon,tone},idx)=>{
          const hasValue = raw !== null || display !== null;
          const badge = classifyVitalStatus(key, latest);
          return <button type="button" key={key} style={{"--ci-stagger":idx+1}} className={`ci-health-kpi ci-hover-lift ci-tone-${tone}`} aria-label={`Xem biểu đồ ${label}`} aria-pressed={metricKey===key} onClick={()=>setMetricKey(key)}>
            <span className="ci-kpi-symbol"><Icon aria-hidden="true"/></span>
            <div className="ci-kpi-head-line">
              <span className="ci-kpi-name">{label}</span>
              <span className={`ci-vital-badge is-${badge.tone}`}>{badge.text}</span>
            </div>
            {loading && !hasValue ? (
              <span className="ci-skeleton ci-skeleton-kpi" aria-hidden="true" />
            ) : (
              <strong className="ci-tabular">
                {raw !== null ? <CountUpNumber value={raw} decimals={decimals} /> : display ?? <small className="ci-kpi-empty">Chưa đo</small>}
                {hasValue && <small>{unit}</small>}
              </strong>
            )}
            <div className="ci-kpi-foot">
              <time title={hasValue ? recorded : "Ghi nhận để theo dõi"}>{hasValue ? recorded : "Ghi nhận để theo dõi"}</time>
              <ClinicalSparkline values={seriesByKey[key]} tone={tone}/>
            </div>
          </button>;
        })}</div>
        <ClinicalCard className="ci-primary-chart ci-hover-lift" style={{"--ci-stagger":5}} title="Diễn biến sức khỏe" action={<div className="ci-chart-head-right"><strong className="ci-chart-current ci-tabular">{metricLatest?metric.lines.map(line=>formatMeasurement(metricLatest[line.key])).join(" / "):"Chưa có số đo"}{metricLatest&&<small>{metric.unit}</small>}</strong><div className="ci-dimension"><button type="button" aria-pressed={!actualDepth} onClick={()=>setDepth(false)}>2D</button><button type="button" aria-pressed={actualDepth} disabled={reduced||simpleUI} onClick={()=>setDepth(true)}>3D</button></div></div>}>
          <div className="ci-chart-toolbar">
            <div className="ci-chart-tabs" role="group" aria-label="Chỉ số trên biểu đồ">{HEALTH_METRICS.map(item=><button type="button" key={item.key} aria-pressed={metricKey===item.key} onClick={()=>setMetricKey(item.key)}>{item.label}</button>)}</div>
            <div className="ci-chart-filters">
              <label className="ci-filter-field"><span className="ci-sr-only">Khoảng dữ liệu</span><select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={0}>Tất cả thời gian</option><option value={7}>7 ngày qua</option><option value={30}>30 ngày qua</option><option value={90}>90 ngày qua</option></select></label>
              <label className="ci-filter-field"><span className="ci-sr-only">Trục biểu đồ</span><select value={mode} onChange={e=>setMode(e.target.value)}><option value="readings">Theo lần đo</option><option value="time">Theo thời gian</option></select></label>
            </div>
          </div>
          {loading?<div role="status" className="ci-chart-state ci-chart-skeleton"><span className="ci-skeleton ci-skeleton-plot" aria-hidden="true"/><span className="ci-sr-only">Đang tải lịch sử đo…</span></div>:error?<div role="alert" className="ci-chart-state">Không tải được lịch sử sức khỏe. Vui lòng thử lại sau.</div>:actualDepth?<Suspense fallback={<MeasurementPlot data={filtered} metric={metric} mode={mode}/>}><ChartDepth data={filtered} metric={metric} mode={mode}/></Suspense>:<MeasurementPlot data={filtered} metric={metric} mode={mode}/>}
          <footer className="ci-chart-footer"><span className="ci-tabular">{filtered.length} lần ghi nhận</span><button className="ci-text-button" type="button" onClick={()=>navigate("analytics")}>Xem lịch sử <FiArrowRight aria-hidden="true"/></button></footer>
        </ClinicalCard>
      </div>
      <aside className="ci-patient-rail">
        <ClinicalCard className="ci-next-appointment ci-hover-lift" style={{"--ci-stagger":2}} title="Lịch hẹn sắp tới" action={<FiCalendar aria-hidden="true"/>}>
          {nextAppointment?<div className="ci-appointment-compact">
            <div className="ci-appointment-date"><strong className="ci-tabular">{new Date(nextAppointment.appointmentDate).getDate()}</strong><span>{new Date(nextAppointment.appointmentDate).toLocaleDateString("vi-VN",{month:"short",year:"numeric"})}<b className="ci-tabular">{formatTime(nextAppointment.appointmentDate)}</b></span></div>
            <div className="ci-appointment-meta"><h3 title={nextAppointment.doctorId?.fullName||nextAppointment.doctorId?.username||"Bác sĩ phụ trách"}>{nextAppointment.doctorId?.fullName||nextAppointment.doctorId?.username||"Bác sĩ phụ trách"}</h3><p>{appointmentStatusLabel(nextAppointment.status)} · {nextAppointment.type||"Lịch khám"}</p><AppointmentCountdown date={nextAppointment.appointmentDate}/></div>
          </div>:<div className="ci-empty-inline"><span aria-hidden="true"><FiCalendar/></span><div><strong>Chưa có lịch sắp tới</strong><p>Lịch hẹn đã lưu sẽ hiển thị tại đây.</p></div></div>}
          <button type="button" className="ci-text-button" onClick={()=>navigate("appointments")}>Mở lịch hẹn <FiArrowRight aria-hidden="true"/></button>
        </ClinicalCard>
        <section className="ci-ai-card ci-hover-lift" style={{"--ci-stagger":3}}>
          <div className="ci-ai-card-head"><span className="ci-eyebrow ci-ai-eyebrow">DOCTIS AI</span><ClinicalAIEmblem/></div>
          <h2>Hiểu chỉ số & chuẩn bị buổi khám</h2>
          <p>Trao đổi thông tin sức khỏe tham khảo từ dữ liệu hiện có của bạn.</p>
          <button type="button" onClick={()=>navigate("ai")}><span>Trò chuyện với AI</span><FiArrowRight aria-hidden="true"/></button>
        </section>
        <ClinicalCard title="Kế hoạch chăm sóc" className="ci-care-quick ci-hover-lift" style={{"--ci-stagger":4}}>
          <p className="ci-note">{nutritionPlan?"Đang có kế hoạch 7 ngày đã lưu.":"Chưa có kế hoạch cá nhân hóa."}</p>
          <div className="ci-care-quick-links">
            <button type="button" className="ci-text-button" onClick={()=>navigate("care-plan")}>Kế hoạch chăm sóc <FiArrowRight aria-hidden="true"/></button>
            <button type="button" className="ci-text-button" onClick={()=>navigate("profile")}>Hồ sơ của tôi <FiArrowRight aria-hidden="true"/></button>
          </div>
        </ClinicalCard>
      </aside>
    </div>
    <OperationsPreview patient/>
    <div className="ci-patient-secondary">
      <ClinicalCard title="Lịch sử đo gần đây" action={<FiTrendingUp aria-hidden="true"/>}>{records.length?<div className="ci-table-scroll"><table><thead><tr><th>Thời điểm</th><th>Glucose</th><th>Huyết áp</th><th>BMI</th><th>Nhịp tim</th></tr></thead><tbody>{[...records].reverse().slice(0,5).map((row,index)=><tr key={row._id||index}><td className="ci-tabular">{formatDate(row.createdAt)} · {formatTime(row.createdAt)}</td><td className="ci-tabular">{formatMeasurement(row.glucose,"mg/dL")}</td><td className="ci-tabular">{row.systolic&&row.diastolic?`${row.systolic}/${row.diastolic} mmHg`:"—"}</td><td className="ci-tabular">{formatMeasurement(row.bmi)}</td><td className="ci-tabular">{formatMeasurement(row.heartRate,"bpm")}</td></tr>)}</tbody></table></div>:<ClinicalEmpty title="Chưa có lịch sử đo" description="Ghi nhận chỉ số để bắt đầu theo dõi."/>}</ClinicalCard>
      <ClinicalCard title="Nhận định từ chỉ số hiện có">{analysisData.length?analysisData.map((item,index)=><div className="ci-insight-row" key={`${item.title}-${index}`}><span aria-hidden="true"><FiCheckCircle/></span><div><h3>{item.title}</h3><p>{item.description}</p></div></div>):<ClinicalEmpty title="Chưa đủ dữ liệu để phân tích"/>}</ClinicalCard>
    </div>
    <ModelPrediction health={latest}/>
  </div>;
}
