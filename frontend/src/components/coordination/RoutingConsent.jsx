import { useEffect, useState } from "react";
import API from "../../services/api";

export const defaultConsent = () => ({ sharing: false, careNeedConfirmed: false, geocoding: false, allowAlternate: false, allowUnknownDistance: false, preferredHospitalId: "", maxDistanceKm: 30, population: "adult" });
export default function RoutingConsent({ value, onChange, hospitals = [], disabled = false }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  return <fieldset className="routing-consent" disabled={disabled}>
    <legend>Lựa chọn chăm sóc của bạn</legend>
    <p>Điều phối giúp tìm cơ sở và bác sĩ phụ trách. Bệnh viện vẫn cần xác nhận tiếp nhận; đây chưa phải lịch khám.</p>
    {[["careNeedConfirmed", "Tôi đang có nhu cầu hỗ trợ chăm sóc đái tháo đường type 2."], ["sharing", "Tôi đồng ý chia sẻ hồ sơ cần thiết với cơ sở tiếp nhận và bác sĩ được phân công."], ["geocoding", "Tôi đồng ý gửi địa chỉ tới dịch vụ bản đồ đã cấu hình để ước tính khoảng cách."], ["allowAlternate", "Tôi đồng ý xét cơ sở khác trong phạm vi khoảng cách đã chọn khi cơ sở ưu tiên không còn chỗ."], ["allowUnknownDistance", "Tôi đồng ý xét cơ sở khi chưa xác định được khoảng cách; tôi sẽ đối chiếu địa chỉ trước khi đến."]].map(([key, label]) => <label className="coord-check" key={key}><input type="checkbox" checked={Boolean(value[key])} onChange={e => set(key, e.target.checked)} />{label}</label>)}
    <div className="routing-form-grid"><label>Cơ sở ưu tiên<select value={value.preferredHospitalId || ""} onChange={e => set("preferredHospitalId", e.target.value)}><option value="">Đề xuất cơ sở phù hợp</option>{hospitals.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}</select></label>
    <label>Khoảng cách tối đa (km)<input type="number" min="1" max="500" value={value.maxDistanceKm} onChange={e => set("maxDistanceKm", Number(e.target.value))} /></label>
    <label>Nhóm chăm sóc<select value={value.population} onChange={e => set("population", e.target.value)}><option value="adult">Người lớn</option><option value="child">Trẻ em</option></select></label></div>
    <small>Thiếu tọa độ không có nghĩa là khoảng cách bằng 0. Bạn có thể thay đổi lựa chọn trước khi được tiếp nhận.</small>
  </fieldset>;
}
export function RegistrationRouting({ value, onChange }) {
  const [config, setConfig] = useState(null);
  useEffect(() => { const controller = new AbortController(); API.get("/v2/routing/config", { signal: controller.signal }).then(r => { if (!controller.signal.aborted) setConfig(r.data); }).catch(() => {}); return () => controller.abort(); }, []);
  return config?.enabled ? <div className="coord-panel"><RoutingConsent value={value} onChange={onChange} hospitals={config.hospitals} /></div> : null;
}
