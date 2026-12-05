import { useCallback, useEffect, useRef, useState } from "react";
import API from "../../services/api";
import { createRequestKey, errorText } from "./coordinationUtils";
import RoutingConsent, { defaultConsent } from "./RoutingConsent";
import { routingLabels, routingReason } from "./routingLabels";
import "../../CSS/routing.css";
export default function PatientRoutingPanel({ active = true }) {
  const [data, setData] = useState(null), [consent, setConsent] = useState(defaultConsent), [reason, setReason] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const lock = useRef(false), attempt = useRef(null);
  const load = useCallback(async signal => { try { const r = await API.get("/v2/routing/me", { signal }); if (!signal?.aborted) { setData(r.data); setConsent({ ...defaultConsent(), ...(r.data.intake?.consent || {}) }); setError(""); } } catch (e) { if (!signal?.aborted) setError(errorText(e, "Chưa tải được trạng thái điều phối.")); } }, []);
  useEffect(() => { if (!active) return undefined; const c = new AbortController(); load(c.signal); return () => c.abort(); }, [load, active]);
  if (!active) return null;
  const intake = data?.intake;
  const submit = async change => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    const payload = change ? { reason, revision: intake.revision } : { consent, revision: intake.revision };
    const signature = JSON.stringify(payload);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: createRequestKey() };
    try { await API.post(change ? `/v2/routing/intakes/${intake._id}/change-request` : "/v2/routing/request", { ...payload, requestId: attempt.current.key }); attempt.current = null; await load(); setNotice("Đã ghi nhận yêu cầu. Phân công không tạo lịch hẹn khám."); }
    catch (e) { setError(errorText(e, "Chưa gửi được yêu cầu. Hãy tải lại trạng thái trước khi thử lại.")); }
    finally { lock.current = false; setBusy(false); }
  };
  return <section className="coord-panel routing-patient"><h3>Tiến trình điều phối chăm sóc</h3>
    {error && <p role="alert" className="coord-error">{error}</p>}{notice && <p role="status" className="coord-success">{notice}</p>}
    {!data && !error && <p role="status">Đang tải trạng thái…</p>}
    {intake && <><span className="coord-status">{routingLabels[intake.routingStatus]}</span><p>{routingReason(intake.routingReason)}</p>{intake.nextAttemptAt && <p>Lần kiểm tra tiếp theo: {new Date(intake.nextAttemptAt).toLocaleString("vi-VN")}</p>}{intake.routingStatus === "urgent_review" && <p className="coord-warning">Nếu nghi ngờ tình huống cấp cứu, gọi 115 hoặc đến cơ sở cấp cứu thích hợp. Không chờ kết quả điều phối trên ứng dụng.</p>}</>}
    {data && !data.enabled && <p>Điều phối tự động hiện chưa bật. Cơ sở tiếp tục hỗ trợ qua quy trình hiện hành.</p>}
    {data?.enabled && !intake && <p>Cập nhật địa chỉ tại Hồ sơ trước khi yêu cầu hỗ trợ.</p>}
    {data?.enabled && intake && !intake.acceptedAt && <form onSubmit={e => { e.preventDefault(); submit(false); }}><RoutingConsent value={consent} onChange={setConsent} hospitals={data.hospitals} disabled={busy} /><button className="coord-primary" disabled={busy}>Gửi lựa chọn chăm sóc</button></form>}
    {intake?.status === "assigned" && <form onSubmit={e => { e.preventDefault(); submit(true); }}><label>Lý do đề nghị đổi bác sĩ<textarea required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label><button className="coord-secondary" disabled={busy || !reason.trim()}>Gửi yêu cầu xem xét</button><p>Bác sĩ hiện tại tiếp tục phụ trách đến khi cơ sở ghi nhận chuyển giao.</p></form>}
    <button className="coord-secondary" type="button" disabled={busy} onClick={() => load()}>Cập nhật trạng thái</button>
  </section>;
}
