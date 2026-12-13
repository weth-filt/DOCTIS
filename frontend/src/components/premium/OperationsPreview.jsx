import { useEffect, useState } from "react";
import { FaArrowRight, FaHospital, FaUserMd, FaClock, FaCheckCircle } from "react-icons/fa";
import API from "../../services/api";
import { readWorkspace } from "../../services/workspaceReads";
import { routingLabels } from "../coordination/routingLabels";
import { RoutingTimeline, StatCard } from "./PremiumPrimitives";
import { ClinicalDonut } from "../clinical/ClinicalCharts";

export default function OperationsPreview({ patient = false, onData }) {
  const [data, setData] = useState(null), [error, setError] = useState(""), [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setError(""); setData(null);
      const me = (await readWorkspace("/v2/routing/me", { signal: controller.signal })).data;
      if (patient) { const care = (await readWorkspace("/care-team", {signal:controller.signal})).data; if (!controller.signal.aborted) setData({me,care}); return; }
      const admin = me.role === "admin";
      const response = await (admin ? readWorkspace("/v2/routing/metrics", { signal: controller.signal }) : API.get("/v2/routing/queue", { signal: controller.signal }));
      if (!controller.signal.aborted) { const value = { me, ...response.data, admin }; setData(value); onData?.(value); }
    })().catch(() => { if (!controller.signal.aborted) setError("Chưa kết nối được dữ liệu điều phối."); });
    return () => controller.abort();
  }, [patient, refresh, onData]);
  const statuses = data?.statuses || Object.entries((data?.rows || []).reduce((counts, row) => ({...counts, [row.routingStatus]: (counts[row.routingStatus] || 0) + 1}), {})).map(([_id,count]) => ({_id,count}));
  const total = statuses.reduce((sum, row) => sum + row.count, 0);
  const assigned = statuses.find(row => row._id === "assigned")?.count || 0;
  return <section className="premium-panel" aria-label="Tổng quan điều phối từ API">
    <div className="premium-panel-heading"><div><span className="premium-eyebrow">CARE CONNECTION</span><h2>{patient ? "Hành trình chăm sóc của bạn" : "Nhịp điều phối chăm sóc"}</h2><p>{patient ? "Theo dõi từng bước, từ lựa chọn cơ sở đến bác sĩ phụ trách." : data?.admin ? "Số liệu trạng thái toàn hệ thống tại lần tải này." : "Trạng thái trong trang hàng việc hiện tại, tối đa 30 hồ sơ."}</p></div><a className="premium-text-link" href="/routing">Mở trung tâm điều phối <FaArrowRight aria-hidden="true"/></a></div>
    {error ? <div role="alert"><p>{error}</p><button className="premium-text-link" type="button" onClick={() => setRefresh(n=>n+1)}>Thử lại</button></div> : !data ? <div className="ci-ops-loading" role="status"><span className="ci-skeleton ci-skeleton-plot" aria-hidden="true"/><span className="ci-sr-only">Đang tải trạng thái điều phối…</span></div> : patient ? <><RoutingTimeline status={data.me.intake?.routingStatus} accepted={Boolean(data.me.intake?.acceptedAt)}/><p className="premium-note">{routingLabels[data.me.intake?.routingStatus] || "Chưa có yêu cầu chăm sóc. Cập nhật địa chỉ tại Bệnh viện và bác sĩ phụ trách để bắt đầu."}</p><div className="premium-care-details"><div><small>Địa chỉ chăm sóc</small><strong>{data.care?.address?.ward ? `Phường ${data.care.address.ward}` : "Chưa cập nhật phường"}</strong><p>{data.care?.address?.address || "Bổ sung địa chỉ để cơ sở tiếp nhận."}</p></div><div><small>Cơ sở & bác sĩ</small><strong>{data.care?.hospital?.name || "Đang chờ lựa chọn cơ sở"}</strong><p>{data.care?.doctor?.fullName || data.care?.doctor?.username || "Bác sĩ xuất hiện sau khi được phân công hợp lệ."}</p></div></div></> : <div className="premium-operations-grid ci-ops-stacked"><div className="premium-distribution">{statuses.length ? <ClinicalDonut label="hồ sơ" rows={statuses.map(row=>({name:routingLabels[row._id]||row._id,value:row.count}))}/> : <p className="premium-note">Chưa có hồ sơ trong phạm vi được cấp quyền. Hàng chờ mới sẽ xuất hiện khi có yêu cầu.</p>}{data.nextCursor && <p className="premium-note">Còn hồ sơ ở trang tiếp theo. Mở trung tâm điều phối để xem thêm.</p>}</div><div className="premium-help ci-ops-control-strip"><div className="ci-ops-strip-head"><h3>{data.admin ? "Vận hành có kiểm soát" : "Bước tiếp theo của bác sĩ"}</h3><span className="ci-ops-strip-pill ci-tabular">{data.admin ? `${assigned}/${total} đã phân công` : `Giới hạn ${data.me.profile?.dailyNewLimit ?? "—"}/ngày`}</span></div><p>{data.admin ? "Bệnh viện xác nhận tiếp nhận, sau đó worker chọn bác sĩ đủ điều kiện theo công suất. Xem Giám sát để kiểm tra đối soát và hàng đợi." : "Nếu có hồ sơ chờ xác nhận, mở Điều phối để nhận hoặc từ chối kèm lý do. Khi chưa được phân công, hồ sơ lâm sàng vẫn được bảo vệ."}</p><p className="ci-ops-strip-sub">{data.admin ? `${assigned} hồ sơ ở trạng thái đã phân công trên ${total} hồ sơ.` : `Giới hạn cấu hình: ${data.me.profile?.dailyNewLimit ?? "chưa có"} ca mới/ngày; không phải công suất còn trống.`}</p></div></div>}
  </section>;
}

export function RoutingStats({ rows = [], metrics }) {
  const count = key => metrics ? metrics.statuses?.find(row=>row._id === key)?.count || 0 : rows.filter(row=>row.routingStatus === key).length;
  return <div className="premium-stat-grid"><StatCard icon={FaHospital} label="Chờ bệnh viện" value={count("awaiting_hospital")} caption={metrics ? "Toàn hệ thống" : "Trong danh sách đang tải"}/><StatCard icon={FaUserMd} label="Chờ bác sĩ" value={count("awaiting_doctor")} tone="blue" caption="Cần bác sĩ xác nhận"/><StatCard icon={FaClock} label="Chờ công suất" value={count("waiting_capacity")} tone="amber" caption="Chưa đủ điều kiện phân bổ"/><StatCard icon={FaCheckCircle} label="Đã phân công" value={count("assigned")} tone="violet" caption={metrics ? "Toàn hệ thống" : "Trong danh sách đang tải"}/></div>;
}
