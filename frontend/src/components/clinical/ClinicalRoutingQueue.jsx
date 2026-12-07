import { ClinicalEmpty } from "./ClinicalShell";
import { routingLabels } from "../coordination/routingLabels";

export default function ClinicalRoutingQueue({ rows, selectedId, onSelect }) {
  if (!rows.length) return <ClinicalEmpty title="Chưa có hồ sơ phù hợp" description="Thay đổi bộ lọc hoặc tải lại danh sách trong phạm vi được cấp quyền."/>;
  return <div className="ci-table-scroll ci-routing-table"><table><thead><tr><th>Hồ sơ / bệnh nhân</th><th>Trạng thái</th><th>Tiếp nhận</th><th>Ưu tiên</th><th/></tr></thead><tbody>{rows.map(row=><tr key={row._id} data-selected={selectedId===row._id}><td><strong>{row.patientId?.fullName || row.patientId?.username || `Hồ sơ ${row._id.slice(-8)}`}</strong><small className="ci-table-sub">#{row._id.slice(-8)}</small></td><td><span className={`ci-status ci-status-${row.routingStatus}`}>{routingLabels[row.routingStatus]||row.routingStatus}</span></td><td>{new Date(row.createdAt).toLocaleDateString("vi-VN")}<small className="ci-table-sub">{new Date(row.createdAt).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}</small></td><td>{row.priority||0}</td><td><button type="button" className="ci-text-button" aria-pressed={selectedId===row._id} aria-label={`Xem hồ sơ ${row.patientId?.fullName || row.patientId?.username || row._id.slice(-8)}`} onClick={()=>onSelect(row)}>Chi tiết →</button></td></tr>)}</tbody></table></div>;
}
