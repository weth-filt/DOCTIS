import { useId } from "react";
import { FaArrowRight, FaDesktop, FaMoon, FaSun } from "react-icons/fa";
import { useStudioPreferences } from "../studio/StudioPreferences";

export function ThemeChoice() {
  const { theme, themePreference, setTheme } = useStudioPreferences();
  const options = [["light", "Sáng", FaSun], ["dark", "Tối", FaMoon], ["system", "Hệ thống", FaDesktop]];
  const activeKey = themePreference || theme || "light";
  const activeIndex = Math.max(0, options.findIndex(([v]) => v === activeKey));
  return <div className="premium-theme ci-segmented-theme" role="group" aria-label="Chế độ giao diện" style={{ "--ci-theme-idx": activeIndex }}>
    <span className="ci-theme-slider" aria-hidden="true" />
    {options.map(([value, label, Icon]) => <button type="button" key={value} aria-label={`Giao diện ${label.toLowerCase()}`} aria-pressed={activeKey === value} title={`Giao diện ${label.toLowerCase()}`} onClick={() => setTheme(value)}><Icon aria-hidden="true" /><span>{label}</span></button>)}
  </div>;
}

// Original vector artwork. Decorative, deliberately not an anatomical diagnosis.
export function CareIllustration({ variant = "team" }) {
  const id = useId().replace(/:/g, "");
  return <svg className={`premium-art premium-art-${variant}`} viewBox="0 0 460 330" role="img" aria-label={variant === "body" ? "Minh họa cơ thể và kết nối dữ liệu sức khỏe, không biểu thị chẩn đoán" : "Minh họa đội ngũ chăm sóc DOCTIS"}>
    <defs><linearGradient id={`coat-${id}`} x2="1" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#bde9e6"/></linearGradient><linearGradient id={`bg-${id}`} x2="1" y2="1"><stop stopColor="#81e3d7"/><stop offset="1" stopColor="#5ba7d7"/></linearGradient><filter id={`shadow-${id}`}><feDropShadow dy="8" stdDeviation="8" floodColor="#104d6b" floodOpacity=".12"/></filter></defs>
    <ellipse cx="238" cy="297" rx="158" ry="15" fill="#144c6320"/>
    <circle cx="232" cy="157" r="131" fill={`url(#bg-${id})`} opacity=".3"/>
    <circle cx="232" cy="157" r="152" fill="none" stroke="#fff" strokeOpacity=".5" strokeDasharray="4 9"/>
    {variant === "body" ? <g filter={`url(#shadow-${id})`}><circle cx="230" cy="57" r="27" fill="#d5f5f1" stroke="#178c9b" strokeWidth="2"/><path d="M206 89Q230 78 254 89L279 115 293 202Q286 215 278 201L260 144 255 209 262 285Q250 302 242 285L230 220 218 285Q207 301 199 285L206 209 200 144 181 201Q171 215 165 202L181 115Z" fill={`url(#coat-${id})`} stroke="#178c9b" strokeWidth="2"/><path d="M230 96V202M205 121Q230 135 255 121M209 151Q230 161 251 151M215 183Q230 190 245 183" fill="none" stroke="#55b7bf" strokeWidth="2"/><path d="M232 130C214 111 209 142 232 154C255 140 250 113 232 130" fill="#678ade" stroke="#4764ac"/><path d="M242 164Q262 156 258 174Q248 185 237 172" fill="#a7c9f0"/><g fill="#fff" stroke="#0d9488"><rect x="43" y="112" width="102" height="51" rx="13"/><rect x="311" y="169" width="112" height="51" rx="13"/></g><path d="M145 137H185L215 140M311 194H282L251 173" fill="none" stroke="#0d9488" strokeDasharray="4 4"/><path d="M59 141H77L83 124 90 151 97 137H130M327 194H341L350 181 357 205 365 194H407" stroke="#0d9488" strokeWidth="2" fill="none"/></g> : <g filter={`url(#shadow-${id})`}>
      <path d="M84 285V204Q84 167 123 163H167Q201 173 201 204V285" fill="#228d9e"/><path d="M112 170L145 210 171 170" fill="#d2f1ec"/>
      <ellipse cx="145" cy="120" rx="32" ry="41" fill="#bf836a"/><path d="M112 116Q99 72 140 71Q181 67 179 112L162 91Q145 106 115 103" fill="#263b50"/>
      <path d="M174 292V201Q174 153 225 151H255Q301 154 307 201V292" fill={`url(#coat-${id})`}/>
      <path d="M220 157L238 199 259 157 267 211 239 235 209 211Z" fill="#0d9488"/>
      <path d="M220 157L204 175 219 191 208 203 237 234M259 157L274 177 258 191 269 202 239 235" fill="#f4ffff" stroke="#a1cccf"/>
      <ellipse cx="239" cy="103" rx="35" ry="43" fill="#e8b395"/><path d="M204 104Q191 55 234 53Q281 49 276 104L265 86Q244 90 224 77L210 104" fill="#254559"/>
      <path d="M217 169V204Q240 229 261 204V170" stroke="#345769" strokeWidth="5" fill="none"/><circle cx="260" cy="206" r="9" fill="#5bb7ba" stroke="#284b60" strokeWidth="3"/>
      <rect x="272" y="232" width="16" height="24" rx="3" fill="#d0eae9"/><path d="M280 237V250M274 244H286" stroke="#168b91" strokeWidth="2"/>
      <path d="M190 241L222 252 248 249 252 268 215 275 183 259" fill="#e8b395"/>
      <rect x="219" y="217" width="49" height="60" rx="7" transform="rotate(9 240 247)" fill="#244b62"/><path d="M232 233H255M230 243H252M230 253H245" stroke="#c1e7e7" strokeWidth="3"/>
      <path d="M295 285V210Q298 181 330 179H350Q382 180 388 213V285" fill="#5aa8b6"/><ellipse cx="339" cy="141" rx="29" ry="35" fill="#dca084"/><path d="M307 138Q298 99 339 98Q374 99 370 145L354 118 313 128V169L302 172" fill="#254559"/>
      <path d="M324 180L338 202 352 180" fill="#edf9f5"/>
    </g>}
    <g fill="#fff" filter={`url(#shadow-${id})`}><rect x="44" y="45" width="100" height="47" rx="14"/><rect x="325" y="57" width="92" height="49" rx="14"/></g>
    <path d="M59 69H76L81 56 88 80 95 68H128" fill="none" stroke="#0d9488" strokeWidth="3" strokeLinejoin="round"/>
    <g stroke="#6481d8" strokeWidth="2" fill="none"><path d="M347 74L362 68 377 76V90L362 98 347 90Z"/><path d="M354 82H370M362 74V90"/></g>
    <circle cx="390" cy="241" r="20" fill="#edfafa"/><path d="M381 241L388 248 400 234" fill="none" stroke="#0d9488" strokeWidth="3"/>
  </svg>;
}

