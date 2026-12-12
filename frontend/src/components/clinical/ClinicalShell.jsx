import { useEffect, useId, useRef, useState } from "react";
import { FiActivity, FiArrowLeft, FiArrowRight, FiDroplet, FiHeart, FiShield, FiX } from "react-icons/fi";
import { useStudioPreferences } from "../studio/StudioPreferences";
import useWorkspaceDialog from "../useWorkspaceDialog";
import useLiveReducedMotion from "../useLiveReducedMotion";

export const CLINICAL_ASSETS = Object.freeze({ physician: "/images/clinical-intelligence/physician-portrait.png", anatomy: "/images/clinical-intelligence/anatomy-model.png" });

export function CountUpNumber({ value, decimals = 0, suffix = "", prefix = "" }) {
  const reduced = useLiveReducedMotion();
  const skipAnim = reduced || process.env.NODE_ENV === "test";
  const numeric = typeof value === "number" ? value : Number(value);
  const valid = Number.isFinite(numeric);
  const [display, setDisplay] = useState(() => (valid ? (skipAnim ? numeric : 0) : 0));
  const prevRef = useRef(skipAnim && valid ? numeric : 0);

  useEffect(() => {
    if (!valid) return undefined;
    if (skipAnim) {
      prevRef.current = numeric;
      setDisplay(numeric);
      return undefined;
    }
    const from = prevRef.current;
    const to = numeric;
    if (from === to) {
      setDisplay(to);
      return undefined;
    }
    const duration = 360;
    const start = performance.now();
    let raf = 0;
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(tick);
      else prevRef.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [numeric, skipAnim, valid]);

  if (!valid) return value ?? "—";
  const formatted = decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));
  return `${prefix}${formatted}${suffix}`;
}

