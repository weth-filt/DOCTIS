import { useEffect, useRef, useState } from "react";
import { FaHeartbeat } from "react-icons/fa";
import HeartScene from "../3d/HeartScene";
import { useStudioPreferences } from "./StudioPreferences";
import { completePatientWelcome, hasPendingPatientWelcome } from "./patientWelcomeSession";

function signedInPatient() {
  try {
    if (!window.localStorage.getItem("token")) return null;
    const user = JSON.parse(window.localStorage.getItem("user") || "null");
    if (!user || typeof user !== "object" || Array.isArray(user) || ["doctor", "admin"].includes(user.role)) return null;
    return user;
  } catch { return null; }
}

export function PatientWelcomeScreen({ name, onContinue }) {
  const skip = useRef(null);
  const { theme, simpleUI } = useStudioPreferences();
  useEffect(() => { skip.current?.focus({ preventScroll: true }); }, []);
  return <main className="patient-welcome-page ci-welcome-v5" data-studio-theme={theme} data-studio-simple={String(simpleUI)} aria-labelledby="patient-welcome-title">
    <div className="ci-welcome-grid-bg" aria-hidden="true" />
    <div className="studio-intro-glow ci-welcome-glow" aria-hidden="true" />
    <section className="studio-intro-content ci-welcome-card">
      <div className="ci-welcome-top">
        <span className="studio-intro-brand"><span className="ci-welcome-logo-mark"><FaHeartbeat aria-hidden="true" /></span><span>DOCTIS <small>CLINICAL INTELLIGENCE</small></span></span>
        <span className="ci-welcome-badge">DOCTIS 2.0</span>
      </div>
      <div className="ci-welcome-visual">
        <span className="ci-welcome-orbit ci-welcome-orbit-outer" aria-hidden="true" />
        <span className="ci-welcome-orbit ci-welcome-orbit-inner" aria-hidden="true" />
        <div className="studio-intro-heart"><HeartScene priority={100} status="neutral" /></div>
      </div>
      <svg className="ci-welcome-ecg" viewBox="0 0 360 36" fill="none" aria-hidden="true">
        <path className="ci-welcome-ecg-track" d="M0 18H118L130 18L138 7L148 29L158 4L168 31L177 14L185 18H360" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        <path className="ci-welcome-ecg-pulse" d="M0 18H118L130 18L138 7L148 29L158 4L168 31L177 14L185 18H360" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="ci-welcome-kicker">Không gian chăm sóc sức khỏe cá nhân</p>
      <h2 id="patient-welcome-title">Xin chào, <span>{name}</span></h2>
      <small className="ci-welcome-subtitle">Theo dõi chỉ số sinh hiệu, lịch hẹn bác sĩ và kế hoạch chăm sóc hằng ngày trong một không gian thống nhất.</small>
      <div className="ci-welcome-actions">
        <button ref={skip} type="button" className="studio-intro-skip ci-welcome-continue" onClick={onContinue}>Bỏ qua <span aria-hidden="true">→</span></button>
      </div>
    </section>
  </main>;
}

export default function PatientWelcomeGate({ children }) {
  const [pending, setPending] = useState(hasPendingPatientWelcome);
  const [patient] = useState(signedInPatient);
  const continueToDashboard = () => {
    completePatientWelcome();
    setPending(false);
  };
  // The dashboard is not mounted behind this welcome. Login can prefetch a
  // short in-memory data handoff without rendering or dismissing this screen.
  if (pending && patient) return <PatientWelcomeScreen name={patient.fullName || patient.username || "bạn"} onContinue={continueToDashboard} />;
  return children;
}
