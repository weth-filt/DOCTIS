import { useEffect, useState } from "react";
import { FiActivity, FiArrowRight, FiCalendar, FiClock, FiFileText, FiMessageSquare, FiUsers, FiAlertCircle } from "react-icons/fi";
import { ClinicalCard, ClinicalEmpty, ClinicalAIEmblem, MonthCard, CLINICAL_ASSETS } from "./ClinicalShell";
import { ClinicalBars, ClinicalDonut } from "./ClinicalCharts";
import OperationsPreview from "../premium/OperationsPreview";
import { routingLabels } from "../coordination/routingLabels";
import API from "../../services/api";

const personName=p=>p?.fullName||p?.username||"Chưa có tên";
export function ClinicalKPI({icon:Icon,label,value,note,tone="blue"}) {
  return <article className={`ci-summary-kpi ci-tone-${tone}`}><span className="ci-kpi-symbol"><Icon aria-hidden="true"/></span><span className="ci-kpi-name">{label}</span><strong className="ci-tabular">{value??"—"}</strong><small>{note}</small></article>;
}
export function ClinicianOverview({user,patients=[],highRisk=[],appointments=[],todayAppointments=[],loading,onNavigate,onPatient}) {
  const healthCount=patients.filter(p=>p.latestHealth).length;
  return <div className="ci-clinician-overview">
    <div className="ci-clinician-top">
      <section className="ci-doctor-welcome">
        <div>
          <span className="ci-eyebrow">KHÔNG GIAN LÂM SÀNG</span>
          <h2>Chào bác sĩ {personName(user)}</h2>
          <p>{todayAppointments.length} lịch hẹn hôm nay · {patients.length} bệnh nhân phụ trách · {highRisk.length} hồ sơ cần chú ý</p>
          <div className="ci-welcome-cta-row">
            <button type="button" className="ci-button" onClick={()=>onNavigate("patients")}>Hồ sơ bệnh nhân <FiArrowRight aria-hidden="true"/></button>
            <button type="button" className="ci-button secondary" onClick={()=>onNavigate("messages")}>Tin nhắn</button>
          </div>
        </div>
        <img src={CLINICAL_ASSETS.physician} alt="Ảnh minh họa nhân viên y tế" width="1024" height="1536"/>
      </section>
      <section className="ci-doctor-assist">
        <div className="ci-ai-card-head"><span className="ci-eyebrow ci-ai-eyebrow">CẢNH BÁO AI</span><ClinicalAIEmblem/></div>
        <h2>Theo dõi thay đổi sinh hiệu</h2>
        <p>{highRisk.length>0?`${highRisk.length} bệnh nhân có chỉ số cần kiểm tra.`:`Chưa phát hiện hồ sơ vượt ngưỡng cảnh báo.`}</p>
        <button type="button" className="ci-text-button" onClick={()=>onNavigate("alerts")}>Xem cảnh báo hiện có <FiArrowRight aria-hidden="true"/></button>
      </section>
      <MonthCard appointments={appointments} onOpen={()=>onNavigate("appointment")}/>
    </div>
    <div className="ci-summary-kpis"><ClinicalKPI icon={FiUsers} label="Bệnh nhân phụ trách" value={patients.length} note="Trong phạm vi được cấp quyền" tone="featured"/><ClinicalKPI icon={FiCalendar} label="Lịch hẹn hôm nay" value={todayAppointments.length} tone="purple" note="Cuộc hẹn đã lưu"/><ClinicalKPI icon={FiAlertCircle} label="Cần chú ý" value={highRisk.length} tone="rose" note="Theo đánh giá chỉ số hiện có"/><ClinicalKPI icon={FiActivity} label="Có dữ liệu sức khỏe" value={healthCount} tone="teal" note="Bệnh nhân đã ghi nhận chỉ số"/></div>
    <div className="ci-doctor-workgrid"><ClinicalCard title="Lịch khám hôm nay" action={<button type="button" className="ci-text-button" onClick={()=>onNavigate("appointment")}>Toàn bộ lịch <FiArrowRight aria-hidden="true"/></button>}>{todayAppointments.length?<ol className="ci-schedule-list">{[...todayAppointments].sort((a,b)=>new Date(a.appointmentDate)-new Date(b.appointmentDate)).slice(0,5).map(a=><li key={a._id||a.id}><time className="ci-tabular">{new Date(a.appointmentDate).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}</time><i/><div><strong>{personName(a.patientId)}</strong><small>{a.type||"Lịch khám"} · {({pending:"Chờ xác nhận",approved:"Đã xác nhận",completed:"Đã hoàn thành",cancelled:"Đã hủy"})[a.status]||a.status}</small></div><button type="button" className="ci-text-button" onClick={()=>onNavigate("appointment")}>Chi tiết</button></li>)}</ol>:<ClinicalEmpty title="Chưa có lịch hẹn hôm nay" description="Xem toàn bộ lịch đã lưu hoặc tạo buổi hẹn mới trong mục Lịch hẹn."/>}</ClinicalCard><ClinicalCard title="Thao tác nhanh"><div className="ci-quick-grid">{[["patients","Bệnh nhân",FiUsers],["appointment","Lịch hẹn",FiCalendar],["messages","Tin nhắn",FiMessageSquare],["alerts","Cảnh báo",FiAlertCircle]].map(([key,label,Icon])=><button type="button" key={key} aria-label={`Mở ${label.toLowerCase()}`} onClick={()=>onNavigate(key)}><Icon aria-hidden="true"/><span>{label}</span></button>)}<a href="/routing"><FiFileText aria-hidden="true"/><span>Điều phối</span></a></div></ClinicalCard><ClinicalCard title="Độ phủ dữ liệu theo dõi"><ClinicalDonut label="bệnh nhân" rows={[{name:"Đã có chỉ số",value:healthCount},{name:"Chưa có chỉ số",value:patients.length-healthCount}]}/></ClinicalCard></div>
    <div className="ci-role-bottom"><ClinicalCard title="Bệnh nhân đang theo dõi" action={<button type="button" className="ci-text-button" onClick={()=>onNavigate("patients")}>Xem tất cả <FiArrowRight aria-hidden="true"/></button>}>{loading?<p role="status" className="ci-note">Đang tải bệnh nhân…</p>:patients.length?<div className="ci-table-scroll"><table><thead><tr><th>Bệnh nhân</th><th>Đường huyết</th><th>Huyết áp</th><th>BMI</th><th>Hồ sơ</th></tr></thead><tbody>{patients.slice(0,5).map(p=><tr key={p._id}><td><div className="ci-person-cell"><span>{personName(p).slice(0,1)}</span><div><strong>{personName(p)}</strong><small>{p.email||"Chưa có email"}</small></div></div></td><td className="ci-tabular">{p.latestHealth?.glucose!=null?`${p.latestHealth.glucose} mg/dL`:"Chưa đo"}</td><td className="ci-tabular">{p.latestHealth?.systolic&&p.latestHealth?.diastolic?`${p.latestHealth.systolic}/${p.latestHealth.diastolic}`:"Chưa đo"}</td><td className="ci-tabular">{p.latestHealth?.bmi??"Chưa đo"}</td><td><button type="button" className="ci-text-button" onClick={()=>onPatient(p)}>Hồ sơ <FiArrowRight aria-hidden="true"/></button></td></tr>)}</tbody></table></div>:<ClinicalEmpty title="Chưa có bệnh nhân được phân công"/>}</ClinicalCard><OperationsPreview/></div>
  </div>;
}

