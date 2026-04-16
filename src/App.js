
import { useState, useEffect } from "react";

// ─── THEME ───────────────────────────────────────────────────────────────────
const theme = {
  primary: "#1a3c5e",
  accent: "#f5a623",
  green: "#27ae60",
  red: "#e74c3c",
  bg: "#f0f4f8",
  card: "#ffffff",
  sidebar: "#1a3c5e",
  text: "#1a2533",
  muted: "#7f8c9a",
};

// ─── FLOOR CONFIG ─────────────────────────────────────────────────────────────
const FLOOR_CONFIG = [
  { label: "Ground Floor", prefix: "G", start: 1,   roomCount: 50, displayRange: "G01–G50" },
  { label: "1st Floor",    prefix: "",  start: 100,  roomCount: 50, displayRange: "100–149" },
  { label: "2nd Floor",    prefix: "",  start: 200,  roomCount: 50, displayRange: "200–249" },
  { label: "3rd Floor",    prefix: "",  start: 300,  roomCount: 50, displayRange: "300–349" },
  { label: "4th Floor",    prefix: "",  start: 400,  roomCount: 50, displayRange: "400–449" },
];
const MEMBERS_PER_ROOM = 2;

function getRoomNumber(floorIdx, roomIdx) {
  const fc = FLOOR_CONFIG[floorIdx];
  const num = fc.start + roomIdx;
  if (fc.prefix === "G") return `G${String(num).padStart(2, "0")}`;
  return String(num);
}

