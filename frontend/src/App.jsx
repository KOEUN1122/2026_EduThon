import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  HardHat, AlertTriangle, Zap, Flame, ShieldCheck, Wrench, FlaskConical, Info,
  ChevronRight, ChevronLeft, Check, X, Upload, FileText, Users,
  ClipboardList, Download, Plus, Loader2, ArrowRight, Globe, RotateCcw,
  Building2, Archive, Trash2, PlayCircle, CheckCircle2, XCircle,
  MessageCircle, Send,
} from "lucide-react";

/* ----------------------------------------------------------------------
   토큰 / 상수
---------------------------------------------------------------------- */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const LANGUAGES = [
  { code: "vi", label: "베트남어", native: "Tiếng Việt", speech: "vi-VN", font: "'Be Vietnam Pro', sans-serif" },
  { code: "th", label: "태국어", native: "ภาษาไทย", speech: "th-TH", font: "'Noto Sans Thai', sans-serif" },
  { code: "km", label: "크메르어", native: "ភាសាខ្មែរ", speech: "km-KH", font: "'Noto Sans Khmer', sans-serif" },
  { code: "ko", label: "한국어 (검수용)", native: "한국어", speech: "ko-KR", font: "'Noto Sans KR', sans-serif" },
];

const ICONS = {
  helmet: HardHat, fall: AlertTriangle, electric: Zap, fire: Flame,
  ppe: ShieldCheck, machinery: Wrench, chemical: FlaskConical, general: Info,
};

const PASS_THRESHOLD = 75;

const SAMPLE_MANUALS = [
  {
    id: "sample-a",
    badge: "샘플 A · 가상 매뉴얼",
    title: "대한종합건설 신축공사 현장 안전수칙",
    note: "실습용으로 작성한 가상의 현장 자체 매뉴얼입니다.",
    text: `1. 안전모와 안전대 착용: 현장에 들어오는 순간부터 안전모와 안전화를 반드시 착용한다. 2미터 이상 고소작업 시 안전대를 걸고 작업한다.
2. 추락 방지: 개구부와 단부에는 안전난간을 설치하고, 임의로 해체하지 않는다. 사다리는 3점 지지 상태를 유지하며 오른다.
3. 전기 설비 접근 금지: 표시 없는 배전반, 가설전선에는 절대 손을 대지 않는다. 젖은 손으로 전동공구를 사용하지 않는다.
4. 화기작업 관리: 용접, 절단 등 화기작업 전에는 관리감독자에게 신고하고, 작업 반경 5미터 내 소화기를 비치한다.
5. 중장비 작업반경 준수: 굴착기, 크레인 등 중장비 작업 반경 안에는 절대 들어가지 않는다. 신호수의 수신호를 따른다.
6. 정리정돈: 통로에 자재나 폐기물을 쌓아두지 않는다. 작업 종료 후 공구와 자재를 정해진 장소에 정리한다.`,
  },
  {
    id: "sample-b",
    badge: "샘플 B · 실제 매뉴얼 스타일",
    title: "건설업 기초안전보건교육 핵심 요약",
    note: "국내 건설업 기초안전보건교육에서 다루는 표준 항목 구성을 참고해 새로 정리한 자료입니다.",
    text: `1. 근로자의 권리와 의무: 근로자는 위험 작업의 중지를 요청할 권리가 있으며, 지급된 보호구를 착용할 의무가 있다. 위험을 발견하면 즉시 관리감독자에게 알린다.
2. 작업 전 안전점검회의(TBM) 참여: 매일 작업 시작 전 그날의 위험요인과 안전조치를 공유하는 TBM에 반드시 참여하고, 이해되지 않는 내용은 질문한다.
3. 3대 사고 유형 숙지: 건설현장 사망사고의 대부분은 추락, 낙하·비래, 붕괴·도괴에서 발생한다. 각 유형의 대표 상황과 예방수칙을 숙지한다.
4. 개인보호구 지급 확인: 안전모, 안전대, 보안경, 방진마스크 등 작업에 맞는 보호구를 지급받았는지 확인하고 훼손 시 즉시 교체를 요청한다.
5. 위험성평가 참여: 현장의 위험성평가 결과를 확인하고, 새로운 위험요인을 발견하면 관리감독자나 안전관리자에게 신고한다.
6. 재해 발생 시 대응: 사고 발생 시 즉시 작업을 중지하고 관리감독자에게 보고하며, 응급처치와 대피 경로를 미리 숙지해 둔다.`,
  },
];

/* ----------------------------------------------------------------------
   유틸
---------------------------------------------------------------------- */

const ADMIN_TOKEN_KEY = "safebridge_admin_token";

function getAdminToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}
function setAdminToken(token) {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // localStorage 접근 불가 시 로그인 세션 유지만 안 될 뿐 앱은 계속 동작
  }
}

class AuthError extends Error {}

async function loginAPI(password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.detail || "로그인에 실패했습니다");
  }
  return response.json();
}

async function logoutAPI(token) {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // 로그아웃 실패해도 클라이언트 쪽 토큰은 어차피 지울 것이므로 무시
  }
}