export function OperationsDashboard({users=[],doctors=[],admins=[],assignDoctors=[],onNavigate,onEditDoctor}) {
  const [metrics,setMetrics]=useState(null),[queue,setQueue]=useState([]),[queueError,setQueueError]=useState(false);
  useEffect(()=>{const c=new AbortController();API.get("/v2/routing/queue",{params:{limit:5},signal:c.signal}).then(r=>{if(!c.signal.aborted)setQueue(r.data.rows||[]);}).catch(()=>{if(!c.signal.aborted)setQueueError(true);});return()=>c.abort();},[]);
  const statuses=metrics?.statuses||[],total=statuses.reduce((s,r)=>s+r.count,0),assigned=statuses.find(r=>r._id==="assigned")?.count||0;
  return <div className="ci-operations-dashboard">
    <div className="ci-dashboard-greeting">
      <div className="ci-greeting-main">
        <div className="ci-greeting-title-row">
          <h2>Mạng lưới chăm sóc & điều phối</h2>
          <span className="ci-updated-pill">DOCTIS Operations</span>
        </div>
        <p>Giám sát tiếp nhận hồ sơ, phân bổ bác sĩ và trạng thái điều phối thực tế từ API V2.</p>
      </div>
      <a className="ci-button" href="/routing">Mở trung tâm điều phối <FiArrowRight aria-hidden="true"/></a>
    </div>
    <div className="ci-summary-kpis"><ClinicalKPI icon={FiUsers} label="Tổng tài khoản" value={users.length} note={`${admins.length} tài khoản Admin`} tone="featured"/><ClinicalKPI icon={FiActivity} label="Số bác sĩ" value={doctors.length} note="Tài khoản có quyền doctor"/><ClinicalKPI icon={FiFileText} label="Hồ sơ điều phối" value={metrics?total:null} note="Tổng trạng thái từ API V2" tone="purple"/><ClinicalKPI icon={FiClock} label="Hồ sơ đã phân công" value={metrics?assigned:null} note="Đang có bác sĩ phụ trách" tone="teal"/></div>
    <div className="ci-admin-analytics"><ClinicalCard title="Phân bố bệnh nhân theo bác sĩ" action={<button type="button" className="ci-text-button" onClick={()=>onNavigate("assignment")}>Quản lý phân công <FiArrowRight aria-hidden="true"/></button>}><ClinicalBars rows={[...assignDoctors].sort((a,b)=>(b.patientCount||0)-(a.patientCount||0)).slice(0,8).map(d=>({name:personName(d).replace(/^GIẢ LẬP\s*[·•-]?\s*/i,""),value:d.patientCount||0}))}/><p className="ci-note">Tối đa 8 bác sĩ có nhiều bệnh nhân nhất theo dữ liệu phân công hiện tại; không thay thế số dư công suất theo ca.</p></ClinicalCard><OperationsPreview onData={setMetrics}/></div>
    <div className="ci-admin-bottom"><ClinicalCard title="Hàng chờ & tiếp nhận gần đây" action={<a className="ci-text-button" href="/routing">Xem hàng đợi <FiArrowRight aria-hidden="true"/></a>}>{queueError?<p role="alert" className="ci-note">Chưa tải được hàng đợi. Mở Điều phối để thử lại.</p>:queue.length?<div className="ci-table-scroll"><table><thead><tr><th>Hồ sơ bệnh nhân</th><th>Trạng thái</th><th>Thời điểm</th></tr></thead><tbody>{queue.map(row=><tr key={row._id}><td><strong>{personName(row.patientId)}</strong><small className="ci-table-sub">#{row._id.slice(-8)}</small></td><td><span className={`ci-status ci-status-${row.routingStatus}`}>{routingLabels[row.routingStatus]||row.routingStatus}</span></td><td className="ci-tabular">{new Date(row.createdAt).toLocaleDateString("vi-VN")}</td></tr>)}</tbody></table></div>:<ClinicalEmpty title="Chưa có hồ sơ trong hàng đợi"/>}</ClinicalCard><ClinicalCard title="Danh sách bác sĩ" action={<button type="button" className="ci-text-button" onClick={()=>onNavigate("users")}>Danh bạ <FiArrowRight aria-hidden="true"/></button>}><div className="ci-doctor-directory">{assignDoctors.slice(0,5).map(d=><button type="button" key={d._id} onClick={()=>onEditDoctor(d)}><span>{personName(d).slice(0,1)}</span><div><strong>{personName(d)}</strong><small className="ci-tabular">{d.patientCount||0} bệnh nhân đang phụ trách</small></div><FiArrowRight aria-hidden="true"/></button>)}</div>{!assignDoctors.length&&<ClinicalEmpty title="Chưa có bác sĩ"/>}</ClinicalCard></div>
  </div>;
}