export function WelcomeBanner({ eyebrow, title, description, children, variant = "team" }) {
  return <section className="premium-welcome"><div className="premium-welcome-copy"><span className="premium-eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p><div className="premium-quick-actions">{children}</div></div><CareIllustration variant={variant}/></section>;
}

export function StatCard({ icon: Icon, label, value, caption, tone = "teal" }) {
  return <article className={`premium-stat premium-tone-${tone}`}><span className="premium-stat-icon">{Icon && <Icon aria-hidden="true"/>}</span><span>{label}</span><strong>{value ?? "—"}</strong><small>{caption}</small></article>;
}

export function RoutingTimeline({ status, accepted = false }) {
  const interrupted = ["exception", "urgent_review", "reconciliation"].includes(status);
  const step = !status || interrupted ? -1 : status === "assigned" || status === "change_requested" ? 4 : status === "awaiting_doctor" || accepted ? 3 : status === "awaiting_hospital" ? 2 : ["queued", "waiting_capacity"].includes(status) ? 1 : 0;
  return <ol className="premium-routing-timeline" aria-label="Các bước điều phối">{["Hồ sơ", "Tìm cơ sở", "Tiếp nhận", "Phân công", "Theo dõi"].map((label, index) => <li key={label} data-state={index < step ? "done" : index === step ? "current" : "pending"} aria-current={index === step ? "step" : undefined}><span>{index < step ? "✓" : index + 1}</span><strong>{label}</strong></li>)}</ol>;
}

export function TextLink({ onClick, children }) {
  return <button type="button" className="premium-text-link" onClick={onClick}>{children}<FaArrowRight aria-hidden="true"/></button>;
}
