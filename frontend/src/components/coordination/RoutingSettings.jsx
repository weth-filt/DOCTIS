import { useEffect, useMemo, useRef, useState } from "react";
import {
  FiAlertCircle,
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiInfo,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSliders,
  FiTrash2,
} from "react-icons/fi";

const WEEKDAY_CHIPS = [
  [1, "T2", "Thứ Hai"],
  [2, "T3", "Thứ Ba"],
  [3, "T4", "Thứ Tư"],
  [4, "T5", "Thứ Năm"],
  [5, "T6", "Thứ Sáu"],
  [6, "T7", "Thứ Bảy"],
  [0, "CN", "Chủ Nhật"],
];

function formatDecimal(num, digits = 2) {
  const n = Number(num);
  if (!Number.isFinite(n)) return "0.00";
  return n.toFixed(digits);
}

function cloneJson(value) {
  return value ? JSON.parse(JSON.stringify(value)) : value;
}

export function ToggleSwitch({ label, hint, value, onChange, disabled = false }) {
  return (
    <label className={`ci-toggle-card ${value ? "is-on" : ""} ${disabled ? "is-disabled" : ""}`}>
      <div className="ci-toggle-copy">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </div>
      <span className="ci-toggle-control">
        <input
          type="checkbox"
          role="switch"
          aria-checked={Boolean(value)}
          checked={Boolean(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="ci-toggle-track" aria-hidden="true">
          <span className="ci-toggle-thumb" />
        </span>
      </span>
    </label>
  );
}

export function ShiftEditor({ value = [], onChange }) {
  const [showTip, setShowTip] = useState(false);
  const update = (index, patch) =>
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const toggleDay = (index, shift, dayNum) => {
    const active = shift.weekdays?.includes(dayNum);
    const nextDays = active
      ? shift.weekdays.filter((d) => d !== dayNum)
      : [...(shift.weekdays || []), dayNum];
    update(index, { weekdays: nextDays });
  };

  return (
    <section className="ci-policy-card ci-shifts-section">
      <header className="ci-policy-card-head">
        <div className="ci-policy-title-group">
          <div className="ci-policy-title-row">
            <h4>Ca làm việc · Giờ Việt Nam</h4>
            <span className="ci-count-pill ci-tabular">{value.length} ca</span>
            <button
              type="button"
              className="ci-info-tip-btn"
              aria-label="Giải thích quy tắc ca làm việc 24 giờ và ca qua đêm"
              aria-expanded={showTip}
              title="Giờ bắt đầu bằng giờ kết thúc nghĩa là ca 24 giờ. Ca qua nửa đêm thuộc ngày bắt đầu."
              onClick={() => setShowTip((v) => !v)}
            >
              <FiInfo aria-hidden="true" />
            </button>
          </div>
          <p className="ci-policy-sub">Thiết lập khung giờ trực và các ngày áp dụng trong tuần.</p>
        </div>
      </header>

      {showTip && (
        <div className="ci-inline-tip" role="note">
          <FiInfo aria-hidden="true" />
          <span>Giờ bắt đầu bằng giờ kết thúc nghĩa là ca 24 giờ. Ca qua nửa đêm thuộc ngày bắt đầu.</span>
        </div>
      )}

      {value.length === 0 ? (
        <div className="ci-shift-empty">
          <FiClock aria-hidden="true" />
          <span>Chưa có ca làm việc nào được cấu hình. Nhấn &ldquo;Thêm ca&rdquo; bên dưới để tạo khung giờ tiếp nhận.</span>
        </div>
      ) : (
        <div className="ci-shift-list">
          {value.map((shift, i) => {
            const is24h = shift.start && shift.start === shift.end;
            const isOvernight = shift.start && shift.end && shift.end < shift.start;
            return (
              <div className="routing-shift ci-shift-card" key={shift.code || i}>
                <div className="ci-shift-card-top">
                  <div className="ci-shift-badge-group">
                    <span className="ci-shift-index ci-tabular">Ca #{i + 1}</span>
                    {is24h && <span className="ci-shift-tag">Ca 24 giờ</span>}
                    {isOvernight && <span className="ci-shift-tag is-overnight">Qua nửa đêm</span>}
                    {(!shift.weekdays || shift.weekdays.length === 0) && (
                      <span className="ci-shift-tag is-warn">Chưa chọn ngày</span>
                    )}
                  </div>
                  <button
                    className="ci-shift-remove-btn"
                    type="button"
                    onClick={() => onChange(value.filter((_, n) => i !== n))}
                  >
                    <FiTrash2 aria-hidden="true" />
                    <span>Bỏ ca này</span>
                  </button>
                </div>

                <div className="ci-shift-body">
                  <div className="ci-shift-times">
                    <label className="ci-policy-field">
                      <span className="ci-field-label">Bắt đầu</span>
                      <input
                        type="time"
                        className="ci-input-40 ci-tabular"
                        required
                        value={shift.start}
                        onChange={(e) => update(i, { start: e.target.value })}
                      />
                    </label>
                    <label className="ci-policy-field">
                      <span className="ci-field-label">Kết thúc</span>
                      <input
                        type="time"
                        className="ci-input-40 ci-tabular"
                        required
                        value={shift.end}
                        onChange={(e) => update(i, { end: e.target.value })}
                      />
                    </label>
                  </div>

                  <div className="ci-shift-days-wrap">
                    <span className="ci-field-label">Ngày áp dụng trong tuần</span>
                    <div className="routing-days ci-day-chips" role="group" aria-label={`Ngày làm việc ca ${i + 1}`}>
                      {WEEKDAY_CHIPS.map(([dayNum, shortLabel, fullLabel]) => {
                        const active = Boolean(shift.weekdays?.includes(dayNum));
                        return (
                          <button
                            type="button"
                            key={shortLabel}
                            className={`ci-day-chip ${active ? "is-active" : ""}`}
                            aria-pressed={active}
                            aria-label={`${fullLabel} (${shortLabel})`}
                            title={fullLabel}
                            onClick={() => toggleDay(i, shift, dayNum)}
                          >
                            {shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        className="ci-shift-add-btn"
        type="button"
        onClick={() =>
          onChange([
            ...value,
            { code: `shift_${Date.now()}`, start: "08:00", end: "17:00", weekdays: [1, 2, 3, 4, 5] },
          ])
        }
      >
        <FiPlus aria-hidden="true" />
        <span>Thêm ca</span>
      </button>
    </section>
  );
}

const CAPACITY_FIELDS = [
  {
    key: "dailyNewLimit",
    label: "Hồ sơ mới tối đa/ngày",
    unit: "hồ sơ",
    min: 0,
    max: 100000,
    required: true,
    helper: "Giới hạn tiếp nhận mới trong ngày",
  },
  {
    key: "shiftWorkUnits",
    label: "Đơn vị công việc/ca",
    unit: "đơn vị",
    min: 0,
    max: 100000,
    required: true,
    helper: "Tổng tải xử lý tối đa mỗi ca",
  },
  {
    key: "reservationMinutes",
    label: "Giữ chỗ",
    unit: "phút",
    min: 1,
    max: 1440,
    required: true,
    helper: "Tự hủy giữ chỗ khi quá hạn (1–1440)",
  },
  {
    key: "maxDistanceKm",
    label: "Phạm vi",
    unit: "km",
    min: 1,
    max: 500,
    required: true,
    helper: "Bán kính phục vụ tối đa (1–500 km)",
  },
  {
    key: "estimatedWaitMinutes",
    label: "Thời gian chờ ước tính",
    unit: "phút",
    min: 0,
    max: 10080,
    required: false,
    helper: "Để trống nếu chưa có ước tính",
  },
];

const WEIGHT_FIELDS = [
  { key: "distance", label: "Khoảng cách", color: "#2563eb", hint: "Ưu tiên bệnh viện gần bệnh nhân" },
  { key: "load", label: "Tải", color: "#7c3aed", hint: "Ưu tiên cơ sở còn nhiều công suất" },
  { key: "wait", label: "Chờ", color: "#0d9488", hint: "Ưu tiên thời gian chờ ước tính thấp" },
];

export function HospitalPolicyForm({ hospital, isAdmin, busy, onSave, hospitalPicker, onPolicyPreview }) {
  const [policy, setPolicy] = useState(() => cloneJson(hospital.routingPolicy));
  const [reference, setReference] = useState("");
  const previewRef = useRef(onPolicyPreview);
  previewRef.current = onPolicyPreview;

  useEffect(() => {
    previewRef.current?.(policy);
  }, [policy]);

  const set = (key, value) => setPolicy((old) => ({ ...old, [key]: value }));

  const isDirty = useMemo(
    () => JSON.stringify(policy) !== JSON.stringify(hospital.routingPolicy) || Boolean(reference.trim()),
    [policy, hospital.routingPolicy, reference]
  );

  const fieldErrors = useMemo(() => {
    const errs = {};
    for (const f of CAPACITY_FIELDS) {
      const raw = policy[f.key];
      if (raw === "" || raw === null || raw === undefined) {
        if (f.required) errs[f.key] = "Vui lòng nhập giá trị hợp lệ.";
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errs[f.key] = "Giá trị phải là số.";
      } else if (num < f.min || num > f.max) {
        errs[f.key] = `Nhập trong khoảng ${f.min} – ${f.max} ${f.unit}.`;
      }
    }
    if (isAdmin && policy.admissionMode === "authorized_auto" && !reference.trim()) {
      errs.reference = "Cần nhập mã tham chiếu văn bản ủy quyền đã xác minh.";
    }
    for (const w of WEIGHT_FIELDS) {
      const val = Number(policy.weights?.[w.key] ?? 0);
      if (!Number.isFinite(val) || val < 0) {
        errs[`weight_${w.key}`] = "Trọng số phải ≥ 0.";
      }
    }
    return errs;
  }, [policy, isAdmin, reference]);

  const hasErrors = Object.keys(fieldErrors).length > 0;

  const weightValues = WEIGHT_FIELDS.map((w) => Math.max(0, Number(policy.weights?.[w.key] ?? 0) || 0));
  const weightSum = weightValues.reduce((a, b) => a + b, 0);
  const weightSumBalanced = Math.abs(weightSum - 1) <= 0.001;

  const handleReset = () => {
    setPolicy(cloneJson(hospital.routingPolicy));
    setReference("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (hasErrors || busy) return;
    const normalized = {
      ...policy,
      dailyNewLimit: Number(policy.dailyNewLimit),
      shiftWorkUnits: Number(policy.shiftWorkUnits),
      reservationMinutes: Number(policy.reservationMinutes),
      maxDistanceKm: Number(policy.maxDistanceKm),
      estimatedWaitMinutes:
        policy.estimatedWaitMinutes === "" || policy.estimatedWaitMinutes == null
          ? null
          : Number(policy.estimatedWaitMinutes),
      weights: {
        distance: Number(policy.weights?.distance ?? 0),
        load: Number(policy.weights?.load ?? 0),
        wait: Number(policy.weights?.wait ?? 0),
      },
    };
    onSave({
      revision: hospital.routingPolicy.version,
      policy: normalized,
      authorizationReference: reference,
    });
  };

  return (
    <form className="ci-policy-form" onSubmit={handleSubmit} noValidate>
      {/* 1. THÔNG TIN CƠ SỞ */}
      <section className="ci-policy-card">
        <header className="ci-policy-card-head">
          <div className="ci-policy-title-group">
            <span className="ci-eyebrow">1 · THÔNG TIN CƠ SỞ</span>
            <div className="ci-policy-title-row">
              <h3>{hospital.name}</h3>
              <span className={`ci-status ${policy.enabled ? "ci-status-assigned" : ""}`}>
                {policy.enabled ? "Đang bật điều phối" : "Tạm ngưng điều phối"}
              </span>
              <span className="ci-count-pill ci-tabular">v{hospital.routingPolicy?.version ?? 1}</span>
            </div>
          </div>
        </header>

        <div className="ci-facility-meta-grid">
          {hospitalPicker && <div className="ci-facility-picker-slot">{hospitalPicker}</div>}
          {isAdmin && (
            <label className="ci-policy-field">
              <span className="ci-field-label">Chính sách tiếp nhận</span>
              <select
                className="ci-input-40"
                value={policy.admissionMode || "manual"}
                onChange={(e) => set("admissionMode", e.target.value)}
              >
                <option value="manual">Nhân viên xác nhận thủ công</option>
                <option value="authorized_auto">Tự xác nhận theo văn bản ủy quyền</option>
              </select>
              <small className="ci-field-feedback">Quy định bước duyệt trước khi phân bổ bác sĩ</small>
            </label>
          )}
        </div>

        {isAdmin && policy.admissionMode === "authorized_auto" && (
          <label className="ci-policy-field ci-mt-12">
            <span className="ci-field-label">Tham chiếu văn bản ủy quyền đã xác minh *</span>
            <input
              className="ci-input-40"
              required
              maxLength={500}
              placeholder="Nhập số hiệu quyết định / biên bản ủy quyền…"
              aria-invalid={Boolean(fieldErrors.reference)}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <small className={`ci-field-feedback ${fieldErrors.reference ? "is-error" : ""}`}>
              {fieldErrors.reference || "Bắt buộc lưu kèm mã tham chiếu khi bật tiếp nhận tự động"}
            </small>
          </label>
        )}
      </section>

      {/* 2. DỊCH VỤ TIẾP NHẬN */}
      <section className="ci-policy-card">
        <header className="ci-policy-card-head">
          <div className="ci-policy-title-group">
            <span className="ci-eyebrow">2 · DỊCH VỤ TIẾP NHẬN</span>
            <h4>Phạm vi chuyên môn & đối tượng phục vụ</h4>
            <p className="ci-policy-sub">Chỉ những hồ sơ khớp điều kiện đang bật mới được đưa vào cơ sở này.</p>
          </div>
        </header>

        <div className="ci-toggle-grid-2">
          <ToggleSwitch
            label="Cho phép điều phối tại cơ sở"
            hint="Nhận hồ sơ từ hàng chờ điều phối V2"
            value={policy.enabled}
            onChange={(v) => set("enabled", v)}
          />
          <ToggleSwitch
            label="Có dịch vụ chăm sóc đái tháo đường type 2"
            hint="Mã dịch vụ lâm sàng diabetes_t2"
            value={policy.serviceCodes?.includes("diabetes_t2")}
            onChange={(v) => set("serviceCodes", v ? ["diabetes_t2"] : [])}
          />
          <ToggleSwitch
            label="Tiếp nhận người lớn"
            hint="Bệnh nhân từ 18 tuổi trở lên"
            value={policy.populations?.includes("adult")}
            onChange={(v) =>
              set(
                "populations",
                v
                  ? [...new Set([...(policy.populations || []), "adult"])]
                  : (policy.populations || []).filter((p) => p !== "adult")
              )
            }
          />
          <ToggleSwitch
            label="Tiếp nhận trẻ em"
            hint="Bệnh nhân nhi khoa dưới 18 tuổi"
            value={policy.populations?.includes("child")}
            onChange={(v) =>
              set(
                "populations",
                v
                  ? [...new Set([...(policy.populations || []), "child"])]
                  : (policy.populations || []).filter((p) => p !== "child")
              )
            }
          />
        </div>

        <div className="ci-mt-12">
          <ToggleSwitch
            label="Cho phép xét cơ sở khi bệnh nhân đồng ý khoảng cách chưa xác định"
            hint="Áp dụng khi hồ sơ chưa có tọa độ khoảng cách chính xác nhưng người bệnh đã xác nhận đồng ý"
            value={policy.allowUnknownDistance}
            onChange={(v) => set("allowUnknownDistance", v)}
          />
        </div>
      </section>

      {/* 3. CÔNG SUẤT & GIỚI HẠN */}
      <section className="ci-policy-card">
        <header className="ci-policy-card-head">
          <div className="ci-policy-title-group">
            <span className="ci-eyebrow">3 · CÔNG SUẤT & GIỚI HẠN</span>
            <h4>Định mức tiếp nhận & bán kính phục vụ</h4>
            <p className="ci-policy-sub">Các ô nhập đồng nhất chiều cao 40px, kiểm tra hợp lệ trực tiếp tại chỗ.</p>
          </div>
        </header>

        <div className="ci-capacity-grid-3">
          {CAPACITY_FIELDS.map((f) => {
            const err = fieldErrors[f.key];
            const val = policy[f.key] ?? "";
            return (
              <label className="ci-policy-field" key={f.key}>
                <span className="ci-field-label" title={f.label}>
                  {f.label}
                </span>
                <div className={`ci-input-affix ${err ? "is-invalid" : ""}`}>
                  <input
                    type="number"
                    className="ci-input-40 ci-tabular"
                    required={f.required}
                    min={f.min}
                    max={f.max}
                    placeholder={f.required ? String(f.min) : "—"}
                    aria-invalid={Boolean(err)}
                    value={val}
                    onChange={(e) => {
                      const raw = e.target.value;
                      set(f.key, raw === "" ? "" : Number(raw));
                    }}
                  />
                  <span className="ci-input-unit" aria-hidden="true">
                    {f.unit}
                  </span>
                </div>
                <small className={`ci-field-feedback ${err ? "is-error" : ""}`}>
                  {err || f.helper}
                </small>
              </label>
            );
          })}
        </div>
      </section>

      {/* 4. TRỌNG SỐ XẾP HẠNG */}
      <section className="ci-policy-card">
        <header className="ci-policy-card-head">
          <div className="ci-policy-title-group">
            <span className="ci-eyebrow">4 · TRỌNG SỐ XẾP HẠNG</span>
            <div className="ci-policy-title-row">
              <h4>Trọng số xếp hạng</h4>
              <span className={`ci-weight-total-pill ci-tabular ${weightSumBalanced ? "is-ok" : "is-warn"}`}>
                {weightSumBalanced ? <FiCheckCircle aria-hidden="true" /> : <FiAlertTriangle aria-hidden="true" />}
                Tổng: {formatDecimal(weightSum, 2)}
              </span>
            </div>
            <p className="ci-policy-sub">Điều chỉnh tỷ trọng ưu tiên giữa khoảng cách, tải công suất và thời gian chờ.</p>
          </div>
        </header>

        {/* Thanh trực quan tỷ lệ trọng số */}
        <div className="ci-weight-visual" aria-label="Tỷ trọng trực quan">
          <div className="ci-weight-bar">
            {WEIGHT_FIELDS.map((w, idx) => {
              const pct = weightSum > 0 ? (weightValues[idx] / weightSum) * 100 : 0;
              return (
                <span
                  key={w.key}
                  style={{ width: `${pct}%`, backgroundColor: w.color }}
                  title={`${w.label}: ${formatDecimal(weightValues[idx], 2)}`}
                />
              );
            })}
          </div>
          <div className="ci-weight-legend">
            {WEIGHT_FIELDS.map((w, idx) => (
              <span key={w.key} className="ci-tabular">
                <i style={{ backgroundColor: w.color }} />
                {w.label}: <strong>{formatDecimal(weightValues[idx], 2)}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="ci-weights-grid-3">
          {WEIGHT_FIELDS.map((w) => {
            const rawVal = Number(policy.weights?.[w.key] ?? 0);
            const safeVal = Number.isFinite(rawVal) ? rawVal : 0;
            const err = fieldErrors[`weight_${w.key}`];
            return (
              <div className="ci-weight-control-card" key={w.key}>
                <div className="ci-weight-head">
                  <label className="ci-field-label" htmlFor={`ci-weight-${w.key}`}>
                    <i style={{ backgroundColor: w.color }} aria-hidden="true" />
                    {w.label}
                  </label>
                  <span className="ci-weight-val-badge ci-tabular">{formatDecimal(safeVal, 2)}</span>
                </div>
                <input
                  type="range"
                  className="ci-weight-slider"
                  aria-label={`Thanh trượt trọng số ${w.label}`}
                  min="0"
                  max="1"
                  step="0.05"
                  value={Math.min(1, Math.max(0, safeVal))}
                  onChange={(e) =>
                    set("weights", { ...policy.weights, [w.key]: Number(Number(e.target.value).toFixed(2)) })
                  }
                />
                <input
                  id={`ci-weight-${w.key}`}
                  type="number"
                  lang="en-US"
                  className="ci-input-40 ci-tabular"
                  required
                  min="0"
                  max="5"
                  step="0.05"
                  value={policy.weights?.[w.key] ?? 0}
                  onChange={(e) =>
                    set("weights", {
                      ...policy.weights,
                      [w.key]: e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                />
                <small className={`ci-field-feedback ${err ? "is-error" : ""}`}>{err || w.hint}</small>
              </div>
            );
          })}
        </div>

        {!weightSumBalanced && (
          <div className="ci-policy-alert is-warning" role="status">
            <FiAlertTriangle aria-hidden="true" />
            <span>
              Tổng trọng số hiện tại là <strong className="ci-tabular">{formatDecimal(weightSum, 2)}</strong> (khác{" "}
              <strong className="ci-tabular">1.00</strong>). Nên cân chỉnh để tổng bằng <strong className="ci-tabular">1.00</strong> nhằm chuẩn hóa điểm ưu tiên.
            </span>
          </div>
        )}
      </section>

      {/* 5. CA LÀM VIỆC · GIỜ VIỆT NAM */}
      <ShiftEditor value={policy.shifts || []} onChange={(v) => set("shifts", v)} />

      {/* STICKY BOTTOM ACTION BAR */}
      <div className="ci-policy-sticky-bar">
        <div className="ci-policy-guard-alert" role="note">
          <FiAlertCircle aria-hidden="true" />
          <span>
            Không thể hạ công suất thấp hơn phần đã phân bổ. Thay đổi chính sách không chuyển các bệnh nhân đang được theo dõi.
          </span>
        </div>
        <div className="ci-policy-sticky-actions">
          <button
            type="button"
            className="ci-button secondary"
            disabled={busy || !isDirty}
            onClick={handleReset}
          >
            <FiRotateCcw aria-hidden="true" />
            <span>Hủy / Khôi phục</span>
          </button>
          <button type="submit" className="ci-button" disabled={busy || hasErrors} aria-busy={busy || undefined}>
            {busy ? <span className="ci-btn-spinner" aria-hidden="true" /> : <FiSave aria-hidden="true" />}
            <span>{busy ? "Đang lưu chính sách…" : "Lưu chính sách"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export function DoctorProfileForm({ profile: initial, manager, busy, onSave }) {
  const defaultProfile = useMemo(
    () =>
      initial || {
        revision: 0,
        active: false,
        acceptingPatients: false,
        dailyNewLimit: 0,
        shiftWorkUnits: 0,
        maxActivePanel: 0,
        specialtyCodes: [],
        serviceCodes: [],
        leaveDates: [],
        shifts: [],
      },
    [initial]
  );
  const [profile, setProfile] = useState(() => cloneJson(defaultProfile));
  const [reference, setReference] = useState("");
  const set = (key, value) => setProfile((old) => ({ ...old, [key]: value }));

  const isDirty = useMemo(
    () => JSON.stringify(profile) !== JSON.stringify(defaultProfile) || Boolean(reference.trim()),
    [profile, defaultProfile, reference]
  );

  return (
    <form
      className="ci-doctor-policy-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          revision: initial?.revision || 0,
          profile,
          verifyCredential: manager && Boolean(reference.trim()),
          credentialReference: reference,
        });
      }}
    >
      <div className="ci-doc-verify-banner" data-verified={Boolean(profile.credentialVerified)}>
        <FiSliders aria-hidden="true" />
        <span>
          {profile.credentialVerified
            ? "Năng lực chuyên môn đã được xác minh"
            : "Chưa xác minh năng lực; không tự động nhận hồ sơ"}
        </span>
      </div>

      <div className="ci-toggle-stack">
        <ToggleSwitch
          label="Đang nhận hồ sơ mới"
          value={profile.acceptingPatients}
          onChange={(v) => set("acceptingPatients", v)}
        />
        <ToggleSwitch
          label="Cần bác sĩ xác nhận trước khi phân công"
          value={profile.requiresConfirmation}
          onChange={(v) => set("requiresConfirmation", v)}
        />
        {manager && (
          <>
            <ToggleSwitch
              label="Hồ sơ chuyên môn đang hoạt động"
              value={profile.active}
              onChange={(v) => set("active", v)}
            />
            <ToggleSwitch
              label="Đã đối chiếu nội tiết & đái tháo đường type 2"
              value={
                profile.specialtyCodes?.includes("endocrinology") &&
                profile.serviceCodes?.includes("diabetes_t2")
              }
              onChange={(v) =>
                setProfile((old) => ({
                  ...old,
                  specialtyCodes: v ? ["endocrinology"] : [],
                  serviceCodes: v ? ["diabetes_t2"] : [],
                }))
              }
            />
          </>
        )}
      </div>

      <label className="ci-policy-field">
        <span className="ci-field-label">Ngày nghỉ (YYYY-MM-DD, cách nhau bằng dấu phẩy)</span>
        <input
          className="ci-input-40 ci-tabular"
          placeholder="Ví dụ: 2026-12-25, 2026-12-26"
          value={(profile.leaveDates || []).join(", ")}
          onChange={(e) =>
            set(
              "leaveDates",
              e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            )
          }
        />
      </label>

      {manager && (
        <>
          <label className="ci-policy-field">
            <span className="ci-field-label">Bằng chứng xác minh chuyên môn</span>
            <input
              className="ci-input-40"
              maxLength={500}
              placeholder="Số chứng chỉ hành nghề / quyết định phân công…"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <div className="ci-doc-limits-grid">
            {[
              ["dailyNewLimit", "Hồ sơ mới/ngày", "ca"],
              ["shiftWorkUnits", "Đơn vị việc/ca", "đv"],
              ["maxActivePanel", "Theo dõi tối đa", "BN"],
            ].map(([key, label, unit]) => (
              <label className="ci-policy-field" key={key}>
                <span className="ci-field-label">{label}</span>
                <div className="ci-input-affix">
                  <input
                    type="number"
                    className="ci-input-40 ci-tabular"
                    required
                    min="0"
                    value={profile[key] ?? 0}
                    onChange={(e) => set(key, Number(e.target.value))}
                  />
                  <span className="ci-input-unit">{unit}</span>
                </div>
              </label>
            ))}
          </div>
          <ShiftEditor value={profile.shifts || []} onChange={(v) => set("shifts", v)} />
        </>
      )}

      {!manager && (
        <p className="ci-note">
          Giới hạn hiện tại: <strong className="ci-tabular">{profile.dailyNewLimit}</strong> ca mới/ngày ·{" "}
          <strong className="ci-tabular">{profile.shiftWorkUnits}</strong> đơn vị/ca ·{" "}
          <strong className="ci-tabular">{profile.maxActivePanel}</strong> bệnh nhân theo dõi. Liên hệ quản lý cơ sở để thay đổi công suất hoặc ca trực.
        </p>
      )}

      <div className="ci-doc-form-footer">
        <div className="ci-doc-form-actions">
          {isDirty && (
            <button
              type="button"
              className="ci-button secondary"
              disabled={busy}
              onClick={() => {
                setProfile(cloneJson(defaultProfile));
                setReference("");
              }}
            >
              Khôi phục
            </button>
          )}
          <button type="submit" className="ci-button" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu lịch và tình trạng"}
          </button>
        </div>
        <small className="ci-note">
          Nghỉ đột xuất ngừng giao ca mới. Bệnh nhân dài hạn cần chuyển giao được phê duyệt.
        </small>
      </div>
    </form>
  );
}
