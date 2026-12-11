import ClinicalRoutingQueue from "../components/clinical/ClinicalRoutingQueue";
import RoutingOperations from "../components/coordination/RoutingOperations";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import API from "../services/api";
import PatientRoutingPanel from "../components/coordination/PatientRoutingPanel";
import { HospitalPolicyForm, DoctorProfileForm } from "../components/coordination/RoutingSettings";
import { createRequestKey, errorText } from "../components/coordination/coordinationUtils";
import { routingLabels, routingReason } from "../components/coordination/routingLabels";
import { FaBars, FaCheckCircle, FaColumns, FaExclamationCircle, FaHeartbeat, FaHospital, FaListUl, FaSlidersH, FaChartLine, FaSignOutAlt, FaSyncAlt, FaTimes, FaUserMd } from "react-icons/fa";
import { ThemeChoice, RoutingTimeline } from "../components/premium/PremiumPrimitives";
import { ClinicalShell, ClinicalTopbar, ClinicalConfirm, ClinicalCard, ClinicalEmpty } from "../components/clinical/ClinicalShell";
import { useStudioPreferences } from "../components/studio/StudioPreferences";
import { ClinicalCapacityChart, ClinicalDonut } from "../components/clinical/ClinicalCharts";
import { RoutingStats } from "../components/premium/OperationsPreview";
import "../CSS/coordination.css";
import "../CSS/routing.css";
const idOf = value => String(value?._id || value || "");
const routingFailure = error => errorText(error, "Chưa tải được dữ liệu điều phối. Vui lòng thử lại.");
export default function RoutingWorkspace() {
  const prefs = useStudioPreferences();
  const [pendingDecision, setPendingDecision] = useState(null);
  const [query, setQuery] = useState("");
  const [loadedAt, setLoadedAt] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigationRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.activeElement;
    const panel = navigationRef.current;
    const items = () => [...panel.querySelectorAll('button,a[href]')].filter(node => node.getClientRects().length);
    items()[0]?.focus();
    const keyboard = event => {
      if (event.key === "Escape") { event.preventDefault(); setMenuOpen(false); }
      if (event.key !== "Tab") return;
      const targets = items(), first = targets[0], last = targets.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const media = window.matchMedia?.("(max-width: 800px)");
    const resized = () => { if (!media.matches) setMenuOpen(false); };
    document.addEventListener("keydown", keyboard);
    media?.addEventListener?.("change", resized);
    return () => { document.removeEventListener("keydown", keyboard); media?.removeEventListener?.("change", resized); previous?.focus(); };
  }, [menuOpen]);
  const [me, setMe] = useState(null), [rows, setRows] = useState([]), [cursor, setCursor] = useState(null), [status, setStatus] = useState("");
  const [hospitals, setHospitals] = useState([]), [hospitalId, setHospitalId] = useState(""), [doctors, setDoctors] = useState([]), [doctorCursor, setDoctorCursor] = useState(null), [doctorId, setDoctorId] = useState("");
  const [selectedId, setSelectedId] = useState(""), [reason, setReason] = useState(""), [tab, setTab] = useState("queue"), [metrics, setMetrics] = useState(null), [audit, setAudit] = useState(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [membershipUser, setMembershipUser] = useState("");
  const [policyPreview, setPolicyPreview] = useState(null);
  const lock = useRef(false), attempt = useRef(null);
  const staff = me?.role === "admin" || Boolean(me?.managedHospitalIds?.length), selected = rows.find(r => idOf(r) === selectedId);
  const readQueue = useCallback(async (before, signal) => { const r = await API.get("/v2/routing/queue", { params: { status: status || undefined, before: before || undefined }, signal }); if (!signal?.aborted) { setRows(old => before ? [...old, ...r.data.rows] : r.data.rows); setCursor(r.data.nextCursor); } }, [status]);
  const load = useCallback(async signal => {
    const r = await API.get("/v2/routing/me", { signal }); if (signal?.aborted) return;
    setMe(r.data); setLoadedAt(new Date());
    if (r.data.role !== "user" || r.data.managedHospitalIds.length) await readQueue(null, signal);
    if (r.data.role === "admin" || r.data.managedHospitalIds.length) { const h = await API.get("/v2/routing/hospitals", { signal }); if (!signal?.aborted) { setHospitals(h.data.hospitals); setHospitalId(old => old || idOf(h.data.hospitals[0])); } }
    if (r.data.role === "admin") { const m = await API.get("/v2/routing/metrics", { signal }); if (!signal?.aborted) setMetrics(m.data); }
  }, [readQueue]);
  useEffect(() => { const c = new AbortController(); load(c.signal).catch(e => { if (!c.signal.aborted) setError(errorText(e, "Chưa tải được không gian điều phối.")); }); return () => c.abort(); }, [load]);
  const loadDoctors = useCallback(async (after, signal) => { if (!hospitalId || !staff) return; const r = await API.get(`/v2/routing/hospitals/${hospitalId}/doctors`, { params: { after }, signal }); if (!signal?.aborted) { setDoctors(old => after ? [...old, ...r.data.doctors] : r.data.doctors); setDoctorCursor(r.data.nextCursor); } }, [hospitalId, staff]);
  useEffect(() => { const c = new AbortController(); setDoctorId(""); loadDoctors(null, c.signal).catch(e => { if (!c.signal.aborted) setError(routingFailure(e)); }); return () => c.abort(); }, [loadDoctors]);
  if (!localStorage.getItem("token")) return <Navigate to="/" replace />;
  const save = async (path, payload, method = "post") => {
    if (lock.current) return; lock.current = true; setBusy(true); setError(""); setNotice("");
    const signature = JSON.stringify({ path, payload });
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: createRequestKey() };
    try { await API[method](`/v2/routing${path}`, { ...payload, requestId: attempt.current.key }); attempt.current = null; await load(); if (staff && hospitalId) await loadDoctors(); setNotice("Đã lưu thay đổi và lịch sử điều phối."); }
    catch (e) { setError(errorText(e, "Chưa lưu được. Tải lại để kiểm tra phiên bản hồ sơ.")); }
    finally { lock.current = false; setBusy(false); }
  };
  const act = action => {
    const path = `/intakes/${selected._id}/${action}`;
    const payload = { revision: selected.revision, reason, ...(doctorId ? { doctorId } : {}) };
    if (action === "end-care") setPendingDecision({ path, payload, name: selected.patientId?.fullName || selected.patientId?.username || `#${selected._id.slice(-8)}` });
    else return save(path, payload);
  };
  const hospital = hospitals.find(h => idOf(h) === hospitalId), doctor = doctors.find(d => idOf(d) === doctorId);
  const activePolicy = policyPreview && policyPreview._hospitalId === hospitalId ? policyPreview.policy : hospital?.routingPolicy;
  const showAudit = async () => { try { setAudit((await API.get(`/v2/routing/intakes/${selectedId}/decisions`)).data.decisions); } catch (e) { setError(routingFailure(e)); } };
  const roleLabel = !me ? "Đang xác minh quyền" : staff && me.role !== "admin" ? "Quản trị bệnh viện" : me.role === "admin" ? "Quản trị hệ thống" : me.role === "doctor" ? "Bác sĩ" : "Bệnh nhân";
  const selectTab = value => { setTab(value); setMenuOpen(false); };
  const filteredRows = rows.filter(row => `${row.patientId?.fullName || ""} ${row.patientId?.username || ""} ${row._id} ${row.wardId?.name || ""} ${row.hospitalId?.name || ""}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));
  const selectedName = selected ? (selected.patientId?.fullName || selected.patientId?.username || `Hồ sơ #${selected._id.slice(-8)}`) : "";
  const selectedHospitalName = selected?.hospitalId?.name || hospital?.name || "";
  return <ClinicalShell role="routing" className="premium-routing" data-menu-open={menuOpen}>
    {menuOpen && <button type="button" className="premium-routing-backdrop" aria-label="Đóng điều hướng" onClick={()=>setMenuOpen(false)}/> }
    <aside ref={navigationRef} role={menuOpen ? "dialog" : undefined} aria-modal={menuOpen ? "true" : undefined} className="premium-routing-side" aria-label="Điều hướng điều phối">
      <div className="ci-sidebar-head">
        <Link className="premium-routing-brand" to="/routing"><FaHeartbeat aria-hidden="true"/><span>DOCTIS<small>CLINICAL ROUTING</small></span></Link>
        <button
          type="button"
          className="ci-sidebar-rail-toggle"
          onClick={prefs.toggleSidebarCollapsed}
          aria-pressed={prefs.sidebarCollapsed}
          aria-label={prefs.sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          title={prefs.sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
        >
          ‹
        </button>
      </div>
      <span className="premium-eyebrow">KHÔNG GIAN ĐIỀU PHỐI</span>
      <nav aria-label="Chức năng điều phối">
        <button type="button" title="Hàng chờ chăm sóc" aria-current={tab === "queue" ? "page" : undefined} onClick={()=>selectTab("queue")}><FaListUl aria-hidden="true"/> <span>Hàng chờ chăm sóc</span></button>
        {(staff || me?.role === "doctor") && <button type="button" title="Chính sách & công suất" aria-current={tab === "settings" ? "page" : undefined} onClick={()=>selectTab("settings")}><FaSlidersH aria-hidden="true"/> <span>Chính sách & công suất</span></button>}
        {me?.role === "admin" && <button type="button" title="Giám sát vận hành" aria-current={tab === "monitor" ? "page" : undefined} onClick={()=>selectTab("monitor")}><FaChartLine aria-hidden="true"/> <span>Giám sát vận hành</span></button>}
        {me && (!staff || me.role === "admin") && <Link title="Về tổng quan" to={me?.role === "admin" ? "/admin" : me?.role === "doctor" ? "/doctor" : "/dashboard"}><FaHospital aria-hidden="true"/> <span>Về tổng quan</span></Link>}
      </nav>
      <div className="ci-routing-side-bottom">
        <div className="premium-help ci-routing-side-note">
          <h3>Tiếp nhận → phân công</h3>
          <p>Bệnh viện xác nhận hồ sơ trước. Worker sau đó cân bằng tải giữa các bác sĩ đủ điều kiện.</p>
        </div>
        <footer>
          <div className="premium-routing-user"><strong>{roleLabel}</strong><span title={hospital?.name || "Dữ liệu trong phạm vi được cấp quyền"}>{hospital?.name || "Dữ liệu trong phạm vi được cấp quyền"}</span></div>
          <button className="coord-secondary ci-routing-logout" type="button" title="Đăng xuất" onClick={()=>{localStorage.removeItem("token");localStorage.removeItem("user");window.location.assign("/");}}><FaSignOutAlt aria-hidden="true"/> <span>Đăng xuất</span></button>
          <button className="premium-routing-menu" type="button" onClick={()=>setMenuOpen(false)}>Đóng menu</button>
        </footer>
      </div>
    </aside>
    <div className="premium-routing-main">
      <ClinicalTopbar className="premium-routing-top">
        <div className="ci-routing-top-left">
          <button type="button" className="premium-routing-menu" aria-label="Mở điều hướng điều phối" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}><FaBars aria-hidden="true"/></button>
          <span className="ci-routing-breadcrumb">DOCTIS / {roleLabel.toUpperCase()}</span>
        </div>
        <div className="ci-routing-top-tools">
          <button type="button" className="ci-collapse-btn" onClick={prefs.toggleSidebarCollapsed} aria-pressed={prefs.sidebarCollapsed} aria-label={prefs.sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"} title={prefs.sidebarCollapsed ? "Mở rộng điều hướng" : "Thu gọn điều hướng"}><FaColumns aria-hidden="true"/></button>
          <ThemeChoice/>
        </div>
      </ClinicalTopbar>
      <main id="clinical-content" className="routing-workspace">
        <header className="ci-routing-header">
          <div className="ci-routing-header-copy">
            <h1>Điều phối chăm sóc</h1>
            <p>{me && (staff || me.role === "doctor") ? (metrics ? "Tổng quan toàn hệ thống tại lần tải này." : "Tiếp nhận rõ ràng · Công suất kiểm soát trong danh sách đang tải.") : "Theo dõi yêu cầu tiếp nhận và bác sĩ phụ trách của bạn."}</p>
          </div>
          <div className="ci-routing-header-actions">
            {me && <span className={`coord-status ${!me.enabled ? "is-off" : me.paused ? "is-paused" : "is-on"}`}>{!me.enabled ? "Tự động đang tắt" : me.paused ? "Đang tạm dừng" : "Tự động đã bật"}</span>}
            {loadedAt && <span className="ci-routing-loaded ci-tabular" title="Trạng thái cấu hình không thay thế heartbeat của worker">Tải lúc {loadedAt.toLocaleTimeString("vi-VN")}</span>}
            <button className="coord-secondary ci-refresh-btn" type="button" disabled={busy} onClick={() => load().catch(e => setError(routingFailure(e)))}><FaSyncAlt aria-hidden="true"/> Tải lại</button>
          </div>
        </header>

        {error && <div role="alert" className="coord-error ci-routing-toast is-error"><FaExclamationCircle aria-hidden="true"/><span>{error}</span><button type="button" aria-label="Đóng thông báo lỗi" onClick={()=>setError("")}><FaTimes aria-hidden="true"/></button></div>}
        {notice && <div role="status" className="coord-success ci-routing-toast is-success"><FaCheckCircle aria-hidden="true"/><span>{notice}</span><button type="button" aria-label="Đóng thông báo" onClick={()=>setNotice("")}><FaTimes aria-hidden="true"/></button></div>}
        {!me && <div role="status" className="ci-routing-loading"><span className="ci-skeleton ci-skeleton-plot" aria-hidden="true"/><span className="ci-sr-only">Đang tải quyền và dữ liệu…</span></div>}

        {me && (staff || me.role === "doctor") && <RoutingStats rows={rows} metrics={metrics}/>}
        {me?.role === "user" && !staff && <PatientRoutingPanel />}

        {(staff || me?.role === "doctor") && <>
          <div className="ci-routing-subbar">
            <nav role="tablist" className="coord-tabs" aria-label="Điều phối">
              <button role="tab" aria-selected={tab === "queue"} onClick={() => setTab("queue")}>Hàng chờ và công việc</button>
              <button role="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}>{staff ? "Chính sách và công suất" : "Lịch và tình trạng"}</button>
              {me.role === "admin" && <button role="tab" aria-selected={tab === "monitor"} onClick={() => setTab("monitor")}>Giám sát</button>}
            </nav>
            {loadedAt && <span className="ci-note ci-routing-worker-note">Cấu hình hiển thị không thay thế heartbeat của worker.</span>}
          </div>

          {tab === "queue" && <div className="routing-layout ci-routing-master-detail">
            <section className="coord-panel ci-queue-panel">
              <div className="ci-panel-head">
                <h2>{staff ? "Hồ sơ tiếp nhận" : "Hàng việc của tôi"}</h2>
                <span className="ci-count-pill ci-tabular">{filteredRows.length}/{rows.length}</span>
              </div>
              <div className="ci-routing-filters">
                <label>Lọc trạng thái
                  <select value={status} onChange={e => { setSelectedId(""); setStatus(e.target.value); }}>
                    <option value="">Tất cả trạng thái</option>
                    {Object.entries(routingLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label className="ci-queue-search">Tìm trong danh sách đã tải
                  <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên, phường hoặc mã hồ sơ"/>
                </label>
              </div>
              <ClinicalRoutingQueue rows={filteredRows} selectedId={selectedId} onSelect={row=>{setSelectedId(row._id);setAudit(null);setReason("");if(staff&&row.hospitalId)setHospitalId(idOf(row.hospitalId));}}/>
              {cursor && <div className="ci-queue-more"><button className="coord-secondary" type="button" onClick={() => readQueue(cursor).catch(e => setError(routingFailure(e)))}>Xem thêm</button></div>}
            </section>

            <section className="coord-panel ci-detail-panel">
              {!selected ? <div className="ci-detail-empty-wrap">
                <ClinicalEmpty title="Chọn hồ sơ để xử lý" description="Chọn một bệnh nhân ở danh sách hàng chờ bên trái để xem tiến trình điều phối, kiểm tra bác sĩ đủ điều kiện và ghi nhận quyết định."/>
                {rows.length > 0 && <div className="ci-detail-summary-strip" aria-label="Tóm tắt danh sách hiện tại">
                  <div><span>Đang hiển thị</span><strong className="ci-tabular">{filteredRows.length} hồ sơ</strong></div>
                  <div><span>Chờ xác nhận</span><strong className="ci-tabular">{rows.filter(r => ["awaiting_hospital", "awaiting_doctor"].includes(r.routingStatus)).length}</strong></div>
                  <div><span>Đã phân công</span><strong className="ci-tabular">{rows.filter(r => r.routingStatus === "assigned").length}</strong></div>
                </div>}
              </div> : <div className="ci-detail-inspector">
                <header className="ci-detail-head">
                  <div className="ci-detail-identity">
                    <span className="ci-detail-avatar" aria-hidden="true">{String(selectedName).replace(/^GIẢ LẬP\s*[·•-]?\s*/i, "").slice(0, 1).toUpperCase() || "H"}</span>
                    <div>
                      <div className="ci-detail-title-row">
                        <h2>{selectedName}</h2>
                        <span className={`ci-status ci-status-${selected.routingStatus}`}>{routingLabels[selected.routingStatus] || selected.routingStatus}</span>
                      </div>
                      <p className="ci-detail-meta ci-tabular">Mã #{selected._id.slice(-8)} · Phiên bản {selected.revision} · {selected.acceptedAt ? "Đã xác nhận tiếp nhận" : "Chưa xác nhận tiếp nhận"}{selectedHospitalName ? ` · ${selectedHospitalName}` : ""}</p>
                    </div>
                  </div>
                </header>

                <RoutingTimeline status={selected.routingStatus} accepted={Boolean(selected.acceptedAt)}/>

                <div className="ci-detail-callout">
                  <strong>Trạng thái & lý do điều phối</strong>
                  <p>{routingReason(selected.routingReason)}</p>
                </div>

                <div className="ci-detail-form-grid">
                  <label className="ci-detail-reason-field">Lý do / ghi nhận quyết định
                    <textarea rows={2} value={reason} maxLength={1000} placeholder="Nhập ghi chú hoặc lý do đối chiếu trước khi xác nhận/từ chối…" onChange={e => setReason(e.target.value)} />
                  </label>
                  {staff && <label className="ci-detail-doctor-field">Bác sĩ cùng cơ sở
                    <select value={doctorId} onChange={e => setDoctorId(e.target.value)}>
                      <option value="">Chọn bác sĩ khi phân công ({doctors.length})</option>
                      {doctors.map(d => <option key={d._id} value={d._id}>{d.fullName || d.username}{d.profile?.acceptingPatients ? " · Đang nhận" : " · Chưa nhận"}</option>)}
                    </select>
                  </label>}
                </div>

                <div className="routing-actions ci-detail-actions">
                  {staff && selected.routingStatus === "awaiting_hospital" && <><button disabled={busy} className="coord-primary" onClick={() => act("accept")}>Xác nhận tiếp nhận</button><button disabled={busy || !reason.trim()} className="coord-secondary" onClick={() => act("decline")}>Từ chối tiếp nhận</button></>}
                  {staff && selected.status === "accepted" && <button disabled={busy || !doctorId || !reason.trim()} className="coord-primary" onClick={() => act("assign")}>Ghi nhận phân công</button>}
                  {me.role === "doctor" && selected.routingStatus === "awaiting_doctor" && <><button disabled={busy} className="coord-primary" onClick={() => act("doctor-confirm")}>Nhận hồ sơ</button><button disabled={busy || !reason.trim()} className="coord-secondary" onClick={() => act("doctor-decline")}>Từ chối, nêu lý do</button></>}
                  {selected.status === "assigned" && <button disabled={busy} className="coord-primary" onClick={() => act("complete-work")}>Hoàn thành công việc</button>}
                  {staff && selected.routingStatus === "change_requested" && <><button disabled={busy || !reason.trim()} className="coord-primary" onClick={() => act("approve-change")}>Duyệt chuyển giao</button><button disabled={busy || !reason.trim()} className="coord-secondary" onClick={() => act("reject-change")}>Giữ phân công, phản hồi</button></>}
                  {staff && selected.status !== "assigned" && <button disabled={busy || !reason.trim()} className="coord-secondary" onClick={() => act("retry")}>Đưa lại vào hàng chờ</button>}
                  {staff && <><button disabled={busy || !reason.trim()} className="coord-secondary" onClick={() => act("urgent-review")}>Chuyển hỗ trợ khẩn</button><button disabled={busy || !reason.trim()} className="coord-danger" onClick={() => act("end-care")}>Ghi nhận kết thúc theo dõi</button><button className="coord-secondary" type="button" onClick={showAudit}>Lịch sử quyết định</button></>}
                </div>
                <p className="ci-note">Hoàn thành công việc giữ nguyên bác sĩ theo dõi. Chỉ kết thúc theo dõi khi có quyết định thực tế của cơ sở.</p>
                {audit && <ol className="routing-audit">{audit.map(a => <li key={a._id}><div className="ci-audit-head"><strong className="ci-tabular">{new Date(a.createdAt).toLocaleString("vi-VN")}</strong><span>{a.action} · {a.outcome}</span></div>{a.reason && <p>{a.reason}</p>}{a.candidates?.map(c => <p className="ci-audit-candidate" key={c._id}><code>#{idOf(c.entityId).slice(-8)}</code>: {c.eligible ? "Đủ điều kiện" : c.reasons.join(", ")} · {c.distanceKm == null ? "Khoảng cách chưa xác định" : `${c.distanceKm} km (ước tính)`}</p>)}</li>)}</ol>}
              </div>}
            </section>
          </div>}

          {tab === "settings" && (
            staff ? (
              <div className="ci-policy-workspace">
                {hospital ? (
                  <div className="ci-policy-columns">
                    <div className="ci-policy-main-col">
                      <HospitalPolicyForm
                        key={`${hospital._id}:${hospital.routingPolicy.version}`}
                        hospital={hospital}
                        isAdmin={me.role === "admin"}
                        busy={busy}
                        onPolicyPreview={(next) => setPolicyPreview({ _hospitalId: hospital._id, policy: next })}
                        hospitalPicker={
                          <label className="ci-policy-field">
                            <span className="ci-field-label">Cơ sở quản lý</span>
                            <select
                              className="ci-input-40"
                              value={hospitalId}
                              onChange={(e) => {
                                setHospitalId(e.target.value);
                                setPolicyPreview(null);
                              }}
                            >
                              {hospitals.map((h) => (
                                <option value={h._id} key={h._id}>
                                  {h.name}
                                </option>
                              ))}
                            </select>
                            <small className="ci-field-feedback">Chọn cơ sở để cấu hình chính sách tiếp nhận</small>
                          </label>
                        }
                        onSave={(body) => save(`/hospitals/${hospital._id}/policy`, body, "put")}
                      />
                    </div>

                    <aside className="ci-policy-side-col" aria-label="Tóm tắt chính sách và bác sĩ phụ trách">
                      {/* Tóm tắt chính sách */}
                      <section className="ci-policy-card ci-policy-summary-card">
                        <header className="ci-policy-card-head">
                          <div className="ci-policy-title-group">
                            <span className="ci-eyebrow">TÓM TẮT CHÍNH SÁCH</span>
                            <h4>{hospital.name}</h4>
                          </div>
                        </header>
                        <dl className="ci-policy-summary-list">
                          <div>
                            <dt>Trạng thái</dt>
                            <dd>
                              <span className={`ci-status ${activePolicy?.enabled ? "ci-status-assigned" : ""}`}>
                                {activePolicy?.enabled ? "Đang nhận điều phối" : "Đang tắt"}
                              </span>
                            </dd>
                          </div>
                          <div>
                            <dt>Hồ sơ mới/ngày</dt>
                            <dd className="ci-tabular">{activePolicy?.dailyNewLimit ?? 0} hồ sơ</dd>
                          </div>
                          <div>
                            <dt>Đơn vị việc/ca</dt>
                            <dd className="ci-tabular">{activePolicy?.shiftWorkUnits ?? 0} đơn vị</dd>
                          </div>
                          <div>
                            <dt>Phạm vi · Giữ chỗ</dt>
                            <dd className="ci-tabular">
                              {activePolicy?.maxDistanceKm ?? 0} km · {activePolicy?.reservationMinutes ?? 0} phút
                            </dd>
                          </div>
                          <div>
                            <dt>Ca làm việc</dt>
                            <dd className="ci-tabular">{activePolicy?.shifts?.length ?? 0} ca đã thiết lập</dd>
                          </div>
                        </dl>
                      </section>

                      {/* 6. BÁC SĨ PHỤ TRÁCH */}
                      <section className="ci-policy-card ci-doctor-assign-card">
                        <header className="ci-policy-card-head">
                          <div className="ci-policy-title-group">
                            <span className="ci-eyebrow">6 · BÁC SĨ PHỤ TRÁCH</span>
                            <div className="ci-policy-title-row">
                              <h4>Bác sĩ tại cơ sở</h4>
                              <span className="ci-count-pill ci-tabular">{doctors.length} BS</span>
                            </div>
                            <p className="ci-policy-sub">Chọn bác sĩ để thiết lập lịch trực, ngày nghỉ và giới hạn nhận ca.</p>
                          </div>
                        </header>

                        <label className="ci-policy-field">
                          <span className="ci-field-label">Bác sĩ</span>
                          <select
                            className="ci-input-40"
                            value={doctorId}
                            onChange={(e) => setDoctorId(e.target.value)}
                          >
                            <option value="">Chọn bác sĩ ({doctors.length})</option>
                            {doctors.map((d) => (
                              <option value={d._id} key={d._id}>
                                {d.fullName || d.username}
                                {d.profile?.acceptingPatients ? " · Đang nhận" : " · Chưa nhận"}
                              </option>
                            ))}
                          </select>
                        </label>

                        {doctorCursor && (
                          <button
                            className="ci-button secondary ci-w-full ci-mt-8"
                            type="button"
                            onClick={() => loadDoctors(doctorCursor).catch((e) => setError(routingFailure(e)))}
                          >
                            Tải thêm bác sĩ
                          </button>
                        )}

                        {doctor ? (
                          <div className="ci-mt-16">
                            <DoctorProfileForm
                              key={`${doctor._id}:${doctor.profile?.revision || 0}`}
                              profile={doctor.profile}
                              manager
                              busy={busy}
                              onSave={(body) => save(`/doctors/${doctor._id}/profile`, body, "put")}
                            />
                          </div>
                        ) : (
                          <div className="ci-doctor-empty-hint">
                            <FaUserMd aria-hidden="true" />
                            <span>Chọn một bác sĩ trong danh sách trên để xem và cập nhật lịch trực, công suất cá nhân.</span>
                          </div>
                        )}
                      </section>

                      {/* Ghi chú Tiếp nhận → phân công */}
                      <section className="ci-policy-card ci-workflow-note-card">
                        <h4>Tiếp nhận → phân công</h4>
                        <p>
                          Bệnh viện xác nhận tiếp nhận hồ sơ trước. Sau bước này, routing worker mới tự động cân bằng tải và đề xuất bác sĩ đủ điều kiện trong ca trực.
                        </p>
                      </section>

                      {/* Ủy quyền quản lý cơ sở (Admin) */}
                      {me.role === "admin" && (
                        <form
                          className="ci-policy-card ci-membership-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            save(`/memberships/${membershipUser}`, { hospitalId, active: true }, "put");
                          }}
                        >
                          <header className="ci-policy-card-head">
                            <div className="ci-policy-title-group">
                              <span className="ci-eyebrow">QUẢN TRỊ ỦY QUYỀN</span>
                              <h4>Ủy quyền quản lý cơ sở</h4>
                            </div>
                          </header>
                          <label className="ci-policy-field">
                            <span className="ci-field-label">Mã tài khoản (24 ký tự hex)</span>
                            <input
                              className="ci-input-40 ci-tabular"
                              required
                              pattern="[a-fA-F0-9]{24}"
                              placeholder="Ví dụ: 65f0a1b2c3d4e5f60718293a"
                              value={membershipUser}
                              onChange={(e) => setMembershipUser(e.target.value)}
                            />
                            <small className="ci-field-feedback">Tra cứu mã tài khoản trong mục Người dùng</small>
                          </label>
                          <div className="ci-membership-actions">
                            <button className="ci-button" disabled={busy || !hospitalId}>
                              Cấp quyền cơ sở
                            </button>
                            <button
                              type="button"
                              className="ci-button secondary"
                              disabled={busy || !hospitalId || !/^[a-f\d]{24}$/i.test(membershipUser)}
                              onClick={() => save(`/memberships/${membershipUser}`, { hospitalId, active: false }, "put")}
                            >
                              Thu hồi quyền
                            </button>
                          </div>
                        </form>
                      )}
                    </aside>
                  </div>
                ) : (
                  <ClinicalEmpty title="Chưa có cơ sở được ủy quyền" description="Tài khoản hiện tại chưa được gắn quyền quản lý cơ sở y tế nào." />
                )}
              </div>
            ) : (
              <div className="ci-policy-workspace ci-policy-single">
                <section className="ci-policy-card">
                  <header className="ci-policy-card-head">
                    <div className="ci-policy-title-group">
                      <span className="ci-eyebrow">CẤU HÌNH CÁ NHÂN</span>
                      <h3>Lịch và công suất bác sĩ</h3>
                    </div>
                  </header>
                  <DoctorProfileForm
                    key={me.profile?.revision || 0}
                    profile={me.profile}
                    busy={busy}
                    onSave={(body) => save(`/doctors/${me.userId}/profile`, body, "put")}
                  />
                </section>
              </div>
            )
          )}

          {tab === "monitor" && metrics && <section className="coord-panel ci-monitor-panel"><RoutingOperations operations={metrics.operations} assignmentLatency={metrics.assignmentLatency} /><h2>Hàng chờ và công suất</h2><ClinicalCard title="Công việc và giới hạn theo ca"><ClinicalCapacityChart counters={metrics.capacities}/></ClinicalCard><div className="routing-metrics">{metrics.statuses.map(s => <article key={s._id}><small>{routingLabels[s._id] || s._id}</small><strong className="ci-tabular">{s.count}</strong></article>)}</div><p className="ci-note">Thời gian đến phân công p50: {metrics.assignmentLatency.p50Ms == null ? "Chưa có mẫu" : `${Math.round(metrics.assignmentLatency.p50Ms / 1000)} giây`} · p95: {metrics.assignmentLatency.p95Ms == null ? "Chưa có mẫu" : `${Math.round(metrics.assignmentLatency.p95Ms / 1000)} giây`} (gồm thời gian chờ xác nhận bên ngoài).</p><div className="routing-table"><table><thead><tr><th>Trạng thái job</th><th>Số lượng</th><th>Lượt xử lý</th><th>Cũ nhất</th></tr></thead><tbody>{metrics.jobs.map(j => <tr key={j._id}><td>{j._id}</td><td className="ci-tabular">{j.count}</td><td className="ci-tabular">{j.attempts}</td><td className="ci-tabular">{new Date(j.oldest).toLocaleString("vi-VN")}</td></tr>)}</tbody></table><table><thead><tr><th>Bác sĩ</th><th>Ca</th><th>Ca mới / giới hạn</th><th>Công việc / công suất</th></tr></thead><tbody>{metrics.capacities.map(c => <tr key={c._id}><td><code>#{idOf(c.doctorId).slice(-8)}</code></td><td>{c.shiftKey}</td><td className="ci-tabular">{c.assignedToday + c.reserved} / {c.newCaseLimit}</td><td className="ci-tabular">{c.pendingWorkUnits + c.reservedWorkUnits} / {c.capacityUnits}</td></tr>)}</tbody></table></div><label>Lý do dừng hoặc tiếp tục<textarea rows={2} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><div className="routing-actions"><button className="coord-primary" disabled={busy || !reason.trim()} onClick={() => save("/control", { revision: metrics.control.revision, paused: !metrics.control.paused, reason }, "put")}>{metrics.control.paused ? "Tiếp tục nhận ca" : "Tạm dừng nhận ca"}</button></div><p className="ci-note">Worker ngừng lấy việc mới khi tạm dừng; chỗ giữ hết hạn được giải phóng. Phân công hợp lệ được giữ nguyên.</p></section>}
        </>}

        {tab === "queue" && staff && <div className="ci-routing-support"><ClinicalCard title="Bác sĩ tại cơ sở"><p className="ci-note">{hospital?.name} · Giới hạn cấu hình; không phải công suất còn trống. Hệ thống kiểm tra điều kiện khi phân công.</p><div className="ci-table-scroll"><table><thead><tr><th>Bác sĩ</th><th>Nhận bệnh</th><th>Giới hạn ca mới</th><th>Đơn vị công suất</th></tr></thead><tbody>{doctors.map(d=><tr key={d._id}><td><strong>{d.fullName||d.username}</strong></td><td><span className={`ci-status ${d.profile?.acceptingPatients?"ci-status-assigned":""}`}>{d.profile?.acceptingPatients?"Đang nhận":"Chưa nhận"}</span></td><td className="ci-tabular">{d.profile?.dailyNewLimit??"Chưa cấu hình"}</td><td className="ci-tabular">{d.profile?.shiftWorkUnits??"Chưa cấu hình"}</td></tr>)}</tbody></table></div>{doctorCursor&&<button type="button" className="ci-text-button" onClick={()=>loadDoctors(doctorCursor).catch(e=>setError(routingFailure(e)))}>Tải thêm bác sĩ</button>}</ClinicalCard><ClinicalCard title="Phân bố trạng thái"><ClinicalDonut label="hồ sơ" rows={metrics?metrics.statuses.map(s=>({name:routingLabels[s._id]||s._id,value:s.count})):Object.entries(rows.reduce((all,r)=>({...all,[r.routingStatus]:(all[r.routingStatus]||0)+1}),{})).map(([key,value])=>({name:routingLabels[key]||key,value}))}/></ClinicalCard></div>}
      </main>
    </div>
  {pendingDecision&&<ClinicalConfirm title="Kết thúc theo dõi hồ sơ?" description="Chỉ xác nhận khi cơ sở đã có quyết định thực tế. Thao tác này khác với hoàn thành công việc." busy={busy} onClose={()=>setPendingDecision(null)} onConfirm={async()=>{await save(pendingDecision.path,pendingDecision.payload);setPendingDecision(null);}}><strong>{pendingDecision.name}</strong><blockquote>{pendingDecision.payload.reason}</blockquote><p>Phiên bản hồ sơ: {pendingDecision.payload.revision}</p></ClinicalConfirm>}
  </ClinicalShell>;
}