function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function apiRequest(path, options = {}) {
  const token = getAdminToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 401) {
    setAdminToken(null);
    window.dispatchEvent(new Event("safebridge:auth-expired"));
    throw new AuthError("로그인이 필요합니다");
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.detail || `API 오류 (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

const fetchModules = () => apiRequest("/modules");
const fetchAttempts = () => apiRequest("/attempts");
const createModuleAPI = (module) =>
  apiRequest("/modules", { method: "POST", body: JSON.stringify(module) });
const toggleModuleStatusAPI = (id) =>
  apiRequest(`/modules/${id}/toggle-status`, { method: "PATCH" });
const deleteModuleAPI = (id) => apiRequest(`/modules/${id}`, { method: "DELETE" });
const createAttemptAPI = (attempt) =>
  apiRequest("/attempts", { method: "POST", body: JSON.stringify(attempt) });
const chatAPI = (payload) => apiRequest("/chat", { method: "POST", body: JSON.stringify(payload) });
async function callGenerateAPI(manualTitle, manualText, langCode, siteNotes = "", quizCount = 4) {
  const parsed = await apiRequest("/generate", {
    method: "POST",
    body: JSON.stringify({
      manual_title: manualTitle,
      manual_text: manualText,
      lang_code: langCode,
      site_notes: siteNotes,
      quiz_count: quizCount,
    }),
  });
  if (!parsed.sections || !parsed.quiz) throw new Error("형식이 올바르지 않습니다");
  return parsed;
}

/* ----------------------------------------------------------------------
   공용 UI 조각
---------------------------------------------------------------------- */

function HazardStripe({ height = 8 }) {
  return <div className="stripe" style={{ height }} />;
}

function Gauge({ value, size = 128, threshold = PASS_THRESHOLD }) {
  const clamped = Math.max(0, Math.min(100, value));
  const angle = (clamped / 100) * 180;
  const color = clamped >= threshold ? "var(--go)" : clamped >= 50 ? "var(--hazard)" : "var(--signal)";
  const r = size / 2 - 10;
  const cx = size / 2, cy = size / 2;
  const toXY = (deg) => {
    const rad = (Math.PI * (180 - deg)) / 180;
    return [cx - r * Math.cos(rad), cy - r * Math.sin(rad)];
  };
  const [sx, sy] = toXY(0);
  const [ex, ey] = toXY(angle);
  const largeArc = angle > 180 ? 1 : 0;
  return (
    <svg width={size} height={size / 1.7} viewBox={`0 0 ${size} ${size / 1.7}`}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="var(--line)" strokeWidth="10" strokeLinecap="round" />
      <path d={`M ${sx} ${sy} A ${r} ${r} 0 ${largeArc} 1 ${ex} ${ey}`} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
      <text x={cx} y={cy - 4} textAnchor="middle" className="mono" style={{ fontSize: size * 0.22, fill: "var(--ink)", fontWeight: 700 }}>{clamped}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" style={{ fontSize: size * 0.08, fill: "var(--steel)" }}>점</text>
    </svg>
  );
}

function IconBadge({ iconKey, size = 22, tone = "dark" }) {
  const Ico = ICONS[iconKey] || Info;
  return (
    <span className={`icon-badge ${tone}`}>
      <Ico size={size} strokeWidth={2.2} />
    </span>
  );
}

/* ----------------------------------------------------------------------
   랜딩
---------------------------------------------------------------------- */

function Landing({ onEnter }) {
  return (
    <div className="landing">
      <div className="landing-top">
        <div className="brand"><Building2 size={20} /> 세이프브릿지 <span className="brand-sub">SafeBridge</span></div>
      </div>
      <HazardStripe />
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">건설현장 다국어 안전교육</p>
          <h1>안전수칙은 하나인데,<br />현장의 언어는 여러 개입니다.</h1>
          <p className="hero-lede">
            건설현장 외국인 근로자 비율은 2020년 11.8%에서 2024년 14.7%,
            2026년 1월 기준 18.9%까지 늘었습니다 — 현장 5명 중 1명꼴입니다.
            매뉴얼 하나를 입력하면 AI가 근로자의 모국어로 번역하고,
            그림과 음성으로 이해를 돕고, 이해도까지 확인합니다.
          </p>
          <p className="source-note">자료: 고용노동부(2024년 기준), 건설근로자공제회(2026년 1월 기준)</p>
        </div>
      </section>

      <HazardStripe />

      <section className="gate">
        <p className="gate-title">출입구를 선택하세요</p>
        <div className="gate-panels">
          <button className="gate-panel" onClick={() => onEnter("manager")}>
            <div className="gate-arm" />
            <ClipboardList size={30} />
            <h3>관리자 출입구</h3>
            <p>매뉴얼을 입력하고, AI로 번역 교육자료를 만들고, 이수 현황을 확인합니다.</p>
            <span className="gate-cta">관리자로 시작 <ArrowRight size={16} /></span>
          </button>
          <button className="gate-panel" onClick={() => onEnter("worker")}>
            <div className="gate-arm" />
            <Users size={30} />
            <h3>근로자 출입구</h3>
            <p>내 언어로 안전교육을 보고 듣고, 이해도 퀴즈를 풉니다.</p>
            <span className="gate-cta">근로자로 시작 <ArrowRight size={16} /></span>
          </button>
        </div>
      </section>
      <p className="privacy-note">※ 이 데모의 교육자료·이수 기록은 이 화면을 사용하는 모든 사람에게 공유됩니다. 실제 회사 정보는 입력하지 마세요.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------
   관리자 로그인
---------------------------------------------------------------------- */

function AdminLogin({ onSuccess, onCancel }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setError("");
    setLoading(true);
    try {
      const { token } = await loginAPI(password);
      onSuccess(token);
    } catch (err) {
      setError(err.message || "로그인에 실패했습니다");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login">
      <form className="panel admin-login-panel" onSubmit={submit}>
        <p className="panel-label">관리자 비밀번호</p>
        <input
          className="text-input"
          type="password"
          placeholder="비밀번호를 입력하세요"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
        />
        {error && <p className="admin-login-error"><AlertTriangle size={14} /> {error}</p>}
        <div className="step-actions">
          <button type="button" className="btn-ghost" onClick={onCancel}><ChevronLeft size={16} /> 취소</button>
          <button type="submit" className="btn-primary" disabled={!password || loading}>
            {loading ? <Loader2 size={16} className="spin" /> : <ArrowRight size={16} />} 입장하기
          </button>
        </div>
      </form>
    </div>
  );
}

/* ----------------------------------------------------------------------
   관리자 — 새 교육자료 만들기
---------------------------------------------------------------------- */

function ModuleBuilder({ onPublished }) {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [siteNotes, setSiteNotes] = useState("");
  const [quizCount, setQuizCount] = useState(4);
  const [passThreshold, setPassThreshold] = useState(75);
  const [selectedLangs, setSelectedLangs] = useState(["vi", "th"]);
  const [progress, setProgress] = useState({});
  const [draft, setDraft] = useState({});
  const [generating, setGenerating] = useState(false);
  const [previewLang, setPreviewLang] = useState(null);
  const fileRef = useRef(null);

  const quizCountInvalid = !Number.isInteger(quizCount) || quizCount < 3 || quizCount > 20;
  const passThresholdInvalid = !Number.isInteger(passThreshold) || passThreshold < 0 || passThreshold > 100;

  const loadSample = (s) => {
    setTitle(s.title);
    setText(s.text);
  };

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result || ""));
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    };
    reader.readAsText(f, "utf-8");
  };

  const toggleLang = (code) => {
    setSelectedLangs((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const runGeneration = async (langsToRun) => {
    setGenerating(true);
    for (const code of langsToRun) {
      setProgress((p) => ({ ...p, [code]: "running" }));
      try {
        const result = await callGenerateAPI(title, text, code, siteNotes, quizCount);
        setDraft((d) => ({ ...d, [code]: result }));
        setProgress((p) => ({ ...p, [code]: "done" }));
      } catch (e) {
        setProgress((p) => ({ ...p, [code]: "failed" }));
      }
    }
    setGenerating(false);
  };

  const startGeneration = async () => {
    setStep(3);
    setDraft({});
    setProgress({});
    await runGeneration(selectedLangs);
  };

  useEffect(() => {
    const done = Object.keys(draft);
    if (done.length && !previewLang) setPreviewLang(done[0]);
  }, [draft, previewLang]);

  const canPublish = Object.keys(draft).length > 0;

  const publish = async () => {
    await onPublished({ title, koreanText: text, siteNotes, passThreshold, languages: draft });
    setStep(1); setTitle(""); setText(""); setSiteNotes(""); setQuizCount(4); setPassThreshold(75);
    setDraft({}); setProgress({}); setPreviewLang(null); setSelectedLangs(["vi", "th"]);
  };

  return (
    <div className="builder">
      <div className="steps">
        {["매뉴얼 입력", "언어 선택", "AI 변환", "미리보기 · 게시"].map((s, i) => (
          <div key={s} className={`step-chip ${step === i + 1 ? "active" : step > i + 1 ? "done" : ""}`}>
            <span className="step-num">{i + 1}</span>{s}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="panel">
          <p className="panel-label">샘플로 빠르게 시작하기</p>
          <div className="sample-grid">
            {SAMPLE_MANUALS.map((s) => (
              <button key={s.id} className={`sample-card ${title === s.title ? "selected" : ""}`} onClick={() => loadSample(s)}>
                <span className="sample-badge">{s.badge}</span>
                <strong>{s.title}</strong>
                <p>{s.note}</p>
              </button>
            ))}
          </div>

          <p className="panel-label" style={{ marginTop: 22 }}>또는 직접 입력 / 업로드</p>
          <input className="text-input" placeholder="매뉴얼 제목" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="textarea" rows={8} placeholder="안전수칙·작업지시 내용을 입력하세요. 항목마다 줄바꿈으로 구분하면 더 정확하게 변환됩니다." value={text} onChange={(e) => setText(e.target.value)} />
          <div className="upload-row">
            <button className="btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> 텍스트 파일(.txt) 업로드</button>
            <input ref={fileRef} type="file" accept=".txt" style={{ display: "none" }} onChange={handleFile} />
            <span className="upload-hint">데모 버전은 .txt 파일만 지원합니다. PDF·워드 매뉴얼은 내용을 복사해 붙여넣어 주세요.</span>
          </div>

          <p className="panel-label" style={{ marginTop: 18 }}>현장 특이사항 (선택)</p>
          <textarea
            className="textarea"
            rows={3}
            placeholder="예: 지하 3층 굴착 작업 중 · 타워크레인 상시 가동 · 인접 도로에 고압선 있음"
            value={siteNotes}
            onChange={(e) => setSiteNotes(e.target.value)}
          />
          <p className="upload-hint">입력하시면 AI 챗봇이 근로자 언어로 먼저 이 내용을 알려줍니다.</p>

          <div className="quiz-settings-row">
            <label className="quiz-setting">
              <span>퀴즈 문항 수</span>
              <input
                type="number"
                className="text-input"
                min={3}
                max={20}
                value={quizCount}
                onChange={(e) => setQuizCount(Number(e.target.value))}
              />
              {quizCountInvalid && <p className="field-error">3~20 사이의 숫자를 입력하세요.</p>}
            </label>
            <label className="quiz-setting">
              <span>합격 기준 점수 (%)</span>
              <input
                type="number"
                className="text-input"
                min={0}
                max={100}
                value={passThreshold}
                onChange={(e) => setPassThreshold(Number(e.target.value))}
              />
              {passThresholdInvalid && <p className="field-error">0~100 사이의 숫자를 입력하세요.</p>}
            </label>
          </div>

          <div className="step-actions">
            <button
              className="btn-primary"
              disabled={!title.trim() || !text.trim() || quizCountInvalid || passThresholdInvalid}
              onClick={() => setStep(2)}
            >
              다음: 언어 선택 <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="panel">
          <p className="panel-label">근로자에게 제공할 언어를 선택하세요</p>
          <div className="lang-grid">
            {LANGUAGES.map((l) => (
              <button key={l.code} className={`lang-card ${selectedLangs.includes(l.code) ? "selected" : ""}`} onClick={() => toggleLang(l.code)}>
                <span className="lang-native" style={{ fontFamily: l.font }}>{l.native}</span>
                <span className="lang-label">{l.label}</span>
                {selectedLangs.includes(l.code) && <Check size={16} className="lang-check" />}
              </button>
            ))}
          </div>

          <div className="step-actions">
            <button className="btn-ghost" onClick={() => setStep(1)}><ChevronLeft size={16} /> 이전</button>
            <button className="btn-primary" disabled={selectedLangs.length === 0} onClick={startGeneration}>
              AI 변환 시작 <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="panel">
          <p className="panel-label">AI가 번역·각색·퀴즈 생성을 진행 중입니다</p>
          <ul className="progress-list">
            {selectedLangs.map((code) => {
              const lang = LANGUAGES.find((l) => l.code === code);
              const st = progress[code];
              return (
                <li key={code} className={`progress-item ${st || "waiting"}`}>
                  <span className="progress-lang" style={{ fontFamily: lang.font }}>{lang.native}</span>
                  <span className="progress-label">{lang.label}</span>
                  <span className="progress-state">
                    {st === "running" && <><Loader2 size={16} className="spin" /> 변환 중</>}
                    {st === "done" && <><CheckCircle2 size={16} color="var(--go)" /> 완료</>}
                    {st === "failed" && (
                      <>
                        <XCircle size={16} color="var(--signal)" /> 실패
                        <button className="retry-link" onClick={() => runGeneration([code])}>재시도</button>
                      </>
                    )}
                    {!st && "대기 중"}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="step-actions">
            <button className="btn-ghost" onClick={() => setStep(2)} disabled={generating}><ChevronLeft size={16} /> 이전</button>
            <button className="btn-primary" disabled={generating || !canPublish} onClick={() => setStep(4)}>
              미리보기로 이동 <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="panel">
          <p className="panel-label">근로자가 실제로 보게 될 화면을 언어별로 확인하세요</p>
          <div className="tab-row">
            {Object.keys(draft).map((code) => {
              const lang = LANGUAGES.find((l) => l.code === code);
              return (
                <button key={code} className={`tab ${previewLang === code ? "active" : ""}`} onClick={() => setPreviewLang(code)}>
                  {lang.native}
                </button>
              );
            })}
          </div>
          {previewLang && draft[previewLang] && (
            <div className="preview-body">
              <h4 style={{ fontFamily: LANGUAGES.find((l) => l.code === previewLang).font }}>{draft[previewLang].title}</h4>
              <div className="section-grid">
                {draft[previewLang].sections.map((s, i) => (
                  <div key={i} className="content-card">
                    <IconBadge iconKey={s.icon} />
                    <div>
                      <strong style={{ fontFamily: LANGUAGES.find((l) => l.code === previewLang).font }}>{s.heading}</strong>
                      <p style={{ fontFamily: LANGUAGES.find((l) => l.code === previewLang).font }}>{s.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="panel-label" style={{ marginTop: 18 }}>이해도 퀴즈 미리보기 ({draft[previewLang].quiz.length}문항)</p>
              {draft[previewLang].quiz.map((q, i) => (
                <div key={i} className="quiz-preview" style={{ fontFamily: LANGUAGES.find((l) => l.code === previewLang).font }}>
                  <strong>{i + 1}. {q.question}</strong>
                  <ul>
                    {q.options.map((o, oi) => (
                      <li key={oi} className={oi === q.answer_index ? "correct" : ""}>{o}{oi === q.answer_index && " ✓"}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <div className="step-actions">
            <button className="btn-ghost" onClick={() => setStep(3)}><ChevronLeft size={16} /> 이전</button>
            <button className="btn-primary" onClick={publish}><CheckCircle2 size={16} /> 근로자에게 게시하기</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------
   관리자 — 교육자료 관리 / 리포트
---------------------------------------------------------------------- */

function ModuleManager({ modules, onToggleStatus, onDelete }) {
  if (!modules.length) {
    return <div className="empty-state"><FileText size={28} /><p>아직 만들어진 교육자료가 없습니다.<br />‘새 교육자료 만들기’에서 첫 자료를 등록해보세요.</p></div>;
  }
  return (
    <div className="module-list">
      {modules.map((m) => (
        <div key={m.id} className="module-row">
          <div className="module-main">
            <strong>{m.title}</strong>
            <div className="module-badges">
              {Object.keys(m.languages).map((code) => (
                <span key={code} className="pill">{LANGUAGES.find((l) => l.code === code)?.native}</span>
              ))}
              <span className={`pill status ${m.status}`}>{m.status === "published" ? "게시됨" : "보관됨"}</span>
            </div>
            <span className="module-date">{new Date(m.createdAt).toLocaleString("ko-KR")}</span>
          </div>
          <div className="module-actions">
            <button className="btn-ghost small" onClick={() => onToggleStatus(m.id)}>
              <Archive size={14} /> {m.status === "published" ? "보관하기" : "다시 게시"}
            </button>
            <button className="btn-ghost small danger" onClick={() => onDelete(m.id)}><Trash2 size={14} /> 삭제</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ReportsDashboard({ modules, attempts, onExport }) {
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = attempts.filter((a) => {
    if (moduleFilter !== "all" && a.moduleId !== moduleFilter) return false;
    if (statusFilter === "pass" && !a.passed) return false;
    if (statusFilter === "retrain" && a.passed) return false;
    return true;
  });

  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length) : 0;
  const flagged = new Map();
  attempts.forEach((a) => {
    const key = `${a.workerId || a.workerName}-${a.moduleId}`;
    const prev = flagged.get(key);
    if (!prev || new Date(a.timestamp) > new Date(prev.timestamp)) flagged.set(key, a);
  });
  const retrainCount = Array.from(flagged.values()).filter((a) => !a.passed).length;

  return (
    <div className="reports">
      <div className="summary-cards">
        <div className="summary-card"><span className="summary-num">{attempts.length}</span><span className="summary-label">전체 이수 시도</span></div>
        <div className="summary-card"><span className="summary-num">{avg}</span><span className="summary-label">평균 이해도(점)</span></div>
        <div className="summary-card warn"><span className="summary-num">{retrainCount}</span><span className="summary-label">재교육 대상자</span></div>
      </div>

      <div className="filter-row">
        <select className="select" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
          <option value="all">전체 교육자료</option>
          {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">전체 상태</option>
          <option value="pass">합격</option>
          <option value="retrain">재교육 필요</option>
        </select>
        <button className="btn-ghost" onClick={() => onExport(filtered)}><Download size={16} /> 증빙자료 내보내기(CSV)</button>
      </div>

      {!filtered.length ? (
        <div className="empty-state"><ClipboardList size={28} /><p>아직 이수 기록이 없습니다. 근로자가 교육을 마치면 여기에 표시됩니다.</p></div>
      ) : (
        <table className="report-table">
          <thead>
            <tr><th>근로자</th><th>사번</th><th>교육자료</th><th>언어</th><th>점수</th><th>상태</th><th>일시</th></tr>
          </thead>
          <tbody>
            {filtered.slice().reverse().map((a) => (
              <tr key={a.id} className={!a.passed ? "flagged" : ""}>
                <td>{a.workerName}</td>
                <td>{a.workerId || "—"}</td>
                <td>{a.moduleTitle}</td>
                <td>{LANGUAGES.find((l) => l.code === a.lang)?.native}</td>
                <td className="mono">{a.score}점</td>
                <td>{a.passed ? <span className="tag pass">합격</span> : <span className="tag fail">재교육 필요</span>}</td>
                <td className="mono small">{new Date(a.timestamp).toLocaleString("ko-KR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="compliance-note"><ShieldCheck size={14} /> 이 표는 중대재해처벌법 대응을 위한 안전교육 이수·이해도 증빙 자료로 활용할 수 있습니다.</p>
    </div>
  );
}

function ManagerView({ modules, attempts, onPublish, onToggleStatus, onDelete, onExport }) {
  const [tab, setTab] = useState("build");
  return (
    <div className="dashboard">
      <div className="tab-row wide">
        <button className={`tab ${tab === "build" ? "active" : ""}`} onClick={() => setTab("build")}><Plus size={14} /> 새 교육자료 만들기</button>
        <button className={`tab ${tab === "manage" ? "active" : ""}`} onClick={() => setTab("manage")}><FileText size={14} /> 교육자료 관리 ({modules.length})</button>
        <button className={`tab ${tab === "reports" ? "active" : ""}`} onClick={() => setTab("reports")}><ClipboardList size={14} /> 이수 현황 리포트</button>
      </div>
      {tab === "build" && <ModuleBuilder onPublished={onPublish} />}
      {tab === "manage" && <ModuleManager modules={modules} onToggleStatus={onToggleStatus} onDelete={onDelete} />}
      {tab === "reports" && <ReportsDashboard modules={modules} attempts={attempts} onExport={onExport} />}
    </div>
  );
}

/* ----------------------------------------------------------------------
   근로자 화면
---------------------------------------------------------------------- */

function WorkerLogin({ modules, onStart }) {
  const [name, setName] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [lang, setLang] = useState(null);
  const [moduleId, setModuleId] = useState(null);

  const published = modules.filter((m) => m.status === "published");
  const selectedModule = published.find((m) => m.id === moduleId);
  const availableLangs = selectedModule ? Object.keys(selectedModule.languages) : [];

  return (
    <div className="worker-login">
      <p className="panel-label">내 정보를 입력하세요</p>
      <input className="text-input" placeholder="이름 / Tên / ชื่อ / ឈ្មោះ" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="text-input" placeholder="사번 (선택)" value={workerId} onChange={(e) => setWorkerId(e.target.value)} />

      <p className="panel-label" style={{ marginTop: 18 }}>언어 / Ngôn ngữ / ภาษา / ភាសា</p>
      <div className="lang-grid">
        {LANGUAGES.map((l) => (
          <button key={l.code} className={`lang-card ${lang === l.code ? "selected" : ""} ${moduleId && !availableLangs.includes(l.code) ? "disabled" : ""}`}
            disabled={moduleId && !availableLangs.includes(l.code)}
            onClick={() => setLang(l.code)}>
            <span className="lang-native" style={{ fontFamily: l.font }}>{l.native}</span>
            <span className="lang-label">{l.label}</span>
          </button>
        ))}
      </div>

      <p className="panel-label" style={{ marginTop: 18 }}>교육자료 / Tài liệu / เอกสาร / ឯកសារ</p>
      {!published.length ? (
        <div className="empty-state small"><FileText size={22} /><p>아직 게시된 교육자료가 없습니다. 관리자에게 문의하세요.</p></div>
      ) : (
        <div className="module-select-grid">
          {published.map((m) => (
            <button key={m.id} className={`module-select-card ${moduleId === m.id ? "selected" : ""}`} onClick={() => setModuleId(m.id)}>
              <strong>{m.title}</strong>
              <div className="module-badges">
                {Object.keys(m.languages).map((code) => <span key={code} className="pill">{LANGUAGES.find((l) => l.code === code)?.native}</span>)}
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="step-actions">
        <button className="btn-primary" disabled={!name.trim() || !lang || !moduleId} onClick={() => onStart({ name, workerId, lang, moduleId })}>
          교육 시작하기 <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

function LearnScreen({ module, lang, onFinish }) {
  const content = module.languages[lang];
  const langMeta = LANGUAGES.find((l) => l.code === lang);
  const [idx, setIdx] = useState(0);
  const sections = content.sections;
  const s = sections[idx];
  const Ico = ICONS[s.icon] || Info;

  return (
    <div className="learn-layout">
      <div className="learn-screen">
        <div className="progress-dots">
          {sections.map((_, i) => <span key={i} className={`dot ${i === idx ? "active" : i < idx ? "done" : ""}`} />)}
        </div>
        <h3 style={{ fontFamily: langMeta.font }}>{content.title}</h3>
        <div className="learn-card">
          <div className="learn-icon"><Ico size={44} strokeWidth={1.8} /></div>
          <strong style={{ fontFamily: langMeta.font }}>{s.heading}</strong>
          <p style={{ fontFamily: langMeta.font }}>{s.content}</p>
        </div>
        <div className="step-actions">
          <button className="btn-ghost" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}><ChevronLeft size={16} /> 이전</button>
          {idx < sections.length - 1 ? (
            <button className="btn-primary" onClick={() => setIdx((i) => i + 1)}>다음 <ChevronRight size={16} /></button>
          ) : (
            <button className="btn-primary" onClick={onFinish}><PlayCircle size={16} /> 이해도 퀴즈 시작</button>
          )}
        </div>
      </div>
      <ChatPanel module={module} lang={lang} section={s} />
    </div>
  );
}

function ChatPanel({ module, lang, section }) {
  const langMeta = LANGUAGES.find((l) => l.code === lang);
  const siteGreeting = module.languages[lang]?.site_greeting;
  const [messages, setMessages] = useState(() => (siteGreeting ? [{ role: "assistant", content: siteGreeting }] : []));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    const history = messages.slice(-6).map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const { reply } = await chatAPI({
        manual_title: module.title,
        manual_text: module.koreanText,
        section_heading: section.heading,
        section_content: section.content,
        lang_code: lang,
        history,
        message: text,
      });
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      setError(err.message || "답변을 가져오지 못했습니다");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-panel">
      <div className="chat-header"><MessageCircle size={16} /> AI 도우미에게 질문하기</div>
      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 && <p className="chat-empty">지금 보고 있는 내용에 대해 궁금한 점을 물어보세요.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`} style={{ fontFamily: langMeta.font }}>{m.content}</div>
        ))}
        {loading && <div className="chat-bubble assistant loading"><Loader2 size={14} className="spin" /></div>}
      </div>
      {error && <p className="chat-error">{error}</p>}
      <form className="chat-input-row" onSubmit={send}>
        <input
          className="text-input"
          placeholder="질문을 입력하세요"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          style={{ fontFamily: langMeta.font }}
        />
        <button type="submit" className="btn-primary chat-send" disabled={!input.trim() || loading}><Send size={16} /></button>
      </form>
    </div>
  );
}

