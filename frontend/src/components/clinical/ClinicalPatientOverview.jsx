import { lazy, Suspense, useMemo, useState } from "react";
import { FiActivity, FiArrowRight, FiCalendar, FiHeart, FiPlus, FiTrendingUp } from "react-icons/fi";
import { FaTint, FaWeight } from "react-icons/fa";
import { ClinicalAIEmblem, ClinicalCard, ClinicalEmpty, CLINICAL_ASSETS } from "./ClinicalShell";
import OperationsPreview from "../premium/OperationsPreview";
import ModelPrediction from "../ModelPrediction";
import { AppointmentCountdown } from "../studio/AppointmentCalendar";
import { HEALTH_METRICS, MeasurementPlot } from "../DashboardChart";
import { filterMeasurementRange, formatMeasurement, prepareHealthChartData } from "../healthChartData";
import { useStudioPreferences } from "../studio/StudioPreferences";
import useLiveReducedMotion from "../useLiveReducedMotion";
const ChartDepth = lazy(()=>import("../3d/ChartDepth"));

export default function ClinicalPatientOverview({displayName,latest,data,risk,analysisData=[],nextAppointment,nutritionPlan,loading,error,navigate,formatDate,formatTime,appointmentStatusLabel}) {
  const [metricKey,setMetricKey]=useState("glucose"),[days,setDays]=useState(0),[mode,setMode]=useState("readings"),[depth,setDepth]=useState(false);
  const reduced=useLiveReducedMotion(),{simpleUI}=useStudioPreferences();
  const records=useMemo(()=>prepareHealthChartData(data),[data]);
  const filtered=useMemo(()=>filterMeasurementRange(records,days),[records,days]);
  const metric=HEALTH_METRICS.find(m=>m.key===metricKey)||HEALTH_METRICS[0];
  const metricLatest=[...filtered].reverse().find(row=>metric.lines.some(line=>formatMeasurement(row[line.key])!=="—"));
  const actualDepth=depth&&!reduced&&!simpleUI;
  const recorded=latest?.createdAt?`${formatDate(latest.createdAt)} · ${formatTime(latest.createdAt)}`:"Chưa có lần đo";
  const metrics=[
    {key:"glucose",label:"Đường huyết",value:Number(latest?.glucose)>0?latest.glucose:null,unit:"mg/dL",Icon:FaTint,tone:"blue"},
    {key:"pressure",label:"Huyết áp",value:latest?.systolic&&latest?.diastolic?`${latest.systolic}/${latest.diastolic}`:null,unit:"mmHg",Icon:FiActivity,tone:"purple"},
    {key:"heartRate",label:"Nhịp tim",value:Number(latest?.heartRate)>0?latest.heartRate:null,unit:"bpm",Icon:FiHeart,tone:"rose"},
    {key:"bmi",label:"BMI",value:Number(latest?.bmi)>0?latest.bmi:null,unit:"kg/m²",Icon:FaWeight,tone:"teal"},
  ];
  return <div className="ci-patient-overview patient-overview" data-design-version="clinical-intelligence">
    <div className="ci-dashboard-greeting"><div><span className="ci-eyebrow">SỨC KHỎE CỦA BẠN, TRONG MỘT GÓC NHÌN</span><h2>Xin chào, {displayName}</h2><p>Cùng theo dõi những thay đổi và tiếp tục chăm sóc mỗi ngày.</p></div><button type="button" className="ci-button" onClick={()=>navigate("health")}><FiPlus/> Ghi nhận chỉ số</button></div>
    <div className="ci-patient-grid">
      <ClinicalCard className="ci-anatomy-card" title="Cơ thể & chỉ số" eyebrow="HEALTH OVERVIEW"><div className="ci-anatomy-visual"><span className="ci-anatomy-halo"/><img src={CLINICAL_ASSETS.anatomy} width="1024" height="1536" alt="Mô hình giải phẫu giáo dục 3D, chỉ dùng minh họa" fetchPriority="high"/>{[["heartRate","Nhịp tim","heart"],["pressure","Huyết áp","pressure"],["glucose","Chuyển hóa","glucose"]].map(([key,label,position])=><button type="button" className={`ci-anatomy-point ${position}`} key={key} aria-label={`Xem chỉ số ${label}`} aria-pressed={metricKey===key} onClick={()=>setMetricKey(key)}><i/><span>{label}</span></button>)}</div><div className="ci-anatomy-reading"><FiHeart/><span>Đánh giá chỉ số hiện có<strong>{latest?risk?.label||"Chưa có đánh giá":"Chưa có đánh giá"}</strong></span></div><p className="ci-note">Minh họa giáo dục, không biểu thị cơ quan bị bệnh hoặc kết quả chẩn đoán.</p></ClinicalCard>
      <div className="ci-patient-center">
        <div className="ci-health-kpis" aria-label="Chỉ số gần nhất">{metrics.map(({key,label,value,unit,Icon,tone})=><button type="button" key={key} className={`ci-health-kpi ci-tone-${tone}`} aria-label={`Xem biểu đồ ${label}`} aria-pressed={metricKey===key} onClick={()=>setMetricKey(key)}><span className="ci-kpi-symbol"><Icon/></span><span className="ci-kpi-name">{label}</span><strong>{value??<small>Chưa đo</small>}{value!==null&&<small>{unit}</small>}</strong><time>{value!==null?recorded:"Ghi nhận để theo dõi"}</time></button>)}</div>
        <ClinicalCard className="ci-primary-chart" title="Diễn biến sức khỏe" eyebrow="MEASUREMENTS" action={<div className="ci-dimension"><button type="button" aria-pressed={!actualDepth} onClick={()=>setDepth(false)}>2D</button><button type="button" aria-pressed={actualDepth} disabled={reduced||simpleUI} onClick={()=>setDepth(true)}>3D</button></div>}>
          <div className="ci-chart-tabs" role="group" aria-label="Chỉ số trên biểu đồ">{HEALTH_METRICS.map(item=><button type="button" key={item.key} aria-pressed={metricKey===item.key} onClick={()=>setMetricKey(item.key)}>{item.label}</button>)}</div>
          <div className="ci-chart-summary"><strong>{metricLatest?metric.lines.map(line=>formatMeasurement(metricLatest[line.key])).join(" / "):"Chưa có số đo"}<small>{metricLatest?metric.unit:""}</small></strong><div className="ci-chart-filters"><label>Khoảng dữ liệu<select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={0}>Tất cả</option><option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option></select></label><label>Trục biểu đồ<select value={mode} onChange={e=>setMode(e.target.value)}><option value="readings">Theo lần đo</option><option value="time">Theo thời gian</option></select></label></div></div>
          {loading?<div role="status" className="ci-chart-state">Đang tải lịch sử đo…</div>:error?<div role="alert" className="ci-chart-state">Không tải được lịch sử sức khỏe. Vui lòng thử lại sau.</div>:actualDepth?<Suspense fallback={<MeasurementPlot data={filtered} metric={metric} mode={mode}/>}><ChartDepth data={filtered} metric={metric} mode={mode}/></Suspense>:<MeasurementPlot data={filtered} metric={metric} mode={mode}/>}
          <footer className="ci-chart-footer"><span>{filtered.length} lần ghi nhận</span><button className="ci-text-button" type="button" onClick={()=>navigate("analytics")}>Xem lịch sử <FiArrowRight/></button></footer>
        </ClinicalCard>
      </div>
      <aside className="ci-patient-rail">
        <ClinicalCard className="ci-next-appointment" title="Lịch hẹn sắp tới" action={<FiCalendar/>}>{nextAppointment?<><div className="ci-appointment-date"><strong>{new Date(nextAppointment.appointmentDate).getDate()}</strong><span>{new Date(nextAppointment.appointmentDate).toLocaleDateString("vi-VN",{month:"long",year:"numeric"})}<b>{formatTime(nextAppointment.appointmentDate)}</b></span></div><h3>{nextAppointment.doctorId?.fullName||nextAppointment.doctorId?.username||"Bác sĩ phụ trách"}</h3><p>{appointmentStatusLabel(nextAppointment.status)} · {nextAppointment.type||"Lịch khám"}</p><AppointmentCountdown date={nextAppointment.appointmentDate}/></>:<ClinicalEmpty title="Chưa có lịch sắp tới" description="Lịch hẹn đã lưu sẽ xuất hiện ở đây."/>}<button type="button" className="ci-text-button" onClick={()=>navigate("appointments")}>Mở lịch hẹn <FiArrowRight/></button></ClinicalCard>
        <section className="ci-ai-card"><ClinicalAIEmblem/><span className="ci-eyebrow">DOCTIS AI</span><h2>Hiểu chỉ số.<br/>Chăm sóc chủ động.</h2><p>Trao đổi thông tin sức khỏe và xem phân tích hiện có.</p><button type="button" onClick={()=>navigate("ai")}>Trò chuyện với AI <FiArrowRight/></button></section>
        <ClinicalCard title="Kế hoạch của bạn" className="ci-care-quick"><p className="ci-note">{nutritionPlan?"Tiếp tục kế hoạch chăm sóc đã lưu.":"Chưa có kế hoạch cá nhân hóa."}</p><button type="button" className="ci-text-button" onClick={()=>navigate("care-plan")}>Kế hoạch chăm sóc <FiArrowRight/></button><button type="button" className="ci-text-button" onClick={()=>navigate("profile")}>Hồ sơ của tôi <FiArrowRight/></button></ClinicalCard>
      </aside>
    </div>
    <OperationsPreview patient/>
    <div className="ci-patient-secondary"><ClinicalCard title="Ghi nhận gần đây" eyebrow="HEALTH HISTORY" action={<FiTrendingUp/>}>{records.length?<div className="ci-table-scroll"><table><thead><tr><th>Thời điểm</th><th>Glucose</th><th>BMI</th><th>Nhịp tim</th></tr></thead><tbody>{[...records].reverse().slice(0,4).map((row,index)=><tr key={row._id||index}><td>{formatDate(row.createdAt)} · {formatTime(row.createdAt)}</td><td>{formatMeasurement(row.glucose,"mg/dL")}</td><td>{formatMeasurement(row.bmi)}</td><td>{formatMeasurement(row.heartRate,"bpm")}</td></tr>)}</tbody></table></div>:<ClinicalEmpty title="Chưa có lịch sử đo" description="Ghi nhận chỉ số để bắt đầu theo dõi."/>}</ClinicalCard><ClinicalCard title="Thông tin từ chỉ số" eyebrow="EXISTING INSIGHTS">{analysisData.length?analysisData.slice(0,3).map((item,index)=><div className="ci-insight-row" key={`${item.title}-${index}`}><span>{String(index+1).padStart(2,"0")}</span><div><h3>{item.title}</h3><p>{item.description}</p></div></div>):<ClinicalEmpty title="Chưa đủ dữ liệu để phân tích"/>}</ClinicalCard></div>
    <ModelPrediction health={latest}/>
  </div>;
}