// ─── STORAGE ──────────────────────────────────────────────────────────────────
function getLS(key, def) {
  try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; }
}
function setLS(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

// Always store/compare user IDs as numbers
function toNum(id) { return typeof id === "string" ? Number(id) : id; }

function addHistory(uid, action) {
  const uid_n = toNum(uid);
  const us = getLS("cs_users", []);
  const idx = us.findIndex(u => toNum(u.id) === uid_n);
  if (idx >= 0) {
    us[idx].history = [{ action, time: new Date().toLocaleString(), category: getCat(action) }, ...(us[idx].history || []).slice(0, 99)];
    setLS("cs_users", us);
  }
}
function getCat(action) {
  if (action.includes("Room")) return "🛏️ Room";
  if (action.includes("Attendance")) return "📋 Attendance";
  if (action.includes("Laundry")) return "👕 Laundry";
  if (action.includes("Outing")) return "🚪 Outing";
  if (action.includes("Food order")) return "🛵 Food Order";
  if (action.includes("Installment") || action.includes("Fee")) return "💳 Fees";
  if (action.includes("Complaint")) return "💬 Complaint";
  if (action.includes("Mess")) return "🍽️ Mess";
  return "📌 General";
}

// ─── INDIAN MENU ──────────────────────────────────────────────────────────────
const INDIAN_MENU = {
  Monday:    { breakfast: "Idli Sambar + Coconut Chutney", lunch: "Dal Fry + Jeera Rice + Roti + Salad", snacks: "Bonda + Tea", dinner: "Paneer Butter Masala + Naan + Rice" },
  Tuesday:   { breakfast: "Poha + Masala Chai", lunch: "Rajma + Steamed Rice + Roti + Pickle", snacks: "Samosa + Tea", dinner: "Kadai Chicken + Roti + Dal Tadka" },
  Wednesday: { breakfast: "Upma + Filter Coffee", lunch: "Chole + Bhature + Onion Salad", snacks: "Bread Pakora + Tea", dinner: "Mixed Veg Curry + Chapati + Rice" },
  Thursday:  { breakfast: "Aloo Paratha + Curd", lunch: "Dal Makhani + Rice + Roti", snacks: "Vada Pav + Tea", dinner: "Fish Curry + Rice + Papadum" },
  Friday:    { breakfast: "Puri + Aloo Sabzi", lunch: "Sambar Rice + Appalam + Curd", snacks: "Pakora + Coffee", dinner: "Butter Chicken + Naan + Raita" },
  Saturday:  { breakfast: "Dosa + Sambar + Chutney", lunch: "Biryani + Raita + Mirchi Ka Salan", snacks: "Corn Chaat + Tea", dinner: "Palak Paneer + Roti + Rice" },
  Sunday:    { breakfast: "Chole Bhature", lunch: "Special Thali (5 items)", snacks: "Jalebi + Milk", dinner: "Mutton Curry + Roti + Kheer" },
};

// ─── STYLES ───────────────────────────────────────────────────────────────────
// ─── SOUND ENGINE (Web Audio API — all unique, zero external files) ──────────
const AudioCtx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
let _actx = null;
function getACtx() {
  try { if (!_actx && AudioCtx) { _actx = new AudioCtx(); } return _actx; } catch(_){ return null; }
}

// Base tone builder
function T(freq, type, dur, vol, delay=0, freqEnd=null) {
  try {
    const ctx = getACtx(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    if (freqEnd !== null) o.frequency.linearRampToValueAtTime(freqEnd, ctx.currentTime + delay + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + dur);
    o.start(ctx.currentTime + delay);
    o.stop(ctx.currentTime + delay + dur + 0.04);
  } catch(_) {}
}

// Noise burst (for percussion)
function Noise(dur, vol, delay=0) {
  try {
    const ctx = getACtx(); if (!ctx) return;
    const bufSize = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    src.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(vol, ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + dur);
    src.start(ctx.currentTime + delay);
  } catch(_) {}
}

const SFX = {
  // ── NAVIGATION ────────────────────────────────────────────────────────────
  // Sidebar nav: crisp mechanical keyboard click (noise + tick)
  nav: () => {
    Noise(0.025, 0.18);
    T(1800, 'sine', 0.04, 0.08, 0.01);
  },

  // Tab switch (login/register tabs): subtle plastic snap
  tabSwitch: () => {
    T(900, 'square', 0.03, 0.08);
    T(1100, 'square', 0.025, 0.05, 0.025);
  },

  // ── AUTH ──────────────────────────────────────────────────────────────────
  // Login success: triumphant ascending xylophone C-E-G-C
  login: () => {
    [[523,'sine',0.22,0.20],[659,'sine',0.20,0.18],[784,'sine',0.18,0.16],[1047,'sine',0.25,0.22]]
      .forEach(([f,t,d,v],i) => T(f,t,d,v,i*0.09));
  },

  // Register: bubbly pop trio (different rhythm & waveform from login)
  register: () => {
    T(400,'triangle',0.12,0.16);
    T(600,'triangle',0.10,0.14,0.10);
    T(800,'triangle',0.14,0.18,0.20);
    T(1000,'sine',0.12,0.14,0.32);
  },

  // Logout: descending marimba fadeout
  logout: () => {
    [[880,'sine',0.18,0.18],[660,'sine',0.16,0.16],[440,'sine',0.18,0.14],[330,'sine',0.22,0.18]]
      .forEach(([f,t,d,v],i) => T(f,t,d,v,i*0.08));
  },

  // ── ROOM ──────────────────────────────────────────────────────────────────
  // Available room click: hollow wooden door knock
  room: () => {
    T(130,'triangle',0.08,0.30);
    Noise(0.06, 0.12, 0.01);
    T(130,'triangle',0.07,0.22,0.18);
    Noise(0.05, 0.09, 0.19);
  },

  // Room full error: harsh triple-buzz alarm
  roomFull: () => {
    T(160,'sawtooth',0.12,0.22);
    T(150,'sawtooth',0.12,0.20,0.14);
    T(140,'sawtooth',0.14,0.18,0.28);
  },

  // Room booking sent: envelope-seal whomp
  roomBook: () => {
    T(300,'sine',0.06,0.20);
    T(220,'triangle',0.14,0.18,0.05);
    T(440,'sine',0.10,0.12,0.12);
  },

  // Admin approve room: bright coin-drop shimmer
  roomApprove: () => {
    T(1318,'sine',0.08,0.18);
    T(1568,'sine',0.10,0.16,0.06);
    T(2093,'sine',0.12,0.14,0.13);
    T(1760,'sine',0.10,0.10,0.22);
  },

  // Admin reject room: dull thud + low buzz
  roomReject: () => {
    T(200,'sawtooth',0.15,0.20);
    Noise(0.08, 0.14, 0.05);
    T(150,'sawtooth',0.18,0.16,0.18);
  },

  // Unlock re-selection: key-click ratchet
  roomUnlock: () => {
    T(800,'square',0.03,0.12);
    T(1000,'square',0.03,0.10,0.05);
    T(1200,'square',0.03,0.08,0.10);
    T(1000,'sine',0.08,0.12,0.15);
  },

  // Room detail modal open: soft door-open creak sweep
  roomModal: () => {
    T(200,'sine',0.18,0.12,0,400);
    T(180,'triangle',0.15,0.08,0.05,350);
  },

  // ── ATTENDANCE ────────────────────────────────────────────────────────────
  // Mark Present: bright school bell ding-ding
  attendancePresent: () => {
    T(1760,'sine',0.20,0.22);
    T(2093,'sine',0.18,0.16,0.10);
    T(1760,'sine',0.14,0.12,0.22);
  },

  // Mark Absent: dull heavy gong thud
  attendanceAbsent: () => {
    T(180,'triangle',0.30,0.24);
    T(160,'sine',0.28,0.16,0.04);
    Noise(0.06, 0.10, 0.02);
  },

  // Monthly/Yearly tab toggle in attendance
  attendanceTab: () => {
    T(600,'sine',0.05,0.12);
    T(800,'sine',0.05,0.10,0.04);
  },

  // Calendar day click
  calendarDay: () => {
    Noise(0.02, 0.10);
    T(1200,'sine',0.05,0.10,0.015);
  },

  // ── MESS ──────────────────────────────────────────────────────────────────
  // Mess day filter button: cutlery clink (high metallic ping)
  messDay: () => {
    T(2500,'sine',0.04,0.16);
    T(1800,'sine',0.06,0.12,0.03);
    T(2200,'sine',0.05,0.08,0.07);
  },

  // Mess edit menu (admin): soft notepad flip
  messEdit: () => {
    Noise(0.04, 0.08);
    T(400,'triangle',0.10,0.10,0.03);
  },

  // Mess save menu: stamp thunk
  messSave: () => {
    T(250,'triangle',0.08,0.22);
    Noise(0.05, 0.16, 0.02);
    T(350,'sine',0.10,0.12,0.08);
  },

  // Star rating click: sparkle twinkle (each star higher pitch)
  star: () => {
    T(1046,'sine',0.07,0.16);
    T(1318,'sine',0.07,0.14,0.06);
    T(1568,'sine',0.09,0.18,0.12);
    T(2093,'sine',0.07,0.12,0.20);
  },

  // Show all days: page flip swoosh
  messShowAll: () => {
    T(300,'sine',0.12,0.10,0,700);
    Noise(0.06, 0.06, 0.02);
  },

  // ── LAUNDRY ───────────────────────────────────────────────────────────────
  // Laundry service chip toggle: fabric swish
  laundryChip: () => {
    Noise(0.05, 0.12);
    T(400,'sine',0.08,0.08,0.03);
  },

  // Laundry submit: washing machine start (low rumble + spin-up)
  laundry: () => {
    T(80,'sine',0.20,0.18,0,120);
    T(160,'triangle',0.15,0.14,0.08,200);
    Noise(0.10, 0.10, 0.05);
  },

  // Laundry done (admin): dryer buzz-ding
  laundryDone: () => {
    T(600,'square',0.06,0.14);
    T(800,'sine',0.10,0.16,0.07);
    T(1000,'sine',0.12,0.14,0.16);
  },

  // Laundry cancel: muffled thud
  laundryCancel: () => {
    T(200,'triangle',0.12,0.18);
    Noise(0.07, 0.12, 0.04);
  },

  // ── OUTING ────────────────────────────────────────────────────────────────
  // Outing submit: door handle click + creak open
  outing: () => {
    Noise(0.03, 0.16);
    T(280,'sine',0.22,0.16,0.03,580);
    T(320,'triangle',0.18,0.10,0.08,480);
  },

  // Outing approve: gate unlatching click
  outingApprove: () => {
    T(900,'square',0.03,0.12);
    T(1100,'sine',0.06,0.14,0.04);
    T(1300,'sine',0.10,0.16,0.09);
    T(1600,'sine',0.08,0.12,0.17);
  },

  // Outing decline: deadbolt slam
  outingDecline: () => {
    Noise(0.05, 0.20);
    T(150,'sawtooth',0.16,0.20,0.02);
    T(120,'triangle',0.14,0.16,0.12);
  },

  // ── FOOD ORDER ────────────────────────────────────────────────────────────
  // Food type chip select: menu page tap
  foodChip: () => {
    Noise(0.02, 0.08);
    T(700,'sine',0.06,0.10,0.015);
  },

  // Platform chip select: app notification blip
  platformChip: () => {
    T(900,'sine',0.04,0.12);
    T(1100,'sine',0.04,0.10,0.04);
  },

  // Food order submit: scooter horn beep-beep + engine rev
  food: () => {
    T(520,'square',0.07,0.16);
    T(520,'square',0.07,0.16,0.12);
    T(200,'sawtooth',0.15,0.12,0.22,350);
    Noise(0.08, 0.08, 0.24);
  },

  // Food accept (admin): delivery ding
  foodAccept: () => {
    T(880,'sine',0.08,0.16);
    T(1100,'sine',0.10,0.18,0.07);
    T(1320,'sine',0.12,0.16,0.16);
  },

  // Food decline (admin): order cancel thud
  foodDecline: () => {
    T(350,'sawtooth',0.10,0.16);
    T(280,'sawtooth',0.14,0.14,0.10);
    Noise(0.06, 0.10, 0.08);
  },

  // ── FEES ──────────────────────────────────────────────────────────────────
  // Payment method chip: card tap sound
  feeChip: () => {
    Noise(0.02, 0.10);
    T(600,'square',0.04,0.08,0.015);
  },

  // Pay Now button: till drawer click
  payNow: () => {
    Noise(0.03, 0.14);
    T(400,'triangle',0.08,0.12,0.02);
    T(500,'sine',0.06,0.10,0.08);
  },

  // Confirm Payment: full cash-register cha-CHING
  fees: () => {
    Noise(0.04, 0.16);
    T(660,'sine',0.08,0.18,0.03);
    T(880,'sine',0.10,0.20,0.10);
    T(1100,'sine',0.12,0.22,0.18);
    T(1320,'sine',0.16,0.20,0.28);
    T(1760,'sine',0.10,0.14,0.40);
  },

  // ── COMPLAINTS ────────────────────────────────────────────────────────────
  // Category chip select: stamp pad press
  complaintChip: () => {
    T(320,'triangle',0.06,0.12);
    Noise(0.03, 0.08, 0.04);
  },

  // Priority chip: urgency click (higher for higher priority)
  priorityChip: () => {
    T(500,'triangle',0.05,0.10);
    T(400,'triangle',0.08,0.12,0.04);
  },

  // Complaint submit: sealed envelope whomp
  complaint: () => {
    T(200,'triangle',0.10,0.18);
    Noise(0.05, 0.14, 0.04);
    T(300,'sine',0.08,0.10,0.10);
    T(180,'triangle',0.12,0.12,0.16);
  },

  // ── STUDENT MANAGEMENT ────────────────────────────────────────────────────
  // Delete/Remove student button: warning klaxon blip
  delete: () => {
    T(440,'sawtooth',0.08,0.18);
    T(380,'sawtooth',0.10,0.18,0.09);
    T(320,'sawtooth',0.12,0.16,0.19);
  },

  // Confirm delete: heavy thud + shattering noise
  confirmDelete: () => {
    Noise(0.12, 0.22);
    T(120,'sawtooth',0.20,0.22,0.02);
    T(100,'triangle',0.18,0.18,0.08);
  },

  // Cancel button: soft pop dismiss
  cancelBtn: () => {
    T(600,'sine',0.06,0.10);
    T(500,'sine',0.06,0.08,0.05);
  },

  // Floor expand/collapse: accordion tab click
  floorToggle: () => {
    T(700,'triangle',0.04,0.10);
    T(900,'triangle',0.04,0.08,0.04);
    T(700,'triangle',0.04,0.06,0.08);
  },

  // ── GALLERY ───────────────────────────────────────────────────────────────
  // Upload file input: camera shutter snap
  camera: () => {
    T(2000,'sine',0.03,0.20);
    Noise(0.06, 0.22, 0.02);
    T(800,'triangle',0.10,0.14,0.05);
  },

  // Open photo in lightbox: soft slide-in whoosh
  gallery: () => {
    T(300,'sine',0.14,0.12,0,900);
    T(400,'triangle',0.10,0.08,0.04,700);
  },

  // Prev/Next photo arrows: page turn swish
  galleryNav: () => {
    Noise(0.04, 0.10);
    T(500,'sine',0.05,0.08,0.02,800);
  },

  // Delete photo: shredder crunch
  galleryDelete: () => {
    Noise(0.10, 0.20);
    T(300,'sawtooth',0.08,0.14,0.03);
    T(250,'sawtooth',0.10,0.12,0.10);
  },

  // Close lightbox backdrop: curtain swish down
  galleryClose: () => {
    T(600,'sine',0.12,0.10,0,200);
    Noise(0.05, 0.07, 0.04);
  },

  // ── HISTORY ───────────────────────────────────────────────────────────────
  // Category filter chip: filing cabinet drawer
  historyChip: () => {
    Noise(0.03, 0.10);
    T(450,'triangle',0.06,0.08,0.02);
    T(350,'triangle',0.06,0.06,0.07);
  },

  // ── MODALS ────────────────────────────────────────────────────────────────
  // Any modal open: soft air-puff whoosh up
  modal: () => {
    T(180,'sine',0.14,0.12,0,520);
    T(160,'triangle',0.12,0.07,0.03,400);
  },

  // Modal close X: quick deflate swoosh down
  modalClose: () => {
    T(500,'sine',0.10,0.10,0,180);
    T(450,'triangle',0.08,0.06,0.02,160);
  },

  // ── ADMIN GENERAL ─────────────────────────────────────────────────────────
  // General approve (laundry done, outing approve, etc): warm success chime
  approve: () => {
    T(523,'sine',0.14,0.18);
    T(659,'sine',0.14,0.16,0.09);
    T(784,'sine',0.18,0.20,0.17);
  },

  // General reject: dull decline buzz
  reject: () => {
    T(300,'sawtooth',0.14,0.16);
    T(240,'sawtooth',0.16,0.16,0.13);
    T(200,'triangle',0.12,0.12,0.26);
  },
};

const S = {
  app: { fontFamily: "'Poppins', sans-serif", minHeight: "100vh", background: theme.bg, color: theme.text },
  sidebar: { width: 240, background: theme.sidebar, color: "#fff", minHeight: "100vh", display: "flex", flexDirection: "column", position: "fixed", left: 0, top: 0, zIndex: 100 },
  main: { marginLeft: 240, padding: 0, minHeight: "100vh" },
  card: { background: theme.card, borderRadius: 16, padding: 24, boxShadow: "0 2px 16px rgba(0,0,0,0.07)", marginBottom: 18 },
  btn: (color = theme.primary) => ({ background: color, color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", cursor: "pointer", fontWeight: 600, fontSize: 14 }),
  input: { width: "100%", padding: "10px 14px", borderRadius: 8, border: "1.5px solid #dde3ea", fontSize: 14, outline: "none", boxSizing: "border-box", marginBottom: 12, fontFamily: "'Poppins', sans-serif" },
  label: { fontSize: 12, fontWeight: 600, color: theme.muted, marginBottom: 4, display: "block", textTransform: "uppercase", letterSpacing: 0.5 },
  badge: (color) => ({ background: color + "22", color: color, borderRadius: 20, padding: "3px 11px", fontSize: 12, fontWeight: 600, display: "inline-block" }),
  heading: { fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: theme.muted, fontSize: 13, marginBottom: 20 },
  grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16, marginBottom: 18 }),
  statCard: (color) => ({ background: color, borderRadius: 14, padding: "20px 24px", color: "#fff" }),
  navItem: (active) => ({ display: "flex", alignItems: "center", gap: 10, padding: "11px 20px", cursor: "pointer", borderRadius: 8, margin: "2px 8px", background: active ? "rgba(255,255,255,0.15)" : "transparent", fontWeight: active ? 700 : 400, fontSize: 13.5 }),
  row: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { padding: "10px 14px", background: "#f0f4f8", textAlign: "left", fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: theme.muted, borderBottom: "2px solid #e0e7ef" },
  td: { padding: "11px 14px", borderBottom: "1px solid #f0f4f8", fontSize: 14 },
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function Avatar({ name, size = 40 }) {
  const initials = name ? name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) : "?";
  const colors = ["#e74c3c","#3498db","#27ae60","#f39c12","#9b59b6","#1abc9c","#e67e22","#2980b9"];
  const bg = colors[name ? name.charCodeAt(0) % colors.length : 0];
  return <div style={{ width: size, height: size, borderRadius: "50%", background: bg, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: size * 0.38, flexShrink: 0 }}>{initials}</div>;
}

function StatCard({ label, value, color, icon }) {
  return (
    <div style={S.statCard(color)}>
      <div style={{ fontSize: 26, marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{label}</div>
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#fff", borderRadius: 16, padding: 28, width: wide ? "min(720px, 95vw)" : "min(500px, 92vw)", maxHeight: "88vh", overflowY: "auto", boxShadow: "0 8px 40px rgba(0,0,0,0.18)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <strong style={{ fontSize: 18 }}>{title}</strong>
          <span style={{ cursor: "pointer", fontSize: 24, color: theme.muted, lineHeight: 1 }} onClick={() => { SFX.modalClose(); onClose(); }}>×</span>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── ROOM FULL ALERT MODAL ────────────────────────────────────────────────────
function RoomFullAlertModal({ roomKey, onClose }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.60)",
      zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Poppins', sans-serif",
    }}>
      <div style={{
        background: "#fff", borderRadius: 24, width: "min(440px, 92vw)",
        boxShadow: "0 24px 60px rgba(0,0,0,0.30)", overflow: "hidden",
      }}>

        {/* ── Red top banner ── */}
        <div style={{
          background: "linear-gradient(135deg, #c0392b 0%, #e74c3c 100%)",
          padding: "30px 28px 24px", textAlign: "center",
        }}>
          <div style={{ fontSize: 54, lineHeight: 1, marginBottom: 10 }}>🚫</div>
          <div style={{ fontSize: 23, fontWeight: 800, color: "#fff", letterSpacing: 0.2 }}>
            Room Full!
          </div>
          <div style={{
            display: "inline-block", marginTop: 10,
            background: "rgba(255,255,255,0.22)", borderRadius: 20,
            padding: "5px 18px", fontSize: 13, color: "#fff", fontWeight: 700,
          }}>
            🛏️ Room {roomKey} — 2 / 2 Occupied
          </div>
        </div>

        {/* ── Message body ── */}
        <div style={{ padding: "24px 26px 26px" }}>

          {/* Main message */}
          <div style={{
            background: "#fdecea", border: "1.5px solid #f5c6c2",
            borderRadius: 12, padding: "14px 16px", marginBottom: 14,
            display: "flex", alignItems: "flex-start", gap: 10,
          }}>
            <span style={{ fontSize: 20, flexShrink: 0, marginTop: 1 }}>🔒</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#c0392b", marginBottom: 3 }}>
                This room is already at full capacity
              </div>
              <div style={{ fontSize: 13, color: "#922b21", lineHeight: 1.5 }}>
                Both beds are occupied. You cannot book this room.
              </div>
            </div>
          </div>

          {/* Tip box */}
          <div style={{
            background: "#fff8e1", border: "1.5px solid #f5e09a",
            borderRadius: 12, padding: "13px 16px", marginBottom: 22,
            display: "flex", alignItems: "flex-start", gap: 10,
          }}>
            <span style={{ fontSize: 20, flexShrink: 0, marginTop: 1 }}>💡</span>
            <div style={{ fontSize: 13, color: "#7d5a00", lineHeight: 1.55 }}>
              <strong>Tip:</strong> Look for rooms with a <strong>🚪</strong> icon — those still have available beds. Rooms with <strong>🔒</strong> are full.
            </div>
          </div>

          {/* Button */}
          <button
            onClick={() => { SFX.roomFull(); onClose(); }}
            style={{
              width: "100%", padding: "13px 0", border: "none", borderRadius: 12,
              background: "linear-gradient(135deg, #1a3c5e 0%, #2471a3 100%)",
              color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer",
              fontFamily: "'Poppins', sans-serif",
              boxShadow: "0 4px 16px rgba(26,60,94,0.28)", letterSpacing: 0.2,
            }}>
            ← Choose Another Room
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── LOGIN PAGE ───────────────────────────────────────────────────────────────
function LoginPage({ onLogin }) {
  const [tab, setTab] = useState("login");
  const [form, setForm] = useState({ name: "", phone: "", password: "", role: "student", studentId: "" });
  const [msg, setMsg] = useState("");

  function handlePhoneInput(raw) {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length > 10) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length <= 10) setForm(f => ({ ...f, phone: digits }));
    setMsg("");
  }

  function validatePhone(digits) {
    return /^[6-9]\d{9}$/.test(digits);
  }

  function handleRegister() {
    if (!form.name.trim()) { setMsg("Please enter your full name."); return; }
    if (!validatePhone(form.phone)) { setMsg("Enter a valid 10-digit Indian mobile number."); return; }
    if (form.password.length < 4) { setMsg("Password must be at least 4 characters."); return; }
    if (form.role === "student" && !form.studentId.trim()) { setMsg("Please enter your Student ID."); return; }

    const users = getLS("cs_users", []);
    if (users.find(u => u.phone === form.phone)) { setMsg("Phone number already registered."); return; }

    const newUser = {
      id: Date.now(), // always a number
      name: form.name.trim(),
      phone: form.phone,
      password: form.password,
      role: form.role,
      studentId: form.studentId.trim(),
      createdAt: new Date().toISOString(),
      history: [],
    };
    setLS("cs_users", [...users, newUser]);
    setMsg("✅ Account created! You can now login.");
    setTab("login");
    setForm(f => ({ ...f, name: "", password: "", studentId: "" }));
  }

  function handleLogin() {
    if (!validatePhone(form.phone)) { setMsg("Enter a valid 10-digit mobile number."); return; }
    if (!form.password) { setMsg("Please enter your password."); return; }

    const users = getLS("cs_users", []);
    const found = users.find(u => u.phone === form.phone && u.password === form.password);
    if (found) {
      setLS("cs_current", found);
      onLogin(found);
    } else {
      setMsg("Invalid phone number or password.");
    }
  }

  const inp = (k, pl, type = "text") => (
    <div>
      <label style={S.label}>{pl}</label>
      <input style={S.input} type={type} placeholder={pl} value={form[k]}
        onChange={e => { setForm(f => ({ ...f, [k]: e.target.value })); setMsg(""); }}
        onKeyDown={e => e.key === "Enter" && (tab === "login" ? handleLogin() : handleRegister())}
      />
    </div>
  );

  const phoneInput = (
    <div>
      <label style={S.label}>Mobile Number</label>
      <div style={{ display: "flex", border: "1.5px solid #dde3ea", borderRadius: 8, overflow: "hidden", marginBottom: 12, background: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "0 12px", background: "#f0f4f8", borderRight: "1.5px solid #dde3ea", gap: 6, flexShrink: 0 }}>
          <span style={{ fontSize: 16 }}>🇮🇳</span>
          <span style={{ fontWeight: 700, fontSize: 14, color: theme.primary }}>+91</span>
        </div>
        <input
          style={{ flex: 1, padding: "10px 14px", border: "none", outline: "none", fontSize: 15, fontFamily: "'Poppins', sans-serif", letterSpacing: 1, background: "#fff" }}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          placeholder="Enter mobile number"
          value={form.phone}
          onChange={e => handlePhoneInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && (tab === "login" ? handleLogin() : handleRegister())}
        />
        {form.phone.length === 10 && (
          <div style={{ display: "flex", alignItems: "center", paddingRight: 12, color: theme.green, fontSize: 18 }}>✓</div>
        )}
      </div>
      {form.phone.length > 0 && form.phone.length < 10 && (
        <div style={{ fontSize: 11, color: theme.muted, marginTop: -10, marginBottom: 8 }}>{10 - form.phone.length} more digits needed</div>
      )}
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: `linear-gradient(135deg, ${theme.primary} 0%, #2471a3 100%)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Poppins', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap" rel="stylesheet" />
      <div style={{ background: "#fff", borderRadius: 22, padding: "40px 36px", width: "min(420px, 92vw)", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 40 }}>🏛️</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: theme.primary }}>CampusStay</div>
          <div style={{ color: theme.muted, fontSize: 13 }}>Hostel Management System</div>
        </div>
        <div style={{ display: "flex", background: "#f0f4f8", borderRadius: 10, padding: 4, marginBottom: 24 }}>
          {["login", "register"].map(t => (
            <button key={t} onClick={() => { SFX.tabSwitch(); setTab(t); setMsg(""); }}
              style={{ flex: 1, padding: "9px", border: "none", borderRadius: 8, background: tab === t ? theme.primary : "transparent", color: tab === t ? "#fff" : theme.muted, fontWeight: 600, cursor: "pointer", fontSize: 14, fontFamily: "'Poppins', sans-serif" }}>
              {t === "login" ? "Login" : "Register"}
            </button>
          ))}
        </div>
        {tab === "register" && (
          <>
            {inp("name", "Full Name")}
            {phoneInput}
            {inp("password", "Password", "password")}
            <div>
              <label style={S.label}>Role</label>
              <select style={S.input} value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {form.role === "student" && inp("studentId", "Student ID")}
            <button style={{ ...S.btn(), width: "100%", padding: 12, fontSize: 15, fontFamily: "'Poppins', sans-serif" }} onClick={() => { SFX.register(); handleRegister(); }}>Create Account</button>
          </>
        )}
        {tab === "login" && (
          <>
            {phoneInput}
            {inp("password", "Password", "password")}
            <button style={{ ...S.btn(), width: "100%", padding: 12, fontSize: 15, fontFamily: "'Poppins', sans-serif" }} onClick={() => { SFX.login(); handleLogin(); }}>Login</button>
          </>
        )}
        {msg && <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 8, background: msg.startsWith("✅") ? "#eafaf1" : "#fdecea", color: msg.startsWith("✅") ? theme.green : theme.red, fontSize: 13, fontWeight: 600 }}>{msg}</div>}
      </div>
    </div>
  );
}

// ─── SIDEBAR ──────────────────────────────────────────────────────────────────
function Sidebar({ user, page, setPage, onLogout }) {
  const studentNav = [
    { key: "dashboard", icon: "🏠", label: "Dashboard" },
    { key: "room", icon: "🛏️", label: "My Room" },
    { key: "attendance", icon: "📋", label: "Attendance" },
    { key: "mess", icon: "🍽️", label: "Mess Menu" },
    { key: "laundry", icon: "👕", label: "Laundry" },
    { key: "outing", icon: "🚪", label: "Outing Pass" },
    { key: "foodorder", icon: "🛵", label: "Food Order" },
    { key: "fees", icon: "💳", label: "Fee Payment" },
    { key: "complaints", icon: "💬", label: "Complaints" },
    { key: "hostel", icon: "🏨", label: "Hostel Gallery" },
  ];
  const adminNav = [
    { key: "dashboard", icon: "📊", label: "Dashboard" },
    { key: "room", icon: "🛏️", label: "Room Allocation" },
    { key: "attendance", icon: "📋", label: "Attendance" },
    { key: "mess", icon: "🍽️", label: "Mess Management" },
    { key: "laundry", icon: "👕", label: "Laundry Requests" },
    { key: "outing", icon: "🚪", label: "Outing Passes" },
    { key: "foodorder", icon: "🛵", label: "Food Orders" },
    { key: "fees", icon: "💳", label: "Fee Structure" },
    { key: "complaints", icon: "💬", label: "Complaints" },
    { key: "students", icon: "👥", label: "Manage Students" },
    { key: "hostel", icon: "🏨", label: "Hostel Gallery" },
  ];
  const nav = user.role === "admin" ? adminNav : studentNav;

  return (
    <div style={S.sidebar}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap" rel="stylesheet" />
      <div style={{ padding: "22px 20px 14px" }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>🏛️ CampusStay</div>
        <div style={{ fontSize: 11, opacity: 0.55, marginTop: 2 }}>Hostel Management</div>
      </div>
      <div style={{ padding: "8px 10px", margin: "0 8px 14px", background: "rgba(255,255,255,0.1)", borderRadius: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar name={user.name} size={34} />
          <div style={{ overflow: "hidden" }}>
            <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
            <div style={{ fontSize: 11, opacity: 0.65 }}>{user.role === "admin" ? "Administrator" : `ID: ${user.studentId}`}</div>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto" }}>
        {nav.map(n => (
          <div key={n.key} style={S.navItem(page === n.key)} onClick={() => { SFX.nav(); setPage(n.key); }}>
            <span>{n.icon}</span><span>{n.label}</span>
          </div>
        ))}
      </div>
      <div style={{ padding: 16 }}>
        <button style={{ ...S.btn("#e74c3c"), width: "100%", padding: 10, fontFamily: "'Poppins',sans-serif" }} onClick={() => { SFX.logout(); onLogout(); }}>🚪 Logout</button>
      </div>
    </div>
  );
}

// ─── ROOM ALLOCATION ──────────────────────────────────────────────────────────
function RoomPage({ user }) {
  const [rooms, setRooms] = useState(() => getLS("cs_rooms", {}));
  const [requests, setRequests] = useState(() => getLS("cs_room_requests", {}));
  const [unlocked, setUnlocked] = useState(() => getLS("cs_room_unlocked", {}));
  const [detailModal, setDetailModal] = useState(null);
  // ── NEW: state for the "room full" alert modal ──
  const [fullAlertRoom, setFullAlertRoom] = useState(null);

  const users = getLS("cs_users", []);
  const myId = toNum(user.id);

  function refresh() {
    setRooms(getLS("cs_rooms", {}));
    setRequests(getLS("cs_room_requests", {}));
    setUnlocked(getLS("cs_room_unlocked", {}));
  }

  // Student: submit a booking request
  function requestRoom(roomKey) {
    const rq = getLS("cs_room_requests", {});
    const rm = getLS("cs_rooms", {});

    // ── UPDATED: count approved occupants + pending requests for this room ──
    const approvedOccupants = (rm[roomKey] || []).map(toNum);
    const pendingForRoom = Object.values(rq).filter(
      r => r.roomKey === roomKey && r.status === "Pending"
    ).length;
    const totalContested = approvedOccupants.length + pendingForRoom;

    // If room is physically full (approved occupants >= max), show alert modal
    if (approvedOccupants.length >= MEMBERS_PER_ROOM) {
      setDetailModal(null);
      setFullAlertRoom(roomKey);
      return;
    }

    // If room already has 2 or more students trying (approved + pending), show alert modal
    if (totalContested >= MEMBERS_PER_ROOM) {
      setDetailModal(null);
      setFullAlertRoom(roomKey);
      return;
    }

    rq[myId] = { roomKey, status: "Pending", time: new Date().toLocaleString() };
    setLS("cs_room_requests", rq);
    addHistory(myId, `Room booking request sent for Room ${roomKey}`);
    refresh();
    setDetailModal(null);
  }

  // Admin: approve a request
  function approveRequest(uid) {
    const uid_n = toNum(uid);
    const rq = getLS("cs_room_requests", {});
    const rm = getLS("cs_rooms", {});
    const ul = getLS("cs_room_unlocked", {});
    const req = rq[uid_n];
    if (!req) return;
    // Remove from any existing room (numeric comparison)
    Object.keys(rm).forEach(k => {
      rm[k] = (rm[k] || []).map(toNum).filter(id => id !== uid_n);
    });
    if (!rm[req.roomKey]) rm[req.roomKey] = [];
    const currentOcc = (rm[req.roomKey] || []).map(toNum);
    if (currentOcc.length < MEMBERS_PER_ROOM) rm[req.roomKey] = [...currentOcc, uid_n];
    rq[uid_n] = { ...req, status: "Approved" };
    delete ul[uid_n];
    setLS("cs_rooms", rm);
    setLS("cs_room_requests", rq);
    setLS("cs_room_unlocked", ul);
    addHistory(uid_n, `Room ${req.roomKey} booking approved by admin`);
    refresh();
  }

  // Admin: reject a request
  function rejectRequest(uid) {
    const uid_n = toNum(uid);
    const rq = getLS("cs_room_requests", {});
    if (!rq[uid_n]) return;
    rq[uid_n] = { ...rq[uid_n], status: "Rejected" };
    setLS("cs_room_requests", rq);
    addHistory(uid_n, `Room booking request rejected by admin`);
    refresh();
  }

  // Admin: unlock a student to re-pick
  function unlockStudent(uid) {
    const uid_n = toNum(uid);
    const rq = getLS("cs_room_requests", {});
    const rm = getLS("cs_rooms", {});
    const ul = getLS("cs_room_unlocked", {});
    Object.keys(rm).forEach(k => {
      rm[k] = (rm[k] || []).map(toNum).filter(id => id !== uid_n);
    });
    delete rq[uid_n];
    ul[uid_n] = true;
    setLS("cs_rooms", rm);
    setLS("cs_room_requests", rq);
    setLS("cs_room_unlocked", ul);
    addHistory(uid_n, `Room re-selection access granted by admin`);
    refresh();
  }

  // Helper: get occupants of a room as numeric IDs
  function getRoomOccupants(roomKey) {
    return (rooms[roomKey] || []).map(toNum);
  }

  // Helper: find room for a user (numeric compare)
  function findMyRoom(uid) {
    const uid_n = toNum(uid);
    return Object.keys(rooms).find(k => getRoomOccupants(k).includes(uid_n)) || null;
  }

  const myRequest = requests[myId];
  const myRoom = findMyRoom(myId);
  const isLocked = myRequest?.status === "Approved" && myRoom;
  const hasPending = myRequest?.status === "Pending";
  const isUnlocked = unlocked[myId];
  const canPick = !isLocked && !hasPending;

  const pendingRequests = Object.entries(requests).filter(([, r]) => r.status === "Pending");
  const allStudents = users.filter(u => u.role === "student");

  if (user.role === "admin") {
    return (
      <div>
        <div style={S.heading}>🛏️ Room Allocation — Admin</div>
        <div style={S.sub}>Review student booking requests • Approve, reject, or unlock for re-selection</div>

        {pendingRequests.length > 0 && (
          <div style={{ ...S.card, border: `2px solid ${theme.accent}` }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>
              🔔 Pending Requests <span style={{ ...S.badge(theme.accent), marginLeft: 8 }}>{pendingRequests.length}</span>
            </div>
            {pendingRequests.map(([uid, req]) => {
              const uid_n = toNum(uid);
              const stu = users.find(u => toNum(u.id) === uid_n);
              if (!stu) return null;
              return (
                <div key={uid_n} style={{ ...S.row, padding: "12px 14px", background: "#fffbf0", borderRadius: 12, marginBottom: 10, border: `1.5px solid ${theme.accent}30`, flexWrap: "wrap" }}>
                  <Avatar name={stu.name} size={36} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{stu.name}</div>
                    <div style={{ fontSize: 12, color: theme.muted }}>ID: {stu.studentId} • Requested Room <strong>{req.roomKey}</strong> • {req.time}</div>
                  </div>
                  <div style={{ marginLeft: "auto", ...S.row }}>
                    <button style={{ ...S.btn(theme.green), padding: "8px 16px" }} onClick={() => { SFX.roomApprove(); approveRequest(uid_n); }}>✅ Approve</button>
                    <button style={{ ...S.btn(theme.red), padding: "8px 16px" }} onClick={() => { SFX.roomReject(); rejectRequest(uid_n); }}>❌ Reject</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={S.card}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Allocated Students</div>
          {allStudents.filter(s => requests[toNum(s.id)]?.status === "Approved").length === 0 && (
            <div style={{ color: theme.muted, fontSize: 14 }}>No approved allocations yet.</div>
          )}
          {allStudents.filter(s => requests[toNum(s.id)]?.status === "Approved").map(stu => {
            const room = findMyRoom(stu.id);
            return (
              <div key={stu.id} style={{ ...S.row, padding: "12px 14px", background: "#eafaf1", borderRadius: 12, marginBottom: 10, border: `1.5px solid ${theme.green}30`, flexWrap: "wrap" }}>
                <Avatar name={stu.name} size={36} />
                <div>
                  <div style={{ fontWeight: 700 }}>{stu.name}</div>
                  <div style={{ fontSize: 12, color: theme.muted }}>ID: {stu.studentId} • Room <strong style={{ color: theme.green }}>{room || "—"}</strong></div>
                </div>
                <div style={{ marginLeft: "auto" }}>
                  <button style={{ ...S.btn(theme.accent), padding: "8px 16px", fontSize: 13 }} onClick={() => { SFX.roomUnlock(); unlockStudent(stu.id); }}>
                    🔓 Allow Re-selection
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {allStudents.filter(s => requests[toNum(s.id)]?.status === "Rejected" || unlocked[toNum(s.id)]).length > 0 && (
          <div style={S.card}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Rejected / Awaiting Re-selection</div>
            {allStudents.filter(s => requests[toNum(s.id)]?.status === "Rejected" || unlocked[toNum(s.id)]).map(stu => (
              <div key={stu.id} style={{ ...S.row, padding: "12px 14px", background: "#fdecea", borderRadius: 12, marginBottom: 10, border: `1.5px solid ${theme.red}20` }}>
                <Avatar name={stu.name} size={36} />
                <div>
                  <div style={{ fontWeight: 700 }}>{stu.name}</div>
                  <div style={{ fontSize: 12, color: theme.muted }}>ID: {stu.studentId} • {unlocked[toNum(stu.id)] ? "Unlocked for re-selection" : "Request rejected"}</div>
                </div>
                <span style={{ marginLeft: "auto", ...S.badge(unlocked[toNum(stu.id)] ? theme.accent : theme.red) }}>{unlocked[toNum(stu.id)] ? "🔓 Can Re-pick" : "❌ Rejected"}</span>
              </div>
            ))}
          </div>
        )}

        {FLOOR_CONFIG.map((fc, fi) => {
          const floorRooms = Array.from({ length: fc.roomCount }, (_, ri) => {
            const key = getRoomNumber(fi, ri);
            const occupantIds = getRoomOccupants(key);
            const occupants = occupantIds.map(id => users.find(u => toNum(u.id) === id)).filter(Boolean);
            return { key, occupants };
          });
          return (
            <div key={fi} style={S.card}>
              <div style={{ fontWeight: 700, marginBottom: 12 }}>{fc.label} <span style={{ ...S.badge(theme.primary), marginLeft: 8 }}>{fc.displayRange}</span></div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {floorRooms.map(({ key, occupants }) => {
                  const full = occupants.length >= MEMBERS_PER_ROOM;
                  return (
                    <div key={key} style={{ width: 72, padding: 8, borderRadius: 10, textAlign: "center", background: occupants.length === 0 ? "#f8fafc" : full ? "#fdecea" : "#eafaf1", border: `1.5px solid ${occupants.length === 0 ? "#e0e7ef" : full ? theme.red : theme.green}` }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: occupants.length === 0 ? "#aaa" : full ? theme.red : theme.green }}>{key}</div>
                      <div style={{ fontSize: 10, color: theme.muted }}>{occupants.length}/{MEMBERS_PER_ROOM}</div>
                      <div style={{ display: "flex", justifyContent: "center", gap: 2, marginTop: 3 }}>
                        {occupants.map(u => (
                          <div key={u.id} title={`${u.name} (${u.studentId})`} style={{ width: 14, height: 14, borderRadius: "50%", background: theme.primary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: "#fff", fontWeight: 700 }}>{u.name[0]}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // ── STUDENT VIEW ──
  return (
    <div>
      <div style={S.heading}>🛏️ Room Allocation</div>
      <div style={S.sub}>Browse and request a room • Admin approval required • Max 2 students per room</div>

      {/* ── Room Full Alert Modal ── */}
      {fullAlertRoom && (
        <RoomFullAlertModal
          roomKey={fullAlertRoom}
          onClose={() => setFullAlertRoom(null)}
        />
      )}

      {isLocked && (
        <div style={{ ...S.card, background: "#eafaf1", border: `2px solid ${theme.green}` }}>
          <div style={{ fontWeight: 700, color: theme.green, fontSize: 16, marginBottom: 4 }}>✅ Room {myRoom} — Confirmed</div>
          <div style={{ fontSize: 13, color: theme.muted }}>Your room has been approved and locked by admin. Contact admin if you need to change rooms.</div>
        </div>
      )}
      {hasPending && (
        <div style={{ ...S.card, background: "#fffbf0", border: `2px solid ${theme.accent}` }}>
          <div style={{ fontWeight: 700, color: theme.accent, fontSize: 16, marginBottom: 4 }}>⏳ Request Pending — Room {myRequest.roomKey}</div>
          <div style={{ fontSize: 13, color: theme.muted }}>Your booking request is awaiting admin approval. You cannot change rooms until a decision is made.</div>
        </div>
      )}
      {myRequest?.status === "Rejected" && !isLocked && (
        <div style={{ ...S.card, background: "#fdecea", border: `2px solid ${theme.red}` }}>
          <div style={{ fontWeight: 700, color: theme.red, fontSize: 16, marginBottom: 4 }}>❌ Request Rejected — Room {myRequest.roomKey}</div>
          <div style={{ fontSize: 13, color: theme.muted }}>Your booking was rejected. Please choose another room and submit a new request.</div>
        </div>
      )}
      {isUnlocked && !hasPending && !isLocked && (
        <div style={{ ...S.card, background: "#f0f7ff", border: `2px solid ${theme.primary}` }}>
          <div style={{ fontWeight: 700, color: theme.primary, fontSize: 16, marginBottom: 4 }}>🔓 Re-selection Unlocked</div>
          <div style={{ fontSize: 13, color: theme.muted }}>Admin has allowed you to select a new room. Please choose below.</div>
        </div>
      )}

      {FLOOR_CONFIG.map((fc, fi) => (
        <div key={fi} style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <strong style={{ fontSize: 15 }}>{fc.label}</strong>
              <span style={{ marginLeft: 8, ...S.badge(theme.primary) }}>{fc.displayRange}</span>
            </div>
            <span style={{ fontSize: 13, color: theme.muted }}>
              {Array.from({ length: fc.roomCount }, (_, ri) => getRoomOccupants(getRoomNumber(fi, ri))).filter(r => r.length > 0).length} / {fc.roomCount} occupied
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Array.from({ length: fc.roomCount }, (_, ri) => {
              const key = getRoomNumber(fi, ri);
              const occupants = getRoomOccupants(key);
              const full = occupants.length >= MEMBERS_PER_ROOM;
              const mine = occupants.includes(myId);
              const isPendingThis = myRequest?.roomKey === key && hasPending;
              const clickable = canPick && !full && !mine;
              return (
                <div key={key}
                  onClick={() => {
                    if (full && !mine && !isPendingThis) {
                      SFX.roomFull(); setFullAlertRoom(key);
                      return;
                    }
                    if (clickable || mine || isPendingThis) { SFX.roomModal(); setDetailModal({ fi, ri, key }); }
                  }}
                  style={{
                    width: 72, padding: "10px 6px", borderRadius: 10, textAlign: "center",
                    cursor: full && !mine && !isPendingThis ? "not-allowed" : clickable || mine || isPendingThis ? "pointer" : "default",
                    background: mine ? "#eafaf1" : isPendingThis ? "#fffbf0" : full ? "#f8f9fa" : "#fff",
                    border: `2px solid ${mine ? theme.green : isPendingThis ? theme.accent : full ? "#dde3ea" : theme.accent}`,
                    opacity: (!clickable && !mine && !isPendingThis) ? 0.55 : 1,
                    transition: "transform 0.12s",
                  }}
                  onMouseEnter={e => { if (clickable) e.currentTarget.style.transform = "translateY(-2px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: mine ? theme.green : isPendingThis ? theme.accent : full ? "#bbb" : theme.primary }}>{key}</div>
                  <div style={{ fontSize: 16, margin: "3px 0" }}>{mine ? "🏠" : isPendingThis ? "⏳" : full ? "🔒" : "🚪"}</div>
                  <div style={{ fontSize: 10, color: mine ? theme.green : theme.muted, fontWeight: 600 }}>{occupants.length}/{MEMBERS_PER_ROOM}</div>
                  {mine && <div style={{ fontSize: 8, color: theme.green, fontWeight: 800 }}>● YOU</div>}
                  {isPendingThis && <div style={{ fontSize: 8, color: theme.accent, fontWeight: 800 }}>PENDING</div>}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {detailModal && (() => {
        const { fi, key } = detailModal;
        const occupantIds = getRoomOccupants(key);
        const occupants = occupantIds.map(id => users.find(u => toNum(u.id) === id)).filter(Boolean);
        const full = occupantIds.length >= MEMBERS_PER_ROOM;
        const mine = occupantIds.includes(myId);
        const isPendingThis = myRequest?.roomKey === key && hasPending;
        const fc = FLOOR_CONFIG[fi];

        // Count pending requests for this room (to detect contention)
        const pendingForThisRoom = Object.values(requests).filter(
          r => r.roomKey === key && r.status === "Pending"
        ).length;
        const totalContested = occupantIds.length + pendingForThisRoom;
        const isContested = totalContested >= MEMBERS_PER_ROOM && !mine && !isPendingThis;

        return (
          <Modal title={`Room ${key} — ${fc.label}`} onClose={() => setDetailModal(null)}>
            <div style={{ ...S.row, marginBottom: 14 }}>
              <span style={S.badge(theme.primary)}>{occupantIds.length}/{MEMBERS_PER_ROOM} Occupants</span>
              <span style={S.badge(full ? theme.red : theme.green)}>{full ? "Full" : "Available"}</span>
              {pendingForThisRoom > 0 && !full && (
                <span style={S.badge(theme.accent)}>⏳ {pendingForThisRoom} Pending</span>
              )}
            </div>
            {occupants.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, marginBottom: 8, textTransform: "uppercase" }}>Current Occupants</div>
                {occupants.map(u => (
                  <div key={u.id} style={{ ...S.row, padding: "8px 12px", background: "#f8fafc", borderRadius: 8, marginBottom: 6 }}>
                    <Avatar name={u.name} size={28} />
                    <div><div style={{ fontWeight: 600, fontSize: 13 }}>{u.name}</div><div style={{ fontSize: 11, color: theme.muted }}>ID: {u.studentId}</div></div>
                    {toNum(u.id) === myId && <span style={{ marginLeft: "auto", ...S.badge(theme.green) }}>You</span>}
                  </div>
                ))}
              </div>
            )}
            {!occupants.length && <div style={{ color: theme.muted, fontSize: 14, marginBottom: 16 }}>No occupants yet — be the first!</div>}

            {/* Show contention warning inside modal too */}
            {isContested && !full && (
              <div style={{ background: "#fff8e1", border: `1.5px solid ${theme.accent}`, borderRadius: 10, padding: "12px 14px", marginBottom: 14, fontSize: 13, color: "#b7770d", fontWeight: 600 }}>
                ⚠️ This room already has pending requests filling its capacity. Booking will be blocked.
              </div>
            )}

            {canPick && !full && !mine && !isContested && (
              <button style={{ ...S.btn(theme.green), width: "100%", padding: 12, fontSize: 15, fontFamily: "'Poppins',sans-serif" }} onClick={() => { SFX.roomBook(); requestRoom(key); }}>
                📩 Send Booking Request
              </button>
            )}
            {canPick && !full && !mine && isContested && (
              <button style={{ ...S.btn(theme.red), width: "100%", padding: 12, fontSize: 15, fontFamily: "'Poppins',sans-serif", cursor: "not-allowed", opacity: 0.7 }} disabled>
                🚫 Room No Longer Available
              </button>
            )}
            {isPendingThis && (
              <div style={{ background: "#fffbf0", borderRadius: 10, padding: 12, fontSize: 13, color: theme.accent, fontWeight: 600, textAlign: "center" }}>
                ⏳ Your request for this room is pending admin approval
              </div>
            )}
            {isLocked && mine && (
              <div style={{ background: "#eafaf1", borderRadius: 10, padding: 12, fontSize: 13, color: theme.green, fontWeight: 600, textAlign: "center" }}>
                ✅ This is your confirmed room — locked by admin
              </div>
            )}
            {!canPick && !mine && !isPendingThis && (
              <div style={{ background: "#f8fafc", borderRadius: 10, padding: 12, fontSize: 13, color: theme.muted, textAlign: "center" }}>
                🔒 You cannot select a room right now. Contact admin if you need to change rooms.
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}

// ─── ATTENDANCE ───────────────────────────────────────────────────────────────
function AttendancePage({ user }) {
  const [records, setRecords] = useState(() => getLS("cs_attendance", {}));
  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [selDate, setSelDate] = useState(new Date().toISOString().split("T")[0]);
  const [selStudent, setSelStudent] = useState("");
  const [studentView, setStudentView] = useState("monthly");
  const users = getLS("cs_users", []).filter(u => u.role === "student");
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  function mark(uid, date, status) {
    const uid_n = toNum(uid);
    const key = `${uid_n}-${date}`;
    const r = { ...records, [key]: status };
    setRecords(r);
    setLS("cs_attendance", r);
    addHistory(uid_n, `Attendance marked: ${status === "P" ? "Present" : "Absent"} on ${date}`);
  }

  function getStatus(uid, date) {
    const uid_n = toNum(uid);
    return records[`${uid_n}-${date}`];
  }

  function getDaysInMonth(m, y) { return new Date(y, m + 1, 0).getDate(); }

  function getMonthStats(uid, m, y) {
    const days = getDaysInMonth(m, y);
    let present = 0, absent = 0;
    for (let d = 1; d <= days; d++) {
      const date = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const s = getStatus(uid, date);
      if (s === "P") present++;
      else if (s === "A") absent++;
    }
    const total = present + absent;
    return { present, absent, pct: total ? Math.round(present / total * 100) : 0, days, marked: total };
  }

  function getYearStats(uid, y) {
    let present = 0, absent = 0;
    for (let m = 0; m < 12; m++) {
      const s = getMonthStats(uid, m, y);
      present += s.present;
      absent += s.absent;
    }
    const total = present + absent;
    return { present, absent, pct: total ? Math.round(present / total * 100) : 0 };
  }

  if (user.role === "admin") {
    return (
      <div>
        <div style={S.heading}>📋 Attendance Management</div>
        <div style={S.sub}>Mark date-wise attendance for each student — 🟢 Present · 🔴 Absent</div>

        <div style={S.card}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>🗓️ Mark Attendance by Date</div>
          <div style={{ ...S.row, alignItems: "flex-end", flexWrap: "wrap", gap: 12 }}>
            <div>
              <label style={S.label}>Date</label>
              <input type="date" max={todayStr} style={{ ...S.input, marginBottom: 0, width: 180 }} value={selDate} onChange={e => setSelDate(e.target.value)} />
              {selDate > todayStr && (
                <div style={{ fontSize: 11, color: theme.red, marginTop: 4 }}>⚠️ Cannot mark future dates</div>
              )}
            </div>
            <div>
              <label style={S.label}>Student</label>
              <select style={{ ...S.input, marginBottom: 0, width: 240 }} value={selStudent} onChange={e => setSelStudent(e.target.value)}>
                <option value="">— Select Student —</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.studentId})</option>)}
              </select>
            </div>
            {selStudent && selDate <= todayStr && (
              <div style={S.row}>
                <button style={{ ...S.btn(theme.green), padding: "10px 20px", fontSize: 14 }} onClick={() => mark(selStudent, selDate, "P")}>✅ Present</button>
                <button style={{ ...S.btn(theme.red), padding: "10px 20px", fontSize: 14 }} onClick={() => mark(selStudent, selDate, "A")}>❌ Absent</button>
              </div>
            )}
          </div>
          {selStudent && (
            <div style={{ marginTop: 12, padding: "12px 16px", background: "#f0f4f8", borderRadius: 10, fontSize: 13 }}>
              <strong>{users.find(u => toNum(u.id) === toNum(selStudent))?.name}</strong> on <strong>{selDate}</strong>:{" "}
              {(() => {
                const s = getStatus(selStudent, selDate);
                return <strong style={{ color: s === "P" ? theme.green : s === "A" ? theme.red : theme.muted }}>
                  {s === "P" ? "🟢 Present" : s === "A" ? "🔴 Absent" : "⬜ Not marked yet"}
                </strong>;
              })()}
            </div>
          )}
        </div>

        <div style={{ ...S.row, marginBottom: 16 }}>
          <select style={{ ...S.input, width: 165, marginBottom: 0 }} value={month} onChange={e => setMonth(+e.target.value)}>
            {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <input type="number" style={{ ...S.input, width: 100, marginBottom: 0 }} value={year} onChange={e => setYear(+e.target.value)} />
        </div>

        {users.length === 0 && <div style={{ ...S.card, color: theme.muted, textAlign: "center" }}>No students registered yet.</div>}
        {users.map(u => {
          const { present, absent, pct, days, marked } = getMonthStats(u.id, month, year);
          return (
            <div key={u.id} style={S.card}>
              <div style={{ ...S.row, marginBottom: 12, justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <div style={S.row}>
                  <Avatar name={u.name} />
                  <div>
                    <strong style={{ fontSize: 15 }}>{u.name}</strong>
                    <div style={{ fontSize: 12, color: theme.muted }}>ID: {u.studentId}</div>
                  </div>
                </div>
                <div style={S.row}>
                  <span style={{ ...S.badge(theme.green), fontSize: 13 }}>🟢 {present} Present</span>
                  <span style={{ ...S.badge(theme.red), fontSize: 13 }}>🔴 {absent} Absent</span>
                  <span style={{ ...S.badge(pct >= 75 ? theme.green : theme.red), fontSize: 13, fontWeight: 800 }}>{pct}%</span>
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ height: 8, borderRadius: 8, background: "#f0f4f8", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${pct}%`, background: pct >= 75 ? theme.green : theme.red, borderRadius: 8, transition: "width 0.5s" }} />
                </div>
                <div style={{ fontSize: 11, color: theme.muted, marginTop: 4 }}>{marked} days marked out of {days}</div>
              </div>

              <div style={{ marginBottom: 6 }}>
                <div style={{ display: "flex", gap: 3, marginBottom: 4 }}>
                  {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                    <div key={d} style={{ width: 32, textAlign: "center", fontSize: 10, fontWeight: 700, color: theme.muted }}>{d}</div>
                  ))}
                </div>
                {(() => {
                  const firstDay = new Date(year, month, 1).getDay();
                  const cells = [];
                  for (let i = 0; i < firstDay; i++) cells.push(<div key={`e${i}`} style={{ width: 32, height: 32 }} />);
                  for (let i = 1; i <= days; i++) {
                    const d = `${year}-${String(month+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
                    const s = getStatus(u.id, d);
                    const isToday = d === todayStr;
                    const isFuture = d > todayStr;
                    cells.push(
                      <div key={i} title={`${d}: ${s === "P" ? "Present" : s === "A" ? "Absent" : "Not marked"}`}
                        onClick={() => { if (!isFuture) { SFX.calendarDay(); setSelDate(d); setSelStudent(String(u.id)); } }}
                        style={{
                          width: 32, height: 32, borderRadius: 6,
                          background: s === "P" ? theme.green : s === "A" ? theme.red : isFuture ? "#f8fafc" : "#f0f4f8",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 11, fontWeight: 700,
                          color: s ? "#fff" : isFuture ? "#ccc" : theme.muted,
                          cursor: isFuture ? "default" : "pointer",
                          border: isToday ? `2px solid ${theme.primary}` : "2px solid transparent",
                          opacity: isFuture ? 0.5 : 1,
                          transition: "transform 0.1s",
                        }}
                        onMouseEnter={e => { if (!isFuture) e.currentTarget.style.transform = "scale(1.15)"; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; }}>
                        {i}
                      </div>
                    );
                  }
                  return <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>{cells}</div>;
                })()}
              </div>

              <div style={{ ...S.row, marginTop: 10, gap: 14 }}>
                {[["#27ae60","🟢 Present"],["#e74c3c","🔴 Absent"],["#f0f4f8","⬜ Not Marked"]].map(([c, l]) => (
                  <div key={l} style={S.row}><div style={{ width: 14, height: 14, borderRadius: 4, background: c, border: c === "#f0f4f8" ? "1px solid #dde3ea" : "none" }} /><span style={{ fontSize: 11 }}>{l}</span></div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const uid_n = toNum(user.id);
  const monthStats = getMonthStats(uid_n, month, year);
  const yearStats = getYearStats(uid_n, year);
  const todayStatus = getStatus(uid_n, todayStr);

  return (
    <div>
      <div style={S.heading}>📋 My Attendance</div>
      <div style={S.sub}>Track your attendance progress — marked by admin in real time</div>

      {todayStatus ? (
        <div style={{ ...S.card, background: todayStatus === "P" ? "#eafaf1" : "#fdecea", border: `2px solid ${todayStatus === "P" ? theme.green : theme.red}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 28 }}>{todayStatus === "P" ? "🟢" : "🔴"}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: todayStatus === "P" ? theme.green : theme.red }}>
                Today's Status: {todayStatus === "P" ? "Present" : "Absent"}
              </div>
              <div style={{ fontSize: 12, color: theme.muted }}>{todayStr}</div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ ...S.card, background: "#fffbf0", border: `2px solid ${theme.accent}` }}>
          <div style={{ fontWeight: 600, color: theme.accent }}>⏳ Today's attendance not marked yet by admin</div>
        </div>
      )}

      <div style={{ display: "flex", background: "#f0f4f8", borderRadius: 10, padding: 4, marginBottom: 18, width: "fit-content" }}>
        {["monthly", "yearly"].map(v => (
          <button key={v} onClick={() => { SFX.attendanceTab(); setStudentView(v); }}
            style={{ padding: "9px 24px", border: "none", borderRadius: 8, background: studentView === v ? theme.primary : "transparent", color: studentView === v ? "#fff" : theme.muted, fontWeight: 600, cursor: "pointer", fontSize: 14, fontFamily: "'Poppins', sans-serif" }}>
            {v === "monthly" ? "📅 Monthly" : "📆 Yearly"}
          </button>
        ))}
      </div>

      {studentView === "monthly" && (
        <>
          <div style={{ ...S.row, marginBottom: 16 }}>
            <select style={{ ...S.input, width: 170, marginBottom: 0 }} value={month} onChange={e => setMonth(+e.target.value)}>
              {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
            <input type="number" style={{ ...S.input, width: 100, marginBottom: 0 }} value={year} onChange={e => setYear(+e.target.value)} />
          </div>

          <div style={S.grid(3)}>
            <StatCard label="Present Days" value={monthStats.present} color={theme.green} icon="🟢" />
            <StatCard label="Absent Days" value={monthStats.absent} color={theme.red} icon="🔴" />
            <StatCard label="Attendance %" value={monthStats.pct + "%"} color={monthStats.pct >= 75 ? theme.primary : theme.red} icon="📊" />
          </div>

          <div style={{ ...S.card, marginBottom: 18 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Monthly Progress — {months[month]} {year}</div>
            <div style={{ height: 16, borderRadius: 10, background: "#f0f4f8", overflow: "hidden", marginBottom: 6 }}>
              <div style={{ height: "100%", width: `${monthStats.pct}%`, background: monthStats.pct >= 75 ? theme.green : monthStats.pct >= 50 ? theme.accent : theme.red, borderRadius: 10, transition: "width 0.6s", position: "relative" }}>
                {monthStats.pct > 10 && (
                  <span style={{ position: "absolute", right: 8, top: 0, lineHeight: "16px", fontSize: 11, fontWeight: 800, color: "#fff" }}>{monthStats.pct}%</span>
                )}
              </div>
            </div>
            <div style={{ fontSize: 12, color: theme.muted }}>{monthStats.marked} of {monthStats.days} days recorded • {monthStats.pct >= 75 ? "✅ Good standing" : "⚠️ Below 75% threshold"}</div>
          </div>

          <div style={S.card}>
            <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 15 }}>📅 {months[month]} {year}</div>
            <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
                <div key={d} style={{ flex: 1, textAlign: "center", fontSize: 11, fontWeight: 700, color: theme.muted }}>{d}</div>
              ))}
            </div>
            {(() => {
              const firstDay = new Date(year, month, 1).getDay();
              const days = monthStats.days;
              const totalCells = [...Array(firstDay).fill(null), ...Array.from({length: days}, (_, i) => i + 1)];
              const weeks = [];
              for (let i = 0; i < totalCells.length; i += 7) weeks.push(totalCells.slice(i, i + 7));
              return weeks.map((week, wi) => (
                <div key={wi} style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                  {week.map((day, di) => {
                    if (!day) return <div key={di} style={{ flex: 1, height: 42 }} />;
                    const d = `${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
                    const s = getStatus(uid_n, d);
                    const isToday = d === todayStr;
                    const isFuture = d > todayStr;
                    return (
                      <div key={di} style={{
                        flex: 1, height: 42, borderRadius: 8, minWidth: 36,
                        background: s === "P" ? theme.green : s === "A" ? theme.red : isFuture ? "#f8fafc" : "#f0f4f8",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 13, fontWeight: 700,
                        color: s ? "#fff" : isFuture ? "#ccc" : theme.muted,
                        border: isToday ? `2px solid ${theme.primary}` : "2px solid transparent",
                        opacity: isFuture ? 0.4 : 1,
                      }}>{day}</div>
                    );
                  })}
                  {week.length < 7 && Array.from({length: 7 - week.length}).map((_, i) => <div key={`t${i}`} style={{ flex: 1 }} />)}
                </div>
              ));
            })()}
            <div style={{ ...S.row, marginTop: 14, gap: 14 }}>
              {[["#27ae60","🟢 Present"],["#e74c3c","🔴 Absent"],["#f0f4f8","⬜ Not Marked"]].map(([c, l]) => (
                <div key={l} style={S.row}><div style={{ width: 14, height: 14, borderRadius: 4, background: c, border: c === "#f0f4f8" ? "1px solid #dde3ea" : "none" }} /><span style={{ fontSize: 12 }}>{l}</span></div>
              ))}
            </div>
          </div>
        </>
      )}

      {studentView === "yearly" && (
        <>
          <div style={{ ...S.row, marginBottom: 16 }}>
            <label style={{ ...S.label, margin: 0, alignSelf: "center" }}>Year:</label>
            <input type="number" style={{ ...S.input, width: 110, marginBottom: 0 }} value={year} onChange={e => setYear(+e.target.value)} />
          </div>

          <div style={S.grid(3)}>
            <StatCard label="Present Days" value={yearStats.present} color={theme.green} icon="🟢" />
            <StatCard label="Absent Days" value={yearStats.absent} color={theme.red} icon="🔴" />
            <StatCard label="Yearly %" value={yearStats.pct + "%"} color={yearStats.pct >= 75 ? theme.primary : theme.red} icon="📆" />
          </div>

          <div style={{ ...S.card, marginBottom: 18 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Yearly Progress — {year}</div>
            <div style={{ height: 18, borderRadius: 10, background: "#f0f4f8", overflow: "hidden", marginBottom: 6 }}>
              <div style={{ height: "100%", width: `${yearStats.pct}%`, background: yearStats.pct >= 75 ? theme.green : yearStats.pct >= 50 ? theme.accent : theme.red, borderRadius: 10, transition: "width 0.6s", position: "relative" }}>
                {yearStats.pct > 10 && (
                  <span style={{ position: "absolute", right: 8, top: 1, lineHeight: "16px", fontSize: 12, fontWeight: 800, color: "#fff" }}>{yearStats.pct}%</span>
                )}
              </div>
            </div>
            <div style={{ fontSize: 12, color: theme.muted }}>{yearStats.pct >= 75 ? "✅ Good yearly standing" : "⚠️ Overall attendance below 75% — improve attendance"}</div>
          </div>

          <div style={S.card}>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 15 }}>📆 Month-by-Month Breakdown — {year}</div>
            {months.map((mName, mi) => {
              const ms = getMonthStats(uid_n, mi, year);
              const barWidth = ms.pct;
              const isCurrentMonth = mi === today.getMonth() && year === today.getFullYear();
              return (
                <div key={mi} style={{ marginBottom: 14, padding: "12px 14px", background: isCurrentMonth ? "#f0f7ff" : "#f8fafc", borderRadius: 10, border: isCurrentMonth ? `1.5px solid ${theme.primary}30` : "1.5px solid transparent" }}>
                  <div style={{ ...S.row, justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {mName} {isCurrentMonth && <span style={{ ...S.badge(theme.primary), fontSize: 10, marginLeft: 6 }}>Current</span>}
                    </div>
                    <div style={S.row}>
                      <span style={{ fontSize: 12, color: theme.green, fontWeight: 700 }}>🟢 {ms.present}</span>
                      <span style={{ fontSize: 12, color: theme.red, fontWeight: 700, marginLeft: 10 }}>🔴 {ms.absent}</span>
                      <span style={{ fontSize: 13, fontWeight: 800, marginLeft: 12, color: ms.pct >= 75 ? theme.green : theme.red }}>{ms.marked > 0 ? ms.pct + "%" : "—"}</span>
                    </div>
                  </div>
                  {ms.marked > 0 ? (
                    <div style={{ height: 8, borderRadius: 6, background: "#e0e7ef", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${barWidth}%`, background: ms.pct >= 75 ? theme.green : ms.pct >= 50 ? theme.accent : theme.red, borderRadius: 6, transition: "width 0.5s" }} />
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: theme.muted }}>No attendance recorded for this month</div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─── MESS MENU ────────────────────────────────────────────────────────────────
function MessPage({ user }) {
  const [menu, setMenu] = useState(() => getLS("cs_menu", INDIAN_MENU));
  const [ratings, setRatings] = useState(() => getLS("cs_ratings", {}));
  const [editDay, setEditDay] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [activeDay, setActiveDay] = useState(null);
  const [hoverStar, setHoverStar] = useState({});
  const [reviewText, setReviewText] = useState({});
  const [submitted, setSubmitted] = useState({});

  const days = Object.keys(menu);
  const meals = ["breakfast", "lunch", "snacks", "dinner"];
  const mealIcons = { breakfast: "🌅", lunch: "☀️", snacks: "🍪", dinner: "🌙" };
  const mealColors = { breakfast: "#f39c12", lunch: "#27ae60", snacks: "#e67e22", dinner: "#8e44ad" };
  const todayDay = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date().getDay()];
  const orderedToday = days.includes(todayDay) ? todayDay : days[0];

  function saveMenu() {
    const m = { ...menu, [editDay]: editForm };
    setMenu(m); setLS("cs_menu", m); setEditDay(null);
    addHistory(user.id, `Mess menu updated for ${editDay}`);
  }

  function submitRating(day, meal, stars) {
    if (!stars) return;
    const key = `${day}-${meal}`;
    const r = { ...ratings };
    if (!r[key]) r[key] = { total: 0, count: 0, reviews: [] };
    r[key].total += stars;
    r[key].count += 1;
    const text = (reviewText[key] || "").trim();
    if (text) {
      r[key].reviews = [{ text, user: user.name, time: new Date().toLocaleString() }, ...(r[key].reviews || [])];
    }
    setRatings(r);
    setLS("cs_ratings", r);
    setReviewText(rt => ({ ...rt, [key]: "" }));
    setSubmitted(s => ({ ...s, [key]: stars }));
    setTimeout(() => setSubmitted(s => { const n = { ...s }; delete n[key]; return n; }), 2500);
    addHistory(user.id, `Rated ${meal} on ${day}: ${stars}★`);
  }

  function getAvg(day, meal) {
    const r = ratings[`${day}-${meal}`];
    return r && r.count ? (r.total / r.count) : null;
  }

  function renderStars(avg) {
    return [1,2,3,4,5].map(s => (
      <span key={s} style={{ fontSize: 14, color: avg && s <= Math.round(avg) ? "#f5a623" : "#dde3ea" }}>★</span>
    ));
  }

  return (
    <div>
      <div style={S.heading}>🍽️ Mess Menu</div>
      <div style={S.sub}>Indian hostel food • Week-wise{user.role === "student" ? " • Rate each meal directly" : ""}</div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        {days.map(day => (
          <button key={day} onClick={() => { SFX.messDay(); setActiveDay(activeDay === day ? null : day); }}
            style={{ padding: "8px 16px", borderRadius: 20, border: `2px solid ${day === orderedToday ? theme.accent : activeDay === day ? theme.primary : "#dde3ea"}`, background: activeDay === day ? theme.primary : day === orderedToday ? theme.accent + "18" : "#fff", color: activeDay === day ? "#fff" : day === orderedToday ? theme.accent : theme.text, fontWeight: 600, cursor: "pointer", fontSize: 13, fontFamily: "'Poppins',sans-serif" }}>
            {day === orderedToday ? `⭐ ${day}` : day}
          </button>
        ))}
        {activeDay && (
          <button onClick={() => { SFX.messShowAll(); setActiveDay(null); }} style={{ padding: "8px 16px", borderRadius: 20, border: "2px solid #dde3ea", background: "#fff", color: theme.muted, fontWeight: 600, cursor: "pointer", fontSize: 13, fontFamily: "'Poppins',sans-serif" }}>
            Show All
          </button>
        )}
      </div>

      {days.map(day => (
        <div key={day} style={{ display: activeDay ? (activeDay === day ? "block" : "none") : "block" }}>
          <div style={{ ...S.card, border: day === orderedToday ? `2px solid ${theme.accent}` : "2px solid transparent" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                {day === orderedToday ? "⭐ " : ""}{day}
                {day === orderedToday && <span style={{ ...S.badge(theme.accent), marginLeft: 8 }}>Today</span>}
              </div>
              {user.role === "admin" && (
                <button style={S.btn(theme.accent)} onClick={() => { SFX.messEdit(); setEditDay(day); setEditForm({ ...menu[day] }); }}>✏️ Edit Menu</button>
              )}
            </div>

            <div style={S.grid(2)}>
              {meals.map(meal => {
                const key = `${day}-${meal}`;
                const avg = getAvg(day, meal);
                const ratingData = ratings[key];
                const hover = hoverStar[key] || 0;
                const alreadySubmitted = submitted[key];
                const mealColor = mealColors[meal];

                return (
                  <div key={meal} style={{ background: "#f8fafc", borderRadius: 14, padding: 16, border: `1.5px solid ${mealColor}20`, position: "relative" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 8, background: mealColor + "18", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>{mealIcons[meal]}</div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: mealColor, textTransform: "uppercase", letterSpacing: 0.5 }}>{meal}</div>
                        <div style={{ fontSize: 11, color: theme.muted }}>
                          {ratingData?.count ? `${ratingData.count} rating${ratingData.count !== 1 ? "s" : ""}` : "No ratings yet"}
                        </div>
                      </div>
                      {avg && (
                        <div style={{ marginLeft: "auto", textAlign: "right" }}>
                          <div style={{ fontSize: 18, fontWeight: 800, color: "#f5a623" }}>{avg.toFixed(1)}</div>
                          <div style={{ display: "flex" }}>{renderStars(avg)}</div>
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: 13, color: theme.text, marginBottom: 12, lineHeight: 1.5 }}>{menu[day][meal]}</div>

                    {user.role === "student" && (
                      alreadySubmitted ? (
                        <div style={{ padding: "10px 14px", borderRadius: 10, background: "#eafaf1", border: `1.5px solid ${theme.green}`, fontSize: 13, fontWeight: 700, color: theme.green, textAlign: "center" }}>
                          ✅ You rated {alreadySubmitted}★ — Thanks!
                        </div>
                      ) : (
                        <div style={{ borderTop: `1.5px solid ${mealColor}20`, paddingTop: 12 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted, marginBottom: 6 }}>RATE THIS MEAL</div>
                          <div style={{ display: "flex", gap: 4, marginBottom: 10 }}>
                            {[1,2,3,4,5].map(s => (
                              <span
                                key={s}
                                onMouseEnter={() => setHoverStar(h => ({ ...h, [key]: s }))}
                                onMouseLeave={() => setHoverStar(h => ({ ...h, [key]: 0 }))}
                                onClick={() => { SFX.star(); submitRating(day, meal, s); }}
                                style={{ fontSize: 28, cursor: "pointer", color: s <= (hover || 0) ? "#f5a623" : "#e0e7ef", transition: "color 0.1s, transform 0.1s", transform: s <= hover ? "scale(1.25)" : "scale(1)", display: "inline-block", lineHeight: 1 }}>
                                ★
                              </span>
                            ))}
                            {hover > 0 && (
                              <span style={{ fontSize: 12, color: theme.muted, alignSelf: "center", marginLeft: 4 }}>
                                {["","Poor","Fair","Good","Very Good","Excellent"][hover]}
                              </span>
                            )}
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <input
                              style={{ ...S.input, marginBottom: 0, fontSize: 12, flex: 1 }}
                              placeholder="Write a comment (optional)..."
                              value={reviewText[key] || ""}
                              onChange={e => setReviewText(rt => ({ ...rt, [key]: e.target.value }))}
                              onKeyDown={e => { if (e.key === "Enter" && hover) submitRating(day, meal, hover); }}
                            />
                          </div>
                          <div style={{ fontSize: 10, color: theme.muted, marginTop: 4 }}>Click a star to submit your rating instantly</div>
                        </div>
                      )
                    )}

                    {ratingData?.reviews?.length > 0 && (
                      <div style={{ marginTop: 10, borderTop: `1px solid ${mealColor}15`, paddingTop: 8 }}>
                        {ratingData.reviews.slice(0, 2).map((rv, i) => (
                          <div key={i} style={{ fontSize: 11, color: theme.muted, fontStyle: "italic", marginTop: 4, lineHeight: 1.4 }}>
                            💬 "{rv.text}" <span style={{ fontStyle: "normal" }}>— {rv.user}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}

      {editDay && (
        <Modal title={`Edit ${editDay} Menu`} onClose={() => setEditDay(null)}>
          {meals.map(m => (
            <div key={m}>
              <label style={S.label}>{mealIcons[m]} {m.charAt(0).toUpperCase() + m.slice(1)}</label>
              <input style={S.input} value={editForm[m] || ""} onChange={e => setEditForm(f => ({ ...f, [m]: e.target.value }))} />
            </div>
          ))}
          <button style={{ ...S.btn(), width: "100%", padding: 12 }} onClick={() => { SFX.messSave(); saveMenu(); }}>💾 Save Menu</button>
        </Modal>
      )}
    </div>
  );
}

// ─── LAUNDRY ──────────────────────────────────────────────────────────────────
function LaundryPage({ user }) {
  const [requests, setRequests] = useState(() => getLS("cs_laundry", []));
  const [form, setForm] = useState({ services: [], notes: "" });
  const services = ["Washing", "Iron", "Stitching"];

  function submit() {
    if (!form.services.length) return alert("Select at least one service.");
    const req = { id: Date.now(), studentId: toNum(user.id), studentName: user.name, sid: user.studentId, services: form.services, notes: form.notes, status: "Pending", time: new Date().toLocaleString() };
    const r = [req, ...requests]; setRequests(r); setLS("cs_laundry", r);
    addHistory(user.id, `Laundry request: ${form.services.join(", ")}`);
    setForm({ services: [], notes: "" });
  }

  function toggle(s) { setForm(f => ({ ...f, services: f.services.includes(s) ? f.services.filter(x => x !== s) : [...f.services, s] })); }

  function updateStatus(id, status) { const r = requests.map(x => x.id === id ? { ...x, status } : x); setRequests(r); setLS("cs_laundry", r); }

  const myId = toNum(user.id);
  const myRequests = user.role === "student" ? requests.filter(r => toNum(r.studentId) === myId) : requests;

  return (
    <div>
      <div style={S.heading}>👕 Laundry</div>
      <div style={S.sub}>{user.role === "student" ? "Submit laundry requests" : "Manage student laundry requests"}</div>
      {user.role === "student" && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 12 }}>New Request</div>
          <div style={S.row}>
            {services.map(s => (
              <div key={s} onClick={() => { SFX.laundryChip(); toggle(s); }} style={{ padding: "8px 18px", borderRadius: 8, border: `2px solid ${form.services.includes(s) ? theme.primary : "#dde3ea"}`, background: form.services.includes(s) ? theme.primary + "12" : "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{s}</div>
            ))}
          </div>
          <textarea style={{ ...S.input, height: 80, resize: "none", marginTop: 12 }} placeholder="Additional notes..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          <button style={S.btn()} onClick={() => { SFX.laundry(); submit(); }}>Submit Request</button>
        </div>
      )}
      {myRequests.length === 0 && <div style={{ color: theme.muted, padding: 8 }}>No requests yet.</div>}
      {myRequests.map(r => (
        <div key={r.id} style={{ ...S.card, borderLeft: `4px solid ${r.status === "Pending" ? theme.accent : r.status === "Done" ? theme.green : theme.red}` }}>
          <div style={{ ...S.row, marginBottom: 8 }}>
            {user.role === "admin" && <><Avatar name={r.studentName} size={30} /><strong>{r.studentName}</strong><span style={{ color: theme.muted, fontSize: 13 }}>{r.sid}</span></>}
            <span style={S.badge(r.status === "Pending" ? theme.accent : r.status === "Done" ? theme.green : theme.red)}>{r.status}</span>
            <span style={{ marginLeft: "auto", color: theme.muted, fontSize: 12 }}>{r.time}</span>
          </div>
          <div style={S.row}>{r.services.map(s => <span key={s} style={S.badge(theme.primary)}>{s}</span>)}</div>
          {r.notes && <div style={{ fontSize: 13, color: theme.muted, marginTop: 6 }}>📝 {r.notes}</div>}
          {user.role === "admin" && r.status === "Pending" && (
            <div style={{ ...S.row, marginTop: 10 }}>
              <button style={S.btn(theme.green)} onClick={() => { SFX.laundryDone(); updateStatus(r.id, "Done"); }}>✅ Done</button>
              <button style={S.btn(theme.red)} onClick={() => { SFX.laundryCancel(); updateStatus(r.id, "Cancelled"); }}>❌ Cancel</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── OUTING PASS ──────────────────────────────────────────────────────────────
function OutingPage({ user }) {
  const [passes, setPasses] = useState(() => getLS("cs_outing", []));
  const [form, setForm] = useState({ reason: "", outDate: "", outTime: "", returnDate: "", returnTime: "" });

  function submit() {
    if (!form.reason || !form.outDate) return alert("Fill required fields.");
    const p = { id: Date.now(), studentId: toNum(user.id), studentName: user.name, sid: user.studentId, ...form, status: "Pending", submittedAt: new Date().toLocaleString() };
    const r = [p, ...passes]; setPasses(r); setLS("cs_outing", r);
    addHistory(user.id, `Outing pass requested: ${form.reason}`);
    setForm({ reason: "", outDate: "", outTime: "", returnDate: "", returnTime: "" });
  }

  function updateStatus(id, status) { const r = passes.map(x => x.id === id ? { ...x, status } : x); setPasses(r); setLS("cs_outing", r); }

  const myId = toNum(user.id);
  const myPasses = user.role === "student" ? passes.filter(p => toNum(p.studentId) === myId) : passes;

  return (
    <div>
      <div style={S.heading}>🚪 Outing Pass</div>
      <div style={S.sub}>{user.role === "student" ? "Request permission to go outside" : "Approve or decline outing requests"}</div>
      {user.role === "student" && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 16 }}>New Outing Pass</div>
          <label style={S.label}>Reason for Outing</label>
          <input style={S.input} placeholder="Reason..." value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} />
          <div style={S.grid(2)}>
            <div><label style={S.label}>Leaving Date</label><input type="date" style={S.input} value={form.outDate} onChange={e => setForm(f => ({ ...f, outDate: e.target.value }))} /></div>
            <div><label style={S.label}>Out Time</label><input type="time" style={S.input} value={form.outTime} onChange={e => setForm(f => ({ ...f, outTime: e.target.value }))} /></div>
            <div><label style={S.label}>Return Date</label><input type="date" style={S.input} value={form.returnDate} onChange={e => setForm(f => ({ ...f, returnDate: e.target.value }))} /></div>
            <div><label style={S.label}>Return Time</label><input type="time" style={S.input} value={form.returnTime} onChange={e => setForm(f => ({ ...f, returnTime: e.target.value }))} /></div>
          </div>
          <button style={S.btn()} onClick={() => { SFX.outing(); submit(); }}>Submit Pass</button>
        </div>
      )}
      {myPasses.map(p => (
        <div key={p.id} style={{ ...S.card, borderLeft: `4px solid ${p.status === "Pending" ? theme.accent : p.status === "Approved" ? theme.green : theme.red}` }}>
          <div style={{ ...S.row, marginBottom: 8 }}>
            {user.role === "admin" && <><Avatar name={p.studentName} size={30} /><strong>{p.studentName}</strong><span style={{ color: theme.muted, fontSize: 13 }}>{p.sid}</span></>}
            <span style={S.badge(p.status === "Pending" ? theme.accent : p.status === "Approved" ? theme.green : theme.red)}>{p.status}</span>
          </div>
          <div style={{ fontSize: 14, marginBottom: 6 }}>📌 <strong>Reason:</strong> {p.reason}</div>
          <div style={{ ...S.row, fontSize: 13, color: theme.muted }}>
            <span>🚶 Leave: {p.outDate} {p.outTime}</span>
            <span>🔙 Return: {p.returnDate} {p.returnTime}</span>
          </div>
          {user.role === "admin" && p.status === "Pending" && (
            <div style={{ ...S.row, marginTop: 10 }}>
              <button style={S.btn(theme.green)} onClick={() => { SFX.outingApprove(); updateStatus(p.id, "Approved"); }}>✅ Approve</button>
              <button style={S.btn(theme.red)} onClick={() => { SFX.outingDecline(); updateStatus(p.id, "Declined"); }}>❌ Decline</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── FOOD ORDER ───────────────────────────────────────────────────────────────
function FoodOrderPage({ user }) {
  const [orders, setOrders] = useState(() => getLS("cs_foodorders", []));
  const [form, setForm] = useState({ type: "", platform: "", items: "", note: "" });
  const orderTypes = ["Veg", "Non-Veg", "Vegan", "Snacks", "Beverages", "Sweets"];
  const platforms = ["Swiggy", "Zomato", "Dunzo", "Amazon Fresh", "Other"];

  function submit() {
    if (!form.type || !form.platform) return alert("Select order type and platform.");
    const o = { id: Date.now(), studentId: toNum(user.id), studentName: user.name, sid: user.studentId, ...form, status: "Pending", time: new Date().toLocaleString() };
    const r = [o, ...orders]; setOrders(r); setLS("cs_foodorders", r);
    addHistory(user.id, `Food order: ${form.type} from ${form.platform}`);
    setForm({ type: "", platform: "", items: "", note: "" });
  }

  function updateStatus(id, status) { const r = orders.map(x => x.id === id ? { ...x, status } : x); setOrders(r); setLS("cs_foodorders", r); }

  const myId = toNum(user.id);
  const myOrders = user.role === "student" ? orders.filter(o => toNum(o.studentId) === myId) : orders;

  return (
    <div>
      <div style={S.heading}>🛵 Food Order</div>
      <div style={S.sub}>{user.role === "student" ? "Register your incoming food delivery" : "Monitor and manage food orders"}</div>
      {user.role === "student" && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 14 }}>New Order</div>
          <label style={S.label}>Order Type</label>
          <div style={{ ...S.row, marginBottom: 14, flexWrap: "wrap" }}>
            {orderTypes.map(t => <div key={t} onClick={() => { SFX.foodChip(); setForm(f => ({ ...f, type: t })); }} style={{ padding: "7px 14px", borderRadius: 8, border: `2px solid ${form.type === t ? theme.primary : "#dde3ea"}`, background: form.type === t ? theme.primary + "12" : "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{t}</div>)}
          </div>
          <label style={S.label}>Platform</label>
          <div style={{ ...S.row, marginBottom: 14, flexWrap: "wrap" }}>
            {platforms.map(p => <div key={p} onClick={() => { SFX.platformChip(); setForm(f => ({ ...f, platform: p })); }} style={{ padding: "7px 14px", borderRadius: 8, border: `2px solid ${form.platform === p ? theme.accent : "#dde3ea"}`, background: form.platform === p ? theme.accent + "12" : "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{p}</div>)}
          </div>
          <input style={S.input} placeholder="Items ordered (optional)" value={form.items} onChange={e => setForm(f => ({ ...f, items: e.target.value }))} />
          <input style={S.input} placeholder="Note for warden / security" value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} />
          <button style={S.btn()} onClick={() => { SFX.food(); submit(); }}>Submit Order</button>
        </div>
      )}
      {myOrders.map(o => (
        <div key={o.id} style={{ ...S.card, borderLeft: `4px solid ${o.status === "Pending" ? theme.accent : o.status === "Accepted" ? theme.green : theme.red}` }}>
          <div style={{ ...S.row, marginBottom: 8 }}>
            {user.role === "admin" && <><Avatar name={o.studentName} size={30} /><strong>{o.studentName}</strong><span style={{ color: theme.muted, fontSize: 13 }}>{o.sid}</span></>}
            <span style={S.badge(o.status === "Pending" ? theme.accent : o.status === "Accepted" ? theme.green : theme.red)}>{o.status}</span>
            <span style={{ marginLeft: "auto", color: theme.muted, fontSize: 12 }}>{o.time}</span>
          </div>
          <div style={S.row}><span style={S.badge(theme.primary)}>{o.type}</span><span style={S.badge(theme.accent)}>📱 {o.platform}</span></div>
          {o.items && <div style={{ fontSize: 13, marginTop: 6 }}>🍱 {o.items}</div>}
          {user.role === "admin" && o.status === "Pending" && (
            <div style={{ ...S.row, marginTop: 10 }}>
              <button style={S.btn(theme.green)} onClick={() => { SFX.foodAccept(); updateStatus(o.id, "Accepted"); }}>✅ Accept</button>
              <button style={S.btn(theme.red)} onClick={() => { SFX.foodDecline(); updateStatus(o.id, "Declined"); }}>❌ Decline</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── FEES ─────────────────────────────────────────────────────────────────────
function FeesPage({ user }) {
  const [fees, setFees] = useState(() => getLS("cs_fees", {}));
  const [form, setForm] = useState({ installment: "1", method: "UPI", upiId: "", card: "" });
  const [modal, setModal] = useState(false);
  const users = getLS("cs_users", []).filter(u => u.role === "student");
  const AMOUNT = 55000;
  const methods = ["UPI", "Net Banking", "Credit Card", "Debit Card", "Wallet"];

  function pay() {
    const uid_n = toNum(user.id);
    const key = `${uid_n}-inst${form.installment}`;
    const f = { ...fees, [key]: { paid: true, amount: AMOUNT, method: form.method, time: new Date().toLocaleString() } };
    setFees(f); setLS("cs_fees", f);
    addHistory(user.id, `Installment ${form.installment} paid ₹${AMOUNT.toLocaleString()} via ${form.method}`);
    setModal(false);
  }

  if (user.role === "admin") {
    return (
      <div>
        <div style={S.heading}>💳 Fee Dashboard</div>
        <div style={S.sub}>Student fee payment status — green = paid, red = unpaid</div>
        <div style={S.grid(3)}>
          <StatCard label="Total Students" value={users.length} color={theme.primary} icon="👥" />
          <StatCard label="Inst. 1 Paid" value={users.filter(u => fees[`${toNum(u.id)}-inst1`]?.paid).length} color={theme.green} icon="✅" />
          <StatCard label="Inst. 2 Paid" value={users.filter(u => fees[`${toNum(u.id)}-inst2`]?.paid).length} color="#16a085" icon="💰" />
        </div>
        <table style={S.table}>
          <thead><tr><th style={S.th}>Student</th><th style={S.th}>ID</th><th style={S.th}>Inst. 1 — ₹55,000</th><th style={S.th}>Inst. 2 — ₹55,000</th></tr></thead>
          <tbody>
            {users.map(u => {
              const uid_n = toNum(u.id);
              const i1 = fees[`${uid_n}-inst1`]; const i2 = fees[`${uid_n}-inst2`];
              return (
                <tr key={u.id}>
                  <td style={S.td}><div style={S.row}><Avatar name={u.name} size={28} />{u.name}</div></td>
                  <td style={S.td}>{u.studentId}</td>
                  <td style={S.td}><span style={S.badge(i1?.paid ? theme.green : theme.red)}>{i1?.paid ? "✅ Paid" : "❌ Unpaid"}</span>{i1?.paid && <div style={{ fontSize: 11, color: theme.muted, marginTop: 3 }}>{i1.time}</div>}</td>
                  <td style={S.td}><span style={S.badge(i2?.paid ? theme.green : theme.red)}>{i2?.paid ? "✅ Paid" : "❌ Unpaid"}</span>{i2?.paid && <div style={{ fontSize: 11, color: theme.muted, marginTop: 3 }}>{i2.time}</div>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const uid_n = toNum(user.id);
  const i1 = fees[`${uid_n}-inst1`]; const i2 = fees[`${uid_n}-inst2`];
  return (
    <div>
      <div style={S.heading}>💳 Fee Payment</div>
      <div style={S.sub}>Total: ₹1,10,000 • Two installments of ₹55,000 each</div>
      <div style={S.grid(2)}>
        {[{n:1,data:i1},{n:2,data:i2}].map(({n,data}) => (
          <div key={n} style={{ ...S.card, border: `2px solid ${data?.paid ? theme.green : theme.red}` }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>Installment {n}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: theme.primary, marginBottom: 14 }}>₹{AMOUNT.toLocaleString()}</div>
            {data?.paid ? (<><span style={S.badge(theme.green)}>✅ Paid</span><div style={{ fontSize: 12, color: theme.muted, marginTop: 8 }}>via {data.method} • {data.time}</div></>)
              : <button style={S.btn()} onClick={() => { SFX.payNow(); setForm(f => ({ ...f, installment: String(n) })); setModal(true); }}>Pay Now</button>}
          </div>
        ))}
      </div>
      {modal && (
        <Modal title={`Pay Installment ${form.installment} — ₹${AMOUNT.toLocaleString()}`} onClose={() => setModal(false)}>
          <label style={S.label}>Payment Method</label>
          <div style={{ ...S.row, flexWrap: "wrap", marginBottom: 16 }}>
            {methods.map(m => <div key={m} onClick={() => { SFX.feeChip(); setForm(f => ({ ...f, method: m })); }} style={{ padding: "7px 14px", borderRadius: 8, border: `2px solid ${form.method === m ? theme.primary : "#dde3ea"}`, cursor: "pointer", fontWeight: 600, fontSize: 13, background: form.method === m ? theme.primary + "10" : "#fff" }}>{m}</div>)}
          </div>
          {form.method === "UPI" && <input style={S.input} placeholder="UPI ID (e.g. name@upi)" value={form.upiId} onChange={e => setForm(f => ({ ...f, upiId: e.target.value }))} />}
          {(form.method === "Credit Card" || form.method === "Debit Card") && <input style={S.input} placeholder="Card Number" value={form.card} onChange={e => setForm(f => ({ ...f, card: e.target.value }))} />}
          <div style={{ background: "#eafaf1", borderRadius: 8, padding: 12, marginBottom: 16, fontSize: 13, color: theme.green }}>🔒 Secure payment powered by CampusStay Gateway</div>
          <button style={{ ...S.btn(theme.green), width: "100%", padding: 12, fontSize: 15, fontFamily: "'Poppins',sans-serif" }} onClick={() => { SFX.fees(); pay(); }}>💳 Confirm Payment ₹{AMOUNT.toLocaleString()}</button>
        </Modal>
      )}
    </div>
  );
}

// ─── COMPLAINTS ───────────────────────────────────────────────────────────────
function ComplaintsPage({ user }) {
  const [complaints, setComplaints] = useState(() => getLS("cs_complaints", []));
  const [form, setForm] = useState({ category: "", priority: "Low", message: "" });
  const categories = ["Food", "Maintenance", "Laundry", "Room Cleanliness", "Water", "Other"];
  const priorities = ["Low", "Medium", "High"];
  const priorityColor = { Low: theme.green, Medium: theme.accent, High: theme.red };

  function submit() {
    if (!form.category || !form.message.trim()) return alert("Fill all fields.");
    const c = { id: Date.now(), ...form, time: new Date().toLocaleString(), studentId: toNum(user.id) };
    const r = [c, ...complaints]; setComplaints(r); setLS("cs_complaints", r);
    addHistory(user.id, `Complaint filed: ${form.category} (${form.priority} priority)`);
    setForm({ category: "", priority: "Low", message: "" });
  }

  const myId = toNum(user.id);
  const myComplaints = user.role === "student" ? complaints.filter(c => toNum(c.studentId) === myId) : complaints;

  return (
    <div>
      <div style={S.heading}>💬 Complaints</div>
      <div style={S.sub}>🔒 All complaints are anonymous — student identity is never revealed to admin</div>
      {user.role === "student" && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 14 }}>New Complaint (Anonymous)</div>
          <label style={S.label}>Category</label>
          <div style={{ ...S.row, flexWrap: "wrap", marginBottom: 14 }}>
            {categories.map(c => <div key={c} onClick={() => { SFX.complaintChip(); setForm(f => ({ ...f, category: c })); }} style={{ padding: "7px 14px", borderRadius: 8, border: `2px solid ${form.category === c ? theme.primary : "#dde3ea"}`, background: form.category === c ? theme.primary + "10" : "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{c}</div>)}
          </div>
          <label style={S.label}>Priority Level</label>
          <div style={{ ...S.row, marginBottom: 14 }}>
            {priorities.map(p => <div key={p} onClick={() => { SFX.priorityChip(); setForm(f => ({ ...f, priority: p })); }} style={{ padding: "7px 16px", borderRadius: 8, border: `2px solid ${form.priority === p ? priorityColor[p] : "#dde3ea"}`, background: form.priority === p ? priorityColor[p] + "12" : "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13, color: form.priority === p ? priorityColor[p] : theme.text }}>{p}</div>)}
          </div>
          <textarea style={{ ...S.input, height: 100, resize: "none" }} placeholder="Describe your complaint in detail..." value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
          <button style={S.btn()} onClick={() => { SFX.complaint(); submit(); }}>Submit Anonymously 🔒</button>
        </div>
      )}
      {myComplaints.length === 0 && <div style={{ color: theme.muted, padding: 8 }}>No complaints yet.</div>}
      {myComplaints.map(c => (
        <div key={c.id} style={{ ...S.card, borderLeft: `4px solid ${priorityColor[c.priority]}` }}>
          <div style={{ ...S.row, marginBottom: 8 }}>
            <span style={S.badge(theme.primary)}>{c.category}</span>
            <span style={S.badge(priorityColor[c.priority])}>{c.priority} Priority</span>
            <span style={{ marginLeft: "auto", color: theme.muted, fontSize: 12 }}>{c.time}</span>
          </div>
          <div style={{ fontSize: 14 }}>{c.message}</div>
          <div style={{ fontSize: 12, color: theme.muted, marginTop: 8 }}>🔒 Anonymous submission</div>
        </div>
      ))}
    </div>
  );
}

// ─── HISTORY ──────────────────────────────────────────────────────────────────
function PieChart({ data, size = 200 }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return null;
  const cx = size / 2, cy = size / 2, r = size / 2 - 10;
  let cumAngle = -Math.PI / 2;
  const slices = data.map(d => {
    const angle = (d.value / total) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(cumAngle);
    const y1 = cy + r * Math.sin(cumAngle);
    cumAngle += angle;
    const x2 = cx + r * Math.cos(cumAngle);
    const y2 = cy + r * Math.sin(cumAngle);
    const large = angle > Math.PI ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    const midAngle = cumAngle - angle / 2;
    const lx = cx + (r * 0.65) * Math.cos(midAngle);
    const ly = cy + (r * 0.65) * Math.sin(midAngle);
    const pct = Math.round(d.value / total * 100);
    return { path, color: d.color, label: d.label, value: d.value, pct, lx, ly };
  });

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.12))" }}>
      {slices.map((s, i) => (
        <g key={i}>
          <path d={s.path} fill={s.color} stroke="#fff" strokeWidth={2} />
          {s.pct >= 8 && (
            <text x={s.lx} y={s.ly} textAnchor="middle" dominantBaseline="middle" fill="#fff" fontSize={11} fontWeight="700" fontFamily="Poppins, sans-serif">
              {s.pct}%
            </text>
          )}
        </g>
      ))}
      <circle cx={cx} cy={cy} r={r * 0.38} fill="#fff" />
      <text x={cx} y={cy - 7} textAnchor="middle" fill={theme.primary} fontSize={13} fontWeight="800" fontFamily="Poppins, sans-serif">{total}</text>
      <text x={cx} y={cy + 9} textAnchor="middle" fill={theme.muted} fontSize={9} fontFamily="Poppins, sans-serif">ACTIONS</text>
    </svg>
  );
}

function HistoryPage({ user }) {
  const [filter, setFilter] = useState("All");
  const users = getLS("cs_users", []);
  const me = users.find(u => toNum(u.id) === toNum(user.id));
  const history = me?.history || [];

  const catColor = {
    "🛏️ Room": "#3498db",
    "📋 Attendance": "#27ae60",
    "👕 Laundry": "#9b59b6",
    "🚪 Outing": "#e67e22",
    "🛵 Food Order": "#e74c3c",
    "💳 Fees": "#16a085",
    "💬 Complaint": "#8e44ad",
    "🍽️ Mess": "#f39c12",
    "📌 General": "#7f8c9a",
  };

  const catDetails = {
    "🛏️ Room": { desc: "Room booking and allocation activities", icon: "🛏️" },
    "📋 Attendance": { desc: "Attendance records marked by admin", icon: "📋" },
    "👕 Laundry": { desc: "Laundry service requests submitted", icon: "👕" },
    "🚪 Outing": { desc: "Outing pass requests made", icon: "🚪" },
    "🛵 Food Order": { desc: "External food delivery registrations", icon: "🛵" },
    "💳 Fees": { desc: "Fee payments and installments", icon: "💳" },
    "💬 Complaint": { desc: "Anonymous complaints submitted", icon: "💬" },
    "🍽️ Mess": { desc: "Mess menu ratings and reviews", icon: "🍽️" },
    "📌 General": { desc: "Other general activities", icon: "📌" },
  };

  const allCats = Object.keys(catColor);
  const pieData = allCats
    .map(cat => ({ label: cat, value: history.filter(h => h.category === cat).length, color: catColor[cat] }))
    .filter(d => d.value > 0);

  const usedCats = Array.from(new Set(history.map(h => h.category).filter(Boolean)));
  const filtered = filter === "All" ? history : history.filter(h => h.category === filter);

  function groupByDate(items) {
    const groups = {};
    items.forEach(h => {
      const date = h.time ? h.time.split(",")[0] : "Unknown Date";
      if (!groups[date]) groups[date] = [];
      groups[date].push(h);
    });
    return groups;
  }
  const grouped = groupByDate(filtered);
  const dateKeys = Object.keys(grouped);

  return (
    <div>
      <div style={S.heading}>📂 My Activity History</div>
      <div style={S.sub}>Detailed record of all your actions across CampusStay</div>

      {history.length === 0 ? (
        <div style={{ ...S.card, textAlign: "center", padding: 60 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>No Activity Yet</div>
          <div style={{ color: theme.muted, fontSize: 14 }}>Start using features like room booking, mess ratings, laundry requests etc. — everything will appear here.</div>
        </div>
      ) : (
        <>
          <div style={{ ...S.card, display: "flex", gap: 32, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, alignSelf: "flex-start" }}>Activity Breakdown</div>
              <PieChart data={pieData} size={200} />
            </div>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14 }}>Category Summary</div>
              {pieData.map(d => {
                const detail = catDetails[d.label] || {};
                const pct = Math.round(d.value / history.length * 100);
                return (
                  <div key={d.label} onClick={() => { SFX.historyChip(); setFilter(filter === d.label ? "All" : d.label); }}
                    style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 10, marginBottom: 8, cursor: "pointer", background: filter === d.label ? d.color + "12" : "#f8fafc", border: `1.5px solid ${filter === d.label ? d.color : "transparent"}`, transition: "all 0.15s" }}>
                    <div style={{ width: 14, height: 14, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{d.label}</div>
                      <div style={{ fontSize: 11, color: theme.muted }}>{detail.desc || ""}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, fontSize: 16, color: d.color }}>{d.value}</div>
                      <div style={{ fontSize: 10, color: theme.muted }}>{pct}%</div>
                    </div>
                    <div style={{ width: 50, height: 6, borderRadius: 3, background: "#e0e7ef", overflow: "hidden", flexShrink: 0 }}>
                      <div style={{ width: pct + "%", height: "100%", background: d.color, borderRadius: 3 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ ...S.row, marginBottom: 16, flexWrap: "wrap" }}>
            <div onClick={() => { SFX.historyChip(); setFilter("All"); }} style={{ padding: "7px 16px", borderRadius: 20, border: `2px solid ${theme.primary}`, background: filter === "All" ? theme.primary : "#fff", color: filter === "All" ? "#fff" : theme.primary, fontWeight: 600, cursor: "pointer", fontSize: 13 }}>
              All ({history.length})
            </div>
            {usedCats.map(cat => (
              <div key={cat} onClick={() => { SFX.historyChip(); setFilter(filter === cat ? "All" : cat); }}
                style={{ padding: "7px 16px", borderRadius: 20, border: `2px solid ${catColor[cat] || theme.primary}`, background: filter === cat ? (catColor[cat] || theme.primary) : "#fff", color: filter === cat ? "#fff" : (catColor[cat] || theme.primary), fontWeight: 600, cursor: "pointer", fontSize: 13 }}>
                {cat.split(" ")[0]} {cat.split(" ").slice(1).join(" ")} ({history.filter(h => h.category === cat).length})
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div style={{ ...S.card, textAlign: "center", color: theme.muted, padding: 32 }}>No activities in this category.</div>
          )}
          {dateKeys.map(date => (
            <div key={date} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <div style={{ height: 1, flex: 1, background: "#e0e7ef" }} />
                <div style={{ padding: "4px 14px", background: theme.primary, color: "#fff", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{date}</div>
                <div style={{ height: 1, flex: 1, background: "#e0e7ef" }} />
              </div>
              {grouped[date].map((h, i) => {
                const color = catColor[h.category] || theme.primary;
                const detail = catDetails[h.category] || {};
                const timeOnly = h.time ? h.time.split(",")[1]?.trim() : "";
                return (
                  <div key={i} style={{ display: "flex", gap: 14, marginBottom: 10, position: "relative" }}>
                    {i < grouped[date].length - 1 && (
                      <div style={{ position: "absolute", left: 19, top: 42, bottom: -10, width: 2, background: color + "30", zIndex: 0 }} />
                    )}
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0, zIndex: 1, boxShadow: `0 2px 8px ${color}40` }}>
                      {detail.icon || "📌"}
                    </div>
                    <div style={{ flex: 1, background: "#fff", borderRadius: 14, padding: "14px 18px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)", border: `1px solid ${color}25` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                        <span style={{ ...S.badge(color), fontSize: 11, fontWeight: 700 }}>{h.category || "General"}</span>
                        <span style={{ fontSize: 12, color: theme.muted, fontWeight: 500 }}>🕐 {timeOnly || h.time}</span>
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: theme.text, marginBottom: 4 }}>{h.action}</div>
                      <div style={{ fontSize: 12, color: theme.muted }}>{detail.desc || "Activity recorded"}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ─── ADMIN ROOM DASHBOARD ─────────────────────────────────────────────────────
function AdminRoomDashboard() {
  const [rooms, setRooms] = useState(() => getLS("cs_rooms", {}));
  const users = getLS("cs_users", []);
  const [expandedFloor, setExpandedFloor] = useState(null);

  const totalAllocated = Object.values(rooms).reduce((s, r) => s + (r?.length || 0), 0);
  const totalCapacity = FLOOR_CONFIG.reduce((s, fc) => s + fc.roomCount * MEMBERS_PER_ROOM, 0);

  return (
    <div>
      <div style={S.heading}>🛏️ Room Allocation Dashboard</div>
      <div style={S.sub}>Floor-wise overview of all rooms and occupants</div>
      <div style={S.grid(3)}>
        <StatCard label="Occupied Beds" value={totalAllocated} color={theme.primary} icon="🛏️" />
        <StatCard label="Total Capacity" value={totalCapacity} color="#7f8c9a" icon="🏛️" />
        <StatCard label="Available Beds" value={totalCapacity - totalAllocated} color={theme.green} icon="✅" />
      </div>

      {FLOOR_CONFIG.map((fc, fi) => {
        const floorRooms = Array.from({ length: fc.roomCount }, (_, ri) => {
          const key = getRoomNumber(fi, ri);
          const occupantIds = (rooms[key] || []).map(toNum);
          const occupants = occupantIds.map(id => users.find(u => toNum(u.id) === id)).filter(Boolean);
          return { key, occupants, full: occupants.length >= MEMBERS_PER_ROOM };
        });
        const occupiedRooms = floorRooms.filter(r => r.occupants.length > 0).length;
        const totalStudents = floorRooms.reduce((s, r) => s + r.occupants.length, 0);

        return (
          <div key={fi} style={S.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => { SFX.floorToggle(); setExpandedFloor(expandedFloor === fi ? null : fi); }}>
              <div>
                <strong style={{ fontSize: 16 }}>{fc.label}</strong>
                <span style={{ marginLeft: 10, ...S.badge(theme.primary) }}>Rooms {fc.displayRange}</span>
              </div>
              <div style={S.row}>
                <span style={S.badge(theme.green)}>{totalStudents} students</span>
                <span style={S.badge(theme.muted)}>{occupiedRooms}/{fc.roomCount} rooms</span>
                <span style={{ fontSize: 18 }}>{expandedFloor === fi ? "▲" : "▼"}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {floorRooms.map(({ key, occupants, full }) => (
                <div key={key} style={{ width: 86, padding: 10, borderRadius: 10, textAlign: "center", background: occupants.length === 0 ? "#f8fafc" : full ? "#fdecea" : "#eafaf1", border: `2px solid ${occupants.length === 0 ? "#e0e7ef" : full ? theme.red : theme.green}` }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: theme.muted }}>Room</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: occupants.length === 0 ? "#aaa" : full ? theme.red : theme.green }}>{key}</div>
                  <div style={{ fontSize: 11, color: theme.muted, margin: "2px 0" }}>{occupants.length}/{MEMBERS_PER_ROOM}</div>
                  <div style={{ display: "flex", justifyContent: "center", gap: 2, marginTop: 4 }}>
                    {occupants.map(u => (
                      <div key={u.id} title={`${u.name} (${u.studentId})`} style={{ width: 18, height: 18, borderRadius: "50%", background: ["#3498db","#27ae60","#e67e22","#9b59b6"][u.name.charCodeAt(0)%4], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#fff", fontWeight: 700 }}>
                        {u.name[0].toUpperCase()}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {expandedFloor === fi && (
              <div style={{ marginTop: 16, borderTop: "1.5px solid #f0f4f8", paddingTop: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 12 }}>Occupant Details</div>
                {floorRooms.filter(r => r.occupants.length > 0).map(({ key, occupants }) => (
                  <div key={key} style={{ marginBottom: 14 }}>
                    <div style={{ fontWeight: 600, color: theme.primary, marginBottom: 8 }}>Room {key}</div>
                    {occupants.map(u => (
                      <div key={u.id} style={{ ...S.row, padding: "8px 12px", background: "#f8fafc", borderRadius: 8, marginBottom: 6 }}>
                        <Avatar name={u.name} size={30} />
                        <div><div style={{ fontWeight: 600, fontSize: 13 }}>{u.name}</div><div style={{ fontSize: 11, color: theme.muted }}>ID: {u.studentId} • 📞 {u.phone}</div></div>
                      </div>
                    ))}
                  </div>
                ))}
                {floorRooms.every(r => r.occupants.length === 0) && <div style={{ color: theme.muted, fontSize: 14 }}>No students allocated on this floor yet.</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── ADMIN DASHBOARD ──────────────────────────────────────────────────────────
function AdminDashboard() {
  const users = getLS("cs_users", []);
  const students = users.filter(u => u.role === "student");
  const rooms = getLS("cs_rooms", {});
  const laundry = getLS("cs_laundry", []);
  const outing = getLS("cs_outing", []);
  const orders = getLS("cs_foodorders", []);
  const fees = getLS("cs_fees", {});
  const complaints = getLS("cs_complaints", []);

  const totalAllocated = Object.values(rooms).reduce((s, r) => s + (r?.length || 0), 0);
  const pendingRoomRequests = Object.values(getLS("cs_room_requests", {})).filter(r => r.status === "Pending").length;
  const pendingLaundry = laundry.filter(l => l.status === "Pending").length;
  const pendingOuting = outing.filter(o => o.status === "Pending").length;
  const pendingOrders = orders.filter(o => o.status === "Pending").length;
  const feesPaid = students.filter(s => fees[`${toNum(s.id)}-inst1`]?.paid).length;
  const highComplaints = complaints.filter(c => c.priority === "High").length;

  return (
    <div>
      <div style={S.heading}>📊 Admin Dashboard</div>
      <div style={S.sub}>CampusStay — Complete Overview</div>
      <div style={S.grid(4)}>
        <StatCard label="Total Students" value={students.length} color={theme.primary} icon="👥" />
        <StatCard label="Beds Occupied" value={totalAllocated} color="#27ae60" icon="🛏️" />
        <StatCard label="Pending Room Requests" value={pendingRoomRequests} color={pendingRoomRequests > 0 ? theme.accent : "#95a5a6"} icon="🔔" />
        <StatCard label="Pending Laundry" value={pendingLaundry} color="#e67e22" icon="👕" />
        <StatCard label="Pending Outing" value={pendingOuting} color="#8e44ad" icon="🚪" />
      </div>
      <div style={S.grid(3)}>
        <StatCard label="Pending Food Orders" value={pendingOrders} color="#e74c3c" icon="🛵" />
        <StatCard label="Fees Collected (Inst.1)" value={feesPaid} color="#16a085" icon="💳" />
        <StatCard label="High Priority Complaints" value={highComplaints} color="#c0392b" icon="🚨" />
      </div>
      <div style={S.grid(2)}>
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 12 }}>Recent Students</div>
          {students.slice(0, 6).map(s => (
            <div key={s.id} style={{ ...S.row, padding: "9px 0", borderBottom: "1px solid #f0f4f8" }}>
              <Avatar name={s.name} size={30} />
              <div><div style={{ fontWeight: 600, fontSize: 13 }}>{s.name}</div><div style={{ fontSize: 11, color: theme.muted }}>{s.studentId}</div></div>
              <span style={{ marginLeft: "auto" }}><span style={S.badge(fees[`${toNum(s.id)}-inst1`]?.paid ? theme.green : theme.red)}>{fees[`${toNum(s.id)}-inst1`]?.paid ? "Paid" : "Pending"}</span></span>
            </div>
          ))}
        </div>
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 12 }}>Recent Complaints</div>
          {complaints.slice(0, 5).map(c => (
            <div key={c.id} style={{ padding: "8px 0", borderBottom: "1px solid #f0f4f8" }}>
              <div style={S.row}><span style={S.badge({ Low: theme.green, Medium: theme.accent, High: theme.red }[c.priority])}>{c.priority}</span><span style={{ fontSize: 13, fontWeight: 600 }}>{c.category}</span><span style={{ marginLeft: "auto", fontSize: 11, color: theme.muted }}>🔒 Anon</span></div>
              <div style={{ fontSize: 12, color: theme.muted, marginTop: 4 }}>{c.message.slice(0, 60)}{c.message.length > 60 ? "..." : ""}</div>
            </div>
          ))}
          {complaints.length === 0 && <div style={{ color: theme.muted, fontSize: 14 }}>No complaints yet.</div>}
        </div>
      </div>
    </div>
  );
}

// ─── STUDENT DASHBOARD ────────────────────────────────────────────────────────
function StudentDashboard({ user }) {
  const users = getLS("cs_users", []);
  const rooms = getLS("cs_rooms", {});
  const fees = getLS("cs_fees", {});
  const attendance = getLS("cs_attendance", {});
  const laundry = getLS("cs_laundry", []);
  const outing = getLS("cs_outing", []);
  const foodorders = getLS("cs_foodorders", []);
  const complaints = getLS("cs_complaints", []);
  const ratings = getLS("cs_ratings", {});
  const requests = getLS("cs_room_requests", {});

  const today = new Date().toISOString().split("T")[0];
  const uid_n = toNum(user.id);
  const todayStatus = attendance[`${uid_n}-${today}`];
  const myRoom = Object.keys(rooms).find(k => (rooms[k] || []).map(toNum).includes(uid_n));
  const me = users.find(u => toNum(u.id) === uid_n);
  const history = me?.history || [];

  const features = [
    {
      key: "room", icon: "🛏️", label: "My Room", color: "#3498db",
      count: myRoom ? 1 : (requests[uid_n] ? 1 : 0),
      detail: myRoom ? `Room ${myRoom} allocated` : requests[uid_n] ? `Request ${requests[uid_n].status}` : "Not allocated",
      total: history.filter(h => h.category === "🛏️ Room").length,
    },
    {
      key: "attendance", icon: "📋", label: "Attendance", color: "#27ae60",
      count: (() => {
        const m = new Date().getMonth(), y = new Date().getFullYear();
        const days = new Date(y, m + 1, 0).getDate();
        let p = 0;
        for (let d = 1; d <= days; d++) {
          const date = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
          if (attendance[`${uid_n}-${date}`] === "P") p++;
        }
        return p;
      })(),
      detail: (() => {
        const m = new Date().getMonth(), y = new Date().getFullYear();
        const days = new Date(y, m + 1, 0).getDate();
        let p = 0, a = 0;
        for (let d = 1; d <= days; d++) {
          const date = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
          const s = attendance[`${uid_n}-${date}`];
          if (s === "P") p++; else if (s === "A") a++;
        }
        return p + a ? `${p} present, ${a} absent this month` : "No records this month";
      })(),
      total: history.filter(h => h.category === "📋 Attendance").length,
    },
    {
      key: "mess", icon: "🍽️", label: "Mess Menu", color: "#f39c12",
      count: Object.keys(ratings).length,
      detail: Object.keys(ratings).length ? `${Object.keys(ratings).length} meal(s) rated` : "No ratings yet",
      total: history.filter(h => h.category === "🍽️ Mess").length,
    },
    {
      key: "laundry", icon: "👕", label: "Laundry", color: "#9b59b6",
      count: laundry.filter(l => toNum(l.studentId) === uid_n).length,
      detail: laundry.filter(l => toNum(l.studentId) === uid_n).length
        ? `${laundry.filter(l => toNum(l.studentId) === uid_n && l.status === "Pending").length} pending, ${laundry.filter(l => toNum(l.studentId) === uid_n && l.status === "Done").length} done`
        : "No requests yet",
      total: history.filter(h => h.category === "👕 Laundry").length,
    },
    {
      key: "outing", icon: "🚪", label: "Outing Pass", color: "#e67e22",
      count: outing.filter(o => toNum(o.studentId) === uid_n).length,
      detail: outing.filter(o => toNum(o.studentId) === uid_n).length
        ? `${outing.filter(o => toNum(o.studentId) === uid_n && o.status === "Approved").length} approved, ${outing.filter(o => toNum(o.studentId) === uid_n && o.status === "Pending").length} pending`
        : "No passes yet",
      total: history.filter(h => h.category === "🚪 Outing").length,
    },
    {
      key: "foodorder", icon: "🛵", label: "Food Order", color: "#e74c3c",
      count: foodorders.filter(o => toNum(o.studentId) === uid_n).length,
      detail: foodorders.filter(o => toNum(o.studentId) === uid_n).length
        ? `${foodorders.filter(o => toNum(o.studentId) === uid_n).length} order(s) registered`
        : "No orders yet",
      total: history.filter(h => h.category === "🛵 Food Order").length,
    },
    {
      key: "fees", icon: "💳", label: "Fee Payment", color: "#16a085",
      count: [1,2].filter(n => fees[`${uid_n}-inst${n}`]?.paid).length,
      detail: (() => {
        const p1 = fees[`${uid_n}-inst1`]?.paid, p2 = fees[`${uid_n}-inst2`]?.paid;
        if (p1 && p2) return "Both installments paid ✅";
        if (p1) return "Installment 1 paid • Inst. 2 pending";
        return "No installments paid yet";
      })(),
      total: history.filter(h => h.category === "💳 Fees").length,
    },
    {
      key: "complaints", icon: "💬", label: "Complaints", color: "#8e44ad",
      count: complaints.filter(c => toNum(c.studentId) === uid_n).length,
      detail: complaints.filter(c => toNum(c.studentId) === uid_n).length
        ? `${complaints.filter(c => toNum(c.studentId) === uid_n).length} complaint(s) filed anonymously`
        : "No complaints filed",
      total: history.filter(h => h.category === "💬 Complaint").length,
    },
  ];

  const totalActions = history.length;

  return (
    <div>
      <div style={S.heading}>🏠 Welcome, {user.name}!</div>
      <div style={S.sub}>Student ID: {user.studentId} • {new Date().toDateString()}</div>

      <div style={S.grid(3)}>
        <StatCard label="My Room" value={myRoom || "—"} color={myRoom ? theme.green : "#95a5a6"} icon="🛏️" />
        <StatCard label="Today's Attendance" value={todayStatus === "P" ? "Present ✅" : todayStatus === "A" ? "Absent ❌" : "Not Marked"} color={todayStatus === "P" ? theme.green : todayStatus === "A" ? theme.red : "#95a5a6"} icon="📋" />
        <StatCard label="Total Actions" value={totalActions} color={theme.primary} icon="📊" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        {features.map(f => (
          <div key={f.key} style={{ background: "#fff", borderRadius: 14, padding: "16px 18px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: `4px solid ${f.color}`, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 20 }}>{f.icon}</span>
              <span style={{ fontWeight: 700, fontSize: 13, color: theme.text }}>{f.label}</span>
              <div style={{ marginLeft: "auto", background: f.color, color: "#fff", borderRadius: 20, padding: "2px 10px", fontSize: 13, fontWeight: 800, minWidth: 28, textAlign: "center" }}>{f.count}</div>
            </div>
            <div style={{ fontSize: 12, color: theme.muted, lineHeight: 1.5 }}>{f.detail}</div>
          </div>
        ))}
      </div>

      {history.length > 0 && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 12 }}>Recent Activity</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {history.slice(0, 6).map((h, i) => {
              const featureColor = features.find(f => f.icon === h.category?.split(" ")[0])?.color || theme.muted;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderBottom: i < 5 ? "1px solid #f0f4f8" : "none" }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: featureColor + "18", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 }}>{h.category?.split(" ")[0] || "📌"}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{h.action}</div>
                    <div style={{ fontSize: 11, color: theme.muted }}>{h.time}</div>
                  </div>
                  <span style={{ ...S.badge(featureColor), fontSize: 10 }}>{h.category?.split(" ").slice(1).join(" ") || "General"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PROFILE HEADER ───────────────────────────────────────────────────────────
function ProfileHeader({ user }) {
  return (
    <div style={{ background: "#fff", borderBottom: "1.5px solid #e0e7ef", padding: "13px 28px", display: "flex", alignItems: "center", justifyContent: "flex-end", position: "sticky", top: 0, zIndex: 50, boxShadow: "0 1px 6px rgba(0,0,0,0.04)" }}>
      <div style={S.row}>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{user.name}</div>
          <div style={{ fontSize: 11, color: theme.muted }}>{user.role === "admin" ? "Administrator" : `📞 ${user.phone}`}</div>
        </div>
        <Avatar name={user.name} size={38} />
      </div>
    </div>
  );
}

// ─── ADMIN STUDENT MANAGEMENT ─────────────────────────────────────────────────
function StudentManagementPage() {
  const [allUsers, setAllUsers] = useState(() => getLS("cs_users", []));
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  const students = allUsers.filter(u => u.role === "student");
  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.studentId || "").toLowerCase().includes(search.toLowerCase()) ||
    (s.phone || "").includes(search)
  );

  function deleteStudent(id) {
    const uid_n = toNum(id);
    const updated = allUsers.filter(u => toNum(u.id) !== uid_n);
    setAllUsers(updated);
    setLS("cs_users", updated);
    const rooms = getLS("cs_rooms", {});
    Object.keys(rooms).forEach(k => { rooms[k] = (rooms[k] || []).map(toNum).filter(rid => rid !== uid_n); });
    setLS("cs_rooms", rooms);
    const rq = getLS("cs_room_requests", {});
    delete rq[uid_n];
    setLS("cs_room_requests", rq);
    const ul = getLS("cs_room_unlocked", {});
    delete ul[uid_n];
    setLS("cs_room_unlocked", ul);
    const att = getLS("cs_attendance", {});
    const attKeys = Object.keys(att).filter(k => k.startsWith(`${uid_n}-`));
    attKeys.forEach(k => delete att[k]);
    setLS("cs_attendance", att);
    setLS("cs_laundry", getLS("cs_laundry", []).filter(r => toNum(r.studentId) !== uid_n));
    setLS("cs_outing", getLS("cs_outing", []).filter(r => toNum(r.studentId) !== uid_n));
    setLS("cs_foodorders", getLS("cs_foodorders", []).filter(r => toNum(r.studentId) !== uid_n));
    const fees = getLS("cs_fees", {});
    delete fees[`${uid_n}-inst1`];
    delete fees[`${uid_n}-inst2`];
    setLS("cs_fees", fees);
    setLS("cs_complaints", getLS("cs_complaints", []).filter(c => toNum(c.studentId) !== uid_n));
    setConfirmId(null);
  }

  const roomsData = getLS("cs_rooms", {});
  const feesData = getLS("cs_fees", {});
  const attData = getLS("cs_attendance", {});

  function getStudentRoom(id) {
    const uid_n = toNum(id);
    return Object.keys(roomsData).find(k => (roomsData[k] || []).map(toNum).includes(uid_n)) || null;
  }

  function getAttPct(id) {
    const uid_n = toNum(id);
    const today = new Date();
    const m = today.getMonth(); const y = today.getFullYear();
    const days = new Date(y, m + 1, 0).getDate();
    let p = 0, a = 0;
    for (let d = 1; d <= days; d++) {
      const date = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const s = attData[`${uid_n}-${date}`];
      if (s === "P") p++; else if (s === "A") a++;
    }
    return p + a ? Math.round(p / (p + a) * 100) : null;
  }

  const confirmStudent = allUsers.find(u => toNum(u.id) === toNum(confirmId));

  return (
    <div>
      <div style={S.heading}>👥 Student Management</div>
      <div style={S.sub}>View, monitor, and permanently remove students — all activity data is erased on removal</div>

      <div style={S.grid(3)}>
        <StatCard label="Total Students" value={students.length} color={theme.primary} icon="👥" />
        <StatCard label="Rooms Allocated" value={students.filter(s => getStudentRoom(s.id)).length} color={theme.green} icon="🛏️" />
        <StatCard label="Fees Paid (Inst.1)" value={students.filter(s => feesData[`${toNum(s.id)}-inst1`]?.paid).length} color="#16a085" icon="💳" />
      </div>

      <div style={{ ...S.card, paddingBottom: 16 }}>
        <input style={{ ...S.input, marginBottom: 0 }} placeholder="🔍 Search by name, student ID or phone..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div style={{ ...S.card, padding: 0, overflow: "hidden" }}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Student</th>
              <th style={S.th}>Student ID</th>
              <th style={S.th}>Phone</th>
              <th style={S.th}>Room</th>
              <th style={S.th}>Attendance %</th>
              <th style={S.th}>Fees</th>
              <th style={S.th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ ...S.td, textAlign: "center", color: theme.muted, padding: 32 }}>No students found.</td></tr>
            )}
            {filtered.map(s => {
              const uid_n = toNum(s.id);
              const room = getStudentRoom(s.id);
              const pct = getAttPct(s.id);
              const inst1 = feesData[`${uid_n}-inst1`]?.paid;
              const inst2 = feesData[`${uid_n}-inst2`]?.paid;
              return (
                <tr key={s.id}
                  onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"}
                  onMouseLeave={e => e.currentTarget.style.background = ""}>
                  <td style={S.td}>
                    <div style={S.row}>
                      <Avatar name={s.name} size={32} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{s.name}</div>
                        <div style={{ fontSize: 11, color: theme.muted }}>Joined {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "—"}</div>
                      </div>
                    </div>
                  </td>
                  <td style={S.td}><span style={S.badge(theme.primary)}>{s.studentId}</span></td>
                  <td style={S.td}>{s.phone}</td>
                  <td style={S.td}>{room ? <span style={S.badge(theme.green)}>🛏️ {room}</span> : <span style={S.badge("#95a5a6")}>Not Allocated</span>}</td>
                  <td style={S.td}>{pct !== null ? <span style={S.badge(pct >= 75 ? theme.green : theme.red)}>{pct}%</span> : <span style={{ color: theme.muted, fontSize: 13 }}>—</span>}</td>
                  <td style={S.td}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={S.badge(inst1 ? theme.green : theme.red)}>I1: {inst1 ? "✅ Paid" : "❌ Unpaid"}</span>
                      <span style={S.badge(inst2 ? theme.green : theme.red)}>I2: {inst2 ? "✅ Paid" : "❌ Unpaid"}</span>
                    </div>
                  </td>
                  <td style={S.td}>
                    <button style={{ ...S.btn(theme.red), padding: "7px 14px", fontSize: 13 }} onClick={() => { SFX.delete(); setConfirmId(s.id); }}>
                      🗑️ Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {confirmId && confirmStudent && (
        <Modal title="⚠️ Confirm Student Removal" onClose={() => setConfirmId(null)}>
          <div style={{ background: "#fdecea", borderRadius: 12, padding: 16, marginBottom: 20, border: `1.5px solid ${theme.red}30` }}>
            <div style={{ fontWeight: 700, color: theme.red, marginBottom: 6 }}>This action cannot be undone!</div>
            <div style={{ fontSize: 14 }}>All data for this student will be permanently erased — room, attendance, laundry, outing passes, food orders, fee records, and complaints.</div>
          </div>
          <div style={{ ...S.row, padding: "14px 16px", background: "#f8fafc", borderRadius: 12, marginBottom: 20 }}>
            <Avatar name={confirmStudent.name} size={44} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{confirmStudent.name}</div>
              <div style={{ fontSize: 13, color: theme.muted }}>Student ID: {confirmStudent.studentId}</div>
              <div style={{ fontSize: 13, color: theme.muted }}>Phone: {confirmStudent.phone}</div>
            </div>
          </div>
          <div style={{ fontSize: 13, color: theme.muted, marginBottom: 20 }}>ℹ️ This student must create a new account to use CampusStay again.</div>
          <div style={S.row}>
            <button style={{ ...S.btn("#95a5a6"), flex: 1, padding: 12, fontFamily: "'Poppins',sans-serif" }} onClick={() => { SFX.cancelBtn(); setConfirmId(null); }}>Cancel</button>
            <button style={{ ...S.btn(theme.red), flex: 1, padding: 12, fontFamily: "'Poppins',sans-serif" }} onClick={() => { SFX.confirmDelete(); deleteStudent(confirmId); }}>🗑️ Yes, Remove Permanently</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── HOSTEL GALLERY ───────────────────────────────────────────────────────────
function HostelPage({ user }) {
  const [photos, setPhotos] = useState(() => getLS("cs_hostel_photos", []));
  const [lightbox, setLightbox] = useState(null);
  const [category, setCategory] = useState("All");
  const fileInputRef = useState(null);
  const [uploading, setUploading] = useState(false);

  const categories = ["All", "Rooms", "Mess", "Common Area", "Grounds", "Facilities", "Events", "Other"];

  function savePhotos(p) { setPhotos(p); setLS("cs_hostel_photos", p); }

  function handleFiles(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    let loaded = 0;
    const newPhotos = [];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        newPhotos.push({
          id: Date.now() + Math.random(),
          src: ev.target.result,
          name: file.name,
          caption: "",
          category: "Other",
          uploadedBy: user.name,
          uploadedAt: new Date().toLocaleString(),
          size: (file.size / 1024).toFixed(1) + " KB",
        });
        loaded++;
        if (loaded === files.length) {
          const updated = [...newPhotos, ...photos];
          savePhotos(updated);
          setUploading(false);
          addHistory(user.id, `Uploaded ${files.length} photo(s) to Hostel Gallery`);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  }

  function updatePhoto(id, field, value) {
    const updated = photos.map(p => p.id === id ? { ...p, [field]: value } : p);
    savePhotos(updated);
  }

  function deletePhoto(id) {
    savePhotos(photos.filter(p => p.id !== id));
  }

  const catFilter = category === "All" ? photos : photos.filter(p => p.category === category);

  return (
    <div>
      <div style={S.heading}>🏨 Hostel Gallery</div>
      <div style={S.sub}>
        {user.role === "admin"
          ? "Upload and manage hostel photos — students can view these"
          : "Explore your hostel — photos uploaded by admin"}
      </div>

      {user.role === "admin" && (
        <div style={{ ...S.card, border: `2px dashed ${theme.accent}`, background: "#fffbf0" }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>📤 Upload Photos</div>
          <div style={{ fontSize: 13, color: theme.muted, marginBottom: 16 }}>
            Click the button below to open your file explorer and select one or multiple photos (JPG, PNG, GIF, WEBP supported)
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <input
              ref={el => { if (el) fileInputRef[1](el); }}
              type="file"
              accept="image/*"
              multiple
              style={{ display: "none" }}
              onChange={(e) => { SFX.camera(); handleFiles(e); }}
              id="hostel-upload-input"
            />
            <label
              htmlFor="hostel-upload-input"
              style={{
                ...S.btn(theme.accent),
                display: "inline-flex", alignItems: "center", gap: 8,
                cursor: "pointer", padding: "12px 24px", fontSize: 15,
                borderRadius: 10, userSelect: "none",
                boxShadow: "0 4px 14px rgba(245,166,35,0.35)",
              }}>
              {uploading ? "⏳ Uploading..." : "📁 Choose Photos from Device"}
            </label>
            <div style={{ fontSize: 13, color: theme.muted }}>
              {photos.length} photo{photos.length !== 1 ? "s" : ""} in gallery
            </div>
          </div>
          {uploading && (
            <div style={{ marginTop: 12, padding: "10px 14px", background: "#fff8e1", borderRadius: 8, fontSize: 13, color: theme.accent, fontWeight: 600 }}>
              ⏳ Reading images from your device, please wait...
            </div>
          )}
        </div>
      )}

      {photos.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
          {categories.map(cat => {
            const count = cat === "All" ? photos.length : photos.filter(p => p.category === cat).length;
            if (cat !== "All" && count === 0) return null;
            return (
              <button key={cat} onClick={() => { SFX.galleryNav(); setCategory(cat); }}
                style={{ padding: "7px 16px", borderRadius: 20, border: `2px solid ${category === cat ? theme.primary : "#dde3ea"}`, background: category === cat ? theme.primary : "#fff", color: category === cat ? "#fff" : theme.text, fontWeight: 600, cursor: "pointer", fontSize: 13, fontFamily: "'Poppins',sans-serif" }}>
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {photos.length === 0 && (
        <div style={{ ...S.card, textAlign: "center", padding: 60 }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>🏨</div>
          <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>No Photos Yet</div>
          <div style={{ color: theme.muted, fontSize: 14 }}>
            {user.role === "admin"
              ? "Upload photos using the button above to showcase the hostel to students."
              : "The admin hasn't uploaded any hostel photos yet. Check back soon!"}
          </div>
        </div>
      )}

      {catFilter.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
          {catFilter.map((photo) => (
            <div key={photo.id} style={{ borderRadius: 14, overflow: "hidden", boxShadow: "0 4px 16px rgba(0,0,0,0.10)", background: "#fff", transition: "transform 0.2s, box-shadow 0.2s", cursor: "pointer" }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.boxShadow = "0 10px 28px rgba(0,0,0,0.16)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.10)"; }}>

              <div style={{ position: "relative", height: 180, overflow: "hidden", background: "#f0f4f8" }}
                onClick={() => { SFX.gallery(); setLightbox(photos.indexOf(photo)); }}>
                <img src={photo.src} alt={photo.caption || photo.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                <div style={{ position: "absolute", top: 8, right: 8 }}>
                  <span style={{ ...S.badge(theme.primary), background: "rgba(26,60,94,0.85)", color: "#fff", fontSize: 10 }}>{photo.category}</span>
                </div>
              </div>

              <div style={{ padding: "12px 14px" }}>
                {user.role === "admin" ? (
                  <>
                    <input
                      style={{ ...S.input, fontSize: 12, padding: "6px 10px", marginBottom: 6 }}
                      placeholder="Add a caption..."
                      value={photo.caption}
                      onChange={e => updatePhoto(photo.id, "caption", e.target.value)}
                    />
                    <select
                      style={{ ...S.input, fontSize: 12, padding: "6px 10px", marginBottom: 6 }}
                      value={photo.category}
                      onChange={e => updatePhoto(photo.id, "category", e.target.value)}>
                      {categories.filter(c => c !== "All").map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 10, color: theme.muted }}>{photo.size} • {photo.uploadedAt}</span>
                      <button style={{ ...S.btn(theme.red), padding: "4px 10px", fontSize: 12 }} onClick={() => { SFX.galleryDelete(); deletePhoto(photo.id); }}>🗑️</button>
                    </div>
                  </>
                ) : (
                  <>
                    {photo.caption && <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{photo.caption}</div>}
                    <div style={{ fontSize: 11, color: theme.muted }}>📅 {photo.uploadedAt}</div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {catFilter.length === 0 && photos.length > 0 && (
        <div style={{ ...S.card, textAlign: "center", color: theme.muted, padding: 32 }}>No photos in this category yet.</div>
      )}

      {lightbox !== null && photos[lightbox] && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}
          onClick={() => { SFX.galleryClose(); setLightbox(null); }}>
          <div style={{ position: "relative", maxWidth: "90vw", maxHeight: "80vh" }} onClick={e => e.stopPropagation()}>
            <img src={photos[lightbox].src} alt={photos[lightbox].caption}
              style={{ maxWidth: "90vw", maxHeight: "78vh", objectFit: "contain", borderRadius: 12, boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }} />
            {lightbox > 0 && (
              <button onClick={() => { SFX.galleryNav(); setLightbox(lightbox - 1); }}
                style={{ position: "absolute", left: -60, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 28, width: 48, height: 48, borderRadius: "50%", cursor: "pointer" }}>‹</button>
            )}
            {lightbox < photos.length - 1 && (
              <button onClick={() => { SFX.galleryNav(); setLightbox(lightbox + 1); }}
                style={{ position: "absolute", right: -60, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 28, width: 48, height: 48, borderRadius: "50%", cursor: "pointer" }}>›</button>
            )}
            <button onClick={() => { SFX.galleryClose(); setLightbox(null); }}
              style={{ position: "absolute", top: -20, right: -20, background: theme.red, border: "none", color: "#fff", fontSize: 18, width: 38, height: 38, borderRadius: "50%", cursor: "pointer", fontWeight: 700 }}>✕</button>
          </div>
          {(photos[lightbox].caption || photos[lightbox].category) && (
            <div style={{ marginTop: 16, textAlign: "center" }}>
              {photos[lightbox].caption && <div style={{ color: "#fff", fontSize: 16, fontWeight: 600 }}>{photos[lightbox].caption}</div>}
              <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, marginTop: 4 }}>{photos[lightbox].category} • Photo {lightbox + 1} of {photos.length}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(() => getLS("cs_current", null));
  const [page, setPage] = useState("dashboard");

  function handleLogin(u) { setLS("cs_current", u); setUser(u); setPage("dashboard"); }
  function handleLogout() { setLS("cs_current", null); setUser(null); }

  if (!user) return <LoginPage onLogin={handleLogin} />;

  const studentPages = {
    dashboard: <StudentDashboard user={user} />,
    room: <RoomPage user={user} />,
    attendance: <AttendancePage user={user} />,
    mess: <MessPage user={user} />,
    laundry: <LaundryPage user={user} />,
    outing: <OutingPage user={user} />,
    foodorder: <FoodOrderPage user={user} />,
    fees: <FeesPage user={user} />,
    complaints: <ComplaintsPage user={user} />,
    hostel: <HostelPage user={user} />,
  };

  const adminPages = {
    dashboard: <AdminDashboard />,
    room: <RoomPage user={user} />,
    attendance: <AttendancePage user={user} />,
    mess: <MessPage user={user} />,
    laundry: <LaundryPage user={user} />,
    outing: <OutingPage user={user} />,
    foodorder: <FoodOrderPage user={user} />,
    fees: <FeesPage user={user} />,
    complaints: <ComplaintsPage user={user} />,
    students: <StudentManagementPage />,
    hostel: <HostelPage user={user} />,
  };

  const pages = user.role === "admin" ? adminPages : studentPages;

  return (
    <div style={S.app}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap" rel="stylesheet" />
      <Sidebar user={user} page={page} setPage={setPage} onLogout={handleLogout} />
      <div style={S.main}>
        <ProfileHeader user={user} />
        <div style={{ padding: "24px 28px" }}>
          {pages[page] || pages.dashboard}
        </div>
      </div>
    </div>
  );
}



