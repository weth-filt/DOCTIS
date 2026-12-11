import { AuthBrand } from "../../components/clinical/ClinicalShell";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FaLock,
  FaEnvelope,
  FaExclamationCircle,
  FaArrowRight,
  FaSignInAlt,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";

import API from "../../services/api";
import { preloadWorkspace } from "../../services/workspacePages";
import { primeWorkspaceReads } from "../../services/workspaceReads";
import { ThemeChoice } from "../../components/premium/PremiumPrimitives";
import { beginPatientWelcome, completePatientWelcome } from "../../components/studio/patientWelcomeSession";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [errorSeq, setErrorSeq] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);

  const nav = useNavigate();

  const reportError = (msg) => {
    setErrorMessage(msg);
    setErrorSeq((n) => n + 1);
  };

  const login = async () => {
    if (loading) return;
    setErrorMessage("");

    const emailValue = email.trim().toLowerCase();

    if (!emailValue || !password) {
      const msg = "Vui lòng nhập đầy đủ email và mật khẩu.";
      reportError(msg);
      return;
    }

    try {
      setLoading(true);

      const res = await API.post("/auth/login", {
        email: emailValue,
        password,
      });

      const token = res.data?.token;
      const role = res.data?.role;

      if (!token) {
        const failMsg = "Đăng nhập thất bại: server không trả về token.";
        reportError(failMsg);
        return;
      }

      const returnedUser = res.data?.user || {};
      const userData = {
        id: res.data?.id || res.data?._id || returnedUser.id || returnedUser._id || "",
        _id: res.data?._id || res.data?.id || returnedUser._id || returnedUser.id || "",
        username: res.data?.username || returnedUser.username || "",
        fullName: res.data?.fullName || returnedUser.fullName || "",
        email: res.data?.email || returnedUser.email || emailValue,
        role: role || "user",
        token,
      };

      // Lưu token và user data
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));

      // Membership is authoritative at this endpoint; role=user also includes
      // hospital managers. Never infer privileges from an email or cached role.
      let manager = false;
      if (role !== "admin" && role !== "doctor") {
        try {
          const current = await API.get("/v2/routing/me");
          manager = Boolean(current.data.managedHospitalIds?.length);
        } catch (error) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          throw error;
        }
      }
      if (!manager) { preloadWorkspace(role); primeWorkspaceReads(role); }

      if (role === "admin") {
        completePatientWelcome();
        nav("/admin", { replace: true });
      } else if (role === "doctor") {
        completePatientWelcome();
        nav("/doctor", { replace: true });
      } else if (manager) {
        completePatientWelcome();
        nav("/routing", { replace: true });
      } else {
        beginPatientWelcome();
        nav("/dashboard", { replace: true });
      }
    } catch (err) {
      const errText =
        err.response?.data?.msg ||
        err.response?.data?.message ||
        "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.";
      reportError(errText);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="doctis-auth-page ci-auth">
      {/* Vùng thương hiệu & 3D Visual bên trái */}
      <AuthBrand />

      {/* Vùng thao tác đăng nhập bên phải */}
      <main className="doctis-auth-form-panel">
        <div className="premium-auth-theme"><ThemeChoice /></div>
        <motion.div
          className="auth-form-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <header className="auth-header">
            <span className="premium-eyebrow">CHÀO MỪNG ĐẾN DOCTIS</span>
            <h1>Chào mừng trở lại.</h1>
            <p>Đăng nhập để tiếp tục hành trình chăm sóc của bạn.</p>
          </header>

          {errorMessage && (
            <div key={errorSeq} className="doc-alert doc-alert-danger ci-auth-alert-shake" role="alert">
              <FaExclamationCircle className="doc-alert-icon" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setRippleKey((n) => n + 1);
              login();
            }}
            noValidate
          >
            <div className={`doc-field ${email ? "has-value" : ""}`}>
              <label className="doc-label" htmlFor="login-email">
                Địa chỉ Email
              </label>
              <div className="doc-input-wrapper">
                <FaEnvelope className="doc-input-icon" aria-hidden="true" />
                <input
                  id="login-email"
                  className="doc-input doc-input-with-icon"
                  type="email"
                  placeholder="name@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className={`doc-field ${password ? "has-value" : ""}`}>
              <label className="doc-label" htmlFor="login-password">
                <span>Mật khẩu</span>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => nav("/forgot")}
                >
                  Quên mật khẩu?
                </button>
              </label>
              <div className="doc-input-wrapper">
                <FaLock className="doc-input-icon" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  className="doc-input doc-input-with-icon doc-input-with-trailing"
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button type="button" className="premium-password-toggle" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <FaEyeSlash /> : <FaEye />}</button>
              </div>
            </div>

            <button
              type="submit"
              className="doc-btn doc-btn-primary auth-submit-btn"
              disabled={loading}
              aria-busy={loading || undefined}
            >
              {rippleKey > 0 && <span key={rippleKey} className="ci-btn-ripple" aria-hidden="true" />}
              {loading ? (
                <>
                  <span className="ci-btn-spinner" aria-hidden="true" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <>
                  <FaSignInAlt aria-hidden="true" /> <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>

          <footer className="auth-footer-links">
            <p className="auth-link">
              Chưa có tài khoản?{" "}
              <button
                type="button"
                className="auth-link"
                onClick={() => nav("/register")}
              >
                <strong>Đăng ký ngay <FaArrowRight style={{ fontSize: "11px", marginLeft: "2px" }} /></strong>
              </button>
            </p>
          </footer>
          <p className="premium-auth-privacy"><FaLock aria-hidden="true" /> Không gian chăm sóc theo quyền truy cập của bạn.</p>
        </motion.div>
      </main>
    </div>
  );
}