function QuizScreen({ module, lang, onDone }) {
  const content = module.languages[lang];
  const langMeta = LANGUAGES.find((l) => l.code === lang);
  const quiz = content.quiz;
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [picked, setPicked] = useState(null);
  const q = quiz[idx];

  const next = () => {
    const newAnswers = [...answers, picked];
    if (idx < quiz.length - 1) {
      setAnswers(newAnswers);
      setPicked(null);
      setIdx((i) => i + 1);
    } else {
      const correct = newAnswers.filter((a, i) => a === quiz[i].answer_index).length;
      const score = Math.round((correct / quiz.length) * 100);
      onDone({ answers: newAnswers, score, total: quiz.length, correct });
    }
  };

  return (
    <div className="quiz-screen">
      <p className="panel-label">{idx + 1} / {quiz.length}</p>
      <h3 style={{ fontFamily: langMeta.font }}>{q.question}</h3>
      <div className="option-list">
        {q.options.map((o, i) => (
          <button key={i} className={`option-card ${picked === i ? "selected" : ""}`} style={{ fontFamily: langMeta.font }} onClick={() => setPicked(i)}>
            {o}
          </button>
        ))}
      </div>
      <div className="step-actions">
        <button className="btn-primary" disabled={picked === null} onClick={next}>
          {idx < quiz.length - 1 ? "다음 문항" : "제출하기"} <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function ResultScreen({ module, lang, result, onRestart }) {
  const content = module.languages[lang];
  const langMeta = LANGUAGES.find((l) => l.code === lang);
  const threshold = module.passThreshold ?? PASS_THRESHOLD;
  const passed = result.score >= threshold;
  return (
    <div className="result-screen">
      <Gauge value={result.score} size={160} threshold={threshold} />
      {passed ? (
        <>
          <h3 className="result-title pass"><CheckCircle2 size={22} /> 안전교육 이수 완료</h3>
          <p>{result.correct} / {result.total} 문항 정답 — 안전수칙을 잘 이해하셨습니다.</p>
        </>
      ) : (
        <>
          <h3 className="result-title fail"><AlertTriangle size={22} /> 재교육이 필요합니다</h3>
          <p>{result.correct} / {result.total} 문항 정답 — 관리자가 재교육을 안내할 예정입니다.</p>
        </>
      )}
      <div className="review-list">
        {content.quiz.map((q, i) => {
          const yourAnswer = result.answers[i];
          const isCorrect = yourAnswer === q.answer_index;
          return (
            <div key={i} className={`review-item ${isCorrect ? "correct" : "incorrect"}`} style={{ fontFamily: langMeta.font }}>
              <strong>{i + 1}. {q.question}</strong>
              <p className="review-line">{q.options[yourAnswer]} {isCorrect ? "✓" : "✗"}</p>
              {!isCorrect && <p className="review-correct">→ {q.options[q.answer_index]}</p>}
              <p className="review-explain">{q.explanation}</p>
            </div>
          );
        })}
      </div>
      <button className="btn-ghost" onClick={onRestart}><RotateCcw size={16} /> 처음 화면으로</button>
    </div>
  );
}

function WorkerView({ modules, onSubmitAttempt }) {
  const [session, setSession] = useState(null);
  const [screen, setScreen] = useState("login");
  const [result, setResult] = useState(null);

  const start = (s) => { setSession(s); setScreen("learn"); };
  const module = session ? modules.find((m) => m.id === session.moduleId) : null;

  const finishQuiz = async (r) => {
    setResult(r);
    setScreen("result");
    await onSubmitAttempt({
      moduleId: module.id,
      moduleTitle: module.title,
      workerName: session.name,
      workerId: session.workerId,
      lang: session.lang,
      score: r.score,
      total: r.total,
      passed: r.score >= (module.passThreshold ?? PASS_THRESHOLD),
    });
  };

  const restart = () => { setSession(null); setScreen("login"); setResult(null); };

  return (
    <div className={`dashboard ${screen === "learn" ? "dashboard-wide" : ""}`}>
      {screen === "login" && <WorkerLogin modules={modules} onStart={start} />}
      {screen === "learn" && module && <LearnScreen module={module} lang={session.lang} onFinish={() => setScreen("quiz")} />}
      {screen === "quiz" && module && <QuizScreen module={module} lang={session.lang} onDone={finishQuiz} />}
      {screen === "result" && module && result && <ResultScreen module={module} lang={session.lang} result={result} onRestart={restart} />}
    </div>
  );
}

/* ----------------------------------------------------------------------
   App root
---------------------------------------------------------------------- */

export default function App() {
  const [role, setRole] = useState("landing");
  const [modules, setModules] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [adminToken, setAdminTokenState] = useState(() => getAdminToken());

  useEffect(() => {
    const fonts = document.createElement("link");
    fonts.rel = "stylesheet";
    fonts.href = "https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;500;700;900&family=Be+Vietnam+Pro:wght@400;600&family=Noto+Sans+Thai:wght@400;600&family=Noto+Sans+Khmer:wght@400;600&family=JetBrains+Mono:wght@400;600&display=swap";
    document.head.appendChild(fonts);
    return () => { document.head.removeChild(fonts); };
  }, []);

  useEffect(() => {
    const handleAuthExpired = () => {
      setAdminTokenState(null);
      setAttempts([]);
      setRole((r) => (r === "manager" ? "landing" : r));
    };
    window.addEventListener("safebridge:auth-expired", handleAuthExpired);
    return () => window.removeEventListener("safebridge:auth-expired", handleAuthExpired);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const m = await fetchModules();
        setModules(m);
        if (getAdminToken()) {
          try {
            const a = await fetchAttempts();
            setAttempts(a);
          } catch {
            // 401이면 apiRequest가 이미 토큰을 지우고 auth-expired 이벤트를 쐈음
          }
        }
      } catch (e) {
        setLoadError(e.message || "서버에 연결할 수 없습니다");
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const handleEnterManager = () => {
    setRole(getAdminToken() ? "manager" : "admin-login");
  };
  const handleLoginSuccess = async (token) => {
    setAdminToken(token);
    setAdminTokenState(token);
    setRole("manager");
    try {
      setAttempts(await fetchAttempts());
    } catch {
      // 무시 — 리포트 탭 진입 시 다시 시도됨
    }
  };
  const handleLogout = async () => {
    if (adminToken) await logoutAPI(adminToken);
    setAdminToken(null);
    setAdminTokenState(null);
    setAttempts([]);
    setRole("landing");
  };

  const handlePublish = async (payload) => {
    const created = await createModuleAPI(payload);
    setModules((prev) => [...prev, created]);
  };
  const handleToggleStatus = async (id) => {
    const updated = await toggleModuleStatusAPI(id);
    setModules((prev) => prev.map((m) => (m.id === id ? updated : m)));
  };
  const handleDelete = async (id) => {
    if (!window.confirm("이 교육자료를 삭제할까요? 관련 이수 기록은 유지됩니다.")) return;
    await deleteModuleAPI(id);
    setModules((prev) => prev.filter((m) => m.id !== id));
  };
  const handleSubmitAttempt = async (payload) => {
    const created = await createAttemptAPI(payload);
    setAttempts((prev) => [...prev, created]);
  };
  const handleExport = (rows) => {
    downloadCSV(`safebridge_이수기록_${new Date().toISOString().slice(0, 10)}.csv`,
      [["근로자", "사번", "교육자료", "언어", "점수", "상태", "일시"],
      ...rows.map((a) => [a.workerName, a.workerId || "", a.moduleTitle, LANGUAGES.find((l) => l.code === a.lang)?.native, a.score, a.passed ? "합격" : "재교육 필요", new Date(a.timestamp).toLocaleString("ko-KR")])]);
  };

  return (
    <div className="app-root">
      <style>{CSS}</style>
      {role !== "landing" && role !== "admin-login" && (
        <div className="topbar">
          <button className="brand small" onClick={() => setRole("landing")}><Building2 size={16} /> 세이프브릿지</button>
          <div className="topbar-tabs">
            <button className={`topbar-tab ${role === "manager" ? "active" : ""}`} onClick={handleEnterManager}>관리자</button>
            <button className={`topbar-tab ${role === "worker" ? "active" : ""}`} onClick={() => setRole("worker")}>근로자</button>
            {role === "manager" && (
              <button className="topbar-tab" onClick={handleLogout}>로그아웃</button>
            )}
          </div>
        </div>
      )}
      {!loaded ? (
        <div className="loading-screen"><Loader2 size={28} className="spin" /></div>
      ) : loadError ? (
        <div className="empty-state"><AlertTriangle size={28} /><p>서버에 연결할 수 없습니다.<br />백엔드가 실행 중인지 확인해주세요. ({loadError})</p></div>
      ) : role === "landing" ? (
        <Landing onEnter={(r) => (r === "manager" ? handleEnterManager() : setRole(r))} />
      ) : role === "admin-login" ? (
        <AdminLogin onSuccess={handleLoginSuccess} onCancel={() => setRole("landing")} />
      ) : role === "manager" ? (
        <ManagerView modules={modules} attempts={attempts} onPublish={handlePublish} onToggleStatus={handleToggleStatus} onDelete={handleDelete} onExport={handleExport} />
      ) : (
        <WorkerView modules={modules} onSubmitAttempt={handleSubmitAttempt} />
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------
   스타일
---------------------------------------------------------------------- */

const CSS = `
:root {
  --ink: #14171A;
  --paper: #F1EDE4;
  --steel: #4A5057;
  --hazard: #F5B400;
  --signal: #E14B2A;
  --go: #1F9D6B;
  --line: rgba(20,23,26,0.14);
  --line-dark: rgba(241,237,228,0.16);
}
* { box-sizing: border-box; }
.app-root { font-family: 'Noto Sans KR', system-ui, sans-serif; background: var(--paper); color: var(--ink); min-height: 100vh; }
.mono { font-family: 'JetBrains Mono', monospace; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.stripe { background: repeating-linear-gradient(135deg, var(--ink), var(--ink) 14px, var(--hazard) 14px, var(--hazard) 28px); }

/* Landing */
.landing-top { display:flex; justify-content:space-between; align-items:center; padding: 18px 28px; }
.brand { display:flex; align-items:center; gap:8px; font-family:'Do Hyeon', sans-serif; font-size: 20px; letter-spacing: 0.5px; }
.brand.small { background:none; border:none; cursor:pointer; color: var(--ink); font-size:16px; }
.brand-sub { font-family:'JetBrains Mono', monospace; font-size: 12px; color: var(--steel); font-weight: 400; }
.hero { padding: 56px 28px 40px; max-width: 980px; margin: 0 auto; }
.eyebrow { font-family:'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: 2px; font-size: 12px; color: var(--signal); margin: 0 0 10px; }
.hero h1 { font-family:'Do Hyeon', sans-serif; font-size: clamp(28px, 5vw, 46px); line-height: 1.25; margin: 0 0 20px; }
.hero-lede { font-size: 16px; line-height: 1.7; color: #2c2f32; max-width: 640px; }
.source-note { font-size: 12px; color: var(--steel); margin-top: 6px; }

.gate { padding: 44px 28px 20px; max-width: 980px; margin: 0 auto; }
.gate-title { font-family:'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: 2px; font-size: 12px; color: var(--steel); margin-bottom: 16px; }
.gate-panels { display:grid; grid-template-columns: 1fr 1fr; gap: 18px; }
@media (max-width: 720px) { .gate-panels { grid-template-columns: 1fr; } }
.gate-panel { position: relative; text-align:left; border: 2px solid var(--ink); border-radius: 6px; padding: 26px 22px 22px; background: #fff; cursor: pointer; overflow:hidden; transition: transform .18s ease, box-shadow .18s ease; }
.gate-panel:hover { transform: translateY(-4px); box-shadow: 6px 6px 0 var(--hazard); }
.gate-panel:hover .gate-arm { transform: rotate(-38deg); }
.gate-arm { position:absolute; top:0; left:24px; width: 6px; height: 46px; background: var(--signal); transform-origin: top center; transition: transform .25s ease; border-radius: 0 0 3px 3px; }
.gate-panel h3 { font-family:'Do Hyeon', sans-serif; font-size: 22px; margin: 14px 0 8px; }
.gate-panel p { font-size: 14px; color: var(--steel); line-height: 1.6; margin: 0 0 16px; min-height: 44px; }
.gate-cta { display:inline-flex; align-items:center; gap:6px; font-weight: 600; }
.privacy-note { max-width: 980px; margin: 20px auto 40px; padding: 0 28px; font-size: 12px; color: var(--steel); }

/* Topbar */
.topbar { display:flex; justify-content:space-between; align-items:center; padding: 14px 28px; border-bottom: 1px solid var(--line); background: #fff; position: sticky; top:0; z-index: 10; }
.topbar-tabs { display:flex; gap: 6px; }
.topbar-tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--line); background: transparent; cursor:pointer; font-weight: 600; font-size: 14px; color: var(--steel); }
.topbar-tab.active { background: var(--ink); color: #fff; border-color: var(--ink); }
.loading-screen { display:flex; align-items:center; justify-content:center; height: 60vh; }

.dashboard { max-width: 920px; margin: 0 auto; padding: 28px 24px 60px; }
.dashboard-wide { max-width: 1180px; }
.tab-row { display:flex; gap: 8px; border-bottom: 1px solid var(--line); margin-bottom: 22px; flex-wrap: wrap; }
.tab-row.wide { margin-bottom: 26px; }
.tab { display:flex; align-items:center; gap:6px; padding: 10px 16px; border: none; background: transparent; cursor: pointer; font-weight: 600; font-size: 14px; color: var(--steel); border-bottom: 3px solid transparent; margin-bottom: -1px; }
.tab.active { color: var(--ink); border-bottom-color: var(--hazard); }

.panel-label { font-family:'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: 1.4px; font-size: 11px; color: var(--steel); margin: 0 0 12px; }
.steps { display:flex; gap: 8px; margin-bottom: 26px; flex-wrap: wrap; }
.step-chip { display:flex; align-items:center; gap:6px; font-size: 13px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--line); color: var(--steel); }
.step-chip .step-num { width:18px; height:18px; border-radius:50%; background: var(--line); display:flex; align-items:center; justify-content:center; font-size: 11px; }
.step-chip.active { border-color: var(--ink); color: var(--ink); font-weight: 700; }
.step-chip.active .step-num { background: var(--hazard); color: var(--ink); }
.step-chip.done { color: var(--go); }
.step-chip.done .step-num { background: var(--go); color: #fff; }

.panel { background: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 24px; }
.sample-grid { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 640px) { .sample-grid { grid-template-columns: 1fr; } }
.sample-card { text-align:left; border: 1px solid var(--line); border-radius: 6px; padding: 14px; background: var(--paper); cursor: pointer; }
.sample-card.selected { border-color: var(--hazard); box-shadow: 0 0 0 2px var(--hazard) inset; }
.sample-badge { display:inline-block; font-size: 11px; font-family:'JetBrains Mono', monospace; background: var(--ink); color: #fff; padding: 2px 8px; border-radius: 999px; margin-bottom: 8px; }
.sample-card strong { display:block; margin-bottom: 6px; }
.sample-card p { font-size: 13px; color: var(--steel); margin: 0; }

.text-input, .textarea, .select { width: 100%; border: 1px solid var(--line); border-radius: 5px; padding: 10px 12px; font-size: 14px; font-family: inherit; margin-bottom: 10px; background: #fff; }
.textarea { resize: vertical; line-height: 1.6; }
.upload-row { display:flex; align-items:center; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
.upload-hint { font-size: 12px; color: var(--steel); }

.step-actions { display:flex; justify-content: space-between; margin-top: 22px; }
.btn-primary, .btn-ghost { display:inline-flex; align-items:center; gap: 6px; font-weight: 700; font-size: 14px; padding: 10px 18px; border-radius: 5px; cursor: pointer; border: 2px solid var(--ink); }
.btn-primary { background: var(--ink); color: #fff; }
.btn-primary:disabled { opacity: 0.35; cursor: not-allowed; }
.btn-ghost { background: transparent; color: var(--ink); }
.btn-ghost.small { padding: 6px 12px; font-size: 12px; }
.btn-ghost.danger { border-color: var(--signal); color: var(--signal); }
.btn-ghost:disabled { opacity: 0.35; cursor: not-allowed; }

.lang-grid { display:grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
@media (max-width: 640px) { .lang-grid { grid-template-columns: 1fr; } }
.lang-card { position: relative; border: 1px solid var(--line); border-radius: 6px; padding: 16px; background: #fff; cursor: pointer; text-align: left; }
.lang-card.selected { border-color: var(--hazard); box-shadow: 0 0 0 2px var(--hazard) inset; }
.lang-card.disabled { opacity: 0.35; cursor: not-allowed; }
.lang-native { display:block; font-size: 20px; margin-bottom: 4px; }
.lang-label { font-size: 12px; color: var(--steel); }
.lang-check { position: absolute; top: 12px; right: 12px; color: var(--go); }

.quiz-settings-row { display:flex; gap: 20px; margin-top: 22px; flex-wrap: wrap; }
.quiz-setting { display:flex; flex-direction:column; gap: 6px; font-size: 13px; color: var(--steel); flex: 1; min-width: 160px; }
.quiz-setting .text-input { margin-bottom: 0; }
.field-error { color: var(--signal); font-size: 12px; margin: 0; }

.progress-list { list-style: none; padding: 0; margin: 0 0 8px; }
.progress-item { display:flex; align-items:center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
.progress-lang { font-size: 16px; min-width: 90px; }
.progress-label { color: var(--steel); font-size: 13px; flex: 1; }
.progress-state { display:flex; align-items:center; gap: 6px; font-size: 13px; font-weight: 600; }
.retry-link { background: none; border: none; text-decoration: underline; cursor: pointer; font-size: 12px; margin-left: 6px; color: var(--signal); }

.section-grid { display:grid; gap: 10px; }
.content-card { display:flex; gap: 12px; border: 1px solid var(--line); border-radius: 6px; padding: 14px; align-items:flex-start; }
.content-card strong { display:block; margin-bottom: 4px; }
.content-card p { margin: 0; font-size: 14px; color: #2c2f32; line-height: 1.6; }
.icon-badge { display:flex; align-items:center; justify-content:center; width: 40px; height: 40px; border-radius: 50%; background: var(--hazard); color: var(--ink); flex-shrink: 0; }
.icon-badge.light { background: #fff; border: 1px solid var(--line); }
.quiz-preview { border: 1px dashed var(--line); border-radius: 6px; padding: 12px 14px; margin-bottom: 10px; font-size: 14px; }
.quiz-preview ul { margin: 8px 0 0; padding-left: 18px; }
.quiz-preview li.correct { color: var(--go); font-weight: 700; }

.module-list { display:flex; flex-direction:column; gap: 10px; }
.module-row { display:flex; justify-content:space-between; align-items:flex-start; border: 1px solid var(--line); border-radius: 6px; padding: 16px; background: #fff; flex-wrap: wrap; gap: 10px; }
.module-badges { display:flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
.pill { font-size: 11px; background: var(--paper); border: 1px solid var(--line); padding: 2px 10px; border-radius: 999px; }
.pill.status.published { background: #E8F7EF; border-color: var(--go); color: #0f6b45; }
.pill.status.archived { background: #F0F0F0; color: var(--steel); }
.module-date { display:block; font-size: 12px; color: var(--steel); margin-top: 6px; }
.module-actions { display:flex; gap: 8px; }

.summary-cards { display:grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
@media (max-width: 640px) { .summary-cards { grid-template-columns: 1fr; } }
.summary-card { border: 1px solid var(--line); border-radius: 6px; padding: 16px; background: #fff; display:flex; flex-direction:column; }
.summary-card.warn { border-color: var(--signal); }
.summary-num { font-family:'JetBrains Mono', monospace; font-size: 28px; font-weight: 700; }
.summary-label { font-size: 12px; color: var(--steel); }
.filter-row { display:flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; align-items:center; }
.report-table { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; }
.report-table th, .report-table td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.report-table tr.flagged { background: #FFF3EE; }
.tag { font-size: 11px; padding: 3px 10px; border-radius: 999px; font-weight: 700; }
.tag.pass { background: #E8F7EF; color: #0f6b45; }
.tag.fail { background: #FDEAE3; color: var(--signal); }
.compliance-note { display:flex; align-items:center; gap: 6px; font-size: 12px; color: var(--steel); margin-top: 14px; }

.empty-state { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap: 10px; padding: 60px 20px; color: var(--steel); border: 1px dashed var(--line); border-radius: 8px; }
.empty-state.small { padding: 24px; }

.admin-login { max-width: 420px; margin: 60px auto; padding: 0 24px; }
.admin-login-panel { text-align: left; }
.admin-login-error { display:flex; align-items:center; gap: 6px; color: var(--signal); font-size: 13px; margin: 0 0 10px; }

.worker-login { background:#fff; border:1px solid var(--line); border-radius: 8px; padding: 24px; }
.module-select-grid { display:grid; gap: 10px; }
.module-select-card { text-align:left; border: 1px solid var(--line); border-radius: 6px; padding: 14px; background: var(--paper); cursor: pointer; }
.module-select-card.selected { border-color: var(--hazard); box-shadow: 0 0 0 2px var(--hazard) inset; }

.learn-layout { display:grid; grid-template-columns: 1fr 360px; gap: 20px; align-items: start; }
@media (max-width: 860px) { .learn-layout { grid-template-columns: 1fr; } }

.chat-panel { background:#fff; border:1px solid var(--line); border-radius: 8px; display:flex; flex-direction:column; height: 560px; }
.chat-header { display:flex; align-items:center; gap:8px; padding: 14px 16px; border-bottom: 1px solid var(--line); font-weight: 700; font-size: 14px; }
.chat-messages { flex:1; overflow-y:auto; padding: 14px 16px; display:flex; flex-direction:column; gap: 10px; }
.chat-empty { color: var(--steel); font-size: 13px; text-align:center; margin-top: 20px; }
.chat-bubble { max-width: 88%; padding: 10px 12px; border-radius: 10px; font-size: 14px; line-height: 1.5; white-space: pre-wrap; }
.chat-bubble.user { align-self: flex-end; background: var(--ink); color: #fff; border-bottom-right-radius: 2px; }
.chat-bubble.assistant { align-self: flex-start; background: var(--paper); border-bottom-left-radius: 2px; }
.chat-bubble.loading { padding: 10px 14px; }
.chat-error { color: var(--signal); font-size: 12px; margin: 0; padding: 0 16px 6px; }
.chat-input-row { display:flex; gap: 8px; padding: 12px; border-top: 1px solid var(--line); }
.chat-input-row .text-input { flex:1; margin-bottom: 0; }
.chat-send { padding: 0 14px; }

.learn-screen, .quiz-screen, .result-screen { background:#fff; border:1px solid var(--line); border-radius: 8px; padding: 28px; text-align:center; }
.progress-dots { display:flex; gap:6px; justify-content:center; margin-bottom: 18px; }
.dot { width:9px; height:9px; border-radius:50%; background: var(--line); }
.dot.active { background: var(--hazard); }
.dot.done { background: var(--go); }
.learn-screen h3 { font-family:'Do Hyeon', sans-serif; font-size: 22px; margin-bottom: 18px; }
.learn-card { border: 1px solid var(--line); border-radius: 8px; padding: 28px 20px; margin-bottom: 8px; }
.learn-icon { display:flex; justify-content:center; margin-bottom: 12px; color: var(--signal); }
.learn-card strong { display:block; font-size: 18px; margin-bottom: 10px; }
.learn-card p { font-size: 15px; line-height: 1.7; color: #2c2f32; max-width: 480px; margin: 0 auto 16px; }

.quiz-screen h3 { font-size: 19px; margin-bottom: 20px; line-height: 1.5; }
.option-list { display:flex; flex-direction:column; gap: 10px; max-width: 480px; margin: 0 auto; }
.option-card { text-align:left; border: 1px solid var(--line); border-radius: 6px; padding: 14px 16px; background: var(--paper); cursor: pointer; font-size: 14px; }
.option-card.selected { border-color: var(--hazard); box-shadow: 0 0 0 2px var(--hazard) inset; background: #FFF6DC; }

.result-title { display:flex; align-items:center; justify-content:center; gap:8px; font-family:'Do Hyeon', sans-serif; font-size: 22px; margin: 10px 0 6px; }
.result-title.pass { color: var(--go); }
.result-title.fail { color: var(--signal); }
.review-list { text-align:left; margin-top: 22px; display:flex; flex-direction:column; gap: 10px; }
.review-item { border: 1px solid var(--line); border-radius: 6px; padding: 12px 14px; font-size: 13px; }
.review-item.incorrect { border-color: var(--signal); background: #FFF7F4; }
.review-line { margin: 6px 0 2px; }
.review-correct { color: var(--go); font-weight: 600; margin: 0 0 4px; }
.review-explain { color: var(--steel); margin: 0; }
`;
