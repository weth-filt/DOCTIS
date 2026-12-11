import { ClinicalEmpty } from "./ClinicalShell";
import { routingLabels } from "../coordination/routingLabels";

export default function ClinicalRoutingQueue({ rows, selectedId, onSelect }) {
  if (!rows.length) return <ClinicalEmpty title="Chưa có hồ sơ phù hợp" description="Thay đổi bộ lọc hoặc tải lại danh sách trong phạm vi được cấp quyền."/>;
  return <div className="ci-routing-table" role="region" aria-label="Danh sách hồ sơ điều phối">
    <ul className="ci-queue-list">
      {rows.map(row => {
        const name = row.patientId?.fullName || row.patientId?.username || `Hồ sơ ${row._id.slice(-8)}`;
        const initial = String(name).replace(/^GIẢ LẬP\s*[·•-]?\s*/i, "").trim().slice(0, 1).toUpperCase() || "H";
        const locality = row.wardId?.name || row.patientWard || row.ward || row.hospitalId?.name || "";
        const selected = selectedId === row._id;
        const created = new Date(row.createdAt);
        const timeStr = `${created.toLocaleDateString("vi-VN")} · ${created.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
        return <li key={row._id} className="ci-queue-item" data-selected={selected}>
          <button
            type="button"
            className="ci-queue-row-btn"
            aria-pressed={selected}
            aria-label={`Xem hồ sơ ${row.patientId?.fullName || row.patientId?.username || row._id.slice(-8)}`}
            onClick={() => onSelect(row)}
          >
            <span className="ci-queue-avatar" aria-hidden="true">{initial}</span>
            <span className="ci-queue-main">
              <span className="ci-queue-title-line">
                <strong>{name}</strong>
                <small className="ci-tabular">#{row._id.slice(-8)}</small>
              </span>
              <span className="ci-queue-meta-line">
                {locality && <span className="ci-queue-locality">{locality}</span>}
                <time className="ci-tabular" dateTime={row.createdAt}>{timeStr}</time>
              </span>
            </span>
            <span className="ci-queue-side">
              <span className={`ci-status ci-status-${row.routingStatus}`}>{routingLabels[row.routingStatus] || row.routingStatus}</span>
              {Number(row.priority) > 0 && <small className="ci-queue-priority ci-tabular">Ưu tiên {row.priority}</small>}
            </span>
          </button>
        </li>;
      })}
    </ul>
  </div>;
}