// All role workspaces share this surface, tokens, skip navigation and theme.
// Existing navigation handlers/route guards remain owned by their role pages.
export function ClinicalShell({ role, className = "", children, ...props }) {
  const prefs = useStudioPreferences();
  return <div {...props} className={`ci-app-shell ci-v5 ci-role-${role} ${className}`} data-ci-role={role} data-ci-version="5.0" data-studio-theme={prefs.theme} data-studio-simple={prefs.simpleUI} data-sidebar-collapsed={prefs.sidebarCollapsed}><a className="ci-skip-link" href="#clinical-content">Bỏ qua điều hướng</a>{children}</div>;
}
export function ClinicalTopbar({ className = "", children, ...props }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 6);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <header {...props} data-scrolled={scrolled || undefined} className={`ci-topbar ${scrolled ? "is-scrolled" : ""} ${className}`}>{children}</header>;
}
export function ClinicalCard({ title, eyebrow, action, className = "", children, ...props }) {
  return <section {...props} className={`ci-card ${className}`}>{(title || action) && <header className="ci-card-heading"><div>{eyebrow && <span className="ci-eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>{action}</header>}{children}</section>;
}
export function ClinicalSparkline({ values = [], tone = "blue" }) {
  const id = useId().replace(/:/g, "");
  const nums = values.filter(v => Number.isFinite(v));
  if (nums.length < 2) return null;
  const min = Math.min(...nums), max = Math.max(...nums), span = max - min || 1;
  const pts = nums.slice(-10);
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * 60;
    const y = 19 - ((v - min) / span) * 14;
    return [x, y];
  });
  const d = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${d} L60,22 L0,22 Z`;
  return <svg className={`ci-sparkline ci-sparkline-${tone}`} viewBox="0 0 60 22" width="60" height="22" aria-hidden="true">
    <defs><linearGradient id={`ci-sp-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity="0.28"/><stop offset="100%" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    <path d={area} fill={`url(#ci-sp-${id})`}/>
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}
export function ClinicalAIEmblem({ className = "" }) {
  const id = useId().replace(/:/g, "");
  return <svg className={`ci-ai-emblem ${className}`} viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id={`ci-ai-${id}`} cx="30%" cy="25%"><stop stopColor="#c9e9ff"/><stop offset=".45" stopColor="#718df0"/><stop offset="1" stopColor="#5936ae"/></radialGradient></defs><circle cx="60" cy="60" r="52" fill="#8b5cf611"/><ellipse cx="60" cy="60" rx="53" ry="22" fill="none" stroke="#b0baf4" transform="rotate(-30 60 60)"/><circle cx="60" cy="60" r="34" fill={`url(#ci-ai-${id})`}/><path d="M45 60H75M60 45V75" stroke="#eef6ff" strokeWidth="6" strokeLinecap="round"/><circle cx="16" cy="76" r="5" fill="#8b5cf6"/><circle cx="100" cy="32" r="6" fill="#55c5c7"/></svg>;
}
export function ClinicalEmpty({ title = "Chưa có dữ liệu", description, children }) {
  return <div className="ci-empty"><span aria-hidden="true"><FiActivity/></span><strong>{title}</strong>{description && <p>{description}</p>}{children}</div>;
}
export function AuthBrand() {
  const reduced = useLiveReducedMotion();
  const { simpleUI } = useStudioPreferences();
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const canParallax = !reduced && !simpleUI;

  const handlePointerMove = event => {
    if (!canParallax || (typeof window !== "undefined" && window.innerWidth <= 900)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 14;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 10;
    setParallax({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) });
  };
  const resetParallax = () => {
    if (parallax.x !== 0 || parallax.y !== 0) setParallax({ x: 0, y: 0 });
  };

  return <section className="doctis-auth-brand-panel ci-auth-brand" aria-label="Giới thiệu DOCTIS" onMouseMove={handlePointerMove} onMouseLeave={resetParallax}>
    <div className="ci-auth-mesh" aria-hidden="true">
      <span className="ci-auth-blob ci-auth-blob-a" />
      <span className="ci-auth-blob ci-auth-blob-b" />
      <span className="ci-auth-blob ci-auth-blob-c" />
    </div>
    <svg className="ci-auth-ecg" viewBox="0 0 520 96" preserveAspectRatio="none" aria-hidden="true">
      <path className="ci-auth-ecg-track" d="M0 54 H110 L126 54 L138 24 L152 78 L166 14 L180 66 L194 46 L208 54 H336 L350 30 L364 74 L378 18 L392 64 L406 54 H520" />
      <path className="ci-auth-ecg-trace" d="M0 54 H110 L126 54 L138 24 L152 78 L166 14 L180 66 L194 46 L208 54 H336 L350 30 L364 74 L378 18 L392 64 L406 54 H520" />
    </svg>
    <a href="/" className="ci-auth-logo"><span><FiActivity/></span><div>DOCTIS<small>CLINICAL INTELLIGENCE</small></div></a>
    <div className="ci-auth-copy">
      <span className="ci-eyebrow">CHĂM SÓC ĐƯỢC KẾT NỐI</span>
      <h2 className="ci-auth-stagger">
        <span className="ci-stagger-line" style={{ "--ci-line": 0 }}>Chăm sóc thông minh,</span>
        <span className="ci-stagger-line" style={{ "--ci-line": 1 }}>đồng hành cùng bạn</span>
        <span className="ci-stagger-line" style={{ "--ci-line": 2 }}><em className="ci-animated-gradient-text">mỗi ngày.</em></span>
      </h2>
      <p>Kết nối chỉ số sức khỏe, bác sĩ và hành trình chăm sóc đái tháo đường loại 2.</p>
      <div className="ci-auth-chips" aria-label="Năng lực theo dõi">
        <span className="ci-auth-chip"><FiActivity aria-hidden="true" /><span>Theo dõi đường huyết <strong className="ci-tabular"><CountUpNumber value={24} />/7</strong></span></span>
        <span className="ci-auth-chip"><FiShield aria-hidden="true" /><span>Kết nối <strong className="ci-tabular"><CountUpNumber value={3} /></strong> tuyến y tế</span></span>
      </div>
    </div>
    <div className="ci-auth-photo">
      <span className="ci-photo-orbit" aria-hidden="true" />
      <span className="ci-photo-ripple ci-photo-ripple-a" aria-hidden="true" />
      <span className="ci-photo-ripple ci-photo-ripple-b" aria-hidden="true" />
      <div className="ci-floating-icons" aria-hidden="true">
        <span className="ci-float-badge is-heart"><FiHeart /></span>
        <span className="ci-float-badge is-ecg"><FiActivity /></span>
        <span className="ci-float-badge is-drop"><FiDroplet /></span>
        <span className="ci-float-badge is-shield"><FiShield /></span>
      </div>
      <img src={CLINICAL_ASSETS.physician} alt="Minh họa nhân viên y tế thân thiện" width="1024" height="1536" fetchPriority="high"/>
      <div className="ci-photo-label" style={canParallax ? { transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` } : undefined}>
        <span className="ci-photo-label-icon"><FiShield aria-hidden="true"/></span>
        <span>Chăm sóc có kết nối<strong>Bệnh nhân · Bác sĩ · Bệnh viện</strong></span>
      </div>
    </div>
    <footer>DOCTIS 2.0 · Đồng hành cùng sức khỏe của bạn.</footer>
  </section>;
}
export function MonthCard({ appointments = [], onOpen }) {
  const [month, setMonth] = useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [selected, setSelected] = useState(null);
  const today = new Date(), first=(month.getDay()+6)%7, count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const records=appointments.filter(a=>{const d=new Date(a.appointmentDate);return d.getFullYear()===month.getFullYear()&&d.getMonth()===month.getMonth();});
  const dates=new Set(records.map(a=>new Date(a.appointmentDate).getDate()));
  const move=delta=>{setMonth(new Date(month.getFullYear(),month.getMonth()+delta,1));setSelected(null);};
  return <ClinicalCard className="ci-month-card" title={month.toLocaleDateString("vi-VN",{month:"long",year:"numeric"})} action={<div className="ci-month-controls"><button type="button" aria-label="Xem tháng trước" onClick={()=>move(-1)}><FiArrowLeft/></button><button type="button" aria-label="Xem tháng sau" onClick={()=>move(1)}><FiArrowRight/></button></div>}><div className="ci-month-days">{["T2","T3","T4","T5","T6","T7","CN"].map(d=><small key={d}>{d}</small>)}{Array.from({length:first},(_,i)=><i key={`blank-${i}`}/>)}{Array.from({length:count},(_,i)=>{const day=i+1;return <button type="button" key={day} aria-label={`Ngày ${day}, ${dates.has(day)?"có lịch hẹn":"chưa có lịch hẹn"}`} aria-pressed={selected===day} data-today={today.getFullYear()===month.getFullYear()&&today.getMonth()===month.getMonth()&&today.getDate()===day} onClick={()=>setSelected(day)}>{day}{dates.has(day)&&<i/>}</button>;})}</div><p className="ci-note">{selected ? `${records.filter(a=>new Date(a.appointmentDate).getDate()===selected).length} lịch hẹn ngày ${selected}.` : `${records.length} lịch hẹn đã lưu trong tháng.`}</p>{onOpen&&<button type="button" className="ci-text-button" onClick={onOpen}>Mở lịch hẹn <FiArrowRight/></button>}</ClinicalCard>;
}
export function ClinicalConfirm({ title, description, busy, onClose, onConfirm, children }) {
  const ref=useWorkspaceDialog(true,()=>{if(!busy)onClose();});
  const id=useId();
  return <div className="ci-confirm-backdrop"><section role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1} className="ci-confirm"><header><h2 id={id}>{title}</h2><button type="button" aria-label="Đóng xác nhận" disabled={busy} onClick={onClose}><FiX/></button></header><p>{description}</p>{children}<footer><button type="button" className="ci-button secondary" disabled={busy} onClick={onClose}>Quay lại</button><button type="button" className="ci-button danger" disabled={busy} onClick={onConfirm}>{busy ? "Đang ghi nhận…" : "Xác nhận quyết định"}</button></footer></section></div>;
}
