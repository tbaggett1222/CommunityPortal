import React, { useState, useEffect, useRef } from "react";
import { buildCovenantReport } from "./covenant-report.mjs";

// ── PALETTE & CONSTANTS ──────────────────────────────────────────────────────
const C = {
  forest: "#1C3A2E",
  forestLight: "#2A5240",
  stone: "#C4A882",
  stoneDark: "#A08060",
  parchment: "#F7F4EF",
  parchmentDark: "#EDE9E0",
  ink: "#1A1A1A",
  muted: "#6B7280",
  danger: "#8B1A1A",
  dangerLight: "#FEE2E2",
  success: "#14532D",
  successLight: "#DCFCE7",
  amber: "#78350F",
  amberLight: "#FEF3C7",
  border: "#D4CFC6",
  white: "#FFFFFF",
};

// ── SEED DATA ────────────────────────────────────────────────────────────────
const SEED_COMMENTS = [];
const COMMENTS_DATA_VERSION = 2;


const DEFAULT_TOTAL_LOTS = 200;
const MAX_TOTAL_LOTS = 500;
const MIN_TOTAL_LOTS = 1;

const MOBILE_BREAKPOINT_PX = 920;
const MIN_LOGIN_SECRET_LENGTH = 8;
const TWO_FACTOR_CODE_DIGITS = 6;
const TWO_FACTOR_STEP_SECONDS = 30;
const TWO_FACTOR_WINDOW_STEPS = 2;
const DEFAULT_BACKUP_HEALTH_MAX_AGE_DAYS = 7;
const MIN_BACKUP_HEALTH_MAX_AGE_DAYS = 1;
const MAX_BACKUP_HEALTH_MAX_AGE_DAYS = 60;
const LAST_BACKUP_EXPORT_KEY = "cp_last_backup_export_at";
const BACKUP_HEALTH_THRESHOLD_KEY = "cp_backup_health_threshold_days";
const DB_API_BASE_URL_KEY = "cp_db_api_base_url";
const LAST_DB_SYNC_AT_KEY = "cp_last_db_sync_at";
const LAST_SHARED_REFRESH_CURSOR_KEY = "cp_last_shared_refresh_cursor";
const SHARED_REFRESH_INTERVAL_MS = 12 * 60 * 1000;
const PRIMARY_VOTER_TRANSFER_AUDIT_KEY = "cp_primary_voter_transfer_audit";
const ADMIN_TWO_FACTOR_REGISTRY_KEY = "cp_admin_two_factor_registry";
let BRANDING_SETTINGS_KEY = "cp_branding_settings";
let DEFAULT_BRANDING_SETTINGS = {
  platformName: "CommunityPortal",
  footerText: "",
  documentsLabel: "CC&R Documents",
  comparisonLabel: "Side-by-side compare",
  proposedLabel: "Covenant consolidation",
  risksLabel: "Covenant assessment & risks",
  commentsLabel: "Community comments",
  dashboardLabel: "Dashboard",
  portalTitle: "Community HOA",
  portalSubtitle: "Community Management",
  overviewTitle: "Overview",
  overviewDescription: "A configurable portal for HOA boards and homeowners to review CC&Rs, track sentiment, and coordinate transparent covenant updates.",
  homeHeroKicker: "Community Governance Working Group",
  homeHeroTitle: "One Community, One Covenant",
  homeHeroSummary: "A community-led effort to adopt a single, legally valid set of CC&Rs binding all {totalLots} lots — transparently, fairly, and permanently.",
  homePhaseTag: "\u2696 Phase 1 \u2014 Legal review in progress",
  homePhaseMeta: "Attorney engaged \xB7 Aug 2026",
  homeEngagementCardTitle: "Overall engagement",
  homeEngagementCardSummary: "Owners who have participated in the survey process",
  homeStrProgressCardTitle: "Short-Term Rental (STR) vote progress",
  homeStrProgressCardSummary: "Current Short-Term Rental (STR) policy preference within the one-community CC&R campaign",
  homeWhyCardTitle: "Why this matters — the urgent case for a unified CC&R",
  logoUrl: "",
  themeId: "forest"
};
let THEME_PRESETS = {
  forest: {
    id: "forest",
    label: "Evergreen (default)",
    colors: {
      forest: "#1C3A2E",
      forestLight: "#2A5240",
      stone: "#C4A882",
      stoneDark: "#A08060",
      parchment: "#F7F4EF",
      parchmentDark: "#EDE9E0",
      ink: "#1A1A1A",
      muted: "#6B7280",
      danger: "#8B1A1A",
      dangerLight: "#FEE2E2",
      success: "#14532D",
      successLight: "#DCFCE7",
      amber: "#78350F",
      amberLight: "#FEF3C7",
      border: "#D4CFC6",
      white: "#FFFFFF"
    }
  },
  coastal: {
    id: "coastal",
    label: "Coastal blue",
    colors: {
      forest: "#0F4C5C",
      forestLight: "#1D7085",
      stone: "#7DB6C7",
      stoneDark: "#5D96A8",
      parchment: "#F1F7FA",
      parchmentDark: "#E1ECF2",
      ink: "#0F172A",
      muted: "#475569",
      danger: "#9F1239",
      dangerLight: "#FFE4E6",
      success: "#14532D",
      successLight: "#DCFCE7",
      amber: "#92400E",
      amberLight: "#FFEDD5",
      border: "#C7D9E3",
      white: "#FFFFFF"
    }
  },
  slate: {
    id: "slate",
    label: "Modern slate",
    colors: {
      forest: "#1E293B",
      forestLight: "#334155",
      stone: "#94A3B8",
      stoneDark: "#64748B",
      parchment: "#F8FAFC",
      parchmentDark: "#E2E8F0",
      ink: "#0F172A",
      muted: "#475569",
      danger: "#991B1B",
      dangerLight: "#FEE2E2",
      success: "#166534",
      successLight: "#DCFCE7",
      amber: "#92400E",
      amberLight: "#FEF3C7",
      border: "#CBD5E1",
      white: "#FFFFFF"
    }
  },
  sunrise: {
    id: "sunrise",
    label: "Warm sunrise",
    colors: {
      forest: "#7C2D12",
      forestLight: "#9A3412",
      stone: "#FDBA74",
      stoneDark: "#FB923C",
      parchment: "#FFF7ED",
      parchmentDark: "#FFEDD5",
      ink: "#431407",
      muted: "#7C2D12",
      danger: "#9F1239",
      dangerLight: "#FFE4E6",
      success: "#166534",
      successLight: "#DCFCE7",
      amber: "#B45309",
      amberLight: "#FEF3C7",
      border: "#FED7AA",
      white: "#FFFFFF"
    }
  }
};
THEME_PRESETS["navy-teal"] = {id:"navy-teal",label:"Executive navy & teal",colors:{...THEME_PRESETS.forest.colors,forest:"#102638",forestLight:"#19485A",stone:"#48C9BA",stoneDark:"#158F85",parchment:"#F1F7F8",parchmentDark:"#E0EDF0",ink:"#102638",muted:"#435B68",border:"#CBDDE2"}};
THEME_PRESETS["navy-sky"] = {id:"navy-sky",label:"Modern navy & sky blue",colors:{...THEME_PRESETS.forest.colors,forest:"#102437",forestLight:"#204B70",stone:"#38BDF8",stoneDark:"#1682B5",parchment:"#F2F7FC",parchmentDark:"#E2EBF5",ink:"#102437",muted:"#435B70",border:"#CFDDEB"}};
THEME_PRESETS["indigo-gold"] = {id:"indigo-gold",label:"Indigo & warm gold",colors:{...THEME_PRESETS.forest.colors,forest:"#27244C",forestLight:"#45416B",stone:"#E2C17A",stoneDark:"#B79449",parchment:"#F8F6F1",parchmentDark:"#EDE8DE",ink:"#25233F",muted:"#535369",border:"#DBD5CA"}};
let normalizeThemePresetId = (value) => {
  const key = String(value || "").trim().toLowerCase();
  if (!key || !Object.prototype.hasOwnProperty.call(THEME_PRESETS, key)) return DEFAULT_BRANDING_SETTINGS.themeId;
  return key;
};
let sanitizePortalLogoUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw.length > 350000 || /[\\\\\u0000-\u0020\u007f]/.test(raw)) return "";
  if (/^https:\/\/\S+$/i.test(raw)) { try { const url = new URL(raw); return url.username || url.password ? "" : raw; } catch { return ""; } }
  if (/^\/(?!\/)\S+$/.test(raw)) return raw;
  if (/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+={0,2}$/i.test(raw)) return raw;
  return "";
};
let normalizeBrandingSettings = (value) => {
  const source = value && typeof value === "object" ? value : {};
  const textSetting = (field, max) => typeof source[field] === "string" ? source[field].trim().slice(0, max) || DEFAULT_BRANDING_SETTINGS[field] : DEFAULT_BRANDING_SETTINGS[field];
  const portalTitle = String(source.portalTitle || DEFAULT_BRANDING_SETTINGS.portalTitle).trim().slice(0, 80) || DEFAULT_BRANDING_SETTINGS.portalTitle;
  const portalSubtitle = String(source.portalSubtitle || DEFAULT_BRANDING_SETTINGS.portalSubtitle).trim().slice(0, 120) || DEFAULT_BRANDING_SETTINGS.portalSubtitle;
  const overviewTitle = String(source.overviewTitle || DEFAULT_BRANDING_SETTINGS.overviewTitle).trim().slice(0, 80) || DEFAULT_BRANDING_SETTINGS.overviewTitle;
  const overviewDescription = String(source.overviewDescription || DEFAULT_BRANDING_SETTINGS.overviewDescription).trim().slice(0, 500) || DEFAULT_BRANDING_SETTINGS.overviewDescription;
  const homeHeroKicker = String(source.homeHeroKicker || DEFAULT_BRANDING_SETTINGS.homeHeroKicker).trim().slice(0, 100) || DEFAULT_BRANDING_SETTINGS.homeHeroKicker;
  const homeHeroTitle = String(source.homeHeroTitle || DEFAULT_BRANDING_SETTINGS.homeHeroTitle).trim().slice(0, 100) || DEFAULT_BRANDING_SETTINGS.homeHeroTitle;
  const homeHeroSummary = String(source.homeHeroSummary || DEFAULT_BRANDING_SETTINGS.homeHeroSummary).trim().slice(0, 500) || DEFAULT_BRANDING_SETTINGS.homeHeroSummary;
  const homePhaseTag = String(source.homePhaseTag || DEFAULT_BRANDING_SETTINGS.homePhaseTag).trim().slice(0, 140) || DEFAULT_BRANDING_SETTINGS.homePhaseTag;
  const homePhaseMeta = String(source.homePhaseMeta || DEFAULT_BRANDING_SETTINGS.homePhaseMeta).trim().slice(0, 120) || DEFAULT_BRANDING_SETTINGS.homePhaseMeta;
  const homeEngagementCardTitle = String(source.homeEngagementCardTitle || DEFAULT_BRANDING_SETTINGS.homeEngagementCardTitle).trim().slice(0, 120) || DEFAULT_BRANDING_SETTINGS.homeEngagementCardTitle;
  const homeEngagementCardSummary = String(source.homeEngagementCardSummary || DEFAULT_BRANDING_SETTINGS.homeEngagementCardSummary).trim().slice(0, 280) || DEFAULT_BRANDING_SETTINGS.homeEngagementCardSummary;
  const homeStrProgressCardTitle = String(source.homeStrProgressCardTitle || DEFAULT_BRANDING_SETTINGS.homeStrProgressCardTitle).trim().slice(0, 140) || DEFAULT_BRANDING_SETTINGS.homeStrProgressCardTitle;
  const homeStrProgressCardSummary = String(source.homeStrProgressCardSummary || DEFAULT_BRANDING_SETTINGS.homeStrProgressCardSummary).trim().slice(0, 320) || DEFAULT_BRANDING_SETTINGS.homeStrProgressCardSummary;
  const homeWhyCardTitle = String(source.homeWhyCardTitle || DEFAULT_BRANDING_SETTINGS.homeWhyCardTitle).trim().slice(0, 140) || DEFAULT_BRANDING_SETTINGS.homeWhyCardTitle;
  return {
    platformName: textSetting("platformName", 80),
    footerText: typeof source.footerText === "string" ? source.footerText.trim().slice(0, 180) : "",
    documentsLabel: textSetting("documentsLabel", 60),
    comparisonLabel: textSetting("comparisonLabel", 60),
    proposedLabel: textSetting("proposedLabel", 60),
    risksLabel: textSetting("risksLabel", 60),
    commentsLabel: textSetting("commentsLabel", 60),
    dashboardLabel: textSetting("dashboardLabel", 60),
    portalTitle,
    portalSubtitle,
    overviewTitle,
    overviewDescription,
    homeHeroKicker,
    homeHeroTitle,
    homeHeroSummary,
    homePhaseTag,
    homePhaseMeta,
    homeEngagementCardTitle,
    homeEngagementCardSummary,
    homeStrProgressCardTitle,
    homeStrProgressCardSummary,
    homeWhyCardTitle,
    logoUrl: sanitizePortalLogoUrl(source.logoUrl),
    themeId: normalizeThemePresetId(source.themeId)
  };
};
let canEditBranding = (user, grades, entries) => !!user?.isAdmin && isAdminUserAllowed(user.name, entries) && (grades?.[normalizeNameKey(user.name)]?.grade ?? DEFAULT_ADMIN_GRADE) === "full_admin";
let resolveHomeHeroSummary = (template, totalLots) => {
  const raw = String(template || "").trim();
  const fallback = DEFAULT_BRANDING_SETTINGS.homeHeroSummary;
  return (raw || fallback).replace(/\{totalLots\}/gi, String(totalLots));
};
let refreshSharedStyles = () => {
};
let applyPortalTheme = (themeId) => {
  const presetId = normalizeThemePresetId(themeId);
  const palette = THEME_PRESETS[presetId]?.colors || THEME_PRESETS[DEFAULT_BRANDING_SETTINGS.themeId].colors;
  Object.keys(C).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(palette, key)) {
      C[key] = palette[key];
    }
  });
  refreshSharedStyles();
};
const DEFAULT_DB_API_BASE_URL = "";
const PORTAL_BUILD_VERSION = "2026.12.29.3";
const MAX_INLINE_ATTACHMENT_BYTES = 1024 * 1024 * 1.5;
const MAX_UPLOAD_BYTES = 1024 * 1024 * 12;
const STR_CONCERN_OPTIONS = [
  "Traffic & parking pressure",
  "Parties, loud noise, and disturbances",
  "Drug activity / security concerns",
  "Wildlife safety (future CC&R topic)",
  "Property value and neighborhood character",
  "Legal clarity and enforceability",
];
const ACC_CONCERN_OPTIONS = [
  "Minimum home size and design consistency",
  "Exterior materials, colors, and aesthetics",
  "Setbacks, grading, and site planning",
  "Construction timelines and compliance",
  "ACC review transparency and appeals",
];
const GENERAL_CONCERN_OPTIONS = [
  "Legal clarity and enforceability",
  "Fairness across all lots",
  "Governance and decision transparency",
  "Assessment and budget impact",
  "Question or other",
];
const COMMENT_TOPIC_OPTIONS = [
  { value: "str", label: "Short-term rentals" },
  { value: "acc", label: "ACC Building Guidelines" },
  { value: "general", label: "General covenants" },
  { value: "process", label: "Process & voting" },
];
const COMMENT_STANCE_OPTIONS_BY_TOPIC = {
  str: [
    { value: "restrict", label: "I support restricting STRs" },
    { value: "permit", label: "I support permitting STRs" },
    { value: "neutral", label: "Neutral / I have a question" },
  ],
  acc: [
    { value: "restrict", label: "I support stricter ACC standards" },
    { value: "permit", label: "I support more flexible ACC standards" },
    { value: "neutral", label: "Neutral / I have a question" },
  ],
  general: [
    { value: "restrict", label: "I support this covenant direction" },
    { value: "permit", label: "I want changes to this direction" },
    { value: "neutral", label: "Neutral / I have a question" },
  ],
  process: [
    { value: "restrict", label: "I support the current process" },
    { value: "permit", label: "I want process changes" },
    { value: "neutral", label: "Neutral / I have a question" },
  ],
};
const commentStanceOptionsForTopic = (topic) =>
  COMMENT_STANCE_OPTIONS_BY_TOPIC[topic] || COMMENT_STANCE_OPTIONS_BY_TOPIC.general;
const commentConcernOptionsForTopic = (topic) =>
  topic === "str"
    ? STR_CONCERN_OPTIONS
    : topic === "acc"
      ? ACC_CONCERN_OPTIONS
      : GENERAL_CONCERN_OPTIONS;
const DOC_STATUS_OPTIONS = [
  { value: "original", label: "Original" },
  { value: "active2014", label: "Active — Phase II lots" },
  { value: "disputed", label: "Disputed — consent form only" },
  { value: "uploaded", label: "Uploaded for review" },
];
const ADMIN_ALLOWED_USERS = [
  "HOA Admin",
];
const ADMIN_ALLOWED_ALIASES = [
  // Common bootstrap alias so first-time setup can use a simple admin name.
  "Admin",
];
const ADMIN_ACCESS_ENTRIES = [...ADMIN_ALLOWED_USERS, ...ADMIN_ALLOWED_ALIASES];
const ADMIN_GRADE_OPTIONS = [
  { value: "full_admin", label: "Full admin" },
  { value: "operations_admin", label: "Operations admin" },
  { value: "read_only_admin", label: "Read-only admin" },
];
const DEFAULT_ADMIN_GRADE = "full_admin";
const BACKUP_RESTORE_SCOPE_OPTIONS = [
  { key: "lotSettings", label: "Lot count settings" },
  { key: "votes", label: "Voting ledger + per-lot vote keys" },
  { key: "comments", label: "Community comments" },
  { key: "ownerActivity", label: "Owner activity records" },
  { key: "outreach", label: "Outreach contact state" },
  { key: "eligibility", label: "Vote eligibility flags" },
  { key: "primaryVoters", label: "Primary voter assignments" },
  { key: "adminAccess", label: "Admin access roster + grades" },
  { key: "userDirectory", label: "User access directory" },
  { key: "covenantDocs", label: "Covenant document metadata" },
  { key: "covenantFiles", label: "Stored covenant file blobs" },
  { key: "sessionUser", label: "Current signed-in session" },
];
const SHARED_REFRESH_SCOPE_KEYS = [
  "lotSettings",
  "votes",
  "comments",
  "ownerActivity",
  "outreach",
  "eligibility",
  "primaryVoters",
  "adminAccess",
  "userDirectory",
  "covenantDocs",
];
// Minimum spacing between opportunistic (focus / tab-visible) shared refreshes.
// The periodic interval and forced full refreshes ignore this guard; it only
// suppresses redundant delta calls when a user rapidly re-focuses the tab,
// which keeps Render request/bandwidth usage down.
const SHARED_REFRESH_MIN_GAP_MS = 60 * 1000;

const defaultBackupRestoreScopes = () =>
  BACKUP_RESTORE_SCOPE_OPTIONS.reduce((acc, scope) => {
    acc[scope.key] = true;
    return acc;
  }, {});

// ── STORAGE HELPERS ──────────────────────────────────────────────────────────
// Vote/session namespace: the retired unscoped keys can belong to another
// GitHub Pages portal on the same origin. Never read or delete those votes.
const RESET_STORAGE_PREFIX = "communityportal:votes-v1:";
const isResetStorageKey = (key) => key.startsWith("vote_") || [
  "cp_votes", "cp_vote_ledger", "cp_user", "cp_owner_activity",
  "cp_db_api_base_url", "cp_last_db_sync_at", "cp_last_shared_refresh_cursor",
].includes(key);
const physicalStorageKey = (key) => isResetStorageKey(key) ? RESET_STORAGE_PREFIX + key : key;
const store = {
  raw: (key) => {
    try {
      const value = localStorage.getItem(physicalStorageKey(key));
      if (value !== null || key !== "cp_owner_activity") return value;
      const old = JSON.parse(localStorage.getItem(key));
      if (!old || typeof old !== "object" || Array.isArray(old)) return null;
      return JSON.stringify(Object.fromEntries(Object.entries(old).map(([lot, entry]) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [lot, entry];
        const { voteChoice, votedAt, ...remaining } = entry;
        return [lot, remaining];
      })));
    } catch { return null; }
  },
  get: (key) => { try { return JSON.parse(store.raw(key)); } catch { return null; } },
  setRaw: (key, value) => { try { localStorage.setItem(physicalStorageKey(key), value); } catch {} },
  set: (key, value) => { try { store.setRaw(key, JSON.stringify(value)); } catch {} },
  del: (key) => { try { localStorage.removeItem(physicalStorageKey(key)); } catch {} },
  keys: () => {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith(RESET_STORAGE_PREFIX)) {
          const logical = key.slice(RESET_STORAGE_PREFIX.length);
          if (isResetStorageKey(logical)) keys.push(logical);
        } else if (!isResetStorageKey(key)) keys.push(key);
      }
      return keys;
    } catch { return []; }
  },
};

const todayLabel = () =>
  new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });


const normalizeLotToken = (value) =>
  String(value || "")
    .replace(/^lot\s*/i, "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();

const normalizeLotLabel = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;
  if (raw.toLowerCase() === "admin") return "ADMIN";
  const token = normalizeLotToken(raw);
  if (!token) return null;
  return `Lot ${token}`;
};

const normalizeLoginSecret = (value) => String(value || "").trim();

const hashString = (value) => {
  let hash = 5381;
  const input = String(value || "");
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return `h${(hash >>> 0).toString(16).padStart(8, "0")}`;
};

const buildPrimaryCredentialHash = (lotLabel, secret) =>
  hashString(`${normalizeLotLabel(lotLabel) || String(lotLabel || "")}|${normalizeLoginSecret(secret)}`);

const buildLotLabels = (totalLots) => {
  const lotCount = Math.max(MIN_TOTAL_LOTS, Number(totalLots) || DEFAULT_TOTAL_LOTS);
  const labels = Array.from({ length: lotCount }, (_, idx) => {
    const lotNumber = String(idx + 1);
    return `Lot ${lotNumber}`;
  });

  labels.sort((a, b) => {
    const left = normalizeLotToken(a);
    const right = normalizeLotToken(b);
    const leftMatch = left.match(/^(\d+)([A-Z]*)$/);
    const rightMatch = right.match(/^(\d+)([A-Z]*)$/);
    const leftNumber = leftMatch ? Number(leftMatch[1]) : Number.POSITIVE_INFINITY;
    const rightNumber = rightMatch ? Number(rightMatch[1]) : Number.POSITIVE_INFINITY;
    if (leftNumber !== rightNumber) return leftNumber - rightNumber;
    const leftSuffix = leftMatch?.[2] || "";
    const rightSuffix = rightMatch?.[2] || "";
    if (!leftSuffix && rightSuffix) return -1;
    if (leftSuffix && !rightSuffix) return 1;
    return leftSuffix.localeCompare(rightSuffix);
  });

  const deduped = [];
  const seen = new Set();
  labels.forEach((label) => {
    if (seen.has(label)) return;
    seen.add(label);
    deduped.push(label);
  });
  return deduped;
};

const votesNeededForLots = (totalLots) =>
  Math.ceil((Math.max(MIN_TOTAL_LOTS, Number(totalLots) || DEFAULT_TOTAL_LOTS) * 2) / 3);

const sanitizeDbApiBaseUrl = (inputValue, { allowEmpty = true } = {}) => {
  const raw = String(inputValue || "").trim();
  if (!raw) {
    if (allowEmpty) return { value: "" };
    return { error: "Enter a Database API URL like http://localhost:8787." };
  }

  if (/^postgres(ql)?:\/\//i.test(raw)) {
    return {
      error:
        "This field expects the API URL (for example http://localhost:8787), not DATABASE_URL.",
    };
  }

  if (/\bnpm\s+run\b/i.test(raw) || /\bexport\b/i.test(raw) || /\s/.test(raw)) {
    const urlMatch = raw.match(/https?:\/\/[^\s"'`]+/i);
    if (urlMatch) return sanitizeDbApiBaseUrl(urlMatch[0], { allowEmpty });
    return {
      error:
        "Paste only the API URL, not a terminal command. Example: http://localhost:8787",
    };
  }

  if (!/^https?:\/\//i.test(raw)) {
    return { error: "Database API URL must start with http:// or https://." };
  }

  let value = raw.replace(/\/+$/, "");
  if (value.endsWith("/api")) {
    value = value.slice(0, -4);
  }
  return { value };
};

const formatIsoDateTime = (isoValue) => {
  if (!isoValue) return "";
  const parsed = new Date(String(isoValue));
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString();
};

const normalizePrimaryVoterTransferAuditEntries = (entries) => {
  const list = Array.isArray(entries) ? entries : [];
  return list
    .map((entry, idx) => {
      const lot = normalizeLotLabel(entry?.lot);
      const toName = String(entry?.toName || "").trim();
      const fromName = String(entry?.fromName || "").trim();
      const note = String(entry?.note || "").trim();
      const byName = String(entry?.byName || "").trim();
      const tsIsoRaw = String(entry?.tsIso || "").trim();
      const tsIso = tsIsoRaw && !Number.isNaN(Date.parse(tsIsoRaw)) ? new Date(tsIsoRaw).toISOString() : null;
      if (!lot || lot === "ADMIN" || !toName || !note || !byName || !tsIso) return null;
      return {
        id: String(entry?.id || `pvt_${lot.replace(/\s+/g, "_")}_${idx}`).trim(),
        lot,
        fromName,
        toName,
        note,
        byName,
        tsIso,
        tsLabel: String(entry?.tsLabel || formatIsoDateTime(tsIso)).trim() || formatIsoDateTime(tsIso),
      };
    })
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.tsIso) - Date.parse(a.tsIso));
};

const mergePrimaryVoterTransferAuditEntries = (currentEntries, incomingEntries) => {
  const merged = [...normalizePrimaryVoterTransferAuditEntries(currentEntries)];
  const seenIds = new Set(merged.map((entry) => entry.id));
  normalizePrimaryVoterTransferAuditEntries(incomingEntries).forEach((entry) => {
    if (seenIds.has(entry.id)) return;
    seenIds.add(entry.id);
    merged.push(entry);
  });
  return merged.sort((a, b) => Date.parse(b.tsIso) - Date.parse(a.tsIso));
};

const computeVoteTotalsFromLedger = (ledger = {}, lotLabels = buildLotLabels(DEFAULT_TOTAL_LOTS)) => {
  let eliminate = 0;
  let permit = 0;
  let undecided = 0;
  lotLabels.forEach((lot) => {
    const choice = ledger?.[lot];
    if (choice === "eliminate") eliminate += 1;
    if (choice === "permit") permit += 1;
    if (choice === "undecided") undecided += 1;
  });
  return {
    eliminate,
    permit,
    undecided,
  };
};

const formatMegabytes = (bytes) => `${(Number(bytes || 0) / (1024 * 1024)).toFixed(1)}MB`;

const parseLotsInput = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return [];
  if (raw.toLowerCase() === "admin") return ["ADMIN"];
  const normalizedDelimiters = raw.replace(/\band\b/gi, ",");
  const tokens = normalizedDelimiters.split(/[,;/]+/).map((token) => normalizeLotLabel(token)).filter(Boolean);
  return [...new Set(tokens)];
};

const normalizeUserLots = (user) => {
  if (!user) return [];
  if (user.isAdmin) return ["ADMIN"];
  if (Array.isArray(user.lots) && user.lots.length > 0) {
    return [...new Set(user.lots.map((lot) => normalizeLotLabel(lot)).filter(Boolean))];
  }
  return parseLotsInput(user.lot);
};

const getUserLotDisplay = (user) => {
  const lots = normalizeUserLots(user);
  if (lots.length <= 1) return lots[0] || user?.lot || "";
  return lots.join(", ");
};

const normalizeCommentLots = (comment) => {
  const rawLots = Array.isArray(comment?.lots) && comment.lots.length > 0 ? comment.lots : [comment?.lot];
  return rawLots
    .map((lot) => normalizeLotLabel(lot))
    .filter((lot) => !!lot && lot !== "ADMIN");
};

const isPlainObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

const normalizeLotKeyedObjectState = (value) => {
  const source = isPlainObject(value) ? value : {};
  const next = {};
  let changed = false;
  Object.entries(source).forEach(([rawLot, rawEntry]) => {
    const normalizedLot = normalizeLotLabel(rawLot);
    const targetLot = normalizedLot && normalizedLot !== "ADMIN" ? normalizedLot : rawLot;
    if (targetLot !== rawLot) changed = true;
    if (!Object.prototype.hasOwnProperty.call(next, targetLot)) {
      next[targetLot] = rawEntry;
      return;
    }
    const existing = next[targetLot];
    if (isPlainObject(existing) && isPlainObject(rawEntry)) {
      next[targetLot] = { ...existing, ...rawEntry };
      changed = true;
      return;
    }
    if ((existing === undefined || existing === null || existing === "") && rawEntry !== undefined) {
      next[targetLot] = rawEntry;
      changed = true;
      return;
    }
    if (existing !== rawEntry) changed = true;
  });
  return { value: next, changed };
};

const normalizeVoteLedgerState = (value) => {
  const source = isPlainObject(value) ? value : {};
  const next = {};
  let changed = false;
  Object.entries(source).forEach(([rawLot, rawChoice]) => {
    const normalizedLot = normalizeLotLabel(rawLot);
    const targetLot = normalizedLot && normalizedLot !== "ADMIN" ? normalizedLot : rawLot;
    if (targetLot !== rawLot) changed = true;
    const normalizedChoice = String(rawChoice || "").trim().toLowerCase();
    if (!["eliminate", "permit", "undecided"].includes(normalizedChoice)) {
      changed = true;
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(next, targetLot)) {
      next[targetLot] = normalizedChoice;
      return;
    }
    if (next[targetLot] === normalizedChoice) return;
    changed = true;
    if (next[targetLot] === "undecided" && normalizedChoice !== "undecided") {
      next[targetLot] = normalizedChoice;
    }
  });
  return { value: next, changed };
};

const normalizeCommentCollectionLots = (value) => {
  const source = Array.isArray(value) ? value : [];
  let changed = !Array.isArray(value);
  const next = source.map((comment) => {
    if (!comment || typeof comment !== "object") return comment;
    const normalizedLots = [...new Set(normalizeCommentLots(comment))];
    const previousLots = Array.isArray(comment.lots) ? comment.lots : [];
    const previousLot = String(comment.lot || "").trim();
    const nextLot = normalizedLots[0] || normalizeLotLabel(comment.lot) || previousLot;
    const lotsChanged =
      previousLots.length !== normalizedLots.length
      || previousLots.some((lot, idx) => lot !== normalizedLots[idx]);
    if (!lotsChanged && previousLot === nextLot) return comment;
    changed = true;
    return {
      ...comment,
      lot: nextLot,
      lots: normalizedLots.length > 0 ? normalizedLots : previousLots,
    };
  });
  return { value: next, changed };
};

const normalizeUserProfileLots = (profile) => {
  if (!profile || typeof profile !== "object") return { value: profile, changed: false };
  const normalizedLots = normalizeUserLots(profile);
  const previousLots = Array.isArray(profile.lots) ? profile.lots : [];
  const lotsChanged =
    previousLots.length !== normalizedLots.length
    || previousLots.some((lot, idx) => lot !== normalizedLots[idx]);
  const nextLotValue = profile.isAdmin
    ? "ADMIN"
    : normalizedLots.length === 0
      ? String(profile.lot || "").trim()
      : normalizedLots.length === 1
        ? normalizedLots[0]
        : normalizedLots.join(", ");
  const lotChanged = String(profile.lot || "").trim() !== nextLotValue;
  if (!lotsChanged && !lotChanged) return { value: profile, changed: false };
  return {
    value: {
      ...profile,
      lots: normalizedLots,
      lot: nextLotValue,
    },
    changed: true,
  };
};

const normalizeUserDirectoryLotsState = (value) => {
  const source = isPlainObject(value) ? value : {};
  const next = {};
  let changed = false;
  Object.entries(source).forEach(([key, record]) => {
    if (!record || typeof record !== "object") {
      next[key] = record;
      return;
    }
    const normalized = normalizeUserProfileLots(record);
    next[key] = normalized.value;
    if (normalized.changed) changed = true;
  });
  const deduped = dedupeUserDirectory(next);
  if (Object.keys(deduped).length !== Object.keys(next).length) changed = true;
  return { value: deduped, changed };
};

// Collapses duplicate directory records for the same person into one entry.
// Each sign-in historically minted a fresh timestamped userId, so one person
// could accumulate many rows; this merges them by identity (name + admin flag),
// keeping the most recent "last seen", unioning lots, and using a stable
// (lowest) userId so repeated logins update a single record instead of piling up.
const dedupeUserDirectory = (directory) => {
  const source = isPlainObject(directory) ? directory : {};
  const parseSeen = (label) => {
    const t = Date.parse(String(label || ""));
    return Number.isNaN(t) ? 0 : t;
  };
  const groups = new Map();
  Object.entries(source).forEach(([key, entry]) => {
    if (!entry || typeof entry !== "object") return;
    const nameKey = normalizeNameKey(entry.nameKey || entry.name || "");
    const identity = nameKey ? `${entry.isAdmin ? "admin" : "resident"}:${nameKey}` : `raw:${key}`;
    if (!groups.has(identity)) groups.set(identity, []);
    groups.get(identity).push({ key, entry });
  });
  const out = {};
  groups.forEach((items) => {
    if (items.length === 1) {
      const { key, entry } = items[0];
      out[String(entry.userId || key)] = entry;
      return;
    }
    const newest = [...items].sort((a, b) => parseSeen(b.entry.lastSeen) - parseSeen(a.entry.lastSeen))[0].entry;
    const canonicalUserId = items.map((it) => String(it.entry.userId || it.key)).sort()[0];
    const lots = Array.from(
      new Set(items.flatMap((it) => (Array.isArray(it.entry.lots) ? it.entry.lots : [])).filter(Boolean))
    );
    out[canonicalUserId] = {
      ...newest,
      userId: canonicalUserId,
      nameKey: normalizeNameKey(newest.nameKey || newest.name || ""),
      isAdmin: items.some((it) => !!it.entry.isAdmin),
      lots,
      lastSeen: newest.lastSeen,
    };
  });
  return out;
};

const migrateLegacyVoteStorageLots = () => {
  if (typeof localStorage === "undefined") return false;
  const moves = [];
  for (const key of store.keys()) {
    if (!key || !key.startsWith("vote_")) continue;
    const lotLabel = key.slice(5);
    const normalizedLot = normalizeLotLabel(lotLabel);
    if (!normalizedLot || normalizedLot === "ADMIN" || normalizedLot === lotLabel) continue;
    const rawValue = store.raw(key);
    if (rawValue === null) continue;
    moves.push({ fromKey: key, toKey: `vote_${normalizedLot}`, rawValue });
  }
  if (moves.length === 0) return false;
  moves.forEach(({ toKey, rawValue }) => {
    if (store.raw(toKey) === null) store.setRaw(toKey, rawValue);
  });
  moves.forEach(({ fromKey }) => {
    store.del(fromKey);
  });
  return true;
};

const userCanManageComment = (user, comment) => {
  if (!user || !comment) return false;
  if (user.isAdmin) return true;
  const userLots = normalizeUserLots(user).filter((lot) => lot !== "ADMIN");
  const commentLots = normalizeCommentLots(comment);
  const lotMatch = commentLots.some((lot) => userLots.includes(lot));
  const sameUserId = !!(comment.userId && user.userId && comment.userId === user.userId);
  const sameNameAndLot = normalizeNameKey(comment.name) === normalizeNameKey(user.name) && lotMatch;
  return sameUserId || sameNameAndLot;
};

const choiceLabel = (choice) =>
  choice === "eliminate"
    ? "Eliminate STRs"
    : choice === "permit"
      ? "Permit with regulation"
      : choice === "undecided"
        ? "Undecided"
        : "Not voted";

const ACCESS_ROLES = {
  primary: "primary_voter",
  commentOnly: "comment_only",
};

const normalizeAccessRole = (role) =>
  role === ACCESS_ROLES.commentOnly ? ACCESS_ROLES.commentOnly : ACCESS_ROLES.primary;

const accessRoleLabel = (role) =>
  normalizeAccessRole(role) === ACCESS_ROLES.commentOnly
    ? "Comment-only household member"
    : "Primary voter";

const isPrimaryVoter = (user) =>
  !user?.isAdmin && normalizeAccessRole(user?.accessRole) === ACCESS_ROLES.primary;

const normalizeNameKey = (name) =>
  String(name || "").trim().toLowerCase().replace(/\s+/g, " ");

const normalizeTwoFactorCode = (value) =>
  String(value || "").replace(/\D+/g, "").slice(0, TWO_FACTOR_CODE_DIGITS);

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const sanitizeBase32Secret = (secret) =>
  String(secret || "").toUpperCase().replace(/[^A-Z2-7]/g, "");

const randomBytes = (length = 20) => {
  const size = Math.max(1, Number(length) || 20);
  const bytes = new Uint8Array(size);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let idx = 0; idx < size; idx += 1) {
    bytes[idx] = Math.floor(Math.random() * 256);
  }
  return bytes;
};

const base32Encode = (bytes) => {
  let output = "";
  let buffer = 0;
  let bitsLeft = 0;
  bytes.forEach((byte) => {
    buffer = (buffer << 8) | byte;
    bitsLeft += 8;
    while (bitsLeft >= 5) {
      output += BASE32_ALPHABET[(buffer >>> (bitsLeft - 5)) & 31];
      bitsLeft -= 5;
    }
  });
  if (bitsLeft > 0) {
    output += BASE32_ALPHABET[(buffer << (5 - bitsLeft)) & 31];
  }
  return output;
};

const base32Decode = (secret) => {
  const normalized = sanitizeBase32Secret(secret);
  if (!normalized) return new Uint8Array(0);
  let buffer = 0;
  let bitsLeft = 0;
  const output = [];
  for (let idx = 0; idx < normalized.length; idx += 1) {
    const value = BASE32_ALPHABET.indexOf(normalized[idx]);
    if (value === -1) continue;
    buffer = (buffer << 5) | value;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      output.push((buffer >>> (bitsLeft - 8)) & 255);
      bitsLeft -= 8;
    }
  }
  return new Uint8Array(output);
};

const generateTotpSecret = (byteLength = 20) => base32Encode(randomBytes(byteLength));

const createCounterBuffer = (counter) => {
  const safeCounter = Math.max(0, Number(counter) || 0);
  const high = Math.floor(safeCounter / 0x100000000);
  const low = safeCounter >>> 0;
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setUint32(0, high);
  view.setUint32(4, low);
  return buffer;
};

const computeTotpCode = async (secret, counter, digits = TWO_FACTOR_CODE_DIGITS) => {
  const normalizedSecret = sanitizeBase32Secret(secret);
  if (!normalizedSecret) return null;
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;
  const secretBytes = base32Decode(normalizedSecret);
  if (secretBytes.length === 0) return null;
  const key = await window.crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signatureBuffer = await window.crypto.subtle.sign("HMAC", key, createCounterBuffer(counter));
  const signature = new Uint8Array(signatureBuffer);
  const offset = signature[signature.length - 1] & 0x0f;
  const code =
    (((signature[offset] & 0x7f) << 24)
      | ((signature[offset + 1] & 0xff) << 16)
      | ((signature[offset + 2] & 0xff) << 8)
      | (signature[offset + 3] & 0xff))
      % (10 ** digits);
  return String(code).padStart(digits, "0");
};

const verifyTotpCode = async (secret, code, options = {}) => {
  const normalizedSecret = sanitizeBase32Secret(secret);
  const normalizedCode = normalizeTwoFactorCode(code);
  if (!normalizedSecret || normalizedCode.length !== TWO_FACTOR_CODE_DIGITS) return false;
  const windowSteps = Number.isInteger(options.windowSteps)
    ? Math.max(0, options.windowSteps)
    : TWO_FACTOR_WINDOW_STEPS;
  const atMs = Number(options.atMs) || Date.now();
  const currentCounter = Math.floor(atMs / 1000 / TWO_FACTOR_STEP_SECONDS);
  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidateCounter = currentCounter + delta;
    if (candidateCounter < 0) continue;
    const expectedCode = await computeTotpCode(normalizedSecret, candidateCounter, TWO_FACTOR_CODE_DIGITS);
    if (expectedCode && expectedCode === normalizedCode) {
      return true;
    }
  }
  return false;
};

const normalizeAdminTwoFactorRegistry = (registry) => {
  const raw = registry && typeof registry === "object" ? registry : {};
  const next = {};
  Object.entries(raw).forEach(([key, value]) => {
    const record = value && typeof value === "object" ? value : {};
    const name = String(record.name || "").trim();
    const normalizedNameKey = normalizeNameKey(name || key);
    const secret = sanitizeBase32Secret(record.secret);
    if (!normalizedNameKey || !secret) return;
    const enabled = record.enabled !== false;
    next[normalizedNameKey] = {
      name: name || key,
      secret,
      enabled,
      enrolledAt: String(record.enrolledAt || "").trim() || "",
      updatedAt: String(record.updatedAt || "").trim() || "",
    };
  });
  return next;
};

const adminTwoFactorStatus = (name, adminTwoFactorRegistry = {}) => {
  const key = normalizeNameKey(name);
  if (!key) return { enabled: false, record: null };
  const normalized = normalizeAdminTwoFactorRegistry(adminTwoFactorRegistry);
  const record = normalized[key] || null;
  return {
    enabled: !!(record?.enabled && sanitizeBase32Secret(record.secret)),
    record,
  };
};

const normalizeAdminGrade = (grade) =>
  ADMIN_GRADE_OPTIONS.some((option) => option.value === grade) ? grade : DEFAULT_ADMIN_GRADE;

const adminGradeLabel = (grade) =>
  ADMIN_GRADE_OPTIONS.find((option) => option.value === normalizeAdminGrade(grade))?.label || "Full admin";

const normalizeAdminAccessEntries = (entries) => {
  const list = Array.isArray(entries) ? entries : [];
  const seen = new Set();
  const normalized = [];
  list.forEach((entry) => {
    const safeEntry = String(entry || "").trim();
    if (!safeEntry) return;
    const key = normalizeNameKey(safeEntry);
    if (!key || seen.has(key)) return;
    seen.add(key);
    normalized.push(safeEntry);
  });
  return normalized;
};

const getInitialAdminAccessEntries = () => {
  const seeded = normalizeAdminAccessEntries(ADMIN_ACCESS_ENTRIES);
  const saved = store.get("cp_admin_access_entries");
  const normalizedSaved = normalizeAdminAccessEntries(saved);
  const merged = normalizeAdminAccessEntries([...normalizedSaved, ...seeded]);
  return merged.length > 0 ? merged : seeded;
};

const isAdminUserAllowed = (name, adminAccessEntries = ADMIN_ACCESS_ENTRIES) => {
  const candidate = normalizeNameKey(name);
  if (!candidate) return false;
  const allowedNames = normalizeAdminAccessEntries(adminAccessEntries).map((entry) => normalizeNameKey(entry));
  return allowedNames.includes(candidate);
};

const generateUserId = (name = "resident") =>
  `usr_${normalizeNameKey(name).replace(/[^a-z0-9]+/g, "-") || "resident"}_${Date.now()}`;

const lotNumberFromLabel = (lotLabel) => {
  const match = String(lotLabel || "").match(/(\d+)/);
  return match ? Number(match[1]) : null;
};

const normalizeBoolean = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return false;
  return ["1", "true", "yes", "y", "contacted"].includes(raw);
};

const normalizeImportedEligibility = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return null;
  if (
    ["eligible", "yes", "y", "true", "1", "current", "dues paid", "paid", "good standing"].includes(raw)
    || raw.includes("good standing")
    || raw.includes("dues paid")
  ) {
    return true;
  }
  if (
    ["ineligible", "no", "n", "false", "0", "dues unpaid", "unpaid", "delinquent", "not current", "suspended", "disqualified"].includes(raw)
    || raw.includes("unpaid")
    || raw.includes("delinquent")
    || raw.includes("not current")
    || raw.includes("ineligible")
    || raw.includes("disqual")
  ) {
    return false;
  }
  return null;
};

const normalizeImportedVoteChoice = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return null;
  if (["eliminate", "eliminate strs", "ban", "prohibit", "no str"].includes(raw)) return "eliminate";
  if (["permit", "permit with regulation", "allow", "allow str", "regulated permit"].includes(raw)) return "permit";
  if (["undecided", "neutral"].includes(raw)) return "undecided";
  if (["not voted", "no vote", "none", "na", "n/a"].includes(raw)) return null;
  return null;
};

const parseCsvLine = (line) => {
  const values = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      values.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current);
  return values.map((value) => value.trim());
};

const parseCsvText = (text) => {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    return headers.reduce((acc, header, idx) => {
      acc[header] = cols[idx] || "";
      return acc;
    }, {});
  });
};

const readFileAsArrayBuffer = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read spreadsheet file."));
    reader.readAsArrayBuffer(file);
  });

const ZIP_SIGNATURES = {
  localFileHeader: 0x04034b50,
  centralDirectory: 0x02014b50,
  endOfCentralDirectory: 0x06054b50,
};

const uint16LE = (bytes, offset) => bytes[offset] | (bytes[offset + 1] << 8);
const uint32LE = (bytes, offset) =>
  bytes[offset]
  | (bytes[offset + 1] << 8)
  | (bytes[offset + 2] << 16)
  | (bytes[offset + 3] << 24);

const decodeUtf8 = (bytes) => new TextDecoder("utf-8").decode(bytes);

const findZipEndOfCentralDirectoryOffset = (bytes) => {
  for (let offset = bytes.length - 22; offset >= 0; offset -= 1) {
    if (uint32LE(bytes, offset) === ZIP_SIGNATURES.endOfCentralDirectory) {
      return offset;
    }
  }
  return -1;
};

const parseZipEntries = (bytes) => {
  const eocdOffset = findZipEndOfCentralDirectoryOffset(bytes);
  if (eocdOffset < 0) throw new Error("Excel file is not a valid ZIP archive.");

  const entryCount = uint16LE(bytes, eocdOffset + 10);
  const centralDirectoryOffset = uint32LE(bytes, eocdOffset + 16);
  const entries = new Map();
  let offset = centralDirectoryOffset;

  for (let idx = 0; idx < entryCount; idx += 1) {
    if (uint32LE(bytes, offset) !== ZIP_SIGNATURES.centralDirectory) {
      throw new Error("Excel archive is malformed (central directory).");
    }
    const compressionMethod = uint16LE(bytes, offset + 10);
    const compressedSize = uint32LE(bytes, offset + 20);
    const fileNameLength = uint16LE(bytes, offset + 28);
    const extraFieldLength = uint16LE(bytes, offset + 30);
    const fileCommentLength = uint16LE(bytes, offset + 32);
    const localHeaderOffset = uint32LE(bytes, offset + 42);
    const fileNameStart = offset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    const fileName = decodeUtf8(bytes.slice(fileNameStart, fileNameEnd));
    entries.set(fileName, {
      compressionMethod,
      compressedSize,
      localHeaderOffset,
    });
    offset = fileNameEnd + extraFieldLength + fileCommentLength;
  }

  return entries;
};

const inflateZipEntry = async (compressedBytes, compressionMethod) => {
  if (compressionMethod === 0) return compressedBytes;
  if (compressionMethod !== 8) {
    throw new Error("Excel file uses an unsupported compression method.");
  }
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot decompress Excel files. Please import CSV instead.");
  }
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const decompressed = await new Response(stream).arrayBuffer();
  return new Uint8Array(decompressed);
};

const readZipEntryText = async (bytes, entries, entryPath) => {
  const entry = entries.get(entryPath);
  if (!entry) return null;
  const localHeaderOffset = entry.localHeaderOffset;
  if (uint32LE(bytes, localHeaderOffset) !== ZIP_SIGNATURES.localFileHeader) {
    throw new Error(`Excel archive is malformed (missing local header for ${entryPath}).`);
  }
  const fileNameLength = uint16LE(bytes, localHeaderOffset + 26);
  const extraFieldLength = uint16LE(bytes, localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + fileNameLength + extraFieldLength;
  const compressedBytes = bytes.slice(dataStart, dataStart + entry.compressedSize);
  const uncompressedBytes = await inflateZipEntry(compressedBytes, entry.compressionMethod);
  return decodeUtf8(uncompressedBytes);
};

const parseXmlOrThrow = (xmlText, label) => {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, "application/xml");
  if (xml.getElementsByTagName("parsererror").length > 0) {
    throw new Error(`Excel ${label} could not be parsed.`);
  }
  return xml;
};

const resolveZipPath = (basePath, targetPath) => {
  if (!targetPath) return "";
  const normalizedTarget = String(targetPath || "").trim().replace(/\\/g, "/");
  if (!normalizedTarget) return "";
  if (normalizedTarget.startsWith("/")) return normalizedTarget.replace(/^\/+/, "");
  const baseParts = String(basePath || "").split("/");
  baseParts.pop();
  normalizedTarget.split("/").forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") {
      if (baseParts.length > 0) baseParts.pop();
      return;
    }
    baseParts.push(part);
  });
  return baseParts.join("/");
};

const parseSharedStrings = (sharedStringsXmlText) => {
  if (!sharedStringsXmlText) return [];
  const sharedStringsXml = parseXmlOrThrow(sharedStringsXmlText, "shared strings");
  return Array.from(sharedStringsXml.getElementsByTagName("si")).map((item) =>
    Array.from(item.getElementsByTagName("t"))
      .map((node) => node.textContent || "")
      .join(""));
};

const excelColumnRefToIndex = (cellRef = "") => {
  const letters = String(cellRef || "").replace(/[^A-Za-z]/g, "").toUpperCase();
  if (!letters) return -1;
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
};

const readSheetCellText = (cellNode, sharedStrings) => {
  const type = cellNode.getAttribute("t");
  if (type === "inlineStr") {
    const inlineNode = cellNode.getElementsByTagName("is")[0];
    if (!inlineNode) return "";
    return Array.from(inlineNode.getElementsByTagName("t"))
      .map((node) => node.textContent || "")
      .join("");
  }
  const valueNode = cellNode.getElementsByTagName("v")[0];
  const rawValue = valueNode?.textContent || "";
  if (type === "s") {
    const sharedIndex = Number.parseInt(rawValue, 10);
    return Number.isFinite(sharedIndex) ? (sharedStrings[sharedIndex] || "") : "";
  }
  if (type === "b") return rawValue === "1" ? "true" : "false";
  return rawValue;
};

const parseFirstWorksheetRows = (sheetXmlText, sharedStrings) => {
  const sheetXml = parseXmlOrThrow(sheetXmlText, "worksheet");
  const rowNodes = Array.from(sheetXml.getElementsByTagName("row"));
  const rows = [];
  rowNodes.forEach((rowNode) => {
    const cellNodes = Array.from(rowNode.getElementsByTagName("c"));
    const rowValues = [];
    let impliedColumn = 0;
    cellNodes.forEach((cellNode) => {
      const cellRef = cellNode.getAttribute("r") || "";
      const resolvedColumn = excelColumnRefToIndex(cellRef);
      const columnIndex = resolvedColumn >= 0 ? resolvedColumn : impliedColumn;
      rowValues[columnIndex] = readSheetCellText(cellNode, sharedStrings);
      impliedColumn = columnIndex + 1;
    });
    rows.push(rowValues);
  });
  return rows;
};

const rowsToRecords = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const headerIndex = rows.findIndex((row) =>
    Array.isArray(row) && row.some((cell) => String(cell || "").trim().length > 0));
  if (headerIndex < 0) return [];
  const headerRow = rows[headerIndex] || [];
  const headers = headerRow.map((cell) => String(cell || "").trim());
  const records = [];
  rows.slice(headerIndex + 1).forEach((row) => {
    const values = Array.isArray(row) ? row : [];
    const hasData = values.some((cell) => String(cell || "").trim().length > 0);
    if (!hasData) return;
    const record = {};
    headers.forEach((header, idx) => {
      if (!header) return;
      record[header] = String(values[idx] || "").trim();
    });
    records.push(record);
  });
  return records;
};

const parseXlsxRows = async (file) => {
  const buffer = await readFileAsArrayBuffer(file);
  const bytes = new Uint8Array(buffer);
  const entries = parseZipEntries(bytes);
  const workbookXmlText = await readZipEntryText(bytes, entries, "xl/workbook.xml");
  const workbookRelsText = await readZipEntryText(bytes, entries, "xl/_rels/workbook.xml.rels");
  if (!workbookXmlText || !workbookRelsText) {
    throw new Error("Excel file is missing workbook metadata.");
  }

  const workbookXml = parseXmlOrThrow(workbookXmlText, "workbook");
  const workbookRelsXml = parseXmlOrThrow(workbookRelsText, "relationship map");
  const firstSheet = workbookXml.getElementsByTagName("sheet")[0];
  if (!firstSheet) {
    throw new Error("Excel workbook does not contain any worksheets.");
  }
  const sheetRelationshipId = firstSheet.getAttribute("r:id");
  if (!sheetRelationshipId) {
    throw new Error("Excel workbook is missing a worksheet relationship.");
  }
  const relationshipNodes = Array.from(workbookRelsXml.getElementsByTagName("Relationship"));
  const sheetRelationship = relationshipNodes.find((node) => node.getAttribute("Id") === sheetRelationshipId);
  if (!sheetRelationship) {
    throw new Error("Excel workbook could not resolve the first worksheet.");
  }
  const target = sheetRelationship.getAttribute("Target");
  const sheetPath = resolveZipPath("xl/workbook.xml", target);
  const sheetXmlText = await readZipEntryText(bytes, entries, sheetPath);
  if (!sheetXmlText) {
    throw new Error("Excel workbook first worksheet could not be loaded.");
  }

  const sharedStringsPath = resolveZipPath("xl/workbook.xml", "sharedStrings.xml");
  const sharedStringsXmlText = await readZipEntryText(bytes, entries, sharedStringsPath);
  const sharedStrings = parseSharedStrings(sharedStringsXmlText);
  const worksheetRows = parseFirstWorksheetRows(sheetXmlText, sharedStrings);
  return rowsToRecords(worksheetRows);
};

const parseImportSpreadsheetRows = async (file) => {
  const name = String(file?.name || "").toLowerCase();
  if (name.endsWith(".csv")) {
    const csvText = await readFileAsText(file);
    return parseCsvText(csvText);
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
    return parseXlsxRows(file);
  }
  if (name.endsWith(".xls")) {
    throw new Error("Legacy .xls files are not supported yet. Please save as .xlsx or .csv.");
  }
  if (String(file?.type || "").includes("csv")) {
    const csvText = await readFileAsText(file);
    return parseCsvText(csvText);
  }
  throw new Error("Unsupported spreadsheet type. Upload CSV, XLSX, or XLSM.");
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read uploaded file."));
    reader.readAsDataURL(file);
  });

const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read text from uploaded file."));
    reader.readAsText(file);
  });

const shouldAttemptCovenantTextExtraction = (file) => {
  if (!file) return false;
  const fileType = String(file.type || "").toLowerCase();
  const fileName = String(file.name || "").toLowerCase();
  if (fileType.includes("pdf") || fileName.endsWith(".pdf")) return false; // PDFs require the page-aware server extractor.
  if (fileType.includes("text")) return true;
  return [".txt", ".md", ".rtf", ".csv", ".json", ".xml", ".html", ".htm"].some((ext) => fileName.endsWith(ext));
};

const extractCovenantText = async (file) => {
  if (!shouldAttemptCovenantTextExtraction(file)) return "";
  try {
    return await readFileAsText(file);
  } catch {
    return "";
  }
};

const MAX_UPLOAD_ANALYSIS_TEXT_CHARS = 250000;

const normalizeExtractedCovenantText = (rawText) => {
  const printableText = String(rawText || "").replace(/[^\x09\x0A\x0D\x20-\x7E]/g, " ");
  return printableText.replace(/\s+/g, " ").trim();
};

const buildUploadAnalysisDiagnostics = (file, extractedText) => {
  if (!file) {
    return "Analysis diagnostics: no file text was provided, so comparison notes are metadata-only.";
  }

  if (!shouldAttemptCovenantTextExtraction(file)) {
    return `Analysis diagnostics: ${file.name} is not a supported in-browser text extraction type; comparison notes may remain metadata-only.`;
  }

  const normalizedText = normalizeExtractedCovenantText(extractedText);
  if (!normalizedText) {
    return `Analysis diagnostics: no readable text was detected in ${file.name}. If this is a scanned PDF, run OCR and re-upload for richer analysis.`;
  }

  return `Analysis diagnostics: readable text detected in ${file.name} (~${normalizedText.length.toLocaleString()} characters). Auto-summary used uploaded document text.`;
};

const PORTAL_BACKUP_TYPE = "community-hoa-portal-backup";
const PORTAL_BACKUP_VERSION = 1;

const COVENANT_ASSET_DB_NAME = "fw-covenant-assets";
const COVENANT_ASSET_STORE = "files";

const VALID_VOTE_CHOICES = new Set(["eliminate", "permit", "undecided"]);

const readBlobAsDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not serialize stored covenant file."));
    reader.readAsDataURL(blob);
  });

const dataUrlToBlob = (dataUrl) => {
  const raw = String(dataUrl || "");
  const [meta, payload = ""] = raw.split(",", 2);
  if (!meta.startsWith("data:")) {
    throw new Error("Backup file contains an invalid covenant attachment encoding.");
  }
  const mimeMatch = meta.match(/^data:([^;]+)/);
  const mime = mimeMatch?.[1] || "application/octet-stream";
  const isBase64 = /;base64$/i.test(meta);
  if (!isBase64) {
    return new Blob([decodeURIComponent(payload)], { type: mime });
  }
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let idx = 0; idx < binary.length; idx += 1) {
    bytes[idx] = binary.charCodeAt(idx);
  }
  return new Blob([bytes], { type: mime });
};

const listCovenantAssetRecords = async () => {
  const db = await openCovenantAssetDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COVENANT_ASSET_STORE, "readonly");
    const request = tx.objectStore(COVENANT_ASSET_STORE).getAll();
    request.onsuccess = async () => {
      try {
        const records = Array.isArray(request.result) ? request.result : [];
        const serialized = [];
        for (const record of records) {
          if (!record?.id || !(record?.blob instanceof Blob)) continue;
          const blobDataUrl = await readBlobAsDataUrl(record.blob);
          serialized.push({
            id: record.id,
            fileName: record.fileName || "",
            fileType: record.fileType || record.blob.type || "application/octet-stream",
            updatedAt: Number(record.updatedAt) || Date.now(),
            blobDataUrl,
          });
        }
        db.close();
        resolve(serialized);
      } catch {
        db.close();
        reject(new Error("Could not prepare covenant attachments for backup export."));
      }
    };
    request.onerror = () => {
      db.close();
      reject(new Error("Could not read covenant attachments from browser storage."));
    };
  });
};

const replaceCovenantAssetRecords = async (records) => {
  const safeRecords = Array.isArray(records) ? records : [];
  const db = await openCovenantAssetDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COVENANT_ASSET_STORE, "readwrite");
    const storeRef = tx.objectStore(COVENANT_ASSET_STORE);
    storeRef.clear();
    safeRecords.forEach((record) => {
      const id = String(record?.id || "").trim();
      if (!id) return;
      const encoded = String(record?.blobDataUrl || "");
      if (!encoded.startsWith("data:")) return;
      try {
        const blob = dataUrlToBlob(encoded);
        storeRef.put({
          id,
          blob,
          fileName: record?.fileName || "",
          fileType: record?.fileType || blob.type || "application/octet-stream",
          updatedAt: Number(record?.updatedAt) || Date.now(),
        });
      } catch {}
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new Error("Could not restore covenant attachments from backup."));
    };
  });
};

const collectLegacyVoteEntries = () => {
  const entries = {};
  if (typeof localStorage === "undefined") return entries;
  for (const key of store.keys()) {
    if (!key || !key.startsWith("vote_")) continue;
    const choice = store.get(key);
    if (VALID_VOTE_CHOICES.has(choice)) {
      entries[key] = choice;
    }
  }
  return entries;
};

const clearLegacyVoteEntries = () => {
  if (typeof localStorage === "undefined") return;
  const keys = [];
  for (const key of store.keys()) {
    if (key && key.startsWith("vote_")) keys.push(key);
  }
  keys.forEach((key) => store.del(key));
};

const normalizeRestoreScopes = (scopes) => {
  const defaults = defaultBackupRestoreScopes();
  if (!scopes || typeof scopes !== "object") return defaults;
  const normalized = { ...defaults };
  Object.keys(defaults).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(scopes, key)) {
      normalized[key] = scopes[key] !== false;
    }
  });
  return normalized;
};

const hasSelectedRestoreScope = (scopes) =>
  Object.values(normalizeRestoreScopes(scopes)).some(Boolean);

const buildScopedRestoreSelection = (enabledScopeKeys = [], defaultValue = false) => {
  const scopeState = defaultBackupRestoreScopes();
  Object.keys(scopeState).forEach((key) => {
    scopeState[key] = !!defaultValue;
  });
  (Array.isArray(enabledScopeKeys) ? enabledScopeKeys : []).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(scopeState, key)) {
      scopeState[key] = true;
    }
  });
  return scopeState;
};

const mergeCommentsBySignature = (existingComments, incomingComments) => {
  const list = [];
  const indexByKey = new Map();
  const buildKey = (comment, idx, source) => {
    const rawId = comment?.id;
    const normalizedId = rawId === 0 || rawId ? String(rawId).trim() : "";
    if (normalizedId) return `id:${normalizedId}`;
    return [
      source,
      idx,
      comment?.name || "",
      comment?.lot || "",
      comment?.topic || "",
      comment?.stance || "",
      comment?.ts || "",
      comment?.text || "",
    ].join("|");
  };
  const add = (comment, idx, source) => {
    if (!comment || typeof comment !== "object") return;
    const key = buildKey(comment, idx, source);
    const existingIdx = indexByKey.get(key);
    if (Number.isInteger(existingIdx)) {
      list[existingIdx] = comment;
      return;
    }
    indexByKey.set(key, list.length);
    list.push(comment);
  };
  (Array.isArray(existingComments) ? existingComments : []).forEach((comment, idx) => add(comment, idx, "existing"));
  (Array.isArray(incomingComments) ? incomingComments : []).forEach((comment, idx) => add(comment, idx, "incoming"));
  return list;
};

const mergeCovenantDocsById = (existingDocs, incomingDocs) => {
  const map = new Map();
  (Array.isArray(existingDocs) ? existingDocs : []).forEach((doc, idx) => {
    const id = String(doc?.id || `existing-${idx}`);
    map.set(id, doc);
  });
  (Array.isArray(incomingDocs) ? incomingDocs : []).forEach((doc, idx) => {
    const id = String(doc?.id || `incoming-${idx}`);
    map.set(id, doc);
  });
  return Array.from(map.values());
};

const openCovenantAssetDb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support large local file storage."));
      return;
    }
    const request = indexedDB.open(COVENANT_ASSET_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(COVENANT_ASSET_STORE)) {
        db.createObjectStore(COVENANT_ASSET_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Could not open browser storage for covenant files."));
  });

const putCovenantAssetBlob = async (id, blob, fileName = "", fileType = "") => {
  const db = await openCovenantAssetDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COVENANT_ASSET_STORE, "readwrite");
    tx.objectStore(COVENANT_ASSET_STORE).put({
      id,
      blob,
      fileName,
      fileType,
      updatedAt: Date.now(),
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new Error("Could not store large covenant file in browser storage."));
    };
  });
};

const getCovenantAssetBlob = async (id) => {
  const db = await openCovenantAssetDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COVENANT_ASSET_STORE, "readonly");
    const request = tx.objectStore(COVENANT_ASSET_STORE).get(id);
    request.onsuccess = () => {
      db.close();
      resolve(request.result?.blob || null);
    };
    request.onerror = () => {
      db.close();
      reject(new Error("Could not load stored covenant file from browser storage."));
    };
  });
};

const deleteCovenantAssetBlob = async (id) => {
  if (!id) return;
  const db = await openCovenantAssetDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COVENANT_ASSET_STORE, "readwrite");
    tx.objectStore(COVENANT_ASSET_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new Error("Could not remove stored covenant file from browser storage."));
    };
  });
};

const summarizeUploadedCovenant = (rawText, existingDocsCount) => {
  const text = normalizeExtractedCovenantText(rawText).toLowerCase();
  if (!text.trim()) {
    return [
      "Automatic comparison summary unavailable: readable text could not be extracted. If this is a scanned PDF, run OCR or upload a text-based copy for richer analysis.",
      `Document stored successfully and compared at metadata level against ${existingDocsCount} existing covenant record(s).`,
    ];
  }

  const points = [];
  const mentionsStr = /short[\s-]?term|airbnb|vrbo|homeaway|transient/.test(text);
  const mentionsLeaseYear = /(12\s*month|one\s*year|min(imum)?\s+lease)/.test(text);
  const mentionsSevenNight = /7[\s-]?night|min(imum)?\s+stay/.test(text);
  const mentionsAmendSuperMajority = /(2\/3|two-thirds|67%|sixty-seven)/.test(text);
  const mentionsQuorum = /quorum/.test(text);
  const mentionsPoaAct = /(o\.?c\.?g\.?a\.?\s*§?\s*44-3-220|poa act|property owners.? association act)/.test(text);
  const mentionsAssessmentCap = /(10%|15%|assessment cap|dues cap|max(imum)? annual increase)/.test(text);
  const mentionsMediation = /(mediation|arbitration|dispute resolution)/.test(text);

  if (mentionsStr) {
    if (mentionsLeaseYear) {
      points.push("Short-Term Rental (STR)/Leasing signal: text references minimum one-year (or 12-month) leasing, aligning with stricter anti-STR posture.");
    } else if (mentionsSevenNight) {
      points.push("Short-Term Rental (STR)/Leasing signal: text references 7-night minimum or regulated short-term stays, suggesting a permit-with-rules model.");
    } else {
      points.push("Short-Term Rental (STR)/Leasing signal: text contains short-term rental language; verify whether it is a ban, regulated allowance, or undefined.");
    }
  } else {
    points.push("Short-Term Rental (STR)/Leasing signal: no explicit short-term rental keywords detected; this may recreate enforceability ambiguity for some lots.");
  }

  points.push(
    mentionsAmendSuperMajority
      ? "Governance signal: supermajority amendment language detected (2/3 or 67%)."
      : "Governance signal: no clear supermajority amendment threshold found in extracted text."
  );
  points.push(
    mentionsQuorum
      ? "Governance signal: quorum language detected; check whether outcomes can be decided by low attendance."
      : "Governance signal: no quorum language detected in extracted text."
  );
  points.push(
    mentionsPoaAct
      ? "Enforcement signal: POA Act language detected (or likely referenced)."
      : "Enforcement signal: POA Act reference not detected in extracted text."
  );
  points.push(
    mentionsAssessmentCap
      ? "Financial signal: assessment-cap language appears present."
      : "Financial signal: no annual assessment-cap language detected."
  );
  points.push(
    mentionsMediation
      ? "Dispute signal: mediation/arbitration language appears present."
      : "Dispute signal: no clear mediation-first language detected."
  );
  points.push(`Comparison scope: automatic scan evaluated this upload against ${existingDocsCount} covenant record(s) currently stored in the portal.`);
  return points;
};

const normalizedDocYear = (doc) => {
  const match = String(doc?.year || "").match(/\d{4}/) || String(doc?.title || "").match(/\b(19|20)\d{2}\b/);
  return match ? match[0] : "";
};

const normalizedDocTitleKey = (title) =>
  String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const normalizedExternalDocUrl = (url) =>
  String(url || "")
    .trim()
    .toLowerCase()
    .replace(/#.*$/, "");

const LEGACY_SEEDED_DOC_IDS = new Set(["2008", "2014", "2021"]);

const hasUploadAttachmentEvidence = (doc) =>
  !!(doc?.fileDataUrl || doc?.fileAssetKey || doc?.externalUrl);

const isLikelyLegacySeededDoc = (doc) =>
  LEGACY_SEEDED_DOC_IDS.has(String(doc?.id || "").trim())
  && !hasUploadAttachmentEvidence(doc)
  && !String(doc?.id || "").startsWith("upload_");

const isUploadDrivenDoc = (doc) => {
  if (!doc) return false;
  if (isLikelyLegacySeededDoc(doc)) return false;
  return !!(
    doc?.source === "uploaded"
    || hasUploadAttachmentEvidence(doc)
    || String(doc?.id || "").startsWith("upload_")
  );
};

const toUploadDrivenDocs = (docs) =>
  (Array.isArray(docs) ? docs : []).filter((doc) => isUploadDrivenDoc(doc));

const docRecencyScore = (doc) => {
  const idMatch = String(doc?.id || "").match(/^upload_(\d+)$/);
  if (idMatch) return Number(idMatch[1]);
  const uploadedAtMs = Date.parse(String(doc?.uploadedAt || ""));
  if (Number.isFinite(uploadedAtMs)) return uploadedAtMs;
  return 0;
};

const covenantDocDedupKey = (doc) => {
  const year = normalizedDocYear(doc);
  const titleKey = normalizedDocTitleKey(doc?.title);
  const fileNameKey = normalizedDocTitleKey(doc?.fileName);
  const fileSize = Number(doc?.fileSizeBytes) || 0;
  const externalUrlKey = normalizedExternalDocUrl(doc?.externalUrl);
  if (externalUrlKey) return `external:${externalUrlKey}`;
  if (fileNameKey && fileSize > 0) return `file:${year || "na"}|${fileNameKey}|${fileSize}`;
  if (titleKey && year) return `title-year:${year}|${titleKey}`;
  if (titleKey && !year) return `title-only:${titleKey}`;
  return `id:${String(doc?.id || "")}`;
};

const consolidateCovenantDocs = (docs) => {
  const sourceDocs = toUploadDrivenDocs(docs);
  const buckets = {};
  const order = [];
  sourceDocs.forEach((doc) => {
    const key = portalDocumentCategory(doc)+":"+covenantDocDedupKey(doc);
    if (!buckets[key]) {
      buckets[key] = [];
      order.push(key);
    }
    buckets[key].push(doc);
  });

  const nextDocs = [];
  const removedDocs = [];
  let consolidatedGroups = 0;

  order.forEach((key) => {
    const group = buckets[key];
    if (group.length <= 1) {
      nextDocs.push(group[0]);
      return;
    }
    consolidatedGroups += 1;
    const richestDoc = [...group].sort(
      (a, b) => (Array.isArray(b?.sections) ? b.sections.length : 0) - (Array.isArray(a?.sections) ? a.sections.length : 0)
    )[0];
    const keepDoc = richestDoc || group[0];
    const uploadLikeDocs = group.filter(
      (doc) => isUploadDrivenDoc(doc)
    );
    const latestUploadLike = [...uploadLikeDocs].sort((a, b) => docRecencyScore(b) - docRecencyScore(a))[0] || null;
    let mergedDoc = { ...keepDoc };

    if (latestUploadLike) {
      mergedDoc = {
        ...mergedDoc,
        year: latestUploadLike.year || mergedDoc.year,
        title: latestUploadLike.title || mergedDoc.title,
        preparer: latestUploadLike.preparer || mergedDoc.preparer,
        filed: latestUploadLike.filed || mergedDoc.filed,
        ref: latestUploadLike.ref || mergedDoc.ref,
        status: latestUploadLike.status || mergedDoc.status,
        statusLabel: latestUploadLike.statusLabel || mergedDoc.statusLabel,
        source: latestUploadLike.source || mergedDoc.source,
        uploadedBy: latestUploadLike.uploadedBy || mergedDoc.uploadedBy,
        uploadedAt: latestUploadLike.uploadedAt || mergedDoc.uploadedAt,
        fileName: latestUploadLike.fileName || mergedDoc.fileName || "",
        fileType: latestUploadLike.fileType || mergedDoc.fileType || "",
        fileSizeBytes: latestUploadLike.fileSizeBytes || mergedDoc.fileSizeBytes || 0,
        fileDataUrl: latestUploadLike.fileDataUrl || mergedDoc.fileDataUrl || null,
        fileAssetKey: latestUploadLike.fileAssetKey || mergedDoc.fileAssetKey || "",
        externalUrl: latestUploadLike.externalUrl || mergedDoc.externalUrl || "",
        attachmentNotice: latestUploadLike.attachmentNotice || mergedDoc.attachmentNotice || "",
        notes: latestUploadLike.notes || mergedDoc.notes || "",
        analysisText: latestUploadLike.analysisText || mergedDoc.analysisText || "",
        autoCompareSummary:
          Array.isArray(latestUploadLike.autoCompareSummary) && latestUploadLike.autoCompareSummary.length > 0
            ? latestUploadLike.autoCompareSummary
            : mergedDoc.autoCompareSummary,
      };
    }

    nextDocs.push(mergedDoc);
    group.forEach((doc) => {
      if (doc !== keepDoc) removedDocs.push(doc);
    });
  });

  return {
    docs: nextDocs,
    removedDocs,
    removedCount: removedDocs.length,
    consolidatedGroups,
  };
};

const cleanupRemovedCovenantAssets = (removedDocs, keptDocs) => {
  const keepAssetKeys = new Set((Array.isArray(keptDocs) ? keptDocs : []).map((doc) => doc?.fileAssetKey).filter(Boolean));
  (Array.isArray(removedDocs) ? removedDocs : []).forEach((doc) => {
    const assetKey = doc?.fileAssetKey;
    if (assetKey && !keepAssetKeys.has(assetKey)) {
      deleteCovenantAssetBlob(assetKey).catch(() => {});
    }
  });
};

const covenantDisplayRank = (doc) => {
  const parsedYear = Number.parseInt(normalizedDocYear(doc), 10);
  return Number.isFinite(parsedYear) ? parsedYear : 9999;
};

const sortCovenantDocsForDisplay = (docs) =>
  toUploadDrivenDocs(docs)
    .map((doc, idx) => ({ doc, idx }))
    .sort((a, b) => {
      const rankDiff = covenantDisplayRank(a.doc) - covenantDisplayRank(b.doc);
      if (rankDiff !== 0) return rankDiff;
      const recencyDiff = docRecencyScore(b.doc) - docRecencyScore(a.doc);
      if (recencyDiff !== 0) return recencyDiff;
      return a.idx - b.idx;
    })
    .map((entry) => entry.doc);

const ANALYSIS_TOPIC_CONFIG = [
  {
    key: "str",
    label: "STR / leasing language",
    prefix: "Short-Term Rental (STR)/Leasing signal:",
    matchers: ["short-term rental (str)/leasing signal"],
    recommendation: "Define one enforceable STR/leasing posture and align all governing records."
  },
  {
    key: "amendment",
    label: "Amendment threshold signal",
    prefix: "Governance signal:",
    matchers: ["supermajority amendment"],
    recommendation: "Publish one amendment threshold and plain-language vote mechanics."
  },
  {
    key: "quorum",
    label: "Quorum signal",
    prefix: "Governance signal:",
    matchers: ["quorum"],
    recommendation: "Clarify quorum requirements to avoid low-attendance governance changes."
  },
  {
    key: "poa",
    label: "POA Act signal",
    prefix: "Enforcement signal: POA Act",
    matchers: ["enforcement signal: poa act"],
    recommendation: "Align statutory authority references across all uploaded records."
  },
  {
    key: "assessments",
    label: "Assessment-cap signal",
    prefix: "Financial signal:",
    matchers: ["financial signal:"],
    recommendation: "Set one assessment-cap and exception policy for budget transparency."
  },
  {
    key: "disputes",
    label: "Dispute-resolution signal",
    prefix: "Dispute signal:",
    matchers: ["dispute signal:"],
    recommendation: "Adopt one mediation/arbitration sequence and escalation path."
  },
];

const extractAutoSummaryValue = (doc, topic) => {
  const summaryPoints = Array.isArray(doc?.autoCompareSummary) ? doc.autoCompareSummary : [];
  const match = summaryPoints.find((line) => {
    const normalizedLine = normalizeSignalText(line);
    return (topic.matchers || []).every((matcher) => normalizedLine.includes(normalizeSignalText(matcher)));
  });
  if (!match) return "No signal captured from this upload.";
  const text = String(match || "");
  if (topic.prefix && text.startsWith(topic.prefix)) {
    return text.slice(topic.prefix.length).trim() || text;
  }
  return text;
};

const normalizeSignalText = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const computeAnalysisRisk = (topicKey, values) => {
  const normalizedValues = values.map((value) => normalizeSignalText(value)).filter(Boolean);
  const uniqueValues = [...new Set(normalizedValues)];
  if (uniqueValues.length === 0) {
    return { level: "medium", reason: "No extractable language was found across uploaded documents." };
  }
  if (uniqueValues.length > 1) {
    return {
      level: topicKey === "str" ? "critical" : "high",
      reason: "Uploaded records show conflicting language signals for this topic."
    };
  }
  const onlyValue = uniqueValues[0];
  if (/no clear|no explicit|not detected|unavailable|no signal/.test(onlyValue)) {
    return { level: "medium", reason: "Uploaded language is incomplete or unclear for this topic." };
  }
  return { level: "low", reason: "Uploaded records appear aligned on this topic." };
};

const buildUploadDrivenAnalysisModel = (docs) => {
  const uploadDocs = sortCovenantDocsForDisplay(governingDocumentRecords(docs));
  const columns = uploadDocs.map((doc, idx) => {
    const year = normalizedDocYear(doc);
    const title = String(doc?.title || "").trim() || `Uploaded document ${idx + 1}`;
    return {
      id: String(doc?.id || `upload-col-${idx}`),
      label: year ? `${year} · ${title}` : title,
    };
  });
  const rows = ANALYSIS_TOPIC_CONFIG.map((topic) => {
    const values = uploadDocs.map((doc) => extractAutoSummaryValue(doc, topic));
    const risk = computeAnalysisRisk(topic.key, values);
    return {
      topic: topic.label,
      values,
      risk: risk.level,
      riskReason: risk.reason,
      recommendation: topic.recommendation,
    };
  });
  const risks = rows
    .filter((row) => row.risk === "critical" || row.risk === "high" || row.risk === "medium")
    .map((row) => ({
      title: row.topic,
      risk: row.risk,
      detail: row.riskReason,
      recommendation: row.recommendation,
    }));
  return {
    docs: uploadDocs,
    columns,
    rows,
    risks,
  };
};

// ── ICONS ────────────────────────────────────────────────────────────────────
const Icon = {
  database: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"/></svg>,
  home: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>,
  doc: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14,2 14,8 20,8"/></svg>,
  compare: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="8" height="18" rx="1"/><rect x="13" y="3" width="8" height="18" rx="1"/></svg>,
  warn: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12,2 2,22 22,22"/><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  home2: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  vote: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20,6 9,17 4,12"/></svg>,
  chat: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  dash: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  user: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  menu: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  close: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  logout: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16,17 21,12 16,7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  lock: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>,
  star: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>,
  mountain: () => (
    <svg width="32" height="20" viewBox="0 0 120 40" fill="none">
      <polyline points="0,40 30,8 50,22 75,2 100,20 120,12 120,40" fill={C.forest} opacity="0.15" stroke={C.stone} strokeWidth="1.5"/>
    </svg>
  ),
};

// ── STYLES ───────────────────────────────────────────────────────────────────
const S = {
  app: { display:"flex", minHeight:"100vh", background:C.parchment, fontFamily:"system-ui,-apple-system,sans-serif", color:C.ink },
  sidebar: { width:240, background:C.forest, display:"flex", flexDirection:"column", position:"sticky", top:0, height:"100vh", flexShrink:0 },
  sidebarTop: { padding:"24px 20px 16px", borderBottom:`1px solid rgba(255,255,255,0.1)` },
  sidebarLogo: { fontFamily:"Georgia,serif", fontSize:18, fontWeight:"bold", color:C.white, lineHeight:1.2, marginBottom:4 },
  sidebarSub: { fontSize:11, color:C.stone, textTransform:"uppercase", letterSpacing:"0.08em" },
  sidebarUser: { padding:"12px 20px", borderBottom:`1px solid rgba(255,255,255,0.1)`, fontSize:12, color:C.stone },
  sidebarNav: { flex:1, padding:"12px 0", overflowY:"auto" },
  navItem: (active) => ({ display:"flex", alignItems:"center", gap:10, padding:"10px 20px", cursor:"pointer", fontSize:13, fontWeight: active ? 600 : 400, color: active ? C.white : "rgba(255,255,255,0.65)", background: active ? "rgba(196,168,130,0.2)" : "transparent", borderLeft: active ? `3px solid ${C.stone}` : "3px solid transparent", transition:"all .15s" }),
  sidebarBottom: { padding:"16px 20px", borderTop:`1px solid rgba(255,255,255,0.1)` },
  main: { flex:1, overflowY:"auto", minWidth: 0 },
  topbar: { background:C.white, borderBottom:`1px solid ${C.border}`, padding:"14px 32px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:10 },
  topbarTitle: { fontFamily:"Georgia,serif", fontSize:20, fontWeight:"bold", color:C.forest },
  content: { padding:"28px 32px", maxWidth:1100, margin:"0 auto" },
  card: { background:C.white, border:`1px solid ${C.border}`, borderRadius:8, padding:"20px 24px", marginBottom:16 },
  cardTitle: { fontFamily:"Georgia,serif", fontSize:17, fontWeight:"bold", color:C.forest, marginBottom:8 },
  badge: (color, bg) => ({ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 10px", borderRadius:20, background:bg, color:color, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em" }),
  btn: (variant="primary") => ({
    display:"inline-flex", alignItems:"center", gap:6, padding:"10px 20px", borderRadius:8, fontSize:14, fontWeight:600, cursor:"pointer", border:"none", transition:"all .15s", touchAction:"manipulation",
    ...(variant === "primary" ? { background:C.forest, color:C.white } :
       variant === "stone" ? { background:C.stone, color:C.forest } :
       variant === "danger" ? { background:C.danger, color:C.white } :
       variant === "outline" ? { background:"transparent", color:C.forest, border:`1px solid ${C.forest}` } :
       { background:C.parchmentDark, color:C.ink, border:`1px solid ${C.border}` })
  }),
  input: { width:"100%", padding:"10px 12px", border:`1px solid ${C.border}`, borderRadius:8, fontSize:16, lineHeight:1.3, fontFamily:"inherit", background:C.white, color:C.ink, outline:"none", boxSizing:"border-box" },
  textarea: { width:"100%", padding:"10px 12px", border:`1px solid ${C.border}`, borderRadius:8, fontSize:16, lineHeight:1.35, fontFamily:"inherit", background:C.white, color:C.ink, outline:"none", resize:"vertical", minHeight:100, boxSizing:"border-box" },
  label: { display:"block", fontSize:12, fontWeight:600, color:C.muted, marginBottom:4, textTransform:"uppercase", letterSpacing:"0.05em" },
  select: { width:"100%", padding:"10px 12px", border:`1px solid ${C.border}`, borderRadius:8, fontSize:16, lineHeight:1.3, fontFamily:"inherit", background:C.white, color:C.ink, outline:"none" },
  alert: (type) => ({ padding:"12px 16px", borderRadius:6, fontSize:13, lineHeight:1.6, marginBottom:12, border:`1px solid`, ...(type==="warn" ? { background:C.amberLight, color:C.amber, borderColor:"#D97706" } : type==="danger" ? { background:C.dangerLight, color:C.danger, borderColor:C.danger } : type==="success" ? { background:C.successLight, color:C.success, borderColor:"#16A34A" } : { background:"#EFF6FF", color:"#1E40AF", borderColor:"#3B82F6" }) }),
  table: { width:"100%", borderCollapse:"collapse", fontSize:13 },
  th: { textAlign:"left", padding:"8px 12px", fontWeight:600, background:C.forest, color:C.white, fontSize:12, textTransform:"uppercase", letterSpacing:"0.05em" },
  td: { padding:"9px 12px", borderBottom:`1px solid ${C.border}`, verticalAlign:"top", lineHeight:1.5 },
  meter: { height:20, borderRadius:10, background:C.parchmentDark, overflow:"hidden", position:"relative", margin:"8px 0" },
  meterFill: (pct, color) => ({ height:"100%", width:`${pct}%`, background:color, borderRadius:10, transition:"width 1s ease" }),
  pill: (c, bg) => ({ display:"inline-block", padding:"2px 10px", borderRadius:20, fontSize:11, fontWeight:600, color:c, background:bg }),
  statGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))", gap:12, marginBottom:20 },
  statCard: (accent) => ({ background:C.white, border:`1px solid ${C.border}`, borderRadius:8, padding:"16px 20px", borderTop:`3px solid ${accent}` }),
  statNum: { fontSize:28, fontWeight:700, color:C.forest, fontFamily:"Georgia,serif" },
  statLabel: { fontSize:12, color:C.muted, marginTop:2 },
};

refreshSharedStyles = () => {
  S.app.background = C.parchment;
  S.app.color = C.ink;
  S.sidebar.background = C.forest;
  S.sidebarLogo.color = C.white;
  S.sidebarSub.color = C.stone;
  S.sidebarUser.color = C.stone;
  S.topbar.background = C.white;
  S.topbar.borderBottom = `1px solid ${C.border}`;
  S.topbarTitle.color = C.forest;
  S.card.background = C.white;
  S.card.border = `1px solid ${C.border}`;
  S.cardTitle.color = C.forest;
  S.input.border = `1px solid ${C.border}`;
  S.input.background = C.white;
  S.input.color = C.ink;
  S.textarea.border = `1px solid ${C.border}`;
  S.textarea.background = C.white;
  S.textarea.color = C.ink;
  S.label.color = C.muted;
  S.select.border = `1px solid ${C.border}`;
  S.select.background = C.white;
  S.select.color = C.ink;
  S.th.background = C.forest;
  S.th.color = C.white;
  S.td.borderBottom = `1px solid ${C.border}`;
  S.meter.background = C.parchmentDark;
  S.statNum.color = C.forest;
  S.statLabel.color = C.muted;
};
refreshSharedStyles();
// ── LOGIN SCREEN ─────────────────────────────────────────────────────────────
function LoginScreen({ onLogin, adminAccessEntries, onRequestReset, brandingSettings }) {
  const portalTitle = brandingSettings.portalTitle;
  const portalSubtitle = brandingSettings.portalSubtitle;
  const portalLogoUrl = sanitizePortalLogoUrl(brandingSettings.logoUrl);
  const [lot, setLot] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [accessRole, setAccessRole] = useState(ACCESS_ROLES.primary);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetLot, setResetLot] = useState("");
  const [resetName, setResetName] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetErr, setResetErr] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [resetBusy, setResetBusy] = useState(false);

  const submitReset = async (e) => {
    e.preventDefault();
    if (resetBusy) return;
    setResetErr("");
    setResetMsg("");
    setResetBusy(true);
    try {
      const result = await onRequestReset?.({ name: resetName, lots: resetLot, message: resetMessage });
      if (result?.error) {
        setResetErr(result.error);
        return;
      }
      setResetMsg(result?.message || "Password reset request submitted. An administrator will review it.");
      setResetName("");
      setResetLot("");
      setResetMessage("");
    } catch (error) {
      setResetErr(error?.message || "Could not submit your password reset request.");
    } finally {
      setResetBusy(false);
    }
  };
  const handle = async (e) => {
    e.preventDefault();
    if (busy) return;
    const trimmedName = name.trim();
    const hasAdminApproval = isAdminUserAllowed(trimmedName, adminAccessEntries);
    const lots = hasAdminApproval ? ["ADMIN"] : parseLotsInput(lot);
    if ((!hasAdminApproval && lots.length === 0) || !trimmedName || pw.length < MIN_LOGIN_SECRET_LENGTH) {
      setErr(`Please enter your name, lot number(s), and a password (min ${MIN_LOGIN_SECRET_LENGTH} characters).`);
      return;
    }
    const isAdmin = lots.length === 1 && lots[0] === "ADMIN";
    if (isAdmin && !hasAdminApproval) {
      setErr("This account is not authorized for admin access. Contact the HOA administrator.");
      return;
    }
    const user = {
      lot: isAdmin ? "ADMIN" : lots.length === 1 ? lots[0] : lots.join(", "),
      lots,
      name: trimmedName,
      accessRole: isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(accessRole),
      isAdmin,
      loginSecret: pw,
    };
    setBusy(true);
    let loginError = null;
    try {
      loginError = await onLogin(user);
    } catch (error) {
      loginError = error?.message || "Sign-in failed.";
    } finally {
      setBusy(false);
    }
    if (loginError) {
      setErr(loginError);
      return;
    }
    setErr("");
  };
  return (
    <div style={{ minHeight:"100vh", background:C.forest, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ background:C.white, borderRadius:12, padding:40, width:"100%", maxWidth:420, boxShadow:"0 20px 60px rgba(0,0,0,0.3)" }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          {portalLogoUrl && <img src={portalLogoUrl} alt="Community logo" style={{maxWidth:92,maxHeight:92,objectFit:"contain",marginBottom:10}}/>}
          <div style={{ display:"flex", justifyContent:"center", marginBottom:8 }}><Icon.mountain/></div>
          <div style={{ fontFamily:"Georgia,serif", fontSize:22, fontWeight:"bold", color:C.forest, lineHeight:1.2 }}>{portalTitle}</div>
          <div style={{ fontSize:13, color:C.muted, marginTop:4 }}>{portalSubtitle}</div>
        </div>
        <div style={S.alert("info")}>
          Development preview only. This browser-only sign-in does not verify your identity or authorize access to real HOA records. Use fictional names, lots and test passwords only. For secure access, use the authenticated development service.
        </div>
        {err && <div style={S.alert("danger")}>{err}</div>}
        <form onSubmit={handle} autoComplete="off">
          <div style={{ marginBottom:14 }}>
            <label style={S.label}>Lot number(s)</label>
            <input
              style={S.input}
              placeholder="e.g. Lot 36, Lot 37 (admins can leave blank)"
              value={lot}
              onChange={e=>setLot(e.target.value)}
              disabled={busy}
              inputMode="text"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
          <div style={{ marginBottom:14 }}>
            <label style={S.label}>Your name</label>
            <input
              style={S.input}
              placeholder="First and last name"
              name="communityportal-login-name"
              autoComplete="off"
              value={name}
              onChange={e=>setName(e.target.value)}
              disabled={busy}
              autoCapitalize="words"
              autoCorrect="on"
              enterKeyHint="next"
            />
            {isAdminUserAllowed(name.trim(), adminAccessEntries) && (
              <div style={{ fontSize: 11, color: C.success, marginTop: 6, fontWeight: 600 }}>
                Admin recognized. You will enter Admin Control Mode after sign in.
              </div>
            )}
          </div>
          <div style={{ marginBottom:20 }}>
            <label style={S.label}>Create / enter a password</label>
            <input
              style={S.input}
              type="password"
              placeholder={`Minimum ${MIN_LOGIN_SECRET_LENGTH} characters`}
              value={pw}
              onChange={e=>setPw(e.target.value)}
              disabled={busy}
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="go"
            />
          </div>
          <div style={{ marginBottom:20 }}>
            <label style={S.label}>Access role</label>
            <select style={S.select} value={accessRole} onChange={e=>setAccessRole(e.target.value)} disabled={busy}>
              <option value={ACCESS_ROLES.primary}>Primary voter (can vote + comment)</option>
              <option value={ACCESS_ROLES.commentOnly}>Comment-only household member</option>
            </select>
          </div>
          <button type="submit" style={{ ...S.btn("primary"), width:"100%", justifyContent:"center", padding:"11px 20px", fontSize:14 }} disabled={busy}>
            <Icon.lock/> {busy ? "Signing in..." : "Enter the portal"}
          </button>
        </form>
        <div style={{ textAlign:"center", marginTop:14 }}>
          <button
            type="button"
            onClick={() => { setShowReset((v) => !v); setResetErr(""); setResetMsg(""); }}
            style={{ background:"none", border:"none", color:C.forest, fontSize:12, fontWeight:600, cursor:"pointer", textDecoration:"underline", padding:0 }}
          >
            {showReset ? "Hide password reset request" : "Forgot your password? Request an admin reset"}
          </button>
        </div>
        {showReset && (
          <div style={{ marginTop:14, padding:"16px", border:`1px solid ${C.border}`, borderRadius:8, background:C.parchmentDark || "#f3efe7" }}>
            <div style={{ fontSize:13, fontWeight:700, color:C.forest, marginBottom:6 }}>Request an admin password reset</div>
            <div style={{ fontSize:12, color:C.muted, marginBottom:10, lineHeight:1.6 }}>
              Enter your name and lot number(s). An administrator will clear your voting password so you can set a new one the next time you sign in.
            </div>
            {resetErr && <div style={S.alert("danger")}>{resetErr}</div>}
            {resetMsg && <div style={S.alert("success")}>{resetMsg}</div>}
            <form onSubmit={submitReset}>
              <div style={{ marginBottom:10 }}>
                <label style={S.label}>Your name</label>
                <input style={S.input} value={resetName} onChange={(e)=>setResetName(e.target.value)} disabled={resetBusy} placeholder="First and last name" autoCapitalize="words" />
              </div>
              <div style={{ marginBottom:10 }}>
                <label style={S.label}>Lot number(s)</label>
                <input style={S.input} value={resetLot} onChange={(e)=>setResetLot(e.target.value)} disabled={resetBusy} placeholder="e.g. Lot 36, Lot 37" autoCapitalize="none" autoCorrect="off" />
              </div>
              <div style={{ marginBottom:10 }}>
                <label style={S.label}>Message to admin (optional)</label>
                <textarea style={{ ...S.textarea, minHeight:70 }} value={resetMessage} onChange={(e)=>setResetMessage(e.target.value)} disabled={resetBusy} placeholder="Anything that helps verify your identity" />
              </div>
              <button type="submit" style={{ ...S.btn("outline"), width:"100%", justifyContent:"center" }} disabled={resetBusy}>
                {resetBusy ? "Submitting..." : "Submit reset request"}
              </button>
            </form>
          </div>
        )}
        <div style={{ fontSize:11, color:C.muted, marginTop:16, textAlign:"center", lineHeight:1.6 }}>
          This portal is for {portalTitle} lot owners only.<br/>Your participation is voluntary and your vote is confidential.
        </div>
      </div>
    </div>
  );
}

// ── HOME PAGE ────────────────────────────────────────────────────────────────
function HomePage({ votes, stats, totalLots, votesNeeded, homeContent }) {
  const communityEngaged = Math.min(totalLots, stats.votedLots);
  const notVotedLots = Math.max(totalLots - communityEngaged, 0);
  const engPct = Math.round((communityEngaged / totalLots) * 100);
  const yesPct = Math.round((votes.eliminate / totalLots) * 100);
  const voteResponseCount = votes.eliminate + votes.permit + votes.undecided;
  const totalCoverage = voteResponseCount + notVotedLots;
  const integrityChecks = [
    {
      label: "Vote response buckets",
      equation: `${votes.eliminate} + ${votes.permit} + ${votes.undecided} + ${notVotedLots} = ${totalCoverage} of ${totalLots}`,
      pass: totalCoverage === totalLots,
    },
    {
      label: "Engagement aligns with ledger",
      equation: `${communityEngaged} engaged = ${voteResponseCount} voted-response lots`,
      pass: communityEngaged === voteResponseCount,
    },
    {
      label: "Portal totals align",
      equation: `stats.votedLots (${stats.votedLots}) = engaged (${communityEngaged})`,
      pass: stats.votedLots === communityEngaged,
    },
  ];
  const integrityPass = integrityChecks.every((check) => check.pass);
  return (
    <div>
      <div style={{ background:`linear-gradient(135deg, ${C.forest} 0%, ${C.forestLight} 100%)`, borderRadius:10, padding:"28px 32px", marginBottom:20, color:C.white, position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", right:0, bottom:0, opacity:0.12 }}>
          <svg width="300" height="100" viewBox="0 0 300 100"><polyline points="0,100 60,20 100,55 160,5 220,40 280,15 300,25 300,100" fill={C.white}/></svg>
        </div>
        <div style={{ fontFamily:"Georgia,serif", fontSize:13, color:C.stone, textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:6 }}>{homeContent.homeHeroKicker}</div>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:28, margin:"0 0 8px", lineHeight:1.2 }}>{homeContent.homeHeroTitle}</h1>
        <p style={{ fontSize:14, color:"rgba(255,255,255,0.8)", maxWidth:560, margin:"0 0 20px", lineHeight:1.6 }}>{resolveHomeHeroSummary(homeContent.homeHeroSummary,totalLots)}</p>
        <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
          <span style={{ background:"rgba(196,168,130,0.25)", border:`1px solid ${C.stone}`, color:C.stone, padding:"4px 14px", borderRadius:20, fontSize:12, fontWeight:600 }}>{homeContent.homePhaseTag}</span>
          <span style={{ background:"rgba(255,255,255,0.1)", color:"rgba(255,255,255,0.8)", padding:"4px 14px", borderRadius:20, fontSize:12 }}>{homeContent.homePhaseMeta}</span>
        </div>
      </div>

      <div style={S.statGrid}>
        {[
          { num:totalLots, label:"Total lots", accent:C.forest },
          { num:votesNeeded, label:"Votes needed (2/3)", accent:C.stone },
          { num:stats.registeredUsers, label:"Registered users", accent:"#0F766E" },
          { num:stats.engagedUsers, label:"Engaged users", accent:"#2563EB" },
          { num:stats.totalVotesCast, label:"Votes recorded", accent:C.danger },
          { num:`${yesPct}%`, label:"Supporting Short-Term Rental (STR) elimination", accent:"#7F1D1D" },
        ].map((s,i) => (
          <div key={i} style={S.statCard(s.accent)}>
            <div style={S.statNum}>{s.num}</div>
            <div style={S.statLabel}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))", gap:16, marginBottom:16 }}>
        <div style={S.card}>
          <div style={S.cardTitle}>{homeContent.homeEngagementCardTitle}</div>
          <div style={{ fontSize:13, color:C.muted, marginBottom:10 }}>{homeContent.homeEngagementCardSummary}</div>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:C.muted, marginBottom:4 }}><span>{communityEngaged} of {totalLots} lots engaged</span><span>{engPct}%</span></div>
          <div style={S.meter}><div style={S.meterFill(engPct, C.forest)}/></div>
          <div style={{ fontSize:12, color:C.muted, marginTop:6 }}>Goal: 100% engagement before vote · {notVotedLots} owners not yet reached</div>
          <div style={{ marginTop:10, fontSize:12, color:C.muted, lineHeight:1.55 }}>
            Portal-tracked engagement: <strong>{stats.loggedInLots}</strong> lots logged in · <strong>{stats.commentedLots}</strong> lots commented · <strong>{stats.votedLots}</strong> lots cast a portal vote.
          </div>
          <div style={{ marginTop:8, fontSize:12, color:C.muted, lineHeight:1.55 }}>
            Account holders: <strong>{stats.registeredUsers}</strong> registered · <strong>{stats.engagedUsers}</strong> engaged (commented or voted) · <strong>{stats.totalVotesCast}</strong> votes recorded.
          </div>
        </div>
        <div style={S.card}>
          <div style={S.cardTitle}>{homeContent.homeStrProgressCardTitle}</div>
          <div style={{ fontSize:13, color:C.muted, marginBottom:10 }}>{homeContent.homeStrProgressCardSummary}</div>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:C.muted, marginBottom:4 }}><span>{votes.eliminate} eliminate · {votes.permit} permit · {votes.undecided} undecided · {notVotedLots} not voted</span><span>{yesPct}% support elimination</span></div>
          <div style={{ height:20, borderRadius:10, overflow:"hidden", display:"flex", margin:"8px 0" }}>
            <div style={{ width:`${(votes.eliminate/totalLots)*100}%`, background:C.danger, transition:"width 1s" }}/>
            <div style={{ width:`${(votes.permit/totalLots)*100}%`, background:C.stone, transition:"width 1s" }}/>
            <div style={{ width:`${(votes.undecided/totalLots)*100}%`, background:"#3B82F6", transition:"width 1s" }}/>
            <div style={{ width:`${(notVotedLots/totalLots)*100}%`, background:C.parchmentDark, transition:"width 1s" }}/>
          </div>
          <div style={{ display:"flex", gap:14, flexWrap:"wrap", fontSize:11, color:C.muted }}>
            <span style={{ display:"flex", alignItems:"center", gap:4 }}><span style={{ width:10, height:10, background:C.danger, borderRadius:2, display:"inline-block" }}/> Eliminate Short-Term Rentals (STRs) ({votes.eliminate})</span>
            <span style={{ display:"flex", alignItems:"center", gap:4 }}><span style={{ width:10, height:10, background:C.stone, borderRadius:2, display:"inline-block" }}/> Permit Short-Term Rentals (STRs) ({votes.permit})</span>
            <span style={{ display:"flex", alignItems:"center", gap:4 }}><span style={{ width:10, height:10, background:"#3B82F6", borderRadius:2, display:"inline-block" }}/> Undecided ({votes.undecided})</span>
            <span style={{ display:"flex", alignItems:"center", gap:4 }}><span style={{ width:10, height:10, background:C.parchmentDark, border:`1px solid ${C.border}`, borderRadius:2, display:"inline-block" }}/> Not voted ({notVotedLots})</span>
          </div>
          <div style={{ ...S.alert("warn"), marginTop:12, marginBottom:0, fontSize:12 }}>Need {votesNeeded} votes to eliminate STRs. Currently {Math.max(votesNeeded - votes.eliminate, 0)} votes short.</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>{homeContent.homeWhyCardTitle}</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:12, marginTop:12 }}>
          {[
            { icon:"⚖", title:"Three conflicting covenant sets", text:"Community HOA currently operates under 2008, 2014, and 2021 declarations simultaneously. Title companies flag this when you try to sell. Lenders may decline to finance. Every month without a unified CC&R is a month this problem compounds." },
            { icon:"🏠", title:"Short-term rental gap — confirmed by attorney", text:"Our attorney confirmed that 2014-lot owners have no enforceable Short-Term Rental (STR) restriction in their chain of title. Without a unified CC&R, the community cannot establish consistent STR rules. The STR question can only be settled by the vote you're being asked to participate in." },
            { icon:"🐻", title:"Safety and community character", text:"Short-Term Rental (STR) guests don't always know our community rules — noise, parking, and fire safety. Wildlife-specific restrictions can be addressed in a future CC&R amendment. A unified CC&R with clear STR rules and guest conduct standards gives the HOA enforceable authority over behavior that puts residents at risk." },
          ].map((item,i) => (
            <div key={i} style={{ background:C.parchment, borderRadius:6, padding:"14px 16px" }}>
              <div style={{ fontSize:20, marginBottom:6 }}>{item.icon}</div>
              <div style={{ fontWeight:600, fontSize:13, marginBottom:6, color:C.forest }}>{item.title}</div>
              <div style={{ fontSize:12, color:C.muted, lineHeight:1.6 }}>{item.text}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, marginBottom:8, flexWrap:"wrap" }}>
          <div style={S.cardTitle}>Data integrity check (live)</div>
          <span style={S.badge(integrityPass ? C.success : C.danger, integrityPass ? C.successLight : C.dangerLight)}>
            {integrityPass ? "PASS" : "REVIEW NEEDED"}
          </span>
        </div>
        <div style={{ fontSize:12, color:C.muted, marginBottom:10 }}>
          Calculated from current vote ledger and lot count in real time.
        </div>
        <div style={{ display:"grid", gap:8 }}>
          {integrityChecks.map((check, idx) => (
            <div key={idx} style={{ border:`1px solid ${C.border}`, borderRadius:8, padding:"8px 10px", background:C.white }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                <div style={{ fontSize:12, fontWeight:600, color:C.forest }}>{check.label}</div>
                <span style={S.badge(check.pass ? C.success : C.danger, check.pass ? C.successLight : C.dangerLight)}>
                  {check.pass ? "OK" : "Mismatch"}
                </span>
              </div>
              <div style={{ fontSize:12, color:C.muted, marginTop:6, fontFamily:"ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                {check.equation}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── DOCUMENTS PAGE ───────────────────────────────────────────────────────────
const DEFAULT_COVENANT_DOCS = [];

/* REVIEW_UI_START */
const COVENANT_RISK_DOMAINS = {"title_sales":{"title":"Title insurance and property sales","question":"Could inconsistent recorded declarations, adoption records or applicability create title questions or additional closing review?"},"financing":{"title":"Mortgage financing and lender review","question":"Could unclear governance or restrictions complicate lender review? Do not infer an actual denial."},"str_enforcement":{"title":"Rental enforcement and unequal standards","question":"Do rental provisions, lease terms, exceptions or applicability differ across governing records?"},"enforcement_validity":{"title":"Covenant applicability and enforcement","question":"Do adoption, consent, enforcement or statutory provisions create unresolved questions about which rules apply?"},"assessment_exposure":{"title":"Assessment increases and owner protections","question":"Do assessment limits, approval thresholds or exceptions differ, and what could that mean for owners?"},"expiration_renewal":{"title":"Covenant expiration and renewal","question":"Do duration, automatic renewal, termination or amendment provisions differ? Distinguish expiration from renewal."},"safety_policy":{"title":"Environmental, wildlife and safety standards","question":"Do the documents address safety, nuisance, wildlife, lake and environmental standards consistently?"},"governance_legitimacy":{"title":"Community governance and voting legitimacy","question":"Could conflicting voting, quorum, authority or governance rules undermine consistent decisions?"},"architecture":{"title":"Architectural standards and property use","question":"Do home-size, construction, design-review or property-use requirements differ across documents?"},"dispute_resolution":{"title":"Disputes and escalation","question":"Do mediation, arbitration, litigation or enforcement procedures differ?"},"other":{"title":"Other material consequences","question":"Identify any additional source-supported consequence of leaving the governing documents unresolved."}};
function reviewApiBase() {
  // Set only by platform deployment. Never use an HOA-entered URL or localStorage for this.
  const raw=window.COMMUNITY_PORTAL_REVIEW_API;
  if(typeof raw!=="string"||!raw)return "";
  try{const url=new URL(raw);return url.protocol==="https:"&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname.replace(/\/$/,"")==="/api/covenant-review"?url.origin+"/api/covenant-review":"";}catch{return "";}
}
async function reviewRequest(path, body, signal) {
  const base=reviewApiBase();if(!base)throw Error("Review backend not configured.");
  const response=await fetch(base+path,{credentials:"include",cache:"no-store",redirect:"error",signal,...(body?{method:"POST",headers:{"Content-Type":"application/json","X-Portal-Review":"1"},body:JSON.stringify(body)}:{})});
  if(!response.ok)throw Error("Secure review service unavailable or sign-in required.");
  return response.json();
}
function usePublishedCovenantReview(user,page) {
  const [value,setValue]=useState(null);
  useEffect(()=>{
    setValue(null);
    if(!user||!["documents","comparison","risks"].includes(page)||!reviewApiBase())return;
    const controller=new AbortController();
    reviewRequest("/published",null,controller.signal).then(result=>{if(!controller.signal.aborted)setValue({owner:user,record:result});}).catch(()=>{if(!controller.signal.aborted)setValue({owner:user,record:{state:"unavailable"}});});
    return ()=>controller.abort();
  },[user,page]);
  return value?.owner===user?value.record:null;
}
function ReviewFindings({findings}) {
  const h=React.createElement;
  if(!findings?.length)return h("p",{style:{fontSize:13,color:C.muted}},"No source-supported finding available.");
  return h("div",null,findings.map((f,i)=>h("div",{key:i,style:{borderTop:"1px solid "+C.border,padding:"10px 0",overflowWrap:"anywhere"}},
    h("strong",{style:{fontSize:12,color:C.forest}},[f.provider,f.kind,f.severity].filter(Boolean).join(" · ")),
    h("p",{style:{fontSize:13,lineHeight:1.6,margin:"6px 0"}},f.analysis),
    ...[["Potential consequence",f.impact],["Recommended action",f.recommendation],["Limitations",f.limitations]].filter(([,v])=>v).map(([label,v])=>h("p",{key:label,style:{fontSize:13,lineHeight:1.5,margin:"5px 0"}},h("strong",null,label+": "),v)),
    (f.evidence||[]).length>0&&h("details",null,h("summary",{style:{fontSize:12,cursor:"pointer",color:C.forest}},"Source evidence ("+f.evidence.length+")"),f.evidence.map((e,j)=>h("div",{key:j,style:{fontSize:12,lineHeight:1.6,marginTop:8}},h("strong",null,e.document+" · page "+e.page+(e.section?" · "+e.section:"")),h("div",null,e.quote))))
  )));
}
function ExecutiveSummaryContent({summary,isDraft=false,reason}) {
  const h=React.createElement;
  const available=summary?.state==="available"&&Array.isArray(summary.segments)&&summary.segments.length>0;
  return h("section",{style:{marginTop:14,padding:14,border:"1px solid #cbd8cc",borderRadius:8,background:"#f5f8f4",color:"#19372d",overflowWrap:"anywhere"}},
    h("h3",{style:{fontSize:15,margin:"0 0 7px",color:"#19372d"}},"Executive summary"),
    h("div",{style:{fontSize:12,fontWeight:700,color:"#344d40",marginBottom:6}},available?(isDraft?"Draft — not published":"Published AI-derived overview"):"Not assessed"),
    available?h("div",null,
      h("p",{style:{fontSize:14,lineHeight:1.7,margin:"0 0 8px",color:"#19372d"}},summary.segments.map((segment,i)=>h("span",{key:i},segment.text," ",h("span",{style:{fontSize:12,fontWeight:600,color:"#345542"}},"("+segment.citations.map(c=>"p. "+c.page+(c.section?" · "+c.section:"")).join("; ")+")")," "))),
      h("p",{style:{fontSize:12,lineHeight:1.5,margin:0,color:"#344d40"}},"Source: "+summary.provider+" extraction findings. Selected observations, not provider consensus or an attorney-reviewed legal opinion. See the detailed findings for limitations and disagreements.")):
      h("p",{style:{fontSize:13,lineHeight:1.6,margin:0,color:"#344d40"}},reason||summary?.reason||"No approved source-backed executive summary is available. An administrator must complete and publish the review.")
  );
}
function DocumentExecutiveSummary({doc,record}) {
  const h=React.createElement;
  const row=record?.state==="published"&&record.review?.documents?.find(d=>d.id===doc.id);
  const reason=record?.state==="stale"?"Source documents changed. A new review and publication are required.":!reviewApiBase()?"The secure AI review service is not connected to this deployment.":record?.state==="unavailable"?"The secure review service is unavailable or sign-in is required.":record?.state==="published"&&!row?"This document is not in the published review.":undefined;
  return h(ExecutiveSummaryContent,{summary:row?.executiveSummary,reason});
}
function ReviewRiskCoverage({review,isDraft=false,record=null}) {
  const h=React.createElement;
  const cards=Object.entries(COVENANT_RISK_DOMAINS).map(([id,domain])=>({id,...domain,...(review?.risks||[]).find(r=>r.id===id)}));
  const palette={critical:C.danger,high:"#9A3412",medium:C.amber,low:C.success,unknown:C.muted};
  const stateLabel={not_assessed:"Not assessed",detail_missing:"Details incomplete",disagreement:"Provider disagreement",uncertain:"Needs clarification",candidate:isDraft?"AI finding — draft":"AI finding — reviewed for publication"};
  const reason=!reviewApiBase()?"Secure covenant review service is not configured for this deployment.":record?.state==="unavailable"?"The secure review service could not be reached or authentication is required.":!record?"Checking for a published review…":"No approved source-backed review has been published.";
  return h("div",null,h("div",{style:S.cardTitle},"Risk of inaction — comprehensive review"),
    !review&&!isDraft&&h("div",{style:S.alert("info")},h("strong",null,"Assessment status: "),reason," An authorized administrator must upload sources, run the automated review, inspect the evidence and publish the reviewed findings. No severity is inferred from a missing review."),
    h("p",{style:{fontSize:13,color:C.muted,lineHeight:1.6}},review?(isDraft?"Draft AI findings; not published. Review source evidence and unresolved differences.":"Published AI findings with source evidence. Risk levels are not legal determinations; unresolved differences remain visible."):"These are review categories, not findings about this HOA. No approved AI assessment is available yet. They remain unassessed until documents are reviewed."),
    cards.map(c=>h("div",{key:c.id,style:{...S.card,borderLeft:"4px solid "+(palette[c.severity]||C.border)}},
      h("span",{style:S.badge(palette[c.severity]||C.muted,C.parchmentDark)},c.coverage==="candidate"&&c.severity&&c.severity!=="unknown"?c.severity.toUpperCase()+" — AI assessment":stateLabel[c.coverage]||"Not assessed"),
      h("div",{style:{fontWeight:700,fontSize:15,color:C.ink,margin:"8px 0 4px"}},c.title),
      h("div",{style:{fontSize:13,color:C.muted,lineHeight:1.6}},c.question),
      c.findings?.length?h(ReviewFindings,{findings:c.findings}):null
    ))
  );
}
function ReviewPublishedSection({record,kind}) {
  const h=React.createElement,review=record?.state==="published"?record.review:null;
  if(kind==="risks")return h(ReviewRiskCoverage,{review,record});
  if(!review)return null;
  const rows=kind==="documents"?review.documents:review.comparison;
  return h("div",null,h("div",{style:S.alert("info")},"Published source-backed AI review · "+String(record.publishedAt||"").slice(0,10)+". Independent provider findings are not legal determinations."),
    (rows||[]).map(row=>h("div",{key:row.id,style:S.card},h("div",{style:S.cardTitle},row.title),h(ReviewFindings,{findings:row.findings}))));
}
function AdminCovenantReviewPanel(){
  const h=React.createElement;
  const [providers,setProviders]=useState([]),[job,setJob]=useState(null),[draft,setDraft]=useState(null),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const run=async(action)=>{setBusy(true);setStatus("");try{await action();}catch(e){setStatus(e.message||"Review service unavailable.");}finally{setBusy(false);}};
  if(!reviewApiBase())return h("div",{style:S.card},h("div",{style:S.cardTitle},"Automated covenant review"),h("p",{style:{fontSize:13,color:C.muted}},"Secure backend is not configured. Uploaded records remain in place. No document is sent to an AI provider."));
  return h("div",{style:S.card},h("div",{style:S.cardTitle},"Automated covenant review"),
    h("p",{style:{fontSize:13,color:C.muted}},"Approve disclosure to all configured AI providers. The server validates payer, budget, permissions and uploaded sources; no browser credentials or raw document data are sent by this panel."),
    ["claude","gemini","openai","grok"].map(p=>h("label",{key:p,style:{display:"block",margin:"6px 0"}},h("input",{type:"checkbox",checked:providers.includes(p),onChange:e=>setProviders(v=>e.target.checked?[...v,p]:v.filter(x=>x!==p))})," "+p)),
    h("div",{style:{display:"flex",gap:8,flexWrap:"wrap",margin:"10px 0"}},
      h("button",{type:"button",style:S.btn("primary"),disabled:busy||!providers.length,onClick:()=>run(async()=>{setDraft(null);setApproved(false);setJob(await reviewRequest("/run",{approvedProviders:providers}));})},"Run source-backed AI review"),
      job&&h("button",{type:"button",style:S.btn("outline"),disabled:busy,onClick:()=>run(async()=>{const j=await reviewRequest("/jobs/"+encodeURIComponent(job.id));setJob(j);if(j.draftId){setDraft(await reviewRequest("/draft/"+encodeURIComponent(j.draftId)));setApproved(false);}})},"Refresh job")
    ),
    job&&h("p",{role:"status",style:{fontSize:13}},"Review job: "+job.state),
    draft&&h("div",null,h("p",{style:{fontSize:13}},"Draft status: "+draft.review.status+" — not published."),
      h("details",null,h("summary",null,"Review document analyses"),(draft.review.documents||[]).map(d=>h("div",{key:d.id},h("h4",null,d.title),h(ExecutiveSummaryContent,{summary:d.executiveSummary,isDraft:true}),h(ReviewFindings,{findings:d.findings})))),
      h("details",null,h("summary",null,"Review comparison and conflicts"),(draft.review.comparison||[]).map(d=>h("div",{key:d.id},h("h4",null,d.title),h(ReviewFindings,{findings:d.findings})))),
      h("details",null,h("summary",null,"Review all risk categories"),h(ReviewRiskCoverage,{review:draft.review,isDraft:true})),
      h("label",{style:{display:"block",margin:"12px 0"}},h("input",{type:"checkbox",checked:approved,onChange:e=>setApproved(e.target.checked)})," I reviewed the source evidence, limitations and independent findings and approve publication to residents."),
      h("button",{type:"button",style:S.btn("primary"),disabled:busy||!approved||draft.review.status!=="ready_for_review",onClick:()=>run(async()=>{await reviewRequest("/publish",{id:draft.id,acknowledged:true});setApproved(false);setStatus("Publication completed. Open the covenant pages to see the reviewed report.");})},"Publish reviewed findings")
    ),
    status&&h("p",{role:"status",style:{fontSize:13,color:C.muted}},status)
  );
}
/* REVIEW_UI_END */
function DocumentsPage({ docs, publishedReview }) {
  const [open, setOpen] = useState(null);
  const [viewerDocId, setViewerDocId] = useState(null);
  const [viewerAssetUrl, setViewerAssetUrl] = useState("");
  const [viewerAssetError, setViewerAssetError] = useState("");
  const safeDocs = sortCovenantDocsForDisplay(docs);
  const viewerDoc = safeDocs.find((doc) => doc.id === viewerDocId) || null;
  const viewerSrc = viewerDoc?.fileDataUrl || viewerAssetUrl || viewerDoc?.externalUrl || "";
  const statusColors = {
    original:{ bg:"#DBEAFE", c:"#1E40AF" },
    active2014:{ bg:C.amberLight, c:C.amber },
    disputed:{ bg:C.dangerLight, c:C.danger },
    uploaded:{ bg:"#E0E7FF", c:"#4338CA" },
  };
  const buildComparisonBriefSections = (doc) => {
    const summaryLines = Array.isArray(doc?.autoCompareSummary) ? doc.autoCompareSummary : [];
    const analysisText = String(doc?.analysisText || "").toLowerCase();
    const defaultScope = `Automatic scan evaluated this upload against ${Math.max(safeDocs.length - 1, 0)} other covenant record(s) currently stored in the portal.`;
    const extractionLimited = summaryLines.some((line) => /summary unavailable|could not be extracted|metadata level/i.test(String(line || "")));
    const pullSummaryLine = (prefix, matcher) => {
      const match = summaryLines.find((line) => {
        const value = String(line || "");
        if (matcher) return matcher(value);
        return value.toLowerCase().startsWith(prefix.toLowerCase());
      });
      if (!match) return "";
      if (!prefix) return String(match || "").trim();
      return String(match || "").slice(prefix.length).trim() || String(match || "").trim();
    };
    const strSignal = pullSummaryLine("Short-Term Rental (STR)/Leasing signal:");
    const amendmentSignal = pullSummaryLine("", (line) => line.includes("supermajority amendment"));
    const quorumSignal = pullSummaryLine("", (line) => line.includes("quorum language"));
    const poaSignal = pullSummaryLine("Enforcement signal:");
    const assessmentSignal = pullSummaryLine("Financial signal:");
    const disputeSignal = pullSummaryLine("Dispute signal:");
    const scopeSignal = pullSummaryLine("Comparison scope:");
    const minimumHomeSizeSignal = (() => {
      if (!analysisText.trim()) return "No explicit minimum home size language detected in extracted text.";
      if (/(2,?500|2500)\s*(sq|square)\s*(ft|feet)/.test(analysisText)) return "Approximate 2,500 sq ft minimum language detected.";
      if (/(2,?200|2200)\s*(sq|square)\s*(ft|feet)/.test(analysisText)) return "Approximate 2,200 sq ft minimum language detected.";
      if (/(2,?000|2000)\s*(sq|square)\s*(ft|feet)/.test(analysisText)) return "Approximate 2,000 sq ft minimum language detected.";
      if (/(minimum home size|minimum heated|sq\.?\s*ft)/.test(analysisText)) return "Minimum home size language appears present (exact threshold unclear).";
      return "No explicit minimum home size language detected in extracted text.";
    })();
    const longTermLeasingSignal = (() => {
      if (/one-year|12-month/.test(strSignal.toLowerCase())) return "Leasing language references one-year or 12-month minimum terms.";
      if (/7-night|min(imum)? stay|permit/.test(strSignal.toLowerCase())) return "Leasing language appears permit/rule-based rather than an outright long-term minimum.";
      return "No clear long-term leasing duration signal detected in extracted text.";
    })();
    return [
      {
        heading: "Adoption method / analysis scope",
        text: `${scopeSignal || defaultScope} ${extractionLimited ? "Readable text extraction appears limited for this file, so treat this as a preliminary keyword-level comparison." : "Narrative signals below were generated from extracted document text."}`,
      },
      { heading: "Amendment threshold", text: amendmentSignal || "No clear supermajority amendment threshold detected in extracted text." },
      { heading: "Quorum requirement", text: quorumSignal || "No clear quorum requirement detected in extracted text." },
      { heading: "Short-term rentals", text: strSignal || "No explicit short-term rental signal detected in extracted text." },
      { heading: "Long-term leasing", text: longTermLeasingSignal },
      { heading: "Georgia POA Act", text: poaSignal || "No clear POA Act reference detected in extracted text." },
      { heading: "Minimum home size", text: minimumHomeSizeSignal },
      { heading: "Assessment cap", text: assessmentSignal || "No explicit annual assessment-cap language detected in extracted text." },
      { heading: "Dispute resolution", text: disputeSignal || "No clear mediation/arbitration path detected in extracted text." },
    ];
  };

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    setViewerAssetUrl("");
    setViewerAssetError("");
    if (!viewerDoc || viewerDoc.fileDataUrl || !viewerDoc.fileAssetKey) return undefined;
    (async () => {
      try {
        const blob = await getCovenantAssetBlob(viewerDoc.fileAssetKey);
        if (!blob) {
          throw new Error("Stored file is not available in this browser. Ask admin to re-upload or provide external URL.");
        }
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setViewerAssetUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setViewerAssetError(err?.message || "Could not load local browser copy of this covenant.");
        }
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [viewerDoc?.id, viewerDoc?.fileAssetKey, viewerDoc?.fileDataUrl]);

  return (
    <div>
      <div style={S.alert("info")}><strong>Uploaded covenant records.</strong> This library is upload-driven: only documents added by your HOA admin appear here. Open records to review sections and notes. Automated AI review is not connected; existing keyword signals are preliminary and may be inaccurate. PDF extraction requires the server workflow.</div>
      {safeDocs.length === 0 && (
        <div style={S.card}>
          <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
            No covenant uploads are available yet. Ask an HOA admin to upload documents in <strong>Admin Tools → Upload owner-visible document</strong>.
          </div>
        </div>
      )}
      {safeDocs.map(doc => {
        const sc = statusColors[doc.status] || statusColors.uploaded;
        const comparisonBriefSections = publishedReview?.state!=="published" && doc.source === "uploaded" ? buildComparisonBriefSections(doc) : [];
        return (
          <div key={doc.id} style={{ ...S.card, borderLeft:`4px solid ${sc.c}` }}>
            <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:16 }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
                  <span style={{ fontFamily:"Georgia,serif", fontSize:22, fontWeight:"bold", color:C.forest }}>{doc.year}</span>
                  <span style={S.badge(sc.c, sc.bg)}>{doc.statusLabel}</span>
                </div>
                <div style={{ fontFamily:"Georgia,serif", fontSize:16, fontWeight:"bold", color:C.ink, marginBottom:4 }}>{doc.title}</div>
                <div style={{ fontSize:12, color:C.muted, marginBottom:2 }}>{doc.preparer}</div>
                <div style={{ fontSize:12, color:C.muted }}>Filed: {doc.filed} · {doc.ref}</div>
                {doc.source === "uploaded" && (
                  <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>
                    Uploaded by {doc.uploadedBy || "Admin"} on {doc.uploadedAt || "Unknown date"}
                  </div>
                )}
              </div>
              <button style={S.btn("outline")} onClick={() => setOpen(open === doc.id ? null : doc.id)}>
                {open === doc.id ? "Collapse ▲" : "Read details ▼"}
              </button>
            </div>
            <DocumentExecutiveSummary doc={doc} record={publishedReview}/>
            {open === doc.id && (
              <div style={{ marginTop:16, borderTop:`1px solid ${C.border}`, paddingTop:16 }}>
                {publishedReview?.state!=="published" && Array.isArray(doc.sections) && doc.sections.length > 0 && doc.sections.map((s,i) => (
                  <div key={i} style={{ marginBottom:14 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:4 }}>{s.heading}</div>
                    <div style={{ fontSize:13, color:C.muted, lineHeight:1.7 }}>{s.text}</div>
                  </div>
                ))}
                {comparisonBriefSections.length > 0 && (
                  <div style={{ marginBottom:14 }}>
                    {comparisonBriefSections.map((section, idx) => (
                      <div key={`${section.heading}-${idx}`} style={{ marginBottom:14 }}>
                        <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:4 }}>{section.heading}</div>
                        <div style={{ fontSize:13, color:C.muted, lineHeight:1.7 }}>{section.text}</div>
                      </div>
                    ))}
                  </div>
                )}
                {doc.notes && (
                  <div style={{ marginBottom:14 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:4 }}>Admin notes</div>
                    <div style={{ fontSize:13, color:C.muted, lineHeight:1.7 }}>{doc.notes}</div>
                  </div>
                )}
                {publishedReview?.state!=="published" && doc.autoCompareSummary?.length > 0 && (
                  <div style={{ marginBottom:14 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:6 }}>Auto-compare summary</div>
                    <ul style={{ margin:"0 0 0 18px", color:C.muted, fontSize:12, lineHeight:1.7 }}>
                      {doc.autoCompareSummary.map((item, idx) => <li key={idx}>{item}</li>)}
                    </ul>
                  </div>
                )}
                {doc.attachmentNotice && (
                  <div style={{ ...S.alert("warn"), marginBottom: 12 }}>
                    {doc.attachmentNotice}
                  </div>
                )}
                {(doc.fileDataUrl || doc.fileAssetKey || doc.externalUrl) && (
                  <div>
                    <button style={S.btn("outline")} onClick={() => setViewerDocId(doc.id)}>
                      Read-only view covenant
                    </button>
                    <div style={{ fontSize:11, color:C.muted, marginTop:6 }}>
                      Resident access is view-only in this portal.
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {viewerDoc && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
          onClick={() => setViewerDocId(null)}
        >
          <div
            style={{
              width: "min(1100px, 96vw)",
              height: "min(90vh, 860px)",
              background: C.white,
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div style={{ padding: "12px 14px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.forest }}>
                Read-only covenant viewer · {viewerDoc.title}
              </div>
              <button style={{ ...S.btn("outline"), padding: "6px 10px" }} onClick={() => setViewerDocId(null)}>
                Close
              </button>
            </div>
            {viewerSrc ? (
              <iframe
                title={`Read-only covenant viewer ${viewerDoc.id}`}
                src={viewerSrc}
                style={{ border: "none", width: "100%", flex: 1, background: C.white }}
              />
            ) : (
              <div style={{ padding: 16, fontSize: 12, color: C.muted }}>
                {viewerAssetError || "No embedded viewer source is available for this document."}
              </div>
            )}
            <div style={{ padding: "10px 14px", borderTop: `1px solid ${C.border}`, fontSize: 11, color: C.muted, display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <span>If the document does not render in the embedded viewer, open it in a new tab.</span>
              {viewerSrc && (
                <a href={viewerSrc} target="_blank" rel="noreferrer" style={{ color: "#1D4ED8", textDecoration: "none", fontWeight: 600 }}>
                  Open read-only view in new tab
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── ADMIN DOCUMENTS PAGE ─────────────────────────────────────────────────────
function AdminDocumentsPage({ user, docs, onAddDocument, onDeleteDocument, onConsolidateDocuments }) {
  const [year, setYear] = useState("");
  const [title, setTitle] = useState("");
  const [documentKind,setDocumentKind]=React.useState("auto");
  const [preparer, setPreparer] = useState("");
  const [filed, setFiled] = useState("");
  const [ref, setRef] = useState("");
  const [status, setStatus] = useState("uploaded");
  const [notes, setNotes] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [file, setFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [analysisDiagnostics, setAnalysisDiagnostics] = useState("");

  const uploadedDocs = docs.filter((d) => d.source === "uploaded");

  const resetForm = () => {
    setYear("");
    setTitle("");
    setDocumentKind("auto");
    setPreparer("");
    setFiled("");
    setRef("");
    setStatus("uploaded");
    setNotes("");
    setExternalUrl("");
    setFile(null);
  };

  const runConsolidation = () => {
    setError("");
    setSuccess("");
    setAnalysisDiagnostics("");
    const result = onConsolidateDocuments?.();
    if (result?.error) {
      setError(result.error);
      return;
    }
    setSuccess(result?.message || "Duplicate entries consolidated.");
  };

  const saveDocument = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setAnalysisDiagnostics("");

    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const normalizedExternalUrl = String(externalUrl || "").trim();
    if (!file && !normalizedExternalUrl) {
      setError("Please select a covenant file or provide an external document URL.");
      return;
    }
    if (file && file.size > MAX_UPLOAD_BYTES) {
      setError(`File is too large. Please keep uploads under ${formatMegabytes(MAX_UPLOAD_BYTES)}.`);
      return;
    }

    setIsSaving(true);
    try {
      const documentId = `upload_${Date.now()}`;
      let fileDataUrl = null;
      let fileAssetKey = "";
      let attachmentNotice = "";
      if (file && file.size <= MAX_INLINE_ATTACHMENT_BYTES) {
        fileDataUrl = await readFileAsDataUrl(file);
      } else if (file && file.size > MAX_INLINE_ATTACHMENT_BYTES) {
        try {
          await putCovenantAssetBlob(documentId, file, file.name, file.type || "application/octet-stream");
          fileAssetKey = documentId;
          attachmentNotice = `Large file stored in this browser for read-only viewing: ${file.name} (${formatMegabytes(file.size)}). This local copy may not be visible on other devices unless you provide an external URL.`;
        } catch (storageErr) {
          if (!normalizedExternalUrl) {
            throw new Error("Large file could not be stored in browser storage. Please provide an external document URL.");
          }
          attachmentNotice = `Large file could not be stored locally in this browser. Residents can use the provided external URL to view the document.`;
        }
      }
      let extractedText = "";
      if (file) {
        extractedText = await extractCovenantText(file);
      }
      const diagnosticsMessage = buildUploadAnalysisDiagnostics(file, extractedText);
      const analysisText = normalizeExtractedCovenantText(extractedText).slice(0, MAX_UPLOAD_ANALYSIS_TEXT_CHARS);

      const documentCategory=portalDocumentCategory({title,fileName:file?.name,documentCategory:documentKind});
      const autoCompareSummary = documentCategory==="ccr"?summarizeUploadedCovenant(extractedText, governingDocumentRecords(docs).length):[];
      const statusLabel =
        DOC_STATUS_OPTIONS.find((opt) => opt.value === status)?.label || "Uploaded for review";

      onAddDocument({
        id: documentId,
        documentCategory,
        year: year.trim() || "N/A",
        title: title.trim(),
        preparer: preparer.trim() || "Uploaded by HOA admin",
        filed: filed.trim() || todayLabel(),
        ref: ref.trim() || "Owner portal upload",
        status,
        statusLabel,
        source: "uploaded",
        uploadedBy: user.name,
        uploadedAt: todayLabel(),
        fileName: file?.name || "",
        fileType: file?.type || "",
        fileSizeBytes: file?.size || 0,
        fileDataUrl,
        fileAssetKey,
        externalUrl: normalizedExternalUrl,
        attachmentNotice,
        notes: notes.trim(),
        sections: notes.trim() ? [{ heading: "Admin summary", text: notes.trim() }] : [],
        analysisText,
        autoCompareSummary,
      });

      setSuccess(documentCategory!=="ccr"?"Architectural document saved in Architectural Review.":fileDataUrl
        ? "Covenant uploaded and added to CC&R Documents with automatic comparison summary."
        : fileAssetKey
          ? "Covenant uploaded. Large file stored in browser for read-only viewing."
          : "Covenant record saved. Residents can use the external URL for read-only viewing.");
      setAnalysisDiagnostics(diagnosticsMessage);
      resetForm();
    } catch (err) {
      setError(err?.message || "Upload failed. Please try again.");
      setAnalysisDiagnostics("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div style={S.alert("info")}>
        <strong>Admin tools:</strong> upload owner-visible documents here. ACC Guidelines and Building Requirements are organized in Architectural Review; use that page to confirm or change the document type.
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <div style={S.card}>
          <div style={S.cardTitle}>Upload owner-visible document</div>
          {error && <div style={S.alert("danger")}>{error}</div>}
          {success && <div style={S.alert("success")}>{success}</div>}
          {analysisDiagnostics && <div style={S.alert("info")}>{analysisDiagnostics}</div>}
          <form onSubmit={saveDocument}>
            {React.createElement("label",{style:{display:"grid",gap:6,marginBottom:12}},"Document type",React.createElement("select",{style:S.select,value:documentKind,onChange:e=>setDocumentKind(e.target.value)},React.createElement("option",{value:"auto"},"Detect from title / filename"),React.createElement("option",{value:"ccr"},"CC&R"),React.createElement("option",{value:"acc_guidelines"},"ACC Guidelines"),React.createElement("option",{value:"building_requirements"},"Building Requirements")))}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
              <div>
                <label style={S.label}>Document year</label>
                <input style={S.input} value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. 2026" />
              </div>
              <div>
                <label style={S.label}>Status tag</label>
                <select style={S.select} value={status} onChange={(e) => setStatus(e.target.value)}>
                  {DOC_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={S.label}>Title</label>
              <input style={S.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Declaration title" />
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={S.label}>Preparer / source</label>
              <input style={S.input} value={preparer} onChange={(e) => setPreparer(e.target.value)} placeholder="Law firm, board, owner group, etc." />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 12 }}>
              <div>
                <label style={S.label}>Filed date</label>
                <input style={S.input} value={filed} onChange={(e) => setFiled(e.target.value)} placeholder="e.g. Aug 25, 2026" />
              </div>
              <div>
                <label style={S.label}>Reference</label>
                <input style={S.input} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Deed book / page / county" />
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={S.label}>Upload document file (PDF, DOCX, TXT)</label>
              <input
                style={{ ...S.input, padding: "7px 10px" }}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.rtf,.md"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                Files up to {formatMegabytes(MAX_INLINE_ATTACHMENT_BYTES)} are embedded directly. Larger files up to {formatMegabytes(MAX_UPLOAD_BYTES)} are stored in browser storage for read-only viewing.
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={S.label}>External document URL (optional, recommended for large files)</label>
              <input
                style={S.input}
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://... link residents can open"
              />
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                Optional fallback link, especially useful when the document must also be viewable from other devices.
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={S.label}>Admin notes (optional)</label>
              <textarea
                style={S.textarea}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context, legal notes, or committee summary to display with the upload."
              />
            </div>
            <button type="submit" style={{ ...S.btn("primary"), marginTop: 12 }} disabled={isSaving}>
              {isSaving ? "Uploading..." : "Upload and publish to Documents"}
            </button>
          </form>
        </div>

        <div style={S.card}>
          <div style={S.cardTitle}>Uploaded documents</div>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
            {uploadedDocs.length} uploaded by admins
          </div>
          <button
            style={{ ...S.btn("stone"), marginBottom: 10, padding: "7px 12px", fontSize: 12 }}
            onClick={runConsolidation}
          >
            Consolidate duplicate entries
          </button>
          {uploadedDocs.length === 0 && (
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6 }}>
              No uploads yet. Use the form to add existing covenants and make them available to owners.
            </div>
          )}
          {uploadedDocs.map((doc) => (
            <div key={doc.id} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", marginBottom: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: C.forest }}>{doc.title}</div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                {doc.year} · {doc.fileName || (doc.externalUrl ? "External link only" : "No attachment")} · {doc.uploadedAt || "Unknown"}
              </div>
              {!doc.fileDataUrl && doc.attachmentNotice && (
                <div style={{ fontSize: 11, color: C.amber, marginTop: 6 }}>{doc.attachmentNotice}</div>
              )}
              <button
                style={{ ...S.btn("outline"), marginTop: 8, padding: "6px 10px", fontSize: 12 }}
                onClick={() => onDeleteDocument(doc.id)}
              >
                Remove upload
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── COMPARISON PAGE ──────────────────────────────────────────────────────────
function CovenantReportButton({docs,record}) {
  const [error,setError]=useState("");
  const download=()=>{
    setError("");
    try {
      const html=buildCovenantReport({analysis:buildUploadDrivenAnalysisModel(docs),record,domains:COVENANT_RISK_DOMAINS});
      const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
      const link=document.createElement("a");
      link.href=url;link.download="communityportal-covenant-comparison-report.html";
      document.body.appendChild(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }catch{setError("Could not generate the report. Please try again.");}
  };
  return <div style={{...S.card,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
    <div><div style={S.cardTitle}>Comparison and risk report</div><div style={{fontSize:13,color:C.muted}}>Includes all uploaded comparison columns, published findings when available, and assessment coverage. Open the downloaded report and print or save as PDF.</div>{error&&<p role="alert" style={{color:C.danger}}>{error}</p>}</div>
    <button type="button" style={S.btn("primary")} onClick={download}>Generate report</button>
  </div>;
}
function ComparisonPage({ docs, publishedReview }) {
  const analysis=buildUploadDrivenAnalysisModel(docs);
  const [mode,setMode]=useState(()=>typeof window!=="undefined"&&window.innerWidth<=MOBILE_BREAKPOINT_PX?"topics":"table");
  const [selection,setSelection]=useState(null);
  const indexes=analysis.columns.map((_,i)=>i).filter(i=>selection===null||selection.includes(analysis.columns[i].id));
  const toggle=id=>setSelection(previous=>{
    const active=previous===null?analysis.columns.map(c=>c.id):previous;
    return active.includes(id)?active.filter(x=>x!==id):[...active,id];
  });
  const risk={
    critical:{label:"Critical signal",c:C.danger,bg:C.dangerLight},
    high:{label:"High signal",c:"#9A3412",bg:"#FFEDD5"},
    medium:{label:"Review needed",c:C.amber,bg:C.amberLight},
    low:{label:"Low signal",c:C.muted,bg:C.parchmentDark},
  };
  const insightRows=analysis.rows.filter(row=>row.risk==="critical"||row.risk==="high").slice(0,3);
  const hasPublished=publishedReview?.state==="published"&&!!publishedReview.review;
  if(!analysis.docs.length&&!hasPublished)return <div style={S.alert("info")}><strong>Upload-driven comparison is waiting for source files.</strong> Upload owner-visible documents in Admin Tools to generate a preliminary comparison.</div>;
  return <div>
    <CovenantReportButton docs={docs} record={publishedReview}/>
    {hasPublished&&<ReviewPublishedSection kind="comparison" record={publishedReview}/>}
    {!!analysis.docs.length&&<>
      <div style={S.alert("warn")}><strong>Preliminary keyword preview — not an AI legal review:</strong> these signals can be incomplete or inaccurate. Do not infer missing clauses or agreement from failed extraction. Recommendations are suggestions for review, not adopted standards.</div>
      {insightRows.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(220px,100%),1fr))",gap:12,marginBottom:12}}>
        {insightRows.map(row=>{const ri=risk[row.risk]||risk.medium;return <div key={row.topic} style={{...S.card,marginBottom:0,borderTop:"3px solid "+ri.c}}><div style={{fontWeight:700,fontSize:13,color:ri.c,marginBottom:6}}>{row.topic}</div><div style={{fontSize:12,color:C.muted,lineHeight:1.6}}>{row.riskReason}</div></div>;})}
      </div>}
      <div style={S.card}>
        <div style={S.cardTitle}>Compare covenant provisions</div>
        <p style={{fontSize:13,color:C.muted}}>{indexes.length} of {analysis.columns.length} uploaded documents shown. Select any combination, or compare all. Reports always include every document. Risk signals and suggested actions refer to all uploaded documents.</p>
        <div role="group" aria-label="Comparison layout" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
          <button type="button" aria-pressed={mode==="table"} style={S.btn(mode==="table"?"primary":"outline")} onClick={()=>setMode("table")}>Side by side</button>
          <button type="button" aria-pressed={mode==="topics"} style={S.btn(mode==="topics"?"primary":"outline")} onClick={()=>setMode("topics")}>By provision</button>
        </div>
        <details>
          <summary style={{cursor:"pointer",fontWeight:600,color:C.forest}}>Select documents to display</summary>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"10px 0"}}>
            <button type="button" style={S.btn("outline")} onClick={()=>setSelection(null)}>Show all</button>
            {analysis.columns.length>3&&<button type="button" style={S.btn("outline")} onClick={()=>setSelection(analysis.columns.slice(0,3).map(c=>c.id))}>First three</button>}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(200px,100%),1fr))",gap:8}}>
            {analysis.columns.map((col,i)=><label key={col.id+"-"+i} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:13,overflowWrap:"anywhere"}}><input type="checkbox" checked={indexes.includes(i)} onChange={()=>toggle(col.id)}/>{col.label}</label>)}
          </div>
        </details>
      </div>
      {indexes.length===0?<div style={S.alert("info")}>Choose at least one document to display.</div>:mode==="table"?<div style={{...S.card,padding:0,overflow:"hidden"}}>
        <p style={{padding:"10px 12px",margin:0,fontSize:12,color:C.muted}}>Scroll horizontally to view more documents and the suggested action. The provision column stays visible.</p>
        <div tabIndex={0} role="region" aria-label="Scrollable covenant comparison table" style={{overflow:"auto",maxHeight:"70vh"}}>
          <table style={{...S.table,borderCollapse:"separate",borderSpacing:0,tableLayout:"fixed",minWidth:162+indexes.length*205+360}}>
            <thead><tr>
              <th scope="col" style={{...S.th,position:"sticky",top:0,left:0,zIndex:4,width:150}}>Provision</th>
              {indexes.map(i=><th scope="col" key={analysis.columns[i].id+"-"+i} style={{...S.th,position:"sticky",top:0,zIndex:2,width:205,overflowWrap:"anywhere"}}>{analysis.columns[i].label}</th>)}
              <th scope="col" style={{...S.th,position:"sticky",top:0,zIndex:2,width:120}}>Keyword signal</th>
              <th scope="col" style={{...S.th,position:"sticky",top:0,zIndex:2,width:240}}>Suggested action</th>
            </tr></thead>
            <tbody>{analysis.rows.map((row,idx)=>{const ri=risk[row.risk]||risk.medium;const bg=idx%2===0?C.white:C.parchment;return <tr key={row.topic+"-"+idx} style={{background:bg}}>
              <th scope="row" style={{...S.td,textAlign:"left",fontWeight:700,fontSize:12,color:C.forest,position:"sticky",left:0,zIndex:1,background:bg,boxShadow:"2px 0 3px #0001",overflowWrap:"anywhere"}}>{row.topic}</th>
              {indexes.map(i=><td key={i} style={{...S.td,overflowWrap:"anywhere"}}>{row.values[i]}</td>)}
              <td style={S.td}><span style={S.badge(ri.c,ri.bg)}>{ri.label}</span><div style={{fontSize:12,marginTop:6}}>{row.riskReason}</div></td>
              <td style={{...S.td,color:C.forest,borderLeft:"2px solid "+C.stone,overflowWrap:"anywhere"}}>{row.recommendation}</td>
            </tr>;})}</tbody>
          </table>
        </div>
      </div>:<div>{analysis.rows.map((row,idx)=>{const ri=risk[row.risk]||risk.medium;return <section key={row.topic+"-"+idx} style={{...S.card,borderTop:"3px solid "+ri.c}}><h3 style={S.cardTitle}>{row.topic}</h3><span style={S.badge(ri.c,ri.bg)}>{ri.label}</span><p style={{fontSize:13,color:C.muted}}>{row.riskReason}</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(200px,100%),1fr))",gap:10}}>{indexes.map(i=><div key={i} style={{background:C.parchment,border:"1px solid "+C.border,borderRadius:6,padding:12,overflowWrap:"anywhere"}}><strong style={{fontSize:13,color:C.forest}}>{analysis.columns[i].label}</strong><p style={{fontSize:13,lineHeight:1.6,marginBottom:0}}>{row.values[i]}</p></div>)}</div><p style={{fontSize:13,marginBottom:0}}><strong>Suggested action:</strong> {row.recommendation}</p></section>;})}</div>}
    </>}
  </div>;
}

// ── PROPOSED UNIFIED CC&R PAGE ───────────────────────────────────────────────
function ProposedCovenantPage() {
  const strategy = [
    {
      phase: "1. Validate legal foundation",
      detail:
        "Finalize attorney memo confirming lawful adoption pathway, required notice periods, and recording requirements for all 200 lots.",
    },
    {
      phase: "2. Publish one plain-language draft",
      detail:
        "Release one consolidated CC&R draft with change tracking from 2008, 2014, and 2021 documents so owners can see every difference.",
    },
    {
      phase: "3. Owner comment and refinement",
      detail:
        "Collect lot-owner comments in the portal and by certified mail response cards, then issue a revised draft with response notes.",
    },
    {
      phase: "4. Certified vote execution",
      detail:
        "Issue ballot package to every owner, allow proxy voting, and complete attorney-supervised tabulation against the 2/3-of-all-lots threshold.",
    },
    {
      phase: "5. Record and enforce one standard",
      detail:
        "Record the approved declaration in county records and retire legacy ambiguity so one enforceable covenant applies to all lots.",
    },
  ];

  const proposedArticles = [
    {
      article: "Article 1 — Community-Wide Applicability",
      summary:
        "One declaration binds all lots and supersedes inconsistent provisions from prior instruments upon valid adoption and recording.",
      source: "Resolves 2008 / 2014 / 2021 patchwork and title ambiguity.",
    },
    {
      article: "Article 2 — Amendment & Voting Standard",
      summary:
        "Any amendment requires affirmative approval of two-thirds (2/3) of all lots (134 of 200), not just a meeting quorum.",
      source: "Uses the stricter 2021 threshold to prevent low-turnout governance changes.",
    },
    {
      article: "Article 3 — Leasing and Short-Term Rental (STR) Rule",
      summary:
        "No rentals under 12 months unless the community later approves a regulated Short-Term Rental (STR) framework by the same 2/3 standard.",
      source: "Restores original 2008 long-term leasing posture while creating explicit, enforceable STR clarity.",
    },
    {
      article: "Article 4 — Nuisance, Safety, and Conduct",
      summary:
        "Adds explicit standards for noise, large parties, illegal drug activity, and parking obstruction. Wildlife-specific language is reserved for a future CC&R amendment.",
      source: "Responds to owner concerns and closes enforcement gaps in current documents.",
    },
    {
      article: "Article 5 — Assessment Guardrails",
      summary:
        "Annual assessment increases above 15% require owner approval; ordinary increases remain board-managed for operational continuity.",
      source: "Balances 2014 owner protections with practical HOA operations.",
    },
    {
      article: "Article 6 — Dispute Resolution",
      summary:
        "Mandatory mediation before litigation, while keeping a supermajority owner threshold for major litigation decisions.",
      source: "Combines 2008 mediation-first posture with stronger community oversight.",
    },
  ];

  return (
    <div>
      <div style={S.alert("info")}>
        <strong>Draft proposal for One Community Covenant:</strong> this page presents the unified CC&R structure owners are being asked to evaluate. Final legal text will follow attorney markup and owner feedback.
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>What changes if we do nothing?</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginTop: 10 }}>
          {[
            {
              title: "No single enforceable Short-Term Rental (STR) rule",
              detail:
                "Some lots remain unrestricted while others are restricted, increasing conflict, perceived unfairness, and enforcement failures.",
              color: C.danger,
            },
            {
              title: "Higher sale and financing friction",
              detail:
                "Conflicting covenants continue to trigger lender/title scrutiny, delaying closings and adding legal cost for owners.",
              color: "#9A3412",
            },
            {
              title: "Governance legitimacy risk",
              detail:
                "Selective enforcement weakens trust in the HOA and increases legal disputes over board authority.",
              color: C.amber,
            },
          ].map((item, idx) => (
            <div key={idx} style={{ border: `1px solid ${C.border}`, borderTop: `3px solid ${item.color}`, borderRadius: 8, padding: "12px 14px", background: C.white }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: item.color, marginBottom: 6 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6 }}>{item.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Proposed unified CC&R articles</div>
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={{ ...S.th, minWidth: 220 }}>Proposed article</th>
                <th style={{ ...S.th, minWidth: 320 }}>Summary</th>
                <th style={{ ...S.th, minWidth: 280 }}>Why this provision exists</th>
              </tr>
            </thead>
            <tbody>
              {proposedArticles.map((row, i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? C.white : C.parchment }}>
                  <td style={{ ...S.td, fontWeight: 700, color: C.forest }}>{row.article}</td>
                  <td style={S.td}>{row.summary}</td>
                  <td style={{ ...S.td, color: C.muted }}>{row.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Strategy to get to One Community Covenant</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10, marginTop: 10 }}>
          {strategy.map((step, i) => (
            <div key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px", background: C.parchment }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: C.forest, marginBottom: 4 }}>{step.phase}</div>
              <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6 }}>{step.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── STR PAGE ─────────────────────────────────────────────────────────────────
function STRPage({ user, votes, voteLedger, onVote, totalLots, votesNeeded }) {
  const votingLots = normalizeUserLots(user).filter((lot) => lot !== "ADMIN");
  const canVote = isPrimaryVoter(user);
  const lotChoices = votingLots.map((lot) => voteLedger[lot] || store.get(`vote_${lot}`) || null);
  const allUnvoted = lotChoices.every((choice) => !choice);
  const uniformChoice = !allUnvoted && lotChoices.every((choice) => choice && choice === lotChoices[0]);
  const userVoted = allUnvoted ? null : uniformChoice ? lotChoices[0] : "mixed";
  const notVotedLots = Math.max(totalLots - (votes.eliminate + votes.permit + votes.undecided), 0);
  const lotChoiceMap = votingLots.reduce((acc, lot, idx) => {
    acc[lot] = lotChoices[idx] || null;
    return acc;
  }, {});
  const reasons = [
    { icon:"🚗", title:"Increased traffic and parking", text:"Short-term rental guests unfamiliar with private mountain roads park on roadways, block shared driveways, and generate traffic volumes the infrastructure was not designed for. Our private roads — maintained at owner expense — experience accelerated wear." },
    { icon:"🔊", title:"Noise, parties, and disturbances", text:"Vacation renters operate on a different code of conduct than permanent residents and long-term tenants. Late-night parties, amplified music, and large gatherings that violate our nuisance provisions are consistently reported near STR properties. Enforcement is difficult when the owner isn't present." },
    { icon:"🐻", title:"Wildlife-area stewardship", text:"STR guests may be unfamiliar with mountain-community wildlife expectations such as secure garbage and outdoor food handling. These standards are important but will be addressed as a future CC&R amendment topic rather than in the current STR decision language." },
    { icon:"🏘", title:"Community character and property values", text:"Community HOA was designed as a residential community — not a resort destination. When neighboring lots operate as hotels with rotating occupants, the character of the surrounding properties changes. Long-term studies consistently show mixed residential/STR neighborhoods experience higher property value volatility." },
    { icon:"⚖", title:"Enforcement and liability", text:"The HOA has limited enforcement capacity. Every STR guest who violates a rule requires the Association to identify them, trace them to an owner, and pursue enforcement — while the owner may be hundreds of miles away. The Association's liability exposure from guest incidents is also heightened when the lot is functioning commercially." },
    { icon:"🏛", title:"Legal history — STRs were never permitted", text:"The original 2008 declaration required all leases to be for at least one year, effectively prohibiting short-term rentals before Airbnb existed. No owner has ever had a legally clear right to operate an STR in Community HOA. The unified CC&R makes explicit what the community intended from the beginning." },
  ];
  return (
    <div>
      <div style={S.alert("warn")}>
        <strong>Short-Term Rental (STR) &amp; Unified CC&amp;R Vote:</strong> this section captures each lot's STR policy preference as part of the one-community covenant adoption effort.
      </div>
      <div style={{ ...S.card, background:`linear-gradient(135deg, ${C.dangerLight}, #FFF7ED)`, border:`1px solid ${C.danger}` }}>
        <div style={{ fontFamily:"Georgia,serif", fontSize:18, fontWeight:"bold", color:C.danger, marginBottom:8 }}>Short-Term Rentals — The Central Issue</div>
        <p style={{ fontSize:13, color:C.ink, lineHeight:1.7, margin:"0 0 12px" }}>Our attorney has confirmed: <strong>owners whose chain of title only includes the 2014 declaration have no enforceable short-term rental restriction today.</strong> Georgia courts will not imply a restriction that is not in an owner's title. Without a unified CC&R, Community HOA cannot establish a consistent, community-wide STR rule — whether permissive or restrictive.</p>
        <p style={{ fontSize:13, color:C.ink, lineHeight:1.7, margin:0 }}>This is the third attempt to solve this problem. The 2021 consent-form effort and the 2026 draft revision both fell short. Your vote below determines whether the unified CC&R eliminates short-term rentals or permits them with regulation. <strong>Every lot owner's voice matters — this is why we need 100% engagement.</strong></p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(190px, 1fr))", gap:12, marginBottom:20 }}>
        {[
          { label:"Eliminate STRs", count:votes.eliminate, pct:Math.round((votes.eliminate/totalLots)*100), color:C.danger, desc:"No rentals shorter than 12 months. Clear prohibition with 18-month transition for current operators." },
          { label:"Permit with regulation", count:votes.permit, pct:Math.round((votes.permit/totalLots)*100), color:C.stone, desc:"7-night minimum, HOA registration, $1M insurance, occupancy limits, strict nuisance enforcement." },
          { label:"Undecided response", count:votes.undecided, pct:Math.round((votes.undecided/totalLots)*100), color:"#3B82F6", desc:"Owners who participated but need more time or information before choosing eliminate/permit." },
          { label:"Not yet voted", count:notVotedLots, pct:Math.round((notVotedLots/totalLots)*100), color:C.parchmentDark, desc:"Owners who have not yet submitted any preference. Your voice is needed." },
        ].map((v,i) => (
          <div key={i} style={{ background:C.white, border:`2px solid ${v.color}`, borderRadius:8, padding:"16px 20px" }}>
            <div style={{ fontSize:28, fontWeight:700, fontFamily:"Georgia,serif", color:v.color }}>{v.count}</div>
            <div style={{ fontWeight:600, fontSize:13, marginBottom:6, color:C.ink }}>{v.label}</div>
            <div style={{ fontSize:12, color:C.muted, lineHeight:1.5, marginBottom:8 }}>{v.desc}</div>
            <div style={S.meter}><div style={S.meterFill(v.pct, v.color)}/></div>
            <div style={{ fontSize:11, color:C.muted }}>{v.pct}% of {totalLots} lots</div>
          </div>
        ))}
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Six reasons Community HOA needs a clear STR restriction</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))", gap:12, marginTop:12 }}>
          {reasons.map((r,i) => (
            <div key={i} style={{ background:C.parchment, borderRadius:6, padding:"14px 16px", borderLeft:`3px solid ${C.stone}` }}>
              <div style={{ fontSize:18, marginBottom:4 }}>{r.icon}</div>
              <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:4 }}>{r.title}</div>
              <div style={{ fontSize:12, color:C.muted, lineHeight:1.65 }}>{r.text}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Cast your STR policy vote for the unified CC&R package</div>
        <div style={S.alert("info")}>
          <strong>Vote context:</strong> this ballot records each lot's preference on STR policy as part of the one-community CC&R effort. Final adoption of one unified declaration still requires the community-wide 2/3 threshold ({votesNeeded} lots).
        </div>
        {!canVote && (
          <div style={S.alert("warn")}>
            This login is set as <strong>{accessRoleLabel(user.accessRole)}</strong>. Voting is restricted to the designated primary voter for each lot, but you can still add community comments.
          </div>
        )}
        {votingLots.length > 1 && (
          <div style={S.alert("info")}>
            You are currently voting for <strong>{votingLots.length} lots</strong> ({votingLots.join(", ")}). Use per-lot controls below for separate votes, or quick actions to apply one choice across all listed lots.
          </div>
        )}
        {userVoted ? (
          <div style={userVoted === "mixed" ? S.alert("warn") : S.alert("success")}>
            <strong>
              {userVoted === "mixed"
                ? "Your listed lots currently have mixed selections."
                : `Your vote has been recorded: "${userVoted === "eliminate" ? "Eliminate STRs" : userVoted === "permit" ? "Permit with regulation" : "Undecided"}".`}
            </strong>{" "}
            You can change your vote at any time before the formal ballot closes. Thank you for participating.
          </div>
        ) : (
          <div style={S.alert("info")}>This is a preliminary preference survey — not the formal legal vote. Results inform the working group's drafting process. The formal certified-mail ballot will follow attorney review and draft completion.</div>
        )}
        {votingLots.length > 1 && (
          <div style={{ marginTop: 10, marginBottom: 4 }}>
            <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>Per-lot voting status</div>
            <div style={{ display: "grid", gap: 8 }}>
              {votingLots.map((lot) => (
                <div key={lot} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", background: C.white }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 10 }}>
                    <div style={{ fontWeight: 700, color: C.forest, fontSize: 13 }}>{lot}</div>
                    <span style={S.badge(lotChoiceMap[lot] ? C.success : C.muted, lotChoiceMap[lot] ? C.successLight : C.parchmentDark)}>
                      {choiceLabel(lotChoiceMap[lot])}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      style={{ ...S.btn(lotChoiceMap[lot] === "eliminate" ? "danger" : "outline"), padding: "6px 10px", fontSize: 12 }}
                      onClick={() => canVote && onVote("eliminate", lot)}
                      disabled={!canVote}
                    >
                      Eliminate
                    </button>
                    <button
                      style={{ ...S.btn(lotChoiceMap[lot] === "permit" ? "stone" : "outline"), padding: "6px 10px", fontSize: 12 }}
                      onClick={() => canVote && onVote("permit", lot)}
                      disabled={!canVote}
                    >
                      Permit
                    </button>
                    <button
                      style={{ ...S.btn(lotChoiceMap[lot] === "undecided" ? "ghost" : "outline"), padding: "6px 10px", fontSize: 12 }}
                      onClick={() => canVote && onVote("undecided", lot)}
                      disabled={!canVote}
                    >
                      Undecided
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div style={{ display:"flex", gap:12, marginTop:16, flexWrap:"wrap" }}>
          <button style={{ ...S.btn(userVoted==="eliminate" ? "danger" : "outline"), borderColor: userVoted==="eliminate" ? C.danger : C.forest, color: userVoted==="eliminate" ? C.white : C.forest, background: userVoted==="eliminate" ? C.danger : "transparent", opacity: canVote ? 1 : 0.55 }} onClick={() => canVote && onVote("eliminate")} disabled={!canVote}>
            🚫 {votingLots.length > 1 ? "Apply to all lots: eliminate STRs" : "Eliminate STRs — prohibit rentals under 12 months"}
          </button>
          <button style={{ ...S.btn("outline"), borderColor: userVoted==="permit" ? C.stoneDark : C.border, background: userVoted==="permit" ? C.stone : "transparent", color: userVoted==="permit" ? C.white : C.ink, opacity: canVote ? 1 : 0.55 }} onClick={() => canVote && onVote("permit")} disabled={!canVote}>
            📋 {votingLots.length > 1 ? "Apply to all lots: permit with regulation" : "Permit with regulation — 7-night minimum + rules"}
          </button>
          <button style={{ ...S.btn("ghost"), background: userVoted==="undecided" ? C.parchmentDark : "transparent", border:`1px solid ${C.border}`, opacity: canVote ? 1 : 0.55 }} onClick={() => canVote && onVote("undecided")} disabled={!canVote}>
            ❓ {votingLots.length > 1 ? "Apply to all lots: undecided" : "Undecided — need more information"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── RISKS PAGE ───────────────────────────────────────────────────────────────
function RisksPage({ docs }) {
  const analysis = buildUploadDrivenAnalysisModel(docs);
  const severityStyle = {
    critical: { label: "Critical", color: C.danger, bg: C.dangerLight },
    high: { label: "High", color: "#9A3412", bg: "#FFEDD5" },
    medium: { label: "Medium", color: C.amber, bg: C.amberLight },
    low: { label: "Low", color: C.success, bg: C.successLight },
  };
  const riskCards = analysis.risks.length > 0
    ? analysis.risks
    : [{
      title: "No conflict signal captured — review required",
      risk: "medium",
      detail: "Keyword signals cannot establish that the documents agree.",
      recommendation: "Continue documenting board decisions and keep uploads current.",
    }];

  if (analysis.docs.length === 0) {
    return (
      <div>
        <div style={S.alert("info")}>
          <strong>No upload-driven risks yet.</strong> Upload owner-visible documents to generate risk-of-inaction and conflict signals for your HOA.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={S.alert("danger")}>
        <strong>Preliminary keyword risk signals — not an AI legal review:</strong> missing text is not proof of legal risk. A source-based review and administrator approval are required.
      </div>
      {riskCards.map((risk, idx) => {
        const style = severityStyle[risk.risk] || severityStyle.medium;
        return (
          <div key={`${risk.title}-${idx}`} style={{ ...S.card, borderLeft: `4px solid ${style.color}`, background: style.bg }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span style={S.badge(style.color, "transparent")}>{style.label} risk</span>
            </div>
            <div style={{ fontFamily: "Georgia,serif", fontSize: 16, fontWeight: "bold", color: style.color, margin: "8px 0 6px" }}>
              {risk.title}
            </div>
            <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.7 }}>{risk.detail}</div>
            <div style={{ marginTop: 8, fontSize: 12, color: C.forest }}>
              <strong>Recommended action:</strong> {risk.recommendation}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── COMMENTS PAGE ────────────────────────────────────────────────────────────
function CommentsPage({ user, comments, onAdd, onUpdate, onDelete }) {
  const [formTopic, setFormTopic] = useState("str");
  const [formStance, setFormStance] = useState("");
  const [formConcern, setFormConcern] = useState(commentConcernOptionsForTopic("str")[0]);
  const [filterTopic, setFilterTopic] = useState("all");
  const [filterStance, setFilterStance] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState("");
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editTopic, setEditTopic] = useState("general");
  const [editStance, setEditStance] = useState("neutral");
  const [editConcern, setEditConcern] = useState(commentConcernOptionsForTopic("general")[0]);
  const [editText, setEditText] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState(null);
  const [editErr, setEditErr] = useState("");
  const filtered = comments.filter(c => (filterTopic==="all" || c.topic===filterTopic) && (filterStance==="" || c.stance===filterStance));
  const topicLabels = COMMENT_TOPIC_OPTIONS.reduce((acc, topic) => {
    acc[topic.value] = topic.label;
    return acc;
  }, {});
  const stanceOptions = commentStanceOptionsForTopic(formTopic);
  const concernOptions = commentConcernOptionsForTopic(formTopic);
  const editStanceOptions = commentStanceOptionsForTopic(editTopic);
  const editConcernOptions = commentConcernOptionsForTopic(editTopic);
  const stanceColors = {
    restrict:{ c:C.danger, bg:C.dangerLight, label:"Supports stricter standards" },
    permit:{ c:C.stoneDark, bg:"#FEF3C7", label:"Supports more flexibility" },
    neutral:{ c:C.muted, bg:C.parchmentDark, label:"Neutral / question" },
  };
  const canEditComment = (comment) => userCanManageComment(user, comment);
  useEffect(() => {
    setFormConcern((current) => (concernOptions.includes(current) ? current : concernOptions[0]));
  }, [formTopic]);
  useEffect(() => {
    const stanceValues = stanceOptions.map((option) => option.value);
    setFormStance((current) => (current && stanceValues.includes(current) ? current : ""));
  }, [formTopic]);
  useEffect(() => {
    if (!editingCommentId) return;
    setEditConcern((current) => (editConcernOptions.includes(current) ? current : editConcernOptions[0]));
    const stanceValues = editStanceOptions.map((option) => option.value);
    setEditStance((current) => (current && stanceValues.includes(current) ? current : "neutral"));
  }, [editTopic, editingCommentId]);
  const submit = (e) => {
    e.preventDefault();
    if (text.trim().length < 20) return;
    setSubmitting(true);
    setTimeout(() => {
      onAdd({
        id:Date.now(),
        lot:user.lot,
        lots: normalizeUserLots(user),
        userId: user.userId,
        name:user.name,
        ts:todayLabel(),
        topic:formTopic,
        stance: formStance || "neutral",
        concern: formConcern,
        text:text.trim(),
      });
      setText(""); setFormStance(""); setDone("Comment posted. Thank you."); setSubmitting(false);
      setTimeout(() => setDone(""), 4000);
    }, 600);
  };
  const startEdit = (comment) => {
    const nextTopic = COMMENT_TOPIC_OPTIONS.some((topic) => topic.value === comment?.topic) ? comment.topic : "general";
    const nextStanceOptions = commentStanceOptionsForTopic(nextTopic);
    const nextConcernOptions = commentConcernOptionsForTopic(nextTopic);
    setEditingCommentId(comment?.id ?? null);
    setEditTopic(nextTopic);
    setEditStance(nextStanceOptions.some((option) => option.value === comment?.stance) ? comment.stance : "neutral");
    setEditConcern(nextConcernOptions.includes(comment?.concern) ? comment.concern : nextConcernOptions[0]);
    setEditText(String(comment?.text || ""));
    setEditErr("");
    setDone("");
  };
  const cancelEdit = () => {
    setEditingCommentId(null);
    setEditErr("");
  };
  const saveEdit = (comment) => {
    if (!comment || editBusy) return;
    if (editText.trim().length < 20) {
      setEditErr("Comment must be at least 20 characters.");
      return;
    }
    setEditBusy(true);
    setEditErr("");
    setTimeout(() => {
      const result = onUpdate?.(comment.id, {
        topic: editTopic,
        stance: editStance || "neutral",
        concern: editConcern,
        text: editText.trim(),
      });
      if (result?.error) {
        setEditErr(result.error);
        setEditBusy(false);
        return;
      }
      setEditingCommentId(null);
      setEditBusy(false);
      setDone("Comment updated successfully.");
      setTimeout(() => setDone(""), 4000);
    }, 300);
  };
  const deleteComment = (comment) => {
    if (!comment || deletingCommentId !== null) return;
    if (!userCanManageComment(user, comment)) {
      setEditErr("You can only delete your own comments.");
      return;
    }
    const confirmed = typeof window === "undefined"
      ? true
      : window.confirm("Delete this comment? This action cannot be undone.");
    if (!confirmed) return;
    setDeletingCommentId(comment.id);
    setEditErr("");
    setTimeout(() => {
      const result = onDelete?.(comment.id);
      if (result?.error) {
        setEditErr(result.error);
        setDeletingCommentId(null);
        return;
      }
      if (editingCommentId === comment.id) {
        setEditingCommentId(null);
      }
      setDeletingCommentId(null);
      setDone(result?.message || "Comment deleted.");
      setTimeout(() => setDone(""), 4000);
    }, 250);
  };
  return (
    <div>
      <div style={S.alert("info")}>
        <strong>Community comments topics include ACC Building Guidelines.</strong> Use the Topic dropdown to post feedback specifically on ACC standards, design rules, and approval process concerns.
      </div>
      <div style={{ ...S.card, marginBottom: 14 }}>
        <div style={S.cardTitle}>Quick topic select</div>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
          Choose the discussion focus before writing your comment.
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {COMMENT_TOPIC_OPTIONS.map((topic) => (
            <button
              key={topic.value}
              style={{ ...S.btn(formTopic === topic.value ? "stone" : "outline"), padding: "7px 12px" }}
              onClick={() => setFormTopic(topic.value)}
            >
              {topic.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(280px, 1fr))", gap:20 }}>
        <div>
          <div style={S.card}>
            <div style={S.cardTitle}>Add your comment</div>
            <p style={{ fontSize:13, color:C.muted, marginBottom:14, lineHeight:1.6 }}>Comments are attributed to your lot number. Be specific — detailed input helps the working group draft a covenant that reflects real community concerns.</p>
            {!!done && <div style={S.alert("success")}>{done}</div>}
            <form onSubmit={submit}>
              <div style={{ marginBottom:12 }}>
                <label style={S.label}>Topic</label>
                <select style={S.select} value={formTopic} onChange={e=>setFormTopic(e.target.value)}>
                  {COMMENT_TOPIC_OPTIONS.map((topic) => (
                    <option key={topic.value} value={topic.value}>{topic.label}</option>
                  ))}
                </select>
              </div>
              <div style={{ marginBottom:12 }}>
                <label style={S.label}>My position</label>
                <select style={S.select} value={formStance} onChange={e=>setFormStance(e.target.value)}>
                  <option value="">— Select —</option>
                  {stanceOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div style={{ marginBottom:12 }}>
                <label style={S.label}>Primary concern</label>
                <select style={S.select} value={formConcern} onChange={e=>setFormConcern(e.target.value)}>
                  {concernOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
              <div style={{ marginBottom:14 }}>
                <label style={S.label}>Your comment</label>
                <textarea style={S.textarea} placeholder="Share your perspective, concerns, or questions. Min 20 characters." value={text} onChange={e=>setText(e.target.value)}/>
                <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>Commenting as {user.name} · {user.lot}</div>
                {text.trim().length < 20 ? (
                  <div style={{ fontSize:12, color:C.amber, marginTop:6 }}>
                    {text.trim().length === 0
                      ? "Enter at least 20 characters to enable the Post comment button."
                      : `${20 - text.trim().length} more character${20 - text.trim().length === 1 ? "" : "s"} needed (minimum 20) to enable posting.`}
                  </div>
                ) : (
                  <div style={{ fontSize:12, color:C.success, marginTop:6 }}>Ready to post.</div>
                )}
              </div>
              <button type="submit" style={S.btn("primary")} disabled={submitting || text.trim().length < 20}>
                {submitting ? "Posting…" : "Post comment →"}
              </button>
            </form>
          </div>

          <div style={S.card}>
            <div style={S.cardTitle}>Filter comments</div>
            <div style={{ marginBottom:10 }}>
              <label style={S.label}>Topic</label>
              <select style={S.select} value={filterTopic} onChange={e=>setFilterTopic(e.target.value)}>
                <option value="all">All topics</option>
                {COMMENT_TOPIC_OPTIONS.map((topic) => (
                  <option key={topic.value} value={topic.value}>{topic.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={S.label}>Position</label>
              <select style={S.select} value={filterStance} onChange={e=>setFilterStance(e.target.value)}>
                <option value="">All positions</option>
                <option value="restrict">Supports stricter standards</option>
                <option value="permit">Supports more flexibility</option>
                <option value="neutral">Neutral / question</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontSize:13, color:C.muted, marginBottom:12 }}>{filtered.length} comment{filtered.length !== 1 ? "s" : ""} shown</div>
          {filtered.length === 0 && <div style={{ ...S.card, textAlign:"center", color:C.muted, fontSize:13, padding:32 }}>No comments match your filter. Be the first to comment on this topic.</div>}
          {filtered.map(c => {
            const sc = stanceColors[c.stance] || stanceColors.neutral;
            const isEditing = editingCommentId === c.id;
            const canEdit = canEditComment(c);
            return (
              <div key={c.id} style={{ ...S.card, marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, alignItems:"flex-start", gap:8, flexWrap:"wrap" }}>
                  <div style={{ minWidth: 180 }}>
                    <span style={{ fontWeight:700, fontSize:13, color:C.forest }}>{c.name}</span>
                    <span style={{ fontSize:12, color:C.muted, marginLeft:8 }}>{c.lot} · {c.ts}</span>
                    {c.editedAt && (
                      <span style={{ fontSize:11, color:C.muted, marginLeft:8 }}>
                        Edited {c.editedAt}
                      </span>
                    )}
                  </div>
                  <div style={{ display:"flex", gap:6, flexShrink:1, flexWrap:"wrap", justifyContent:"flex-end", marginLeft:"auto", maxWidth:"100%" }}>
                    <span style={{ ...S.badge(sc.c, sc.bg), maxWidth: "100%" }}>{sc.label}</span>
                    <span style={{ ...S.badge(C.muted, C.parchmentDark), maxWidth: "100%" }}>{topicLabels[c.topic] || c.topic}</span>
                    {c.concern && (
                      <span
                        style={{
                          ...S.badge("#4338CA", "#E0E7FF"),
                          maxWidth: "100%",
                          whiteSpace: "normal",
                          textTransform: "none",
                          letterSpacing: "0.02em",
                          lineHeight: 1.3,
                          wordBreak: "break-word",
                        }}
                      >
                        {c.concern}
                      </span>
                    )}
                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        style={{ ...S.btn("outline"), padding: "4px 8px", fontSize: 11 }}
                        onClick={() => startEdit(c)}
                      >
                        Edit
                      </button>
                    )}
                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        style={{ ...S.btn("danger"), padding: "4px 8px", fontSize: 11 }}
                        onClick={() => deleteComment(c)}
                        disabled={deletingCommentId === c.id}
                      >
                        {deletingCommentId === c.id ? "Deleting…" : "Delete"}
                      </button>
                    )}
                  </div>
                </div>
                {isEditing ? (
                  <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, background: C.parchment, padding: 10 }}>
                    {editErr && <div style={S.alert("danger")}>{editErr}</div>}
                    <div style={{ marginBottom: 10 }}>
                      <label style={S.label}>Topic</label>
                      <select style={S.select} value={editTopic} onChange={(event) => setEditTopic(event.target.value)} disabled={editBusy}>
                        {COMMENT_TOPIC_OPTIONS.map((topic) => (
                          <option key={topic.value} value={topic.value}>{topic.label}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <label style={S.label}>My position</label>
                      <select style={S.select} value={editStance} onChange={(event) => setEditStance(event.target.value)} disabled={editBusy}>
                        {editStanceOptions.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <label style={S.label}>Primary concern</label>
                      <select style={S.select} value={editConcern} onChange={(event) => setEditConcern(event.target.value)} disabled={editBusy}>
                        {editConcernOptions.map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <label style={S.label}>Your comment</label>
                      <textarea
                        style={S.textarea}
                        value={editText}
                        onChange={(event) => setEditText(event.target.value)}
                        disabled={editBusy}
                      />
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" style={{ ...S.btn("primary"), padding: "6px 10px" }} onClick={() => saveEdit(c)} disabled={editBusy || editText.trim().length < 20}>
                        {editBusy ? "Saving..." : "Save changes"}
                      </button>
                      <button type="button" style={{ ...S.btn("outline"), padding: "6px 10px" }} onClick={cancelEdit} disabled={editBusy}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize:13, color:C.ink, lineHeight:1.7 }}>{c.text}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── PROFILE PAGE ──────────────────────────────────────────────────────────────
function ProfilePage({ user, voteLedger, onUpdateProfile, onChangeVotingPassword }) {
  const [name, setName] = useState(user.name || "");
  const [lotsInput, setLotsInput] = useState(normalizeUserLots(user).filter((lot) => lot !== "ADMIN").join(", "));
  const [accessRole, setAccessRole] = useState(normalizeAccessRole(user.accessRole));
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const lots = normalizeUserLots(user).filter((lot) => lot !== "ADMIN");
  const normalizeLotInputDisplay = (value) => {
    const parsedLots = parseLotsInput(value).filter((lot) => lot !== "ADMIN");
    if (parsedLots.length === 0) return String(value || "");
    return parsedLots.join(", ");
  };

  const save = (e) => {
    e.preventDefault();
    const parsedLots = parseLotsInput(lotsInput).filter((lot) => lot !== "ADMIN");
    if (parsedLots.length === 0) {
      setErr("Please include at least one valid lot number.");
      setMsg("");
      return;
    }
    if (!name.trim()) {
      setErr("Please include your name.");
      setMsg("");
      return;
    }
    const updateError = onUpdateProfile({ name: name.trim(), lots: parsedLots, accessRole });
    if (updateError) {
      setErr(updateError);
      setMsg("");
      return;
    }
    const canonicalLotsInput = parsedLots.join(", ");
    if (canonicalLotsInput && canonicalLotsInput !== lotsInput) {
      setLotsInput(canonicalLotsInput);
    }
    setErr("");
    setMsg(
      normalizeAccessRole(accessRole) === ACCESS_ROLES.commentOnly
        ? "Profile saved. This account is comment-only and cannot cast official votes."
        : `Profile saved. Voting rights are now tied to ${parsedLots.length} lot${parsedLots.length === 1 ? "" : "s"}.`
    );
  };

  return (
    <div>
      <div style={S.alert("info")}>
        Keep your profile current. Primary-voter accounts can cast one vote per non-combined lot; comment-only accounts can participate in discussion without casting official votes.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        <div style={S.card}>
          <div style={S.cardTitle}>Resident profile</div>
          {err && <div style={S.alert("danger")}>{err}</div>}
          {msg && <div style={S.alert("success")}>{msg}</div>}
          <form onSubmit={save}>
            <div style={{ marginBottom: 12 }}>
              <label style={S.label}>Name</label>
              <input
                style={S.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoCapitalize="words"
                autoCorrect="on"
                enterKeyHint="next"
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={S.label}>Lot numbers</label>
              <input
                style={S.input}
                value={lotsInput}
                onChange={(e) => setLotsInput(e.target.value)}
                onBlur={() => setLotsInput(normalizeLotInputDisplay(lotsInput))}
                placeholder="e.g. Lot 36, Lot 37"
                autoCapitalize="none"
                autoCorrect="off"
                inputMode="text"
              />
              <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>
                Separate multiple lots with commas. Example: Lot 36, Lot 37.
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                Combined-lot support: entering Lot 26 or Lot 27 will save as Lot 27R, and Lot 28 or Lot 29 will save as Lot 29R.
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={S.label}>Access role</label>
              <select style={S.select} value={accessRole} onChange={(e) => setAccessRole(e.target.value)}>
                <option value={ACCESS_ROLES.primary}>Primary voter (official lot voting)</option>
                <option value={ACCESS_ROLES.commentOnly}>Comment-only household member</option>
              </select>
            </div>
            <button type="submit" style={S.btn("primary")}>Save profile</button>
          </form>
        </div>

        <div style={S.card}>
          <div style={S.cardTitle}>Current lot voting status</div>
          {lots.length === 0 && <div style={{ fontSize: 12, color: C.muted }}>No lots assigned.</div>}
          {lots.map((lot) => {
            const currentChoice = voteLedger[lot] || store.get(`vote_${lot}`) || null;
            return (
              <div key={lot} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: C.forest, fontSize: 13 }}>{lot}</div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Vote: {choiceLabel(currentChoice)}</div>
              </div>
            );
          })}
        </div>

        {normalizeAccessRole(user.accessRole) === ACCESS_ROLES.primary && lots.length > 0 && (
          <ChangeVotingPasswordCard onChangeVotingPassword={onChangeVotingPassword} />
        )}
      </div>
    </div>
  );
}

// Lets a signed-in primary voter rotate their own voting password.
function ChangeVotingPasswordCard({ onChangeVotingPassword }) {
  const [currentSecret, setCurrentSecret] = useState("");
  const [newSecret, setNewSecret] = useState("");
  const [confirmSecret, setConfirmSecret] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMsg("");
    setErr("");
    if (newSecret.length < MIN_LOGIN_SECRET_LENGTH) {
      setErr(`New password must be at least ${MIN_LOGIN_SECRET_LENGTH} characters.`);
      return;
    }
    if (newSecret !== confirmSecret) {
      setErr("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await onChangeVotingPassword?.({ currentSecret, newSecret });
      if (result?.error) {
        setErr(result.error);
        return;
      }
      setMsg(result?.message || "Voting password updated.");
      setCurrentSecret("");
      setNewSecret("");
      setConfirmSecret("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={S.card}>
      <div style={S.cardTitle}>Change voting password</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 10, lineHeight: 1.6 }}>
        Update the password used to cast votes for your lot(s). If you have forgotten your current
        password, sign out and use “Request an admin reset” on the sign-in screen.
      </div>
      {err && <div style={S.alert("danger")}>{err}</div>}
      {msg && <div style={S.alert("success")}>{msg}</div>}
      <form onSubmit={submit}>
        <div style={{ marginBottom: 12 }}>
          <label style={S.label}>Current password</label>
          <input
            style={S.input}
            type="password"
            value={currentSecret}
            onChange={(e) => setCurrentSecret(e.target.value)}
            disabled={busy}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={S.label}>New password</label>
          <input
            style={S.input}
            type="password"
            placeholder={`Minimum ${MIN_LOGIN_SECRET_LENGTH} characters`}
            value={newSecret}
            onChange={(e) => setNewSecret(e.target.value)}
            disabled={busy}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={S.label}>Confirm new password</label>
          <input
            style={S.input}
            type="password"
            value={confirmSecret}
            onChange={(e) => setConfirmSecret(e.target.value)}
            disabled={busy}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
        <button type="submit" style={S.btn("primary")} disabled={busy}>
          {busy ? "Updating..." : "Update voting password"}
        </button>
      </form>
    </div>
  );
}

// Admin card: review resident password reset requests and clear the relevant
// lot's voting password so the resident can set a new one at next sign-in.
function PasswordResetRequestsCard({ onFetchResetRequests, onResolveResetRequest, onClearLotPassword }) {
  const [requests, setRequests] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const result = await onFetchResetRequests?.();
      if (result?.error) {
        setErr(result.error);
        return;
      }
      setRequests(Array.isArray(result?.requests) ? result.requests : []);
      setLoaded(true);
    } finally {
      setBusy(false);
    }
  };

  const clearAndResolve = async (request) => {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const lots = Array.isArray(request?.lots) && request.lots.length > 0
        ? request.lots
        : String(request?.lot || "").split(",").map((value) => value.trim()).filter(Boolean);
      const cleared = [];
      for (const lot of lots) {
        const result = onClearLotPassword?.(lot);
        if (result?.error) {
          setErr(result.error);
          setBusy(false);
          return;
        }
        cleared.push(result?.message || `${lot} cleared.`);
      }
      const resolveResult = await onResolveResetRequest?.({ id: request.id, status: "resolved" });
      if (resolveResult?.error) {
        setErr(resolveResult.error);
        return;
      }
      setRequests((prev) => prev.filter((item) => item.id !== request.id));
      setMsg(`${cleared.join(" ")} Request marked resolved.`);
    } finally {
      setBusy(false);
    }
  };

  const dismiss = async (request) => {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const resolveResult = await onResolveResetRequest?.({ id: request.id, status: "denied" });
      if (resolveResult?.error) {
        setErr(resolveResult.error);
        return;
      }
      setRequests((prev) => prev.filter((item) => item.id !== request.id));
      setMsg("Request dismissed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={S.card}>
      <div style={S.cardTitle}>Password reset requests</div>
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
        Residents who forgot their voting password can request a reset from the sign-in screen. Clearing a
        request removes the stored password for the requested lot(s); the primary voter keeps their identity
        and sets a new password the next time they sign in.
      </div>
      {err && <div style={S.alert("danger")}>{err}</div>}
      {msg && <div style={S.alert("success")}>{msg}</div>}
      <button type="button" style={S.btn("stone")} onClick={load} disabled={busy}>
        {busy ? "Loading..." : loaded ? "Refresh requests" : "Load reset requests"}
      </button>
      {loaded && requests.length === 0 && (
        <div style={{ fontSize: 12, color: C.muted, marginTop: 12 }}>No pending password reset requests.</div>
      )}
      {requests.map((request) => (
        <div key={request.id} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", marginTop: 10 }}>
          <div style={{ fontWeight: 700, color: C.forest, fontSize: 13 }}>{request.name || "Unknown resident"}</div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Lot(s): {request.lot || (Array.isArray(request.lots) ? request.lots.join(", ") : "—")}</div>
          {request.message && <div style={{ fontSize: 12, color: C.ink, marginTop: 6, lineHeight: 1.5 }}>“{request.message}”</div>}
          {request.createdAt && <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Requested: {formatIsoDateTime(request.createdAt)}</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" style={S.btn("primary")} onClick={() => clearAndResolve(request)} disabled={busy}>
              Clear password &amp; resolve
            </button>
            <button type="button" style={S.btn("outline")} onClick={() => dismiss(request)} disabled={busy}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── ADMIN VOTING PAGE ────────────────────────────────────────────────────────
// DATABASE_PREFERENCE_UI_START
const DB_PROVIDER_CATALOG = {"engine":"postgres","modes":[{"id":"shared","label":"Platform managed"},{"id":"dedicated","label":"Dedicated HOA database"},{"id":"byodb","label":"Bring your own database"}],"providers":[{"id":"neon","label":"Neon PostgreSQL"},{"id":"render","label":"Render PostgreSQL"},{"id":"supabase","label":"Supabase PostgreSQL"},{"id":"aws","label":"Amazon RDS PostgreSQL"},{"id":"azure","label":"Azure Database for PostgreSQL"},{"id":"other-postgres","label":"Other approved PostgreSQL host"}]};
const DB_PREF_DRAFT_KEY = "communityportal_database_preference_draft_v1";
function normalizeDatabasePreferenceDraft(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).length!==3 ||
      Object.keys(raw).some(key=>!["engine","mode","provider"].includes(key)) || raw.engine!=="postgres" ||
      !DB_PROVIDER_CATALOG.modes.some(row=>row.id===raw.mode) || !DB_PROVIDER_CATALOG.providers.some(row=>row.id===raw.provider)) return null;
  return {engine:"postgres",mode:raw.mode,provider:raw.provider};
}
function DatabasePreferencePanel() {
  const h=React.createElement;
  const [draft,setDraft]=React.useState(()=>{
    try{return normalizeDatabasePreferenceDraft(JSON.parse(localStorage.getItem(DB_PREF_DRAFT_KEY)||"null"))||{engine:"postgres",mode:"shared",provider:""};}
    catch{return {engine:"postgres",mode:"shared",provider:""};}
  });
  const [message,setMessage]=React.useState("");
  const [error,setError]=React.useState("");
  const change=(key,value)=>{setDraft(previous=>({...previous,[key]:value}));setMessage("");setError("");};
  const save=()=>{
    const value=normalizeDatabasePreferenceDraft(draft);
    if(!value){setError("Select a PostgreSQL hosting provider first.");return;}
    try{localStorage.setItem(DB_PREF_DRAFT_KEY,JSON.stringify(value));setMessage("Preference saved on this device. No database connection or migration has been changed.");setError("");}
    catch{setError("Could not save the local preference.");setMessage("");}
  };
  const reset=()=>{
    try{localStorage.removeItem(DB_PREF_DRAFT_KEY);setDraft({engine:"postgres",mode:"shared",provider:""});setMessage("Local preference cleared.");setError("");}
    catch{setError("Could not clear the local preference.");setMessage("");}
  };
  return h("section",{style:S.card,"aria-label":"Database hosting preference"},
    h("div",{style:S.cardTitle},"Database hosting preference"),
    h("p",{style:{fontSize:13,color:C.muted,lineHeight:1.6}},"Plan a provider-independent PostgreSQL deployment. This is a local preference draft, not a live connection or an approved HOA request."),
    error&&h("div",{style:S.alert("danger"),role:"alert"},error),
    message&&h("div",{style:S.alert("success"),role:"status"},message),
    h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(220px,100%),1fr))",gap:12}},
      h("label",{style:{display:"grid",gap:6,fontSize:13}},"Hosting model",h("select",{style:{...S.select,minHeight:44,width:"100%"},value:draft.mode,onChange:e=>change("mode",e.target.value)},DB_PROVIDER_CATALOG.modes.map(row=>h("option",{key:row.id,value:row.id},row.label)))),
      h("label",{style:{display:"grid",gap:6,fontSize:13}},"Preferred PostgreSQL host",h("select",{style:{...S.select,minHeight:44,width:"100%"},value:draft.provider,onChange:e=>change("provider",e.target.value)},h("option",{value:""},"Select provider"),DB_PROVIDER_CATALOG.providers.map(row=>h("option",{key:row.id,value:row.id},row.label)))),
      h("div",{style:{fontSize:13}},h("strong",null,"Database engine"),h("p",{style:{color:C.muted,margin:"6px 0"}},"PostgreSQL · platform-controlled schema"))
    ),
    h("p",{style:{fontSize:12,color:C.muted,lineHeight:1.6}},"Platform-managed uses a shared service with tenant isolation. Dedicated uses an HOA-specific database. Bring your own database requires platform approval and secure onboarding. All actual deployments, credentials, and provider migrations must be managed on the server."),
    h("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},h("button",{type:"button",style:{...S.btn("primary"),minHeight:44},onClick:save,disabled:!draft.provider},"Save local preference"),h("button",{type:"button",style:{...S.btn("outline"),minHeight:44},onClick:reset},"Clear preference"))
  );
}
// DATABASE_PREFERENCE_UI_END
function AdminVotingPage({
  databaseOnly = false,
  comments,
  ownerActivity,
  voteLedger,
  primaryVoterRegistry,
  primaryVoterTransferAudit,
  outreachState,
  eligibilityState,
  userDirectory,
  adminAccessEntries,
  adminAccessGrades,
  totalLots,
  votesNeeded,
  isMobile,
  lastBackupExportAt,
  backupHealthThresholdDays,
  dbApiBaseUrl,
  lastDbSyncAt,
  onImportCsv,
  onExportBackup,
  onRestoreBackup,
  onRecordBackupExport,
  onUpdateBackupHealthThresholdDays,
  onUpdateDbApiBaseUrl,
  onTestDbConnection,
  onSyncToDb,
  onRestoreFromDb,
  onFetchDbSummary,
  onFetchDbRecords,
  onRunDbChecklist,
  onUpdateEligibility,
  onUpdateOutreach,
  onUpdateTotalLots,
  onSetAdminAccessGrade,
  onGrantAdminAccess,
  onRevokeAdminAccess,
  onTransferPrimaryVoter,
  onFetchResetRequests,
  onResolveResetRequest,
  onClearLotPassword,
}) {
  const [filter, setFilter] = useState("all");
  const [lotQuery, setLotQuery] = useState("");
  const [lotCountInput, setLotCountInput] = useState(String(totalLots));
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [importErr, setImportErr] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState("");
  const [backupErr, setBackupErr] = useState("");
  const [bundleBusy, setBundleBusy] = useState(false);
  const [restoreMode, setRestoreMode] = useState("replace");
  const [restoreScopes, setRestoreScopes] = useState(() => defaultBackupRestoreScopes());
  const [gradeMsg, setGradeMsg] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminGrade, setNewAdminGrade] = useState(DEFAULT_ADMIN_GRADE);
  const [gradeErr, setGradeErr] = useState("");
  const [backupThresholdInput, setBackupThresholdInput] = useState(String(backupHealthThresholdDays));
  const [backupThresholdMsg, setBackupThresholdMsg] = useState("");
  const [backupThresholdErr, setBackupThresholdErr] = useState("");
  const [dbApiInput, setDbApiInput] = useState(String(dbApiBaseUrl || ""));
  const [dbBusy, setDbBusy] = useState(false);
  const [dbMsg, setDbMsg] = useState("");
  const [dbErr, setDbErr] = useState("");
  const [dbSummary, setDbSummary] = useState(null);
  const [dbRecordsTable, setDbRecordsTable] = useState("state_values");
  const [dbRecords, setDbRecords] = useState([]);
  const [dbChecklist, setDbChecklist] = useState(null);
  const [transferLot, setTransferLot] = useState("");
  const [transferPrimaryName, setTransferPrimaryName] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [transferMsg, setTransferMsg] = useState("");
  const [transferErr, setTransferErr] = useState("");
  const effectiveBackupHealthThresholdDays =
    Number.isInteger(Number(backupHealthThresholdDays)) &&
    Number(backupHealthThresholdDays) >= MIN_BACKUP_HEALTH_MAX_AGE_DAYS &&
    Number(backupHealthThresholdDays) <= MAX_BACKUP_HEALTH_MAX_AGE_DAYS
      ? Number(backupHealthThresholdDays)
      : DEFAULT_BACKUP_HEALTH_MAX_AGE_DAYS;
  const parsedLastBackupAt = lastBackupExportAt ? new Date(lastBackupExportAt) : null;
  const backupTimestampMs = parsedLastBackupAt && !Number.isNaN(parsedLastBackupAt.getTime()) ? parsedLastBackupAt.getTime() : null;
  const backupAgeDays = backupTimestampMs === null ? null : Math.floor((Date.now() - backupTimestampMs) / (1000 * 60 * 60 * 24));
  const backupHealthLevel = backupTimestampMs === null ? "missing" : backupAgeDays > effectiveBackupHealthThresholdDays ? "stale" : "healthy";
  const backupHealthText =
    backupHealthLevel === "healthy"
      ? `Last full backup export: ${parsedLastBackupAt.toLocaleString()} (${backupAgeDays} day${backupAgeDays === 1 ? "" : "s"} ago).`
      : backupHealthLevel === "stale"
        ? `Last full backup export is stale: ${parsedLastBackupAt.toLocaleString()} (${backupAgeDays} days ago).`
        : "No recorded full backup export yet.";
  const backupHealthGuidance =
    backupHealthLevel === "healthy"
      ? "Backup cadence is healthy."
      : `Recommendation: export a full backup at least every ${effectiveBackupHealthThresholdDays} days and after each admin session.`;
  const lotLabels = buildLotLabels(totalLots);
  const directoryRows = Object.values(userDirectory || {})
    .sort((a, b) => {
      if (!!a.isAdmin !== !!b.isAdmin) return a.isAdmin ? -1 : 1;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  const adminDirectoryRows = directoryRows.filter((row) => row.isAdmin);
  const approvedAdminRows = normalizeAdminAccessEntries(adminAccessEntries).map((entry) => {
    const nameKey = normalizeNameKey(entry);
    const gradeRecord = adminAccessGrades?.[nameKey] || {};
    const grade = normalizeAdminGrade(gradeRecord.grade || DEFAULT_ADMIN_GRADE);
    return {
      name: entry,
      nameKey,
      grade,
      gradeUpdatedAt: gradeRecord.updatedAt || "",
    };
  });

  useEffect(() => {
    setLotCountInput(String(totalLots));
  }, [totalLots]);
  useEffect(() => {
    setBackupThresholdInput(String(effectiveBackupHealthThresholdDays));
  }, [effectiveBackupHealthThresholdDays]);
  useEffect(() => {
    setDbApiInput(String(dbApiBaseUrl || ""));
  }, [dbApiBaseUrl]);
  useEffect(() => {
    if (!lotLabels.includes(transferLot)) {
      setTransferLot(lotLabels[0] || "");
    }
  }, [lotLabels, transferLot]);
  const checklistRows = dbChecklist?.rows || [
    { key: "api", label: "API reachable", status: "unknown", detail: "Run checklist to verify API endpoint response." },
    { key: "browser", label: "Browser/CORS access", status: "unknown", detail: "Run checklist from this browser session." },
    { key: "schema", label: "DB schema ready", status: "unknown", detail: "Run checklist to verify schema + summary query." },
    {
      key: "lastSync",
      label: "Last DB sync",
      status: lastDbSyncAt ? "pass" : "warn",
      detail: lastDbSyncAt
        ? `Last successful sync: ${formatIsoDateTime(lastDbSyncAt)}`
        : "No successful sync recorded yet.",
    },
  ];
  const checklistCheckedAt = dbChecklist?.checkedAt ? formatIsoDateTime(dbChecklist.checkedAt) : "";

  const lotRows = lotLabels.map((lotLabel) => {
    const activity = ownerActivity[lotLabel] || null;
    const outreach = outreachState?.[lotLabel] || null;
    const eligibility = eligibilityState?.[lotLabel] || null;
    const choice = voteLedger[lotLabel] || store.get(`vote_${lotLabel}`) || null;
    const hasVoted = !!choice;
    const voteEligible = eligibility?.eligible === false ? false : true;
    const loginRecorded = !!activity?.hasLoggedIn;
    return {
      lot: lotLabel,
      lotNum: lotNumberFromLabel(lotLabel),
      ownerName: activity?.name || "",
      primaryVoter: primaryVoterRegistry?.[lotLabel]?.name || "",
      hasVoted,
      choice,
      status: hasVoted ? (voteEligible ? "Voted" : "Voted - non-eligible") : activity ? "Registered - not voted" : "Not engaged",
      voteEligible,
      loginRecorded,
      lastLoginAt: activity?.lastLoginAt || "",
      ineligibleReason: voteEligible ? "" : String(eligibility?.reason || "").trim(),
      eligibilityUpdatedAt: eligibility?.updatedAt || "",
      commented: !!activity?.commented,
      lastActive: activity?.lastActive || "",
      contacted: !!outreach?.contacted,
      outreachNotes: outreach?.notes || "",
      lastContact: outreach?.lastContact || "",
      outreachUpdatedAt: outreach?.updatedAt || "",
    };
  });

  const votedRows = lotRows.filter((row) => row.hasVoted);
  const eligibleVotedRows = lotRows.filter((row) => row.voteEligible && row.hasVoted);
  const ineligibleRows = lotRows.filter((row) => !row.voteEligible);
  const ineligibleVotedRows = lotRows.filter((row) => !row.voteEligible && row.hasVoted);
  const eligibleEliminateVotes = eligibleVotedRows.filter((row) => row.choice === "eliminate").length;
  const eligiblePermitVotes = eligibleVotedRows.filter((row) => row.choice === "permit").length;
  const eligibleUndecidedVotes = lotRows.filter((row) => row.voteEligible && !row.hasVoted).length;
  const notVotedRows = lotRows.filter((row) => !row.hasVoted);
  const filteredByStatus =
    filter === "voted"
      ? votedRows
      : filter === "not-voted"
        ? notVotedRows
        : filter === "ineligible"
          ? ineligibleRows
        : lotRows;
  const normalizedLotQuery = String(lotQuery || "").trim().toLowerCase();
  const filteredRows = normalizedLotQuery
    ? filteredByStatus.filter((row) => {
      const lotLabel = String(row.lot || "").toLowerCase();
      const lotNum = String(row.lotNum || "");
      return lotLabel.includes(normalizedLotQuery) || lotNum.includes(normalizedLotQuery);
    })
    : filteredByStatus;
  const sortedFilteredRows = [...filteredRows].sort((a, b) => (a.lotNum || 9999) - (b.lotNum || 9999));
  const transferAuditRows = normalizePrimaryVoterTransferAuditEntries(primaryVoterTransferAudit);

  const exportCsv = () => {
    const headers = [
      "Lot",
      "Status",
      "Vote Choice",
      "Vote Eligible",
      "Ineligible Reason",
      "Eligibility Last Updated",
      "Primary Voter",
      "Owner Name (if known)",
      "Login Recorded",
      "Last Login",
      "Commented",
      "Last Active",
      "Contacted",
      "Outreach Notes",
      "Last Contact Date",
      "Outreach Last Saved",
    ];
    const lines = [
      headers.join(","),
      ...lotRows.map((row) =>
        [
          row.lot,
          row.status,
          choiceLabel(row.choice),
          row.voteEligible ? "Yes" : "No",
          row.ineligibleReason || "",
          row.eligibilityUpdatedAt || "",
          row.primaryVoter || "",
          row.ownerName || "",
          row.loginRecorded ? "Yes" : "No",
          row.lastLoginAt || "",
          row.commented ? "Yes" : "No",
          row.lastActive || "",
          row.contacted ? "Yes" : "No",
          row.outreachNotes || "",
          row.lastContact || "",
          row.outreachUpdatedAt || "",
        ]
          .map((val) => `"${String(val).replaceAll('"', '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fw-voting-roster-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadCsvFile = (fileName, headers, rows) => {
    const lines = [
      headers.join(","),
      ...rows.map((row) =>
        row
          .map((val) => `"${String(val ?? "").replaceAll('"', '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportCsvBundle = async () => {
    setBackupErr("");
    setBackupMsg("");
    setBundleBusy(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();
      const lotRowsSorted = [...lotRows].sort((a, b) => (a.lotNum || 9999) - (b.lotNum || 9999));
      const storedCovenantDocs = store.get("cp_covenant_docs");
      const covenantDocCount = Array.isArray(storedCovenantDocs) ? storedCovenantDocs.length : 0;

      const storageKeys = [];
      if (typeof localStorage !== "undefined") {
        for (const key of store.keys()) {
          if (key && (key.startsWith("cp_") || key.startsWith("vote_"))) {
            storageKeys.push(key);
          }
        }
      }
      storageKeys.sort((a, b) => a.localeCompare(b));

      const covenantAssetRecords = await listCovenantAssetRecords().catch(() => []);
      const allRows = [];
      const lotNameMap = new Map();
      const addLotName = (lot, name) => {
        const normalizedLot = normalizeLotLabel(lot);
        const safeName = String(name || "").trim();
        if (!normalizedLot || !safeName || normalizedLot === "ADMIN") return;
        if (!lotNameMap.has(normalizedLot)) {
          lotNameMap.set(normalizedLot, new Set());
        }
        lotNameMap.get(normalizedLot).add(safeName);
      };
      lotRowsSorted.forEach((row) => {
        addLotName(row.lot, row.ownerName);
        addLotName(row.lot, row.primaryVoter);
      });
      directoryRows.forEach((row) => {
        if (!row || row.isAdmin || !Array.isArray(row.lots)) return;
        row.lots.forEach((lot) => addLotName(lot, row.name));
      });

      const appendField = (section, rowId, field, value) => {
        let printable = "";
        let valueType = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
        if (value === undefined) {
          printable = "";
          valueType = "undefined";
        } else if (typeof value === "string") {
          printable = value;
        } else {
          try {
            printable = JSON.stringify(value);
          } catch {
            printable = String(value);
          }
        }
        allRows.push([section, rowId, field, valueType, printable]);
      };
      const appendObject = (section, rowId, obj) => {
        const safeObj = obj && typeof obj === "object" ? obj : {};
        Object.entries(safeObj).forEach(([field, value]) => appendField(section, rowId, field, value));
      };

      lotRowsSorted.forEach((row) => {
        const associatedNames = Array.from(lotNameMap.get(row.lot) || []);
        const bestAvailableName = row.ownerName || row.primaryVoter || associatedNames[0] || "";
        appendObject("votes", row.lot, {
          lot: row.lot,
          vote_choice: row.choice || null,
          vote_choice_label: choiceLabel(row.choice),
          has_voted: row.hasVoted,
          status: row.status,
          owner_name: row.ownerName || "",
          primary_voter: row.primaryVoter || "",
          associated_names: associatedNames,
          best_available_name: bestAvailableName,
        });
        appendObject("eligibility", row.lot, {
          vote_eligible: row.voteEligible,
          ineligible_reason: row.ineligibleReason || "",
          eligibility_updated_at: row.eligibilityUpdatedAt || "",
          best_available_name: bestAvailableName,
        });
        appendObject("outreach", row.lot, {
          contacted: row.contacted,
          outreach_notes: row.outreachNotes || "",
          last_contact: row.lastContact || "",
          outreach_updated_at: row.outreachUpdatedAt || "",
          owner_name: row.ownerName || "",
          primary_voter: row.primaryVoter || "",
          associated_names: associatedNames,
          best_available_name: bestAvailableName,
        });
      });

      lotRowsSorted.forEach((row) => {
        const associatedNames = Array.from(lotNameMap.get(row.lot) || []);
        appendObject("lot_name_directory", row.lot, {
          lot: row.lot,
          owner_name: row.ownerName || "",
          primary_voter: row.primaryVoter || "",
          directory_names: associatedNames,
          best_available_name: row.ownerName || row.primaryVoter || associatedNames[0] || "",
        });
      });

      (Array.isArray(comments) ? comments : []).forEach((comment, idx) => {
        appendObject("comments", `comment_${idx + 1}`, {
          ts: comment?.ts || "",
          name: comment?.name || "",
          lot: comment?.lot || "",
          lots: Array.isArray(comment?.lots) ? comment.lots : [],
          topic: comment?.topic || "",
          stance: comment?.stance || "",
          text: comment?.text || "",
        });
      });

      approvedAdminRows.forEach((row) => {
        appendObject("admin_access", row.nameKey || row.name, {
          approved_admin: row.name,
          admin_grade: row.grade,
          admin_grade_label: adminGradeLabel(row.grade),
          grade_updated_at: row.gradeUpdatedAt || "",
        });
      });

      transferAuditRows.forEach((entry) => {
        appendObject("primary_voter_transfers", entry.id || `${entry.lot}_${entry.tsIso}`, {
          lot: entry.lot,
          from_name: entry.fromName || "",
          to_name: entry.toName || "",
          audit_note: entry.note || "",
          changed_by: entry.byName || "",
          changed_at_iso: entry.tsIso || "",
          changed_at_label: entry.tsLabel || "",
        });
      });

      directoryRows.forEach((row, idx) => {
        const rowKey = row.userId || `user_${idx + 1}`;
        appendObject("user_directory", rowKey, {
          name: row.name || "",
          is_admin: !!row.isAdmin,
          admin_grade: row.isAdmin ? adminGradeLabel(adminAccessGrades?.[normalizeNameKey(row.name)]?.grade || DEFAULT_ADMIN_GRADE) : "",
          access_role: row.isAdmin ? "Admin control" : accessRoleLabel(row.accessRole),
          lots: Array.isArray(row.lots) ? row.lots : [],
          last_seen: row.lastSeen || "",
        });
      });

      storageKeys.forEach((key) => {
        const rawValue = typeof localStorage !== "undefined" ? String(store.raw(key) ?? "") : "";
        let parsedValue = "";
        try {
          parsedValue = JSON.stringify(JSON.parse(rawValue));
        } catch {
          parsedValue = "";
        }
        appendObject("raw_storage", key, {
          key,
          key_type: key.startsWith("cp_") ? "portal" : "lot-vote",
          parsed_json_value: parsedValue,
          raw_storage_value: rawValue,
        });
      });

      covenantAssetRecords.forEach((record) => {
        appendObject("covenant_file_blobs", record.id || "", {
          asset_id: record.id || "",
          file_name: record.fileName || "",
          file_type: record.fileType || "",
          updated_at_ms: Number(record.updatedAt) || "",
          blob_data_url: record.blobDataUrl || "",
        });
      });

      const stateSnapshot = {
        cp_user: store.get("cp_user"),
        cp_votes: store.get("cp_votes"),
        cp_comments: store.get("cp_comments"),
        cp_comments_data_version: store.get("cp_comments_data_version"),
        cp_covenant_docs: store.get("cp_covenant_docs"),
        cp_owner_activity: store.get("cp_owner_activity"),
        cp_vote_ledger: store.get("cp_vote_ledger"),
        cp_primary_voter_registry: store.get("cp_primary_voter_registry"),
        cp_outreach_state: store.get("cp_outreach_state"),
        cp_user_directory: store.get("cp_user_directory"),
        cp_admin_access_entries: store.get("cp_admin_access_entries"),
        cp_admin_access_grades: store.get("cp_admin_access_grades"),
        cp_admin_two_factor_registry: store.get(ADMIN_TWO_FACTOR_REGISTRY_KEY),
        cp_total_lots: store.get("cp_total_lots"),
        cp_vote_eligibility: store.get("cp_vote_eligibility"),
      };
      Object.entries(stateSnapshot).forEach(([key, value]) => {
        appendField("portal_state_snapshot", key, "json_value", value);
      });

      appendObject("manifest", "summary", {
        exported_at: nowIso,
        total_lots: totalLots,
        votes_needed: votesNeeded,
        vote_records: Object.keys(voteLedger || {}).length,
        comments_count: (Array.isArray(comments) ? comments : []).length,
        owner_activity_records: Object.keys(ownerActivity || {}).length,
        outreach_records: Object.keys(outreachState || {}).length,
        eligibility_records: Object.keys(eligibilityState || {}).length,
        primary_voter_records: Object.keys(primaryVoterRegistry || {}).length,
        primary_voter_transfer_audit_records: transferAuditRows.length,
        admin_access_entries: (Array.isArray(adminAccessEntries) ? adminAccessEntries : []).length,
        admin_two_factor_enabled: Object.values(normalizeAdminTwoFactorRegistry(store.get(ADMIN_TWO_FACTOR_REGISTRY_KEY))).filter((entry) => entry?.enabled && entry?.secret).length,
        user_directory_records: Object.keys(userDirectory || {}).length,
        covenant_docs: covenantDocCount,
        raw_storage_keys_exported: storageKeys.length,
        covenant_blob_records_exported: covenantAssetRecords.length,
      });

      downloadCsvFile(
        `fw-full-data-export-${stamp}.csv`,
        ["Section", "Row Id", "Field", "Value Type", "Value"],
        allRows
      );

      onRecordBackupExport?.(nowIso);
      setBackupMsg("Full CSV export downloaded as a single file with all sections.");
    } catch (err) {
      setBackupErr(err?.message || "Could not export CSV bundle.");
    } finally {
      setBundleBusy(false);
    }
  };

  const toggleLotEligibility = (row) => {
    if (row.voteEligible) {
      onUpdateEligibility(row.lot, { eligible: false, reason: row.ineligibleReason || "Dues unpaid" });
    } else {
      onUpdateEligibility(row.lot, { eligible: true, reason: "" });
    }
  };

  const updateOutreachRecord = (lot, patch = {}) => {
    onUpdateOutreach?.(lot, patch);
  };

  const markContactedToday = (lot, checked) => {
    updateOutreachRecord(lot, {
      contacted: !!checked,
      lastContact: checked ? (new Date().toISOString().slice(0, 10)) : "",
    });
  };

  const outreachSavedLabel = (row) =>
    row.outreachUpdatedAt
      ? `Saved locally ${row.outreachUpdatedAt}`
      : "No outreach update saved yet";

  const saveOutreachNow = (row) => {
    updateOutreachRecord(row.lot, {
      contacted: row.contacted,
      notes: row.outreachNotes || "",
      lastContact: row.lastContact || "",
    });
  };

  const saveLotCount = () => {
    const parsed = Number.parseInt(String(lotCountInput || "").trim(), 10);
    if (Number.isNaN(parsed) || parsed < MIN_TOTAL_LOTS || parsed > MAX_TOTAL_LOTS) {
      setImportErr(`Total lots must be a number between ${MIN_TOTAL_LOTS} and ${MAX_TOTAL_LOTS}.`);
      return;
    }
    setImportErr("");
    setImportMsg("");
    onUpdateTotalLots(parsed);
  };

  const updateAdminGrade = (name, grade) => {
    setGradeErr("");
    const result = onSetAdminAccessGrade?.(name, grade);
    if (result?.error) {
      setGradeErr(result.error);
      return;
    }
    setGradeMsg(result?.message || `Updated admin grade for ${name}.`);
    setTimeout(() => setGradeMsg(""), 3500);
  };

  const grantAdminAccess = () => {
    setGradeErr("");
    const result = onGrantAdminAccess?.(newAdminName, newAdminGrade);
    if (result?.error) {
      setGradeErr(result.error);
      return;
    }
    setGradeMsg(result?.message || "Admin access granted.");
    setNewAdminName("");
    setNewAdminGrade(DEFAULT_ADMIN_GRADE);
    setTimeout(() => setGradeMsg(""), 3500);
  };

  const revokeAdminAccess = (name) => {
    setGradeErr("");
    const result = onRevokeAdminAccess?.(name);
    if (result?.error) {
      setGradeErr(result.error);
      return;
    }
    setGradeMsg(result?.message || `Admin access removed for ${name}.`);
    setTimeout(() => setGradeMsg(""), 3500);
  };

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportErr("");
    setImportMsg("");
    setImporting(true);
    try {
      const rows = await parseImportSpreadsheetRows(file);
      if (rows.length === 0) {
        setImportErr("Spreadsheet appears empty or missing data rows.");
        return;
      }
      const result = onImportCsv(rows);
      if (result?.error) {
        setImportErr(result.error);
      } else {
        setImportMsg(result?.message || `Imported ${rows.length} spreadsheet rows.`);
      }
    } catch (err) {
      setImportErr(err?.message || "Could not import spreadsheet file.");
    } finally {
      setImporting(false);
      event.target.value = "";
    }
  };

  const handleBackupExport = async () => {
    setBackupErr("");
    setBackupMsg("");
    setBackupBusy(true);
    try {
      const result = await onExportBackup?.();
      if (result?.error) {
        setBackupErr(result.error);
      } else {
        onRecordBackupExport?.(new Date().toISOString());
        setBackupMsg(result?.message || "Backup exported.");
      }
    } catch (err) {
      setBackupErr(err?.message || "Could not export backup JSON.");
    } finally {
      setBackupBusy(false);
    }
  };

  const handleBackupRestore = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const normalizedScopes = normalizeRestoreScopes(restoreScopes);
    if (!hasSelectedRestoreScope(normalizedScopes)) {
      setBackupErr("Select at least one data scope before restoring.");
      event.target.value = "";
      return;
    }
    setBackupErr("");
    setBackupMsg("");
    setBackupBusy(true);
    try {
      const rawText = await readFileAsText(file);
      const parsed = JSON.parse(rawText);
      const result = await onRestoreBackup?.(parsed, { mode: restoreMode, scopes: normalizedScopes });
      if (result?.error) {
        setBackupErr(result.error);
      } else {
        setBackupMsg(result?.message || "Backup restored.");
      }
    } catch (err) {
      setBackupErr(err?.message || "Could not restore backup JSON.");
    } finally {
      setBackupBusy(false);
      event.target.value = "";
    }
  };

  const setAllRestoreScopes = (value) => {
    const next = {};
    BACKUP_RESTORE_SCOPE_OPTIONS.forEach((scope) => {
      next[scope.key] = value;
    });
    setRestoreScopes(next);
  };

  const toggleRestoreScope = (scopeKey) => {
    setRestoreScopes((prev) => ({
      ...normalizeRestoreScopes(prev),
      [scopeKey]: !(normalizeRestoreScopes(prev)[scopeKey] !== false),
    }));
  };

  const saveBackupHealthThreshold = (valueOverride = null) => {
    setBackupThresholdErr("");
    setBackupThresholdMsg("");
    const candidate = valueOverride === null ? backupThresholdInput : valueOverride;
    const parsed = Number.parseInt(String(candidate || "").trim(), 10);
    if (
      Number.isNaN(parsed)
      || parsed < MIN_BACKUP_HEALTH_MAX_AGE_DAYS
      || parsed > MAX_BACKUP_HEALTH_MAX_AGE_DAYS
    ) {
      setBackupThresholdErr(
        `Backup threshold must be between ${MIN_BACKUP_HEALTH_MAX_AGE_DAYS} and ${MAX_BACKUP_HEALTH_MAX_AGE_DAYS} days.`
      );
      return;
    }
    setBackupThresholdInput(String(parsed));
    const result = onUpdateBackupHealthThresholdDays?.(parsed);
    if (result?.error) {
      setBackupThresholdErr(result.error);
      return;
    }
    setBackupThresholdMsg(result?.message || `Backup health threshold set to ${parsed} days.`);
    setTimeout(() => setBackupThresholdMsg(""), 3500);
  };

  const saveDbApiUrl = () => {
    setDbErr("");
    setDbMsg("");
    const result = onUpdateDbApiBaseUrl?.(dbApiInput);
    if (result?.error) {
      setDbErr(result.error);
      return;
    }
    const safeUrl = String(result?.value || "").trim();
    setDbApiInput(safeUrl);
    setDbChecklist(null);
    setDbSummary(null);
    setDbRecords([]);
    setDbMsg(
      safeUrl
        ? `Database API URL saved: ${safeUrl}`
        : "Database API URL cleared (will use same-origin /api routes)."
    );
    setTimeout(() => setDbMsg(""), 3500);
  };

  const testDbConnection = async () => {
    setDbErr("");
    setDbMsg("");
    setDbBusy(true);
    try {
      const result = await onTestDbConnection?.();
      if (result?.error) {
        setDbErr(result.error);
      } else {
        setDbMsg(result?.message || "PostgreSQL API connection is healthy.");
      }
    } catch (err) {
      setDbErr(err?.message || "Could not reach PostgreSQL API.");
    } finally {
      setDbBusy(false);
    }
  };

  const runDbChecklist = async () => {
    setDbErr("");
    setDbMsg("");
    setDbBusy(true);
    try {
      const result = await onRunDbChecklist?.();
      if (result?.error) {
        setDbErr(result.error);
        return;
      }
      if (result?.checklist) {
        setDbChecklist(result.checklist);
      }
      setDbMsg(result?.message || "Database connection checklist completed.");
    } catch (err) {
      setDbErr(err?.message || "Could not complete database checklist.");
    } finally {
      setDbBusy(false);
    }
  };

  const syncPortalToDb = async () => {
    setDbErr("");
    setDbMsg("");
    setDbBusy(true);
    try {
      const normalizedScopes = normalizeRestoreScopes(restoreScopes);
      const result = await onSyncToDb?.({ mode: restoreMode, scopes: normalizedScopes });
      if (result?.error) {
        setDbErr(result.error);
      } else {
        setDbMsg(result?.message || "Portal data synced to PostgreSQL.");
      }
    } catch (err) {
      setDbErr(err?.message || "Could not sync portal data to PostgreSQL.");
    } finally {
      setDbBusy(false);
    }
  };

  const restoreFromDb = async () => {
    setDbErr("");
    setDbMsg("");
    setDbBusy(true);
    try {
      const normalizedScopes = normalizeRestoreScopes(restoreScopes);
      const result = await onRestoreFromDb?.({ mode: restoreMode, scopes: normalizedScopes });
      if (result?.error) {
        setDbErr(result.error);
      } else {
        setDbMsg(result?.message || "Portal restored from PostgreSQL.");
      }
    } catch (err) {
      setDbErr(err?.message || "Could not restore data from PostgreSQL.");
    } finally {
      setDbBusy(false);
    }
  };

  const loadDbSummary = async () => {
    setDbErr("");
    setDbBusy(true);
    try {
      const result = await onFetchDbSummary?.();
      if (result?.error) {
        setDbErr(result.error);
        return;
      }
      setDbSummary(result?.summary || null);
      setDbMsg("Database summary loaded.");
    } catch (err) {
      setDbErr(err?.message || "Could not load database summary.");
    } finally {
      setDbBusy(false);
    }
  };

  const loadDbRecords = async () => {
    setDbErr("");
    setDbBusy(true);
    try {
      const result = await onFetchDbRecords?.(dbRecordsTable, 200, 0);
      if (result?.error) {
        setDbErr(result.error);
        return;
      }
      setDbRecords(Array.isArray(result?.records) ? result.records : []);
      setDbMsg(`Loaded ${Array.isArray(result?.records) ? result.records.length : 0} record(s) from "${dbRecordsTable}".`);
    } catch (err) {
      setDbErr(err?.message || "Could not load database records.");
    } finally {
      setDbBusy(false);
    }
  };

  const submitPrimaryVoterTransfer = () => {
    setTransferErr("");
    setTransferMsg("");
    const safeLot = normalizeLotLabel(transferLot);
    const safeName = String(transferPrimaryName || "").trim();
    const safeNote = String(transferNote || "").trim();
    if (!safeLot || !lotLabels.includes(safeLot)) {
      setTransferErr("Select a valid lot for primary voter transfer.");
      return;
    }
    if (!safeName) {
      setTransferErr("Enter the new primary voter full name.");
      return;
    }
    if (safeNote.length < 10) {
      setTransferErr("Audit note must be at least 10 characters.");
      return;
    }
    const result = onTransferPrimaryVoter?.({
      lot: safeLot,
      toName: safeName,
      note: safeNote,
    });
    if (result?.error) {
      setTransferErr(result.error);
      return;
    }
    setTransferPrimaryName("");
    setTransferNote("");
    setTransferMsg(result?.message || "Primary voter transfer recorded.");
    setTimeout(() => setTransferMsg(""), 4500);
  };

  if (databaseOnly) return (
    <div>
      <DatabasePreferencePanel/>
      <div style={S.card}>
        <div style={S.cardTitle}>Storage & connection</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 12 }}>
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}>
            <strong>CommunityPortal — current storage</strong>
            <p style={{ fontSize: 13, color: C.muted, margin: "8px 0 0" }}>Local browser data and JSON backups.</p>
          </div>
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}>
            <strong>PostgreSQL backend</strong>
            <p style={{ fontSize: 13, color: C.muted, margin: "8px 0 0" }}>{dbApiBaseUrl ? "API URL configured — connection and database readiness must be verified." : "Not configured. Continue using JSON until the secure backend is ready."}</p>
          </div>
        </div>
        <p style={{ fontSize: 12, color: C.muted, marginBottom: 0 }}>Other HOA portals are separate environments. Automated server backups and multi-HOA authorization require backend setup; this page manages the existing local exports and sync controls.</p>
      </div>
      <div style={S.alert(backupHealthLevel === "healthy" ? "success" : backupHealthLevel === "stale" ? "warn" : "danger")}>
        <strong>Backup health:</strong> {backupHealthText} {backupHealthGuidance}
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>Backup health policy</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Set how many days can pass before backup health is marked stale.
        </div>
        {backupThresholdErr && <div style={S.alert("danger")}>{backupThresholdErr}</div>}
        {backupThresholdMsg && <div style={S.alert("success")}>{backupThresholdMsg}</div>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
          <input
            style={{ ...S.input, maxWidth: 180 }}
            type="number"
            min={MIN_BACKUP_HEALTH_MAX_AGE_DAYS}
            max={MAX_BACKUP_HEALTH_MAX_AGE_DAYS}
            value={backupThresholdInput}
            onChange={(event) => setBackupThresholdInput(event.target.value)}
            inputMode="numeric"
          />
          <button style={{ ...S.btn("stone"), padding: "7px 12px" }} onClick={() => saveBackupHealthThreshold(null)}>
            Save threshold
          </button>
          {[3, 7, 14].map((days) => (
            <button
              key={days}
              style={{ ...S.btn(effectiveBackupHealthThresholdDays === days ? "primary" : "outline"), padding: "7px 12px" }}
              onClick={() => saveBackupHealthThreshold(days)}
            >
              {days} days
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: C.muted }}>
          Current stale threshold: <strong>{effectiveBackupHealthThresholdDays} days</strong>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Backup / Restore full portal data (JSON)</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Export options: JSON for full-fidelity restore, plus a single-file full CSV export that includes reporting tables and raw stored portal records.
        </div>
        {backupErr && <div style={S.alert("danger")}>{backupErr}</div>}
        {backupMsg && <div style={S.alert("success")}>{backupMsg}</div>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            style={{ ...S.btn("primary"), padding: "7px 12px" }}
            onClick={handleBackupExport}
            disabled={backupBusy || bundleBusy || dbBusy}
          >
            Export full backup JSON
          </button>
          <button
            style={{ ...S.btn("stone"), padding: "7px 12px" }}
            onClick={exportCsvBundle}
            disabled={backupBusy || bundleBusy || dbBusy}
          >
            Export full CSV (all data)
          </button>
          <input
            style={{ ...S.input, padding: "7px 10px", maxWidth: "min(320px, 100%)" }}
            type="file"
            accept=".json,application/json"
            onChange={handleBackupRestore}
            disabled={backupBusy || bundleBusy || dbBusy}
          />
        </div>
        <div style={{ marginTop: 12, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
          <div style={{ fontSize: 12, color: C.forest, fontWeight: 700, marginBottom: 8 }}>Selective restore options</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
            <label style={{ fontSize: 12, color: C.muted }}>Mode</label>
            <select
              style={{ ...S.select, minWidth: 180, padding: "6px 8px" }}
              value={restoreMode}
              onChange={(event) => {
                const nextMode = event.target.value;
                setRestoreMode(nextMode === "merge" || nextMode === "missing" ? nextMode : "replace");
              }}
              disabled={backupBusy || dbBusy}
            >
              <option value="replace">Replace selected sections</option>
              <option value="merge">Merge selected sections</option>
              <option value="missing">Restore missing values only</option>
            </select>
            <button
              style={{ ...S.btn("outline"), padding: "6px 10px", fontSize: 11 }}
              onClick={() => setAllRestoreScopes(true)}
              disabled={backupBusy || dbBusy}
            >
              Select all
            </button>
            <button
              style={{ ...S.btn("outline"), padding: "6px 10px", fontSize: 11 }}
              onClick={() => setAllRestoreScopes(false)}
              disabled={backupBusy || dbBusy}
            >
              Clear all
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 8 }}>
            {BACKUP_RESTORE_SCOPE_OPTIONS.map((scope) => (
              <label
                key={scope.key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  border: `1px solid ${C.border}`,
                  borderRadius: 8,
                  padding: "8px 10px",
                  background: C.white,
                  fontSize: 12,
                  color: C.ink,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={normalizeRestoreScopes(restoreScopes)[scope.key] !== false}
                  onChange={() => toggleRestoreScope(scope.key)}
                  disabled={backupBusy || dbBusy}
                />
                <span>{scope.label}</span>
              </label>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>
          Restore applies only selected sections. Replace mode overwrites those sections; merge mode overlays backup values; missing-only mode fills blanks without replacing existing records.
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>PostgreSQL sync, restore, and record viewer</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Configure the CommunityPortal API only after its authenticated PostgreSQL backend is deployed. Never enter a PostgreSQL connection string or another HOA’s API here.
        </div>
        {dbErr && <div style={S.alert("danger")}>{dbErr}</div>}
        {dbMsg && <div style={S.alert("success")}>{dbMsg}</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: 8, alignItems: "end", marginBottom: 10 }}>
          <div>
            <label style={S.label}>Database API base URL</label>
            <input
              style={S.input}
              value={dbApiInput}
              onChange={(event) => setDbApiInput(event.target.value)}
              placeholder="https://your-communityportal-api.example.com"
            />
            <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
              Enter only the API host URL (not DATABASE_URL or terminal commands). Save the CommunityPortal HTTPS API host before using database actions.
            </div>
          </div>
          <button style={{ ...S.btn("stone"), padding: "7px 12px" }} onClick={saveDbApiUrl} disabled={dbBusy || backupBusy || bundleBusy}>
            Save URL
          </button>
          <button style={{ ...S.btn("outline"), padding: "7px 12px" }} onClick={testDbConnection} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Test connection
          </button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <button style={{ ...S.btn("primary"), padding: "7px 12px" }} onClick={syncPortalToDb} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Sync current portal to PostgreSQL
          </button>
          <button style={{ ...S.btn("stone"), padding: "7px 12px" }} onClick={restoreFromDb} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Restore from PostgreSQL ({restoreMode})
          </button>
          <button style={{ ...S.btn("outline"), padding: "7px 12px" }} onClick={loadDbSummary} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Load DB summary
          </button>
          <button style={{ ...S.btn("outline"), padding: "7px 12px" }} onClick={runDbChecklist} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Run checklist
          </button>
        </div>
        <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, background: C.white, padding: 10, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.forest }}>Connection checklist</div>
            <div style={{ fontSize: 11, color: C.muted }}>
              {checklistCheckedAt ? `Last checked: ${checklistCheckedAt}` : "Not checked yet"}
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Check</th>
                  <th style={S.th}>Status</th>
                  <th style={S.th}>Detail</th>
                </tr>
              </thead>
              <tbody>
                {checklistRows.map((row) => {
                  const palette =
                    row.status === "pass"
                      ? { text: C.success, bg: C.successLight, label: "PASS" }
                      : row.status === "fail"
                        ? { text: C.danger, bg: C.dangerLight, label: "FAIL" }
                        : row.status === "warn"
                          ? { text: C.amber, bg: C.amberLight, label: "WARN" }
                          : { text: C.muted, bg: C.parchmentDark, label: "PENDING" };
                  return (
                    <tr key={row.key}>
                      <td style={{ ...S.td, fontWeight: 700 }}>{row.label}</td>
                      <td style={S.td}>
                        <span style={S.badge(palette.text, palette.bg)}>{palette.label}</span>
                      </td>
                      <td style={{ ...S.td, fontSize: 12, color: C.muted }}>{row.detail || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        {dbSummary && (
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
            state_values: <strong>{dbSummary.state_values || 0}</strong> · covenant_assets: <strong>{dbSummary.covenant_assets || 0}</strong> · snapshots: <strong>{dbSummary.backup_snapshots || 0}</strong>
          </div>
        )}
        {dbSummary?.scope_records?.length > 0 && (
          <div style={{ overflowX: "auto", marginBottom: 12 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Scope</th>
                  <th style={S.th}>Record count</th>
                </tr>
              </thead>
              <tbody>
                {dbSummary.scope_records.map((row) => (
                  <tr key={row.scope}>
                    <td style={S.td}>{row.scope}</td>
                    <td style={S.td}>{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
          <select style={{ ...S.select, maxWidth: 260 }} value={dbRecordsTable} onChange={(event) => setDbRecordsTable(event.target.value)} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            {[
              "state_values",
              "comments",
              "covenantDocs",
              "ownerActivity",
              "voteLedger",
              "primaryVoters",
              "outreach",
              "userDirectory",
              "adminAccess",
              "adminAccessGrades",
              "voteEligibility",
              "legacyVoteEntries",
              "covenant_assets",
              "backup_snapshots",
            ].map((tableName) => (
              <option key={tableName} value={tableName}>{tableName}</option>
            ))}
          </select>
          <button style={{ ...S.btn("outline"), padding: "7px 12px" }} onClick={loadDbRecords} disabled={dbBusy || backupBusy || bundleBusy || !dbApiBaseUrl}>
            Load records
          </button>
        </div>
        <div style={{ maxHeight: 260, overflow: "auto", background: C.parchment, border: `1px solid ${C.border}`, borderRadius: 8, padding: 10 }}>
          <pre style={{ margin: 0, fontSize: 11, lineHeight: 1.45, color: C.ink }}>{JSON.stringify(dbRecords, null, 2)}</pre>
        </div>
      </div>

    </div>
  );

  return (
    <div>
      <div style={S.alert("info")}>
        Admin visibility: this roster tracks lot-level participation, login activity, voting, outreach, and vote eligibility. Outreach fields (contacted, notes, last contact) can be entered directly in each lot row or loaded from CSV import.
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>Lot-owner universe settings</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Set how many lots are included in official participation and vote math. The 2/3 threshold updates automatically.
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            style={{ ...S.input, maxWidth: 180 }}
            type="number"
            min={MIN_TOTAL_LOTS}
            max={MAX_TOTAL_LOTS}
            value={lotCountInput}
            onChange={(event) => setLotCountInput(event.target.value)}
            inputMode="numeric"
          />
          <button style={{ ...S.btn("stone"), padding: "7px 12px" }} onClick={saveLotCount}>Save lot count</button>
          <span style={{ fontSize: 12, color: C.muted }}>
            Current threshold: <strong>{votesNeeded}</strong> yes votes needed
          </span>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Admin access roster</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          These names are currently approved for admin access in this portal. Assign an access grade for governance and internal control tracking.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, alignItems: "end", marginBottom: 10 }}>
          <div>
            <label style={S.label}>Grant admin rights (name)</label>
            <input
              style={S.input}
              value={newAdminName}
              onChange={(event) => setNewAdminName(event.target.value)}
              placeholder="Full name"
              autoCapitalize="words"
              autoCorrect="on"
            />
          </div>
          <div>
            <label style={S.label}>Admin grade</label>
            <select
              style={S.select}
              value={newAdminGrade}
              onChange={(event) => setNewAdminGrade(event.target.value)}
            >
              {ADMIN_GRADE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <button style={{ ...S.btn("primary"), padding: "8px 12px" }} onClick={grantAdminAccess}>
            Grant admin rights
          </button>
        </div>
        {gradeMsg && <div style={S.alert("success")}>{gradeMsg}</div>}
        {gradeErr && <div style={S.alert("danger")}>{gradeErr}</div>}
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Approved admin</th>
                <th style={S.th}>Access grade</th>
                <th style={S.th}>Last updated</th>
                <th style={S.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {approvedAdminRows.length === 0 && (
                <tr>
                  <td style={S.td} colSpan={4}>No admin names configured.</td>
                </tr>
              )}
              {approvedAdminRows.map((row) => (
                <tr key={row.nameKey}>
                  <td style={{ ...S.td, fontWeight: 700, color: C.forest }}>{row.name}</td>
                  <td style={S.td}>
                    <select
                      style={{ ...S.select, minWidth: 180, padding: "6px 8px" }}
                      value={row.grade}
                      onChange={(event) => updateAdminGrade(row.name, event.target.value)}
                    >
                      {ADMIN_GRADE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </td>
                  <td style={S.td}>{row.gradeUpdatedAt || "—"}</td>
                  <td style={S.td}>
                    <button
                      style={{ ...S.btn("outline"), padding: "5px 8px", fontSize: 11 }}
                      onClick={() => revokeAdminAccess(row.name)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PasswordResetRequestsCard
        onFetchResetRequests={onFetchResetRequests}
        onResolveResetRequest={onResolveResetRequest}
        onClearLotPassword={onClearLotPassword}
      />

      <div style={S.card}>
        <div style={S.cardTitle}>Primary voter transfer (admin only)</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Reassign official voting authority for a lot when ownership or household primary contact changes. An audit note is required and stored.
        </div>
        {transferErr && <div style={S.alert("danger")}>{transferErr}</div>}
        {transferMsg && <div style={S.alert("success")}>{transferMsg}</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8, marginBottom: 10 }}>
          <div>
            <label style={S.label}>Lot</label>
            <select style={S.select} value={transferLot} onChange={(event) => setTransferLot(event.target.value)}>
              {lotLabels.map((lotLabel) => (
                <option key={lotLabel} value={lotLabel}>{lotLabel}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={S.label}>New primary voter name</label>
            <input
              style={S.input}
              value={transferPrimaryName}
              onChange={(event) => setTransferPrimaryName(event.target.value)}
              placeholder="Full legal name"
              autoCapitalize="words"
              autoCorrect="on"
            />
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <label style={S.label}>Audit note (required)</label>
          <textarea
            style={S.textarea}
            value={transferNote}
            onChange={(event) => setTransferNote(event.target.value)}
            placeholder="Explain why this transfer is needed (ownership change, household update, etc.)"
          />
        </div>
        <button style={{ ...S.btn("primary"), padding: "8px 12px" }} onClick={submitPrimaryVoterTransfer}>
          Record transfer
        </button>
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>When</th>
                <th style={S.th}>Lot</th>
                <th style={S.th}>From</th>
                <th style={S.th}>To</th>
                <th style={S.th}>By</th>
                <th style={S.th}>Audit note</th>
              </tr>
            </thead>
            <tbody>
              {transferAuditRows.length === 0 && (
                <tr>
                  <td style={S.td} colSpan={6}>No primary voter transfers recorded yet.</td>
                </tr>
              )}
              {transferAuditRows.map((entry) => (
                <tr key={entry.id}>
                  <td style={S.td}>{entry.tsLabel || formatIsoDateTime(entry.tsIso) || "—"}</td>
                  <td style={{ ...S.td, fontWeight: 700, color: C.forest }}>{entry.lot}</td>
                  <td style={S.td}>{entry.fromName || "—"}</td>
                  <td style={S.td}>{entry.toName || "—"}</td>
                  <td style={S.td}>{entry.byName || "—"}</td>
                  <td style={{ ...S.td, fontSize: 12, color: C.muted }}>{entry.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>User access directory (from login/profile activity)</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Each person appears here after sign-in or profile save. Use this list to identify which users currently have admin rights.
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <span style={S.badge(C.amber, C.amberLight)}>Admin users: {adminDirectoryRows.length}</span>
          <span style={S.badge(C.forest, C.parchmentDark)}>All known users: {directoryRows.length}</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Name</th>
                <th style={S.th}>Admin rights</th>
                <th style={S.th}>Admin grade</th>
                <th style={S.th}>Access role</th>
                <th style={S.th}>Lots</th>
                <th style={S.th}>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {directoryRows.length === 0 && (
                <tr>
                  <td style={S.td} colSpan={6}>No users recorded yet. Users appear after they log in or save profile changes.</td>
                </tr>
              )}
              {directoryRows.map((row) => (
                <tr key={row.userId || row.name} style={{ background: row.isAdmin ? "#FFFBF5" : C.white }}>
                  <td style={{ ...S.td, fontWeight: 700, color: C.forest }}>{row.name || "Unknown"}</td>
                  <td style={S.td}>
                    <span style={S.badge(row.isAdmin ? C.amber : C.muted, row.isAdmin ? C.amberLight : C.parchmentDark)}>
                      {row.isAdmin ? "Admin" : "Resident"}
                    </span>
                  </td>
                  <td style={S.td}>
                    {row.isAdmin
                      ? adminGradeLabel(adminAccessGrades?.[normalizeNameKey(row.name)]?.grade || DEFAULT_ADMIN_GRADE)
                      : "—"}
                  </td>
                  <td style={S.td}>{row.isAdmin ? "Admin control" : accessRoleLabel(row.accessRole)}</td>
                  <td style={S.td}>{Array.isArray(row.lots) && row.lots.length ? row.lots.join(", ") : "—"}</td>
                  <td style={S.td}>{row.lastSeen || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Import master spreadsheet (CSV or Excel)</div>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>
          Accepted file types: CSV, XLSX, XLSM. Accepted columns (case-insensitive): Lot, Vote Choice, Vote Eligible, Ineligible Reason, Primary Voter, Owner Name (if known), Commented, Last Active, Contacted, Outreach Notes, Last Contact Date.
        </div>
        {importErr && <div style={S.alert("danger")}>{importErr}</div>}
        {importMsg && <div style={S.alert("success")}>{importMsg}</div>}
        <input style={{ ...S.input, padding: "7px 10px" }} type="file" accept=".csv,.xlsx,.xlsm,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroenabled.12" onChange={handleImport} disabled={importing} />
      </div>

      <div style={S.statGrid}>
        {[
          { num: totalLots, label: "Total lots", accent: C.forest },
          { num: eligibleVotedRows.length, label: "Eligible votes counted", accent: C.success },
          { num: ineligibleVotedRows.length, label: "Non-eligible votes flagged", accent: C.danger },
          { num: ineligibleRows.length, label: "Lots marked non-eligible", accent: C.amber },
        ].map((s, i) => (
          <div key={i} style={S.statCard(s.accent)}>
            <div style={S.statNum}>{s.num}</div>
            <div style={S.statLabel}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={S.alert("warn")}>
        Official tally (eligible lots only): <strong>{eligibleEliminateVotes}</strong> eliminate, <strong>{eligiblePermitVotes}</strong> permit, <strong>{eligibleUndecidedVotes}</strong> not voted.
      </div>

      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={S.cardTitle}>Lot-level voting roster</div>
            <div style={{ fontSize: 12, color: C.muted }}>{filteredRows.length} lot records shown</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
              Outreach fields auto-save as you type. Use <strong>Save outreach</strong> for a manual save confirmation.
            </div>
          </div>
          <input
            style={{ ...S.input, width: isMobile ? "100%" : 180, padding: "8px 10px", maxWidth: isMobile ? "100%" : 240 }}
            placeholder="Find lot # (e.g. 37)"
            value={lotQuery}
            onChange={(event) => setLotQuery(event.target.value)}
            inputMode="numeric"
            enterKeyHint="search"
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", width: isMobile ? "100%" : "auto" }}>
            <button style={{ ...S.btn(filter === "all" ? "stone" : "outline"), padding: "8px 12px", flex: isMobile ? "1 1 46%" : "0 0 auto" }} onClick={() => setFilter("all")}>All lots</button>
            <button style={{ ...S.btn(filter === "voted" ? "stone" : "outline"), padding: "8px 12px", flex: isMobile ? "1 1 46%" : "0 0 auto" }} onClick={() => setFilter("voted")}>Voted only</button>
            <button style={{ ...S.btn(filter === "not-voted" ? "stone" : "outline"), padding: "8px 12px", flex: isMobile ? "1 1 46%" : "0 0 auto" }} onClick={() => setFilter("not-voted")}>Not voted only</button>
            <button style={{ ...S.btn(filter === "ineligible" ? "stone" : "outline"), padding: "8px 12px", flex: isMobile ? "1 1 46%" : "0 0 auto" }} onClick={() => setFilter("ineligible")}>Non-eligible only</button>
            <button style={{ ...S.btn("primary"), padding: "8px 12px", flex: isMobile ? "1 1 100%" : "0 0 auto" }} onClick={exportCsv}>Export CSV</button>
          </div>
        </div>

        {isMobile ? (
          <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
            {sortedFilteredRows.map((row) => (
              <div
                key={row.lot}
                style={{
                  border: `1px solid ${C.border}`,
                  borderLeft: `4px solid ${!row.voteEligible ? C.amber : row.hasVoted ? C.success : C.danger}`,
                  borderRadius: 8,
                  padding: "12px 12px",
                  background: !row.voteEligible ? "#FEF2F2" : row.hasVoted ? C.white : "#FFF7ED",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: C.forest }}>{row.lot}</div>
                  <span style={S.badge(!row.voteEligible ? C.amber : row.hasVoted ? C.success : C.danger, !row.voteEligible ? C.amberLight : row.hasVoted ? C.successLight : C.dangerLight)}>
                    {row.status}
                  </span>
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: C.ink }}>
                  <div><strong>Vote:</strong> {choiceLabel(row.choice)}</div>
                  <div><strong>Primary voter:</strong> {row.primaryVoter || "—"}</div>
                  <div><strong>Owner:</strong> {row.ownerName || "—"}</div>
                  <div>
                    <strong>Login:</strong> {row.loginRecorded ? "Recorded" : "Not recorded"}
                    {row.lastLoginAt ? ` · ${row.lastLoginAt}` : ""}
                  </div>
                  <div><strong>Commented:</strong> {row.commented ? "Yes" : "No"} · <strong>Last active:</strong> {row.lastActive || "—"}</div>
                  <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={row.contacted}
                        onChange={(event) => markContactedToday(row.lot, event.target.checked)}
                      />
                      <span><strong>Contacted</strong></span>
                    </label>
                    <input
                      style={{ ...S.input, padding: "8px 10px", fontSize: 12 }}
                      value={row.lastContact || ""}
                      placeholder="Last contact date (YYYY-MM-DD)"
                      onChange={(event) => updateOutreachRecord(row.lot, { lastContact: event.target.value })}
                    />
                    <textarea
                      style={{ ...S.textarea, minHeight: 74, fontSize: 12 }}
                      value={row.outreachNotes || ""}
                      placeholder="Outreach notes"
                      onChange={(event) => updateOutreachRecord(row.lot, { notes: event.target.value })}
                    />
                    <button
                      style={{ ...S.btn("outline"), padding: "7px 10px", fontSize: 11, justifyContent: "center" }}
                      onClick={() => saveOutreachNow(row)}
                    >
                      Save outreach
                    </button>
                    <div style={{ fontSize: 11, color: C.muted }}>
                      {outreachSavedLabel(row)}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                  <span style={S.badge(row.voteEligible ? C.success : C.danger, row.voteEligible ? C.successLight : C.dangerLight)}>
                    {row.voteEligible ? "Eligible" : "Non-eligible"}
                  </span>
                  <button
                    style={{ ...S.btn(row.voteEligible ? "outline" : "stone"), padding: "8px 12px" }}
                    onClick={() => toggleLotEligibility(row)}
                  >
                    {row.voteEligible ? "Mark non-eligible" : "Restore eligibility"}
                  </button>
                  {!row.voteEligible && (
                    <>
                      <input
                        style={{ ...S.input, padding: "8px 10px" }}
                        value={row.ineligibleReason}
                        placeholder="Reason (e.g. HOA dues unpaid)"
                        onChange={(event) => onUpdateEligibility(row.lot, { eligible: false, reason: event.target.value })}
                      />
                      <div style={{ fontSize: 11, color: C.muted }}>
                        Updated {row.eligibilityUpdatedAt || "today"}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Lot</th>
                  <th style={S.th}>Status</th>
                  <th style={S.th}>Vote choice</th>
                  <th style={S.th}>Vote eligibility</th>
                  <th style={S.th}>Primary voter</th>
                  <th style={S.th}>Owner name (if known)</th>
                  <th style={S.th}>Login action</th>
                  <th style={S.th}>Commented</th>
                  <th style={S.th}>Contacted</th>
                  <th style={S.th}>Outreach notes</th>
                  <th style={S.th}>Last contact</th>
                  <th style={S.th}>Last active</th>
                </tr>
              </thead>
              <tbody>
                {sortedFilteredRows.map((row) => (
                  <tr key={row.lot} style={{ background: !row.voteEligible ? "#FEF2F2" : row.hasVoted ? C.white : "#FFF7ED" }}>
                    <td style={{ ...S.td, fontWeight: 700, color: C.forest }}>{row.lot}</td>
                    <td style={S.td}>
                      <span style={S.badge(!row.voteEligible ? C.amber : row.hasVoted ? C.success : C.danger, !row.voteEligible ? C.amberLight : row.hasVoted ? C.successLight : C.dangerLight)}>
                        {row.status}
                      </span>
                    </td>
                    <td style={S.td}>{choiceLabel(row.choice)}</td>
                    <td style={{ ...S.td, minWidth: 220 }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <span style={S.badge(row.voteEligible ? C.success : C.danger, row.voteEligible ? C.successLight : C.dangerLight)}>
                          {row.voteEligible ? "Eligible" : "Non-eligible"}
                        </span>
                        <button
                          style={{ ...S.btn(row.voteEligible ? "outline" : "stone"), padding: "5px 8px", fontSize: 11 }}
                          onClick={() => toggleLotEligibility(row)}
                        >
                          {row.voteEligible ? "Mark non-eligible" : "Restore eligibility"}
                        </button>
                        {!row.voteEligible && (
                          <>
                            <input
                              style={{ ...S.input, padding: "6px 8px", fontSize: 11 }}
                              value={row.ineligibleReason}
                              placeholder="Reason (e.g. HOA dues unpaid)"
                              onChange={(event) => onUpdateEligibility(row.lot, { eligible: false, reason: event.target.value })}
                            />
                            <div style={{ fontSize: 10, color: C.muted }}>
                              Updated {row.eligibilityUpdatedAt || "today"}
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                    <td style={S.td}>{row.primaryVoter || "—"}</td>
                    <td style={S.td}>{row.ownerName || "—"}</td>
                    <td style={S.td}>
                      <div style={{ display: "grid", gap: 4 }}>
                        <span
                          style={S.badge(
                            row.loginRecorded ? C.success : C.muted,
                            row.loginRecorded ? C.successLight : C.parchmentDark
                          )}
                        >
                          {row.loginRecorded ? "Login recorded" : "No login yet"}
                        </span>
                        <span style={{ fontSize: 10, color: C.muted }}>
                          {row.lastLoginAt || "—"}
                        </span>
                      </div>
                    </td>
                    <td style={S.td}>{row.commented ? "Yes" : "No"}</td>
                    <td style={S.td}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                        <input
                          type="checkbox"
                          checked={row.contacted}
                          onChange={(event) => markContactedToday(row.lot, event.target.checked)}
                        />
                        <span>{row.contacted ? "Yes" : "No"}</span>
                      </label>
                    </td>
                    <td style={{ ...S.td, minWidth: 220 }}>
                      <textarea
                        style={{ ...S.textarea, minHeight: 58, fontSize: 11 }}
                        value={row.outreachNotes || ""}
                        placeholder="Outreach notes"
                        onChange={(event) => updateOutreachRecord(row.lot, { notes: event.target.value })}
                      />
                      <button
                        style={{ ...S.btn("outline"), padding: "6px 8px", fontSize: 10, marginTop: 4 }}
                        onClick={() => saveOutreachNow(row)}
                      >
                        Save outreach
                      </button>
                      <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>
                        {outreachSavedLabel(row)}
                      </div>
                    </td>
                    <td style={{ ...S.td, minWidth: 170 }}>
                      <input
                        style={{ ...S.input, padding: "6px 8px", fontSize: 11 }}
                        value={row.lastContact || ""}
                        placeholder="YYYY-MM-DD"
                        onChange={(event) => updateOutreachRecord(row.lot, { lastContact: event.target.value })}
                      />
                    </td>
                    <td style={S.td}>{row.lastActive || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── DASHBOARD PAGE ───────────────────────────────────────────────────────────
function DashboardPage({ votes, comments, stats, totalLots, votesNeeded, operationalStats }) {
  const surveyEngaged = operationalStats.votedLots;
  const notEngaged = Math.max(0, totalLots - surveyEngaged);
  const strComments = comments.filter(c => c.topic === "str");
  const restrictCount = comments.filter(c => c.stance === "restrict").length;
  const permitCount = comments.filter(c => c.stance === "permit").length;
  const outreachRows = [
    {
      group: "Lots contacted",
      lots: operationalStats.contactedLots,
      status: operationalStats.contactedLots > 0 ? "In progress" : "Not started",
      posture: `${Math.round((operationalStats.contactedLots / Math.max(totalLots, 1)) * 100)}% reached`,
      action: "Continue follow-ups to reach remaining lots",
    },
    {
      group: "Lots not yet contacted",
      lots: operationalStats.uncontactedLots,
      status: operationalStats.uncontactedLots > 0 ? "Not started" : "Complete",
      posture: `${Math.round((operationalStats.uncontactedLots / Math.max(totalLots, 1)) * 100)}% pending`,
      action: "Door-to-door / certified mail outreach",
    },
    {
      group: "Lots with recorded vote",
      lots: operationalStats.votedLots,
      status: operationalStats.votedLots > 0 ? "In progress" : "Not started",
      posture: `${Math.round((operationalStats.votedLots / Math.max(totalLots, 1)) * 100)}% voted`,
      action: "Target non-voted lots for preference capture",
    },
    {
      group: "Lots marked non-eligible",
      lots: operationalStats.nonEligibleLots,
      status: operationalStats.nonEligibleLots > 0 ? "Review needed" : "Clear",
      posture: `${operationalStats.nonEligibleVotedLots} non-eligible ballots flagged`,
      action: "Verify dues/legal status and update eligibility",
    },
  ];
  const phases = [
    { num:1, label:"Legal foundation", status:"active", detail:"Attorney engaged, STR analysis complete, written opinion on adoption process in progress" },
    { num:2, label:"Listening tour", status:"pending", detail:"Door-to-door with all 50 homeowners · Certified mail to 150 vacant lot owners" },
    { num:3, label:"Draft & deliberate", status:"pending", detail:"Working group drafts unified CC&R · Two 30-day comment periods · Community meetings" },
    { num:4, label:"Formal vote", status:"pending", detail:"Certified mail ballots to all 200 lots · Attorney-supervised count · Record in County Records" },
  ];
  const voteAndSentimentSection = (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))", gap:16, marginBottom:16 }}>
      <div style={S.card}>
        <div style={S.cardTitle}>Vote progress toward {votesNeeded}</div>
        <div style={{ fontSize:13, color:C.muted, marginBottom:12 }}>Need {votesNeeded} of {totalLots} lots to vote yes on unified covenant</div>
        {[
          { label:"Eliminate STRs", val:votes.eliminate, color:C.danger },
          { label:"Permit with regulation", val:votes.permit, color:C.stone },
          { label:"Undecided — engaged", val:votes.undecided, color:"#3B82F6" },
            { label:"Not yet reached", val:notEngaged, color:C.border },
        ].map((r,i) => (
          <div key={i} style={{ marginBottom:10 }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:3 }}>
              <span style={{ color:C.ink }}>{r.label}</span>
              <span style={{ color:C.muted }}>{r.val} lots ({Math.round((r.val/totalLots)*100)}%)</span>
            </div>
            <div style={S.meter}><div style={S.meterFill(Math.round((r.val/totalLots)*100), r.color)}/></div>
          </div>
        ))}
        <div style={{ borderTop:`1px solid ${C.border}`, paddingTop:12, marginTop:4 }}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:13 }}>
            <span style={{ fontWeight:600, color:C.forest }}>Votes needed to pass</span>
            <span style={{ fontWeight:700, color:C.danger }}>{Math.max(votesNeeded - votes.eliminate, 0)} more needed</span>
          </div>
          <div style={{ height:8, borderRadius:4, overflow:"hidden", background:C.parchmentDark, marginTop:6, position:"relative" }}>
            <div style={{ height:"100%", width:`${Math.min((votes.eliminate/Math.max(votesNeeded,1))*100, 100)}%`, background:C.danger, transition:"width 1s" }}/>
            <div style={{ position:"absolute", right:0, top:0, height:"100%", width:`${(Math.max(votesNeeded-votes.eliminate,0)/totalLots)*100}%`, background:"rgba(139,26,26,0.15)" }}/>
          </div>
          <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>{votes.eliminate} of {votesNeeded} votes needed to eliminate STRs</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Comment sentiment analysis</div>
        <div style={{ fontSize:13, color:C.muted, marginBottom:12 }}>{comments.length} total comments · {strComments.length} on STR topic</div>
        {[
          { label:"Supporting STR restriction", val:restrictCount, color:C.danger, total:comments.length },
          { label:"Supporting STR permission", val:permitCount, color:C.stone, total:comments.length },
          { label:"Neutral / questions", val:comments.filter(c=>c.stance==="neutral").length, color:"#3B82F6", total:comments.length },
        ].map((r,i) => (
          <div key={i} style={{ marginBottom:10 }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:3 }}>
              <span style={{ color:C.ink }}>{r.label}</span>
              <span style={{ color:C.muted }}>{r.val} comments</span>
            </div>
            <div style={S.meter}><div style={S.meterFill(Math.round((r.val/Math.max(r.total,1))*100), r.color)}/></div>
          </div>
        ))}
        <div style={{ marginTop:12 }}>
          <div style={S.cardTitle}>Recent activity</div>
          {comments.slice(-3).reverse().map((c,i) => (
            <div key={i} style={{ fontSize:12, color:C.muted, padding:"6px 0", borderBottom:`1px solid ${C.border}` }}>
              <span style={{ fontWeight:600, color:C.ink }}>{c.name}</span> ({c.lot}) commented on <span style={{ color:C.forest }}>{c.topic === "str" ? "STRs" : c.topic}</span> · {c.ts}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
  return (
    <div>
      <div style={S.statGrid}>
        {[
          { num:totalLots, label:"Total lots", accent:C.forest },
          { num:stats.registeredUsers, label:"Registered users", accent:"#0F766E" },
          { num:stats.engagedUsers, label:"Engaged users", accent:"#2563EB" },
          { num:stats.totalVotesCast, label:"Votes recorded", accent:C.danger },
        ].map((s,i) => <div key={i} style={S.statCard(s.accent)}><div style={S.statNum}>{s.num}</div><div style={S.statLabel}>{s.label}</div></div>)}
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Resident registration and engagement (accounts)</div>
        <div style={{ fontSize:12, color:C.muted, marginBottom:10 }}>
          Registered users are account holders on file (residents and lot-owning admins). Engaged users have commented or cast at least one lot vote.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
          {[
            { label: "Registered users", value: stats.registeredUsers, color: "#0F766E" },
            { label: "Engaged users", value: stats.engagedUsers, color: "#2563EB" },
            { label: "Votes recorded", value: stats.totalVotesCast, color: C.danger },
          ].map((m, i) => (
            <div key={i} style={{ border: `1px solid ${C.border}`, borderTop: `3px solid ${m.color}`, borderRadius: 8, padding: "12px 14px", background: C.white }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: C.forest, fontFamily: "Georgia,serif" }}>{m.value}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Owner engagement funnel (portal tracked)</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginTop: 10 }}>
          {[
            { label: "Logged in", value: stats.loggedInLots, color: C.forest },
            { label: "Commented", value: stats.commentedLots, color: "#7C3AED" },
            { label: "Voted", value: stats.votedLots, color: C.danger },
            { label: "Need outreach", value: Math.max(totalLots - stats.loggedInLots, 0), color: C.border },
          ].map((m, i) => (
            <div key={i} style={{ border: `1px solid ${C.border}`, borderTop: `3px solid ${m.color}`, borderRadius: 8, padding: "12px 14px", background: C.white }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: C.forest, fontFamily: "Georgia,serif" }}>{m.value}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Campaign roadmap — live status</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(160px, 1fr))", gap:12, marginTop:12 }}>
          {phases.map((p,i) => (
            <div key={i} style={{ border:`2px solid ${p.status==="active" ? C.stone : p.status==="done" ? C.success : C.border}`, borderRadius:8, padding:"14px 16px", background: p.status==="active" ? "#FFFBF5" : C.white }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
                <span style={{ fontFamily:"Georgia,serif", fontSize:20, fontWeight:"bold", color:C.forest }}>0{p.num}</span>
                {p.status==="active" && <span style={S.badge(C.amber, C.amberLight)}>Active</span>}
                {p.status==="done" && <span style={S.badge(C.success, C.successLight)}>Done</span>}
                {p.status==="pending" && <span style={S.badge(C.muted, C.parchmentDark)}>Pending</span>}
              </div>
              <div style={{ fontWeight:700, fontSize:13, color:C.forest, marginBottom:4 }}>{p.label}</div>
              <div style={{ fontSize:11, color:C.muted, lineHeight:1.5 }}>{p.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Outreach targets (live portal data)</div>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
          This table is calculated from current portal records (contacted flags, vote ledger, and eligibility markers).
        </div>
        <div style={{ overflowX:"auto" }}>
          <table style={S.table}>
            <thead><tr>
              <th style={S.th}>Owner group</th><th style={S.th}>Est. lots</th><th style={S.th}>Engagement status</th><th style={S.th}>STR posture</th><th style={S.th}>Priority action</th>
            </tr></thead>
            <tbody>
              {outreachRows.map((r,i) => (
                <tr key={i} style={{ background: i%2===0 ? C.white : C.parchment }}>
                  <td style={{ ...S.td, fontWeight:600 }}>{r.group}</td>
                  <td style={S.td}>{r.lots}</td>
                  <td style={S.td}>
                    <span
                      style={S.pill(
                        r.status === "In progress"
                          ? C.amber
                          : r.status === "Review needed"
                            ? C.danger
                            : r.status === "Complete" || r.status === "Clear"
                              ? C.success
                              : C.muted,
                        r.status === "In progress"
                          ? C.amberLight
                          : r.status === "Review needed"
                            ? C.dangerLight
                            : r.status === "Complete" || r.status === "Clear"
                              ? C.successLight
                              : C.parchmentDark
                      )}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td style={{ ...S.td, fontSize:12, color:C.muted }}>{r.posture}</td>
                  <td style={{ ...S.td, fontSize:12, color:C.forest, fontWeight:500 }}>{r.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {voteAndSentimentSection}
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────

const MODULE_PREVIEW_STORAGE = "cp_module_ai_preview_v1";
const MODULE_DEFINITIONS = Object.freeze([
  ["core","Core","Overview, residents, administration (always available)"],
  ["unity","Governance & CC&Rs","Document library and optional covenant assessment, comparison and consolidation"],
  ["connect","Communications & feedback","Community comments and feedback"],
  ["vote","Voting & initiatives","Independent voting and community initiatives workspace"],
  ["insights","Community dashboard","Participation and reporting dashboard"],
  ["ai","AI","Design-only provider settings; live execution unavailable"]
]);
const MODULE_PAGE_MAP = Object.freeze({documents:"unity",comparison:"unity",proposed:"unity",risks:"unity",comments:"connect",voting:"vote",str:"vote",dashboard:"insights"});
const AI_PREVIEW_TASKS = Object.freeze({extraction:"Document extraction",comparison:"CC&R comparison",conflicts:"Conflict identification",missing_provisions:"Potential missing provisions",consolidation:"Proposed consolidation draft",risk_review:"Risk review",legal_research:"Review supplied legal sources",homeowner_question:"Homeowner document questions",communications:"Community communications"});
const AI_PREVIEW_PROVIDERS = Object.freeze({openai:"OpenAI / ChatGPT",claude:"Anthropic / Claude",gemini:"Google Gemini",grok:"xAI / Grok"});
/* AI_MODEL_CATALOG_START */
const AI_MODEL_CATALOG = Object.freeze({
  "openai": [
    {
      "id": "gpt-6.3-astra",
      "label": "GPT-6.3 Astra",
      "use": "Complex review"
    },
    {
      "id": "gpt-6.2-sol",
      "label": "GPT-6.2 Sol",
      "use": "Routine review and drafting"
    },
    {
      "id": "gpt-6-luna",
      "label": "GPT-6 Luna",
      "use": "High-volume extraction"
    }
  ],
  "claude": [
    {
      "id": "claude-opus-5-6",
      "label": "Claude Opus 5.6",
      "use": "Complex review"
    },
    {
      "id": "claude-sonnet-5-6",
      "label": "Claude Sonnet 5.6",
      "use": "Routine review and drafting"
    },
    {
      "id": "claude-haiku-5-5",
      "label": "Claude Haiku 5.5",
      "use": "High-volume extraction"
    }
  ],
  "gemini": [
    {
      "id": "gemini-4-carbon",
      "label": "Gemini Carbon",
      "use": "Complex CC&R review"
    },
    {
      "id": "gemini-4-neon",
      "label": "Gemini Neon",
      "use": "Routine review and drafting"
    },
    {
      "id": "gemini-helium",
      "label": "Gemini Helium",
      "use": "High-volume extraction"
    }
  ],
  "grok": [
    {
      "id": "grok-4.7",
      "label": "Grok 4.7",
      "use": "Review and communications"
    }
  ]
});
/* AI_MODEL_CATALOG_END */
function catalogModels(provider) {
  return Object.hasOwn(AI_MODEL_CATALOG,provider)?AI_MODEL_CATALOG[provider]:[];
}
function recommendedModel(provider,task) {
  const rows=catalogModels(provider);
  const routine=["communications","homeowner_question"].includes(task);
  const extraction=task==="extraction";
  return rows[Math.min(extraction?2:routine?1:0,rows.length-1)]?.id||"";
}
function isCatalogModel(provider,model) {
  return catalogModels(provider).some(row=>row.id===model);
}
const AI_PREVIEW_MODES = Object.freeze({platform:"Platform managed",byok:"HOA-provided API account (BYOK)",hybrid:"Hybrid — choose payer per provider"});
function defaultModulePreview() {
  return {modules:{core:true,unity:true,connect:true,vote:true,insights:true,ai:false},governance:defaultGovernancePreview(),mode:"hybrid",monthlyBudgetCents:0,assignments:{}};
}
function defaultGovernancePreview(){
  return {structure:"single",assessment:true,comparison:false,consolidation:false,unificationStrIssue:false,legacyCampaign:false};
}
function normalizeGovernancePreview(raw){
  const d=defaultGovernancePreview();
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return d;
  d.structure=raw.structure==="multiple"?"multiple":"single";
  d.assessment=typeof raw.assessment==="boolean"?raw.assessment:true;
  d.comparison=d.structure==="multiple"&&raw.comparison===true;
  d.consolidation=d.comparison&&raw.consolidation===true;
  d.unificationStrIssue=d.consolidation&&raw.unificationStrIssue===true;
  d.legacyCampaign=raw.legacyCampaign===true;
  return d;
}
// Count distinct uploaded records only. Administrators must confirm governing instruments;
// multiple uploads (including amendments) do not automatically activate comparison.
function eligibleCovenantCount(docs){
  return new Set((Array.isArray(docs)?docs:[]).filter(d=>d&&typeof d.id==="string"&&d.id.trim()).map(d=>d.id)).size;
}
function modulePageEnabled(id, modules, governance=defaultGovernancePreview(), documentCount=0) {
  if(Object.hasOwn(MODULE_PAGE_MAP,id)&&modules[MODULE_PAGE_MAP[id]]!==true)return false;
  const g=normalizeGovernancePreview(governance);
  if(id==="comparison")return g.comparison&&documentCount>=2;
  if(id==="proposed")return g.consolidation&&documentCount>=2;
  if(id==="risks")return g.assessment;
  if(id==="str")return g.legacyCampaign;
  return true;
}
function normalizeModulePreview(raw) {
  const d=defaultModulePreview();
  if (!raw || typeof raw!=="object" || Array.isArray(raw)) return d;
  for(const [id] of MODULE_DEFINITIONS) if(id!=="core" && typeof raw.modules?.[id]==="boolean") d.modules[id]=raw.modules[id];
  d.governance=normalizeGovernancePreview(raw.governance);
  if(Object.hasOwn(AI_PREVIEW_MODES,raw.mode)) d.mode=raw.mode;
  if(Number.isSafeInteger(raw.monthlyBudgetCents)&&raw.monthlyBudgetCents>=0&&raw.monthlyBudgetCents<=100000000) d.monthlyBudgetCents=raw.monthlyBudgetCents;
  if(raw.assignments && typeof raw.assignments==="object" && !Array.isArray(raw.assignments)){
    for(const task of Object.keys(AI_PREVIEW_TASKS)){
      const routes=raw.assignments[task];
      if(!Array.isArray(routes)||routes.length<1||routes.length>2) continue;
      const seen=new Set();
      if(routes.some(r=>!r||!Object.hasOwn(AI_PREVIEW_PROVIDERS,r.provider)||seen.has(r.provider)||!seen.add(r.provider)||typeof r.model!=="string"||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(r.model)||/^(sk-|AIza|xai-|Bearer)/i.test(r.model)||!["platform","byok"].includes(r.billing)||(d.mode!=="hybrid"&&r.billing!==d.mode))) continue;
      d.assignments[task]=routes.map(({provider,model,billing})=>({provider,model,billing}));
    }
  }
  return d;
}
function validateModulePreview(draft) {
  if(!draft||!Object.hasOwn(AI_PREVIEW_MODES,draft.mode)||!Number.isSafeInteger(draft.monthlyBudgetCents)||draft.monthlyBudgetCents<0||draft.monthlyBudgetCents>100000000) throw Error("Enter a valid budget in dollars (up to 1,000,000).");
  if(!draft.modules||draft.modules.core!==true||MODULE_DEFINITIONS.some(([id])=>typeof draft.modules[id]!=="boolean")) throw Error("Invalid module selection.");
  const checked=normalizeModulePreview(draft);
  if(Object.keys(draft.assignments||{}).some(task=>!Object.hasOwn(checked.assignments,task))) throw Error("Each configured task needs one or two distinct providers, a valid model ID (not a key), and a compatible payer.");
  for(const routes of Object.values(checked.assignments)) {
    if(routes.some(r=>!isCatalogModel(r.provider,r.model))) throw Error("Choose a model from the current catalog for each provider. Existing unlisted IDs are retained until you replace them.");
  }
  return checked;
}
function loadModulePreview() {
  try {return normalizeModulePreview(JSON.parse(localStorage.getItem(MODULE_PREVIEW_STORAGE)));} catch {return defaultModulePreview();}
}
function writeModulePreview(draft) {
  const verified=validateModulePreview(draft);
  localStorage.setItem(MODULE_PREVIEW_STORAGE,JSON.stringify(verified));
  return verified;
}
function toAiSettingsPreview(draft) {
  const value=normalizeModulePreview(draft);
  return {monthlyBudgetCents:value.monthlyBudgetCents,assignments:value.assignments};
}

function CommunityOverview({stats={},totalLots,documentCount,settings,operationalStats={},votes={},comments=[],navigateToPage=()=>{},publishedReview,sharedDataErr,lastSharedRefreshAt,dashboard=false}){
 const h=React.createElement;
 const allowed=id=>modulePageEnabled(id,settings.modules,settings.governance,documentCount);
 const unification=allowed("proposed"),legacy=allowed("str");
 const count=value=>Number.isFinite(value)&&value>=0?value:"Unavailable";
 const percent=(n,d)=>Number.isFinite(n)&&Number.isFinite(d)&&d>0?Math.round(Math.min(100,Math.max(0,n/d*100))):null;
 const card={...S.card,margin:0,minWidth:0};
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:12};
 const metric=(label,value,accent=C.forest)=>h("div",{key:label,style:{border:"1px solid "+C.border,borderTop:"3px solid "+accent,borderRadius:8,padding:14,minWidth:0}},h("div",{style:{fontFamily:"Georgia,serif",fontWeight:700,fontSize:26,color:C.forest}},count(value)),h("div",{style:{fontSize:13,color:C.muted}},label));
 const action=(id,label)=>allowed(id)&&h("button",{type:"button",style:{...S.btn("outline"),minHeight:44},onClick:()=>navigateToPage(id)},label);
 const bar=(label,n,d)=>{const pct=percent(n,d);return h("div",{key:label,style:{margin:"12px 0"}},h("div",{style:{display:"flex",justifyContent:"space-between",gap:8,fontSize:13}},h("span",null,label),h("strong",null,pct===null?"Unavailable":count(n)+" / "+count(d)+" · "+pct+"%")),h("div",{role:"progressbar","aria-label":label,"aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":pct===null?undefined:pct,style:{height:10,background:C.parchmentDark,borderRadius:8,overflow:"hidden",marginTop:5}},h("div",{style:{height:"100%",width:(pct??0)+"%",background:C.forestLight}})));};
 const contacted=operationalStats.contactedLots, uncontacted=operationalStats.uncontactedLots;
 const metrics=[["Total lots",totalLots,C.forest],["Registered accounts",stats.registeredUsers,"#0f766e"],["Engaged accounts",stats.engagedUsers,"#2563eb"],legacy?["Legacy preference responses",stats.totalVotesCast,C.danger]:["Lots contacted",contacted,C.stoneDark]];
 const outreach=[["Lots contacted",contacted,"Maintain follow-up"],["Lots not yet contacted",uncontacted,"Prioritize outreach"],["Lots with login activity",stats.loggedInLots,"Encourage resident registration"],["Lots that commented",stats.commentedLots,"Review community feedback"],...(legacy?[["Lots with legacy preference response",stats.totalVotesCast,"Invite remaining eligible owners"],["Lots marked non-eligible",operationalStats.nonEligibleLots,"Verify eligibility before any formal ballot"]]:[])];
 const phases=[["Legal foundation",documentCount+" uploaded CC&R record(s). "+(publishedReview?.state==="published"?"Published assessment available; verify sources.":"Approved assessment not available."),"documents","Review records"],["Listening tour",count(contacted)+" lots contacted community-wide; campaign outreach is not separately tracked.","comments","Community feedback"],["Draft & deliberate","Secure unified draft and attorney review not connected.","proposed","Unification workspace"],["Formal vote","Formal adoption not connected; no legal result inferred.","voting","Voting & feedback"]];
 return h("section",{"aria-label":dashboard?"Community dashboard":"Community overview",style:{display:"grid",gap:16,minWidth:0}},
  h("div",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:26,color:C.forest,margin:"0 0 12px"}},dashboard?"Community Dashboard":"Community Overview"),
   h("div",{role:"status",style:S.alert("info")},sharedDataErr?"Shared data sync unavailable. ":lastSharedRefreshAt?"Last reported shared refresh: "+lastSharedRefreshAt+". ":"Shared refresh not verified. ","Statistics reflect current portal state; secure campaign-specific tracking is not connected."),
   h("div",{style:grid},...metrics.map(m=>metric(...m)))),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Resident registration and engagement"),
   h("p",{style:{color:C.muted,fontSize:13}},"Account engagement includes comments or previously recorded preference responses. Lot activity counts are separate from resident accounts."),
   h("div",{style:grid},metric("Registered accounts",stats.registeredUsers),metric("Engaged accounts",stats.engagedUsers,"#2563eb"),metric("Community comments",Array.isArray(comments)?comments.length:undefined)),
   bar("Engaged registered accounts",stats.engagedUsers,stats.registeredUsers)),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Owner engagement & outreach"),
   h("div",{style:grid},metric("Lots with login activity",stats.loggedInLots),metric("Lots that commented",stats.commentedLots,"#7c3aed"),metric("Lots contacted",contacted,"#0f766e"),metric("Lots not yet contacted",uncontacted,C.stoneDark)),
   bar("Outreach coverage",contacted,totalLots),bar("Lot login coverage",stats.loggedInLots,totalLots),
   action("comments","Community feedback")),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Governance"),
   h("p",null,settings.governance.structure==="multiple"?"Multiple governing CC&Rs":"Single governing CC&R"),
   h("div",{style:grid},metric("Uploaded CC&R records",documentCount),h("div",{style:{padding:14,border:"1px solid "+C.border,borderRadius:8}},h("strong",null,allowed("comparison")?"Comparison enabled":"Comparison not active"),h("div",{style:{fontSize:13,color:C.muted,marginTop:6}},publishedReview?.state==="published"?"Published assessment available":"Approved assessment not available"))),action("documents","CC&R Documents")),
  unification&&h("section",{style:card},h("h2",{style:S.cardTitle},"Covenant Unification — campaign roadmap"),h("p",{style:{fontSize:13,color:C.muted}},"Current observable status; no milestone is marked complete without verified progress."),
   h("div",{style:grid},...phases.map(([title,desc,id,label])=>h("article",{key:title,style:{border:"1px solid "+C.border,borderRadius:8,padding:14}},h("strong",{style:{color:C.forest}},title),h("p",{style:{fontSize:13,color:C.muted,lineHeight:1.5}},desc),action(id,label)))),
   h("p",{style:{fontSize:13,color:C.muted}},settings.governance.unificationStrIssue?"Short-term rental policy is included as a unification issue.":"Short-term rental policy is not selected as a unification issue."),action("proposed","Open Covenant Unification")),
  dashboard&&h("section",{style:card},h("h2",{style:S.cardTitle},"Outreach targets"),h("div",{style:{overflowX:"auto"}},h("table",{style:{...S.table,width:"100%"}},h("thead",null,h("tr",null,...["Owner group","Lots","Next action"].map(t=>h("th",{key:t,style:S.th},t)))),h("tbody",null,...outreach.map(([label,n,next])=>h("tr",{key:label},h("td",{style:S.td},label),h("td",{style:S.td},count(n)),h("td",{style:S.td},next))))))),
  dashboard&&legacy&&h("section",{style:card},h("h2",{style:S.cardTitle},"Existing STR preference survey"),h("p",{style:{fontSize:13,color:C.muted}},"Historic preference responses only, not a formal ballot or adoption result."),
   h("div",{style:grid},metric("Favor elimination",votes.eliminate),metric("Favor regulated rentals",votes.permit),metric("Undecided",votes.undecided)),action("str","View preference survey")));
}
function VotingWorkspace({settings,navigateToPage}){
 const h=React.createElement;
 return h("section",{style:S.card},h("h2",{style:S.cardTitle},"Voting & Community Feedback"),h("p",null,"Community initiatives will support proposals, discussion, opinion surveys and separately approved ballots."),h("div",{role:"status",style:S.alert("info")},"Secure initiative creation and formal ballots are not yet connected. No new ballot is open here."),
 settings.modules.connect&&h("button",{type:"button",style:S.btn("outline"),onClick:()=>navigateToPage("comments")},"Community comments"),
 modulePageEnabled("str",settings.modules,settings.governance)&&h("button",{type:"button",style:{...S.btn("outline"),marginLeft:8},onClick:()=>navigateToPage("str")},"Existing STR preference survey"));
}
function CovenantAssessmentWorkspace({documentCount,navigateToPage}){
 const h=React.createElement;
 return h("section",{style:S.card},h("h2",{style:S.cardTitle},"Covenant assessment & risks"),h("p",null,documentCount?"Review individual governing documents in the CC&R library.":"Upload a governing CC&R to begin."),h("div",{role:"status",style:S.alert("info")},"No verified single-document risk assessment is connected. A previous cross-document analysis is not evidence about a single instrument."),h("button",{type:"button",style:S.btn("outline"),onClick:()=>navigateToPage("documents")},"CC&R Documents"));
}
function ConsolidationWorkspace({settings,navigateToPage,docs=[],stats={},operationalStats={},totalLots,publishedReview,comparisonAnalysis,sharedDataErr,lastSharedRefreshAt}){
 const h=React.createElement;
 const count=eligibleCovenantCount(docs), g=settings.governance;
 const allowed=id=>modulePageEnabled(id,settings.modules,g,count);
 const legacy=allowed("str");
 const unique=[...new Map(docs.filter(d=>d&&typeof d.id==="string"&&d.id.trim()).map(d=>[d.id,d])).values()];
 const analyzedIds=new Set((comparisonAnalysis?.columns||[]).map(c=>c.id));
 const hasComparison=analyzedIds.size===count&&unique.every(d=>analyzedIds.has(d.id))&&Array.isArray(comparisonAnalysis?.rows)&&comparisonAnalysis.rows.length>0;
 const signals=hasComparison?comparisonAnalysis.rows.filter(r=>r.risk==="critical"||r.risk==="high").slice(0,6):[];
 const card={...S.card,margin:0,minWidth:0};
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:12};
 const button=(id,label)=>allowed(id)&&h("button",{type:"button",style:{...S.btn("outline"),minHeight:44},onClick:()=>navigateToPage(id)},label);
 const item=(title,desc,action)=>h("article",{key:title,style:{border:"1px solid "+C.border,borderRadius:8,padding:16,minWidth:0}},h("h3",{style:{margin:"0 0 6px",color:C.forest,fontSize:15}},title),h("p",{style:{fontSize:13,color:C.muted,lineHeight:1.5,margin:"0 0 12px"}},desc),action);
 const reviewStatus=publishedReview?.state==="published"?"Published review available — verify document versions":"No approved assessment available";
 const counts=[["Uploaded covenant records",count],["Community lots",totalLots],["Community lots contacted",operationalStats.contactedLots],["Registered resident accounts",stats.registeredUsers],...(legacy?[["Lots with legacy preference response",stats.totalVotesCast]]:[])];
 return h("section",{"aria-label":"Covenant Unification",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Covenant Unification"),h("p",{style:{color:C.muted,margin:0}},"Review multiple governing instruments, identify discrepancies, evaluate risks and coordinate owner input toward a proposed unified covenant.")),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Unification status dashboard"),h("div",{role:"status",style:S.alert("info")},"Counts update with the current portal state; outreach and registration are community-wide, not campaign-specific. ",sharedDataErr?"Shared sync unavailable. ":lastSharedRefreshAt?"Last reported shared refresh: "+formatIsoDateTime(lastSharedRefreshAt)+". ":"Shared refresh not verified. ","Secure campaign-specific reporting is not connected."),
   h("div",{style:grid},...counts.map(([label,value])=>h("div",{key:label,style:{border:"1px solid "+C.border,borderTop:"3px solid "+C.forest,borderRadius:8,padding:14}},h("strong",{style:{fontFamily:"Georgia,serif",fontSize:27,color:C.forest}},Number.isFinite(value)?value:"Unavailable"),h("div",{style:{color:C.muted,fontSize:13}},label))))),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Campaign roadmap"),h("div",{style:grid},
   item("Document inventory",count+" distinct uploaded records; administrator must confirm which instruments govern.",button("documents","CC&R documents")),
   item("Compare & assess",reviewStatus,button("comparison","Side-by-side compare")),
   item("Owner engagement","Community feedback is available when enabled; campaign-specific participation is not yet tracked.",button("voting","Voting & feedback")),
   item("Draft & attorney review","Unified draft, legal approval and formal adoption are not connected. No adoption status is inferred.",null))),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Covenant comparison"),h("p",{style:{color:C.muted,fontSize:13}},"Review the uploaded records, then compare clauses across all documents. Uploads alone do not establish legal applicability."),
   h("ul",{style:{margin:"8px 0 16px",paddingLeft:20}},...unique.map(d=>h("li",{key:d.id,style:{padding:"4px 0",overflowWrap:"anywhere"}},d.title||d.name||"Untitled covenant record"))),h("h3",{style:{color:C.forest,fontSize:15}},"Cross-document findings"),h("p",{style:{fontSize:13,color:C.muted}},hasComparison?"Preliminary keyword signals from matching record IDs, not verified legal findings. Confirm the source versions and rerun analysis after changes.":"No matching preliminary comparison is available. Run cross-document analysis in Document tools, then review the sources."),signals.length>0&&h("div",{style:{...grid,marginBottom:12}},...signals.map(r=>item(r.topic,r.riskReason||"Review differences in the source provisions.",null))),button("comparison","Open side-by-side comparison")),
  h("section",{style:card},h("h2",{style:S.cardTitle},"Risks & community issues"),h("div",{style:grid},
   item("Risk of inaction",allowed("risks")?"Review potential risks, inconsistencies and unresolved questions. Assessment findings require verified sources.":"Assessment is disabled in Governance configuration.",button("risks","Risk of inaction")),
   ...(g.unificationStrIssue?[item("Short-term rental (STR) policy","Review rental restrictions in the source documents, applicable regulations and owner preferences. No policy change or vote is implied.",button("comparison","Review rental provisions"))]:[]),
   item("Community feedback","Discuss relevant concerns such as security, property values and governance. Comments are community-wide.",button("comments","Community comments")),
   ...(legacy?[item("Existing preference survey","Legacy STR / unified CC&R preference responses, not a formal adoption ballot.",button("str","Open legacy preference survey"))]:[]))));
}

function AdminModulesPage({settings,onSave,onReset,documentCount=0}) {
  const h=React.createElement;
  const [draft,setDraft]=useState(()=>normalizeModulePreview(settings));
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [budget,setBudget]=useState(()=>String(settings.monthlyBudgetCents/100));
  useEffect(()=>{setDraft(normalizeModulePreview(settings));setBudget(String(settings.monthlyBudgetCents/100));},[settings]);
  const update=(key,value)=>{setDraft(prev=>({...prev,[key]:value}));setMessage("");setError("");};
  const setModule=(id,enabled)=>update("modules",{...draft.modules,[id]:enabled});
  const setGovernance=(key,value)=>update("governance",normalizeGovernancePreview({...draft.governance,[key]:value}));
  const setMode=mode=>setDraft(prev=>({...prev,mode,assignments:Object.fromEntries(Object.entries(prev.assignments).map(([task,routes])=>[task,routes.map(r=>({...r,billing:mode==="hybrid"?r.billing:mode}))]))}));
  const setRoutes=(task,routes)=>setDraft(prev=>{const assignments={...prev.assignments};if(routes.length) assignments[task]=routes;else delete assignments[task];return {...prev,assignments};});
  const newRoute=(provider,task)=>({provider,model:recommendedModel(provider,task),billing:draft.mode==="byok"?"byok":"platform"});
  const updateRoute=(task,index,key,value)=>setRoutes(task,draft.assignments[task].map((route,i)=>i===index?{...route,[key]:value,...(key==="provider"?{model:recommendedModel(value,task)}:{})}:route));
  const submit=(event)=>{event.preventDefault();setError("");setMessage("");if(!/^\d+(?:\.\d{1,2})?$/.test(budget.trim())){setError("Enter a budget with no more than two decimal places.");return;}const result=onSave({...draft,monthlyBudgetCents:Math.round(Number(budget)*100)});if(result.error)setError(result.error);else setMessage(result.message);};
  const reset=()=>{const result=onReset();setError(result.error||"");setMessage(result.error?"":result.message);};
  const validateDraft=()=>{setError("");setMessage("");try{validateModulePreview({...draft,monthlyBudgetCents:Math.round(Number(budget)*100)});if(!/^\d+(?:\.\d{1,2})?$/.test(budget.trim()))throw Error("Enter a valid budget.");setMessage("Local configuration validated. Account connectivity and model access have not been tested.");}catch(e){setError(e.message);}};
  const options=(values)=>Object.entries(values).map(([id,label])=>h("option",{key:id,value:id},label));
  const label=(name,control)=>h("label",{style:{display:"grid",gap:4,minWidth:0,fontSize:13,color:C.ink}},name,control);
  const box={...S.card,padding:16};
  const routeGrid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,190px),1fr))",gap:12};
  return h("div",null,
    h("div",{style:S.alert("warn")},"Local configuration preview only. Module switches affect navigation in this browser, not backend permissions, other HOA users or existing records. AI settings do not send data, connect accounts or incur charges."),
    h("form",{onSubmit:submit},
      h("div",{style:box},h("div",{style:S.cardTitle},"Community modules"),
        MODULE_DEFINITIONS.map(([id,name,description])=>h("label",{key:id,style:{display:"flex",gap:12,alignItems:"center",minHeight:48,padding:"8px 0",borderBottom:"1px solid "+C.border}},
          h("input",{type:"checkbox",checked:draft.modules[id],disabled:id==="core",onChange:e=>setModule(id,e.target.checked)}),
          h("span",{style:{flex:1,minWidth:0}},h("strong",null,name),h("div",{style:{fontSize:12,color:C.muted}},description)),
          h("span",{style:{fontSize:12,color:C.muted}},id==="core"?"Required":draft.modules[id]?"On":"Off")
        )),
        h("p",{style:{fontSize:12,color:C.muted,lineHeight:1.5}},"Existing overview statistics and administrator roster/document tools remain available for continuity. Future modules are not installed by these switches.")
      ),
      h("div",{style:box},h("div",{style:S.cardTitle},"Governance configuration"),
        label("Governing CC&R structure",h("select",{style:S.select,value:draft.governance.structure,disabled:!draft.modules.unity,onChange:e=>setGovernance("structure",e.target.value)},h("option",{value:"single"},"Single governing CC&R"),h("option",{value:"multiple"},"Multiple governing CC&Rs"))),
        h("p",{style:{fontSize:12,color:C.muted}},documentCount+" distinct uploaded record(s). Confirm which are governing instruments; amendments and duplicate versions do not automatically justify consolidation."),
        ...[["assessment","Assessment and risk review",!draft.modules.unity],["comparison","Side-by-side comparison",!draft.modules.unity||draft.governance.structure!=="multiple"||documentCount<2],["consolidation","Covenant Unification workspace",!draft.modules.unity||!draft.governance.comparison||documentCount<2],["unificationStrIssue","Include short-term rental policy as a unification issue",!draft.modules.unity||!draft.governance.consolidation||documentCount<2],["legacyCampaign","Existing STR / unified CC&R preference campaign (legacy)",!draft.modules.vote]].map(([id,title,disabled])=>h("label",{key:id,style:{display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:"1px solid "+C.border}},h("input",{type:"checkbox",checked:draft.governance[id],disabled,onChange:e=>setGovernance(id,e.target.checked)}),h("span",null,title))),
        h("p",{style:{fontSize:12,color:C.muted}},"Existing campaign records are retained. Enable the legacy campaign only to continue that specific preference survey; it is not a general or formal ballot. New initiative creation and attorney access require the secure backend.")
      ),
      h("div",{style:box},h("div",{style:S.cardTitle},"Hybrid AI — planned configuration"),
        label("Billing model",h("select",{style:S.select,value:draft.mode,onChange:e=>setMode(e.target.value)},options(AI_PREVIEW_MODES))),
        h("p",{style:{fontSize:12,color:C.muted,lineHeight:1.6}},"Managed: platform pays for configured requests. BYOK: HOA pays its provider. Hybrid: select payer for each route. API access is separate from consumer chat subscriptions. Do not enter API keys or credentials here."),
        label("Monthly AI budget limit (USD, draft)",h("input",{style:S.input,inputMode:"decimal",value:budget,onChange:e=>setBudget(e.target.value)})),
        h("p",{style:{fontSize:12,color:C.muted}},"Model choices are catalog candidates, not confirmation of API access or tenant approval. Recommendations are starting points, not legal decisions. Live connection tests are unavailable until the trusted server is connected."),
        h("p",{style:{fontSize:12,color:C.muted}},"Zero is a safe default. Actual limits and per-provider credentials must be configured in the trusted server before live usage."),
        Object.entries(AI_PREVIEW_TASKS).map(([task,title])=>{
          const routes=draft.assignments[task]||[];
          return h("section",{key:task,style:{borderTop:"1px solid "+C.border,padding:"12px 0"}},h("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap"}},
              h("strong",{style:{fontSize:14,color:C.forest}},title),
              h("button",{type:"button",style:S.btn("outline"),onClick:()=>setRoutes(task,routes.length?[]:[newRoute("claude",task)])},routes.length?"Disable task":"Configure task")
            ),
            routes.map((r,i)=>h("div",{key:i,style:{...routeGrid,marginTop:10}},
              label(i===0?"Primary provider":"Independent review provider",h("select",{style:S.select,value:r.provider,onChange:e=>updateRoute(task,i,"provider",e.target.value)},options(AI_PREVIEW_PROVIDERS))),
              label("Model (catalog)",h("select",{style:S.select,value:r.model,onChange:e=>updateRoute(task,i,"model",e.target.value)},
                !isCatalogModel(r.provider,r.model)&&h("option",{value:r.model,disabled:true},r.model?"Previously saved — replace: "+r.model:"Choose a model"),
                catalogModels(r.provider).map(row=>h("option",{key:row.id,value:row.id},row.label+" — "+(row.id===recommendedModel(r.provider,task)?"Recommended":" "+row.use))))),
              label("Payer",h("select",{style:S.select,value:r.billing,disabled:draft.mode!=="hybrid",onChange:e=>updateRoute(task,i,"billing",e.target.value)},h("option",{value:"platform"},"Platform managed"),h("option",{value:"byok"},"HOA API account")))
            )),
            routes.length>0&&h("button",{type:"button",style:{...S.btn("outline"),marginTop:10},onClick:()=>setRoutes(task,routes.length===2?routes.slice(0,1):[...routes,newRoute(Object.keys(AI_PREVIEW_PROVIDERS).find(p=>p!==routes[0].provider),task)])},routes.length===2?"Remove independent reviewer":"Add independent reviewer")
          );
        })
      ),
      error&&h("div",{role:"alert",style:S.alert("danger")},error),
      message&&h("div",{role:"status",style:S.alert("success")},message),
      h("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},h("button",{type:"submit",style:S.btn("primary")},"Save local configuration"),h("button",{type:"button",style:S.btn("outline"),onClick:validateDraft},"Validate configuration"),h("button",{type:"button",style:S.btn("outline"),onClick:reset},"Reset module and AI defaults"))
    ),
    h("div",{style:{...box,marginTop:16}},h("div",{style:S.cardTitle},"Saved AI configuration draft"),h("p",{style:{fontSize:12,color:C.muted}},"Copy for review by the platform operator. Not an activation or credential submission."),h("textarea",{readOnly:true,style:{...S.textarea,minHeight:120},value:JSON.stringify(toAiSettingsPreview(settings),null,2),"aria-label":"Saved AI configuration draft"}))
  );
}

function AdminBrandingPage({ brandingSettings, onSaveBranding, onResetBranding }) {
  const [draft, setDraft] = useState(() => normalizeBrandingSettings(brandingSettings));
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");
  useEffect(() => {
    setDraft(normalizeBrandingSettings(brandingSettings));
  }, [brandingSettings]);
  const updateField = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      [field]: value
    }));
  };
  const saveDraft = (event) => {
    event.preventDefault();
    if (draft.logoUrl && !sanitizePortalLogoUrl(draft.logoUrl)) { setStatusErr("Use an HTTPS logo, a same-site path, or a PNG/JPEG/GIF/WebP data URL under 350 KB."); setStatusMsg(""); return; }
    const result = onSaveBranding(normalizeBrandingSettings(draft));
    if (result?.error) {
      setStatusErr(result.error);
      setStatusMsg("");
      return;
    }
    setStatusErr("");
    setStatusMsg(result?.message || "Branding updated.");
  };
  const resetDefaults = () => {
    const result = onResetBranding();
    if (result?.error) { setStatusErr(result.error); setStatusMsg(""); return; }
    setStatusErr("");
    setStatusMsg(result?.message || "Branding reset.");
  };
  const previewTheme = THEME_PRESETS[draft.themeId]?.colors || THEME_PRESETS[DEFAULT_BRANDING_SETTINGS.themeId].colors;
  const previewLogoUrl = sanitizePortalLogoUrl(draft.logoUrl);
  return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: S.alert("info") }, /* @__PURE__ */ React.createElement("strong", null, "Branding controls"), " Full administrators can preview and save display settings in this browser only. Settings are not shared with other devices or HOAs; database tables, records and permissions are not changed."), statusErr && /* @__PURE__ */ React.createElement("div", { style: S.alert("danger") }, statusErr), statusMsg && /* @__PURE__ */ React.createElement("div", { style: S.alert("success") }, statusMsg), /* @__PURE__ */ React.createElement("form", { onSubmit: saveDraft, style: { ...S.card, marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { style: S.cardTitle }, "Portal brand settings"), /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 12 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { style: S.label }, "Community name"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      value: draft.portalTitle,
      maxLength: 80,
      onChange: (event) => updateField("portalTitle", event.target.value)
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { style: S.label }, "Portal subtitle"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      value: draft.portalSubtitle,
      maxLength: 120,
      onChange: (event) => updateField("portalSubtitle", event.target.value)
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { style: S.label }, "Overview page title"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      value: draft.overviewTitle,
      maxLength: 80,
      onChange: (event) => updateField("overviewTitle", event.target.value)
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { style: S.label }, "Theme preset"), /* @__PURE__ */ React.createElement("select", { style: S.select, value: draft.themeId, onChange: (event) => updateField("themeId", event.target.value) }, Object.values(THEME_PRESETS).map((theme) => /* @__PURE__ */ React.createElement("option", { key: theme.id, value: theme.id }, theme.label))), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 6, fontSize: 11, color: C.muted } }, "Preset controls side/nav/topbar accent colors."))), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", { style: S.label }, "Overview description"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      style: { ...S.textarea, minHeight: 96 },
      maxLength: 500,
      value: draft.overviewDescription,
      onChange: (event) => updateField("overviewDescription", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home hero eyebrow"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 100,
      value: draft.homeHeroKicker || "",
      onChange: (event) => updateField("homeHeroKicker", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home hero headline"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 100,
      value: draft.homeHeroTitle || "",
      onChange: (event) => updateField("homeHeroTitle", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home hero summary (supports {totalLots})"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      style: { ...S.textarea, minHeight: 80 },
      maxLength: 500,
      value: draft.homeHeroSummary || "",
      onChange: (event) => updateField("homeHeroSummary", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home hero phase tag"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 140,
      value: draft.homePhaseTag || "",
      onChange: (event) => updateField("homePhaseTag", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home hero phase meta"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 120,
      value: draft.homePhaseMeta || "",
      onChange: (event) => updateField("homePhaseMeta", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Home \"Why this matters\" title"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 140,
      value: draft.homeWhyCardTitle || "",
      onChange: (event) => updateField("homeWhyCardTitle", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Engagement card title"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 120,
      value: draft.homeEngagementCardTitle || "",
      onChange: (event) => updateField("homeEngagementCardTitle", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Engagement card summary"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      style: { ...S.textarea, minHeight: 72 },
      maxLength: 280,
      value: draft.homeEngagementCardSummary || "",
      onChange: (event) => updateField("homeEngagementCardSummary", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "STR progress card title"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      maxLength: 140,
      value: draft.homeStrProgressCardTitle || "",
      onChange: (event) => updateField("homeStrProgressCardTitle", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "STR progress card summary"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      style: { ...S.textarea, minHeight: 72 },
      maxLength: 320,
      value: draft.homeStrProgressCardSummary || "",
      onChange: (event) => updateField("homeStrProgressCardSummary", event.target.value)
    }
  ), /* @__PURE__ */ React.createElement("label", { style: { ...S.label, marginTop: 10 } }, "Logo URL (HTTPS, same-site path, or raster image data)"), /* @__PURE__ */ React.createElement(
    "input",
    {
      style: S.input,
      placeholder: "https://example.com/hoa-logo.png",
      value: draft.logoUrl,
      onChange: (event) => updateField("logoUrl", event.target.value)
    }
  ), draft.logoUrl && !previewLogoUrl && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 6, fontSize: 11, color: C.danger } }, "Logo must be HTTPS, a same-site path, or PNG/JPEG/GIF/WebP image data under 350 KB.")), React.createElement("div", {style:{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(min(100%, 240px), 1fr))",gap:12,marginTop:16}}, [["platformName","Platform display name",80],["footerText","Footer / copyright (optional)",180],["documentsLabel","Documents label",60],["comparisonLabel","Comparison label",60],["proposedLabel","Proposed covenant label",60],["risksLabel","Risks label",60],["commentsLabel","Comments label",60],["dashboardLabel","Dashboard label",60],["homeWhyCardTitle","Why this matters card title",140]].map(([field,label,max])=>React.createElement("div",{key:field},React.createElement("label",{htmlFor:"branding-"+field,style:S.label},label),React.createElement("input",{id:"branding-"+field,style:S.input,maxLength:max,value:draft[field]||"",onChange:event=>updateField(field,event.target.value)})))), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 } }, /* @__PURE__ */ React.createElement("button", { type: "submit", style: S.btn("primary") }, "Save branding"), /* @__PURE__ */ React.createElement("button", { type: "button", style: S.btn("outline"), onClick: resetDefaults }, "Reset defaults"))), /* @__PURE__ */ React.createElement("div", { style: S.card }, /* @__PURE__ */ React.createElement("div", { style: S.cardTitle }, "Brand preview"), /* @__PURE__ */ React.createElement("div", { style: { border: `1px solid ${previewTheme.border}`, borderRadius: 10, overflow: "hidden", background: previewTheme.parchment } }, /* @__PURE__ */ React.createElement("div", { style: { background: `linear-gradient(135deg, ${previewTheme.forest} 0%, ${previewTheme.forestLight} 100%)`, color: previewTheme.white, padding: "14px 16px", display: "flex", alignItems: "center", gap: 10 } }, previewLogoUrl && /* @__PURE__ */ React.createElement("img", { src: previewLogoUrl, alt: "Logo preview", style: { width: 38, height: 38, objectFit: "contain", background: previewTheme.white, borderRadius: 6, padding: 4 } }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontFamily: "Georgia,serif", fontSize: 19, fontWeight: 700 } }, draft.portalTitle), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, opacity: 0.88 } }, draft.portalSubtitle))), /* @__PURE__ */ React.createElement("div", { style: { padding: 14 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, color: previewTheme.forest, marginBottom: 6 } }, draft.overviewTitle), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: previewTheme.muted, lineHeight: 1.6 } }, draft.overviewDescription)))));
}

/* MANAGEMENT_HOME_START */
function portalNavigationGroups(items,layout){
  
  const groups=[{label:"Community",ids:["hub","home","dashboard","profile","comments","voting","str"]},{label:"Governance",ids:["documents","comparison","risks","architecture"]},{label:"Covenant Unification",ids:["proposed"]},{label:"Management",ids:["records","admin-votes"]}];
  const result=groups.map(g=>({label:g.label,items:g.ids.flatMap(id=>items.filter(item=>item.id===id))})).filter(g=>g.items.length);
  const remaining=items.filter(item=>!groups.some(g=>g.ids.includes(item.id)));
  if(remaining.length)result.push({label:"More",items:remaining});
  return result;
}
function PortalLayoutNav({layout,horizontal,sidebarStyle,brandingSettings,user,navItems,page,activeAdminSection,navigateToPage,onLogout}){
  const h=React.createElement;
  const groups=portalNavigationGroups(navItems,layout);
  const navButton=item=>{
    const active=page===item.id||(item.id==="admin-votes"&&activeAdminSection);
    return h("button",{key:item.id,type:"button","aria-current":active?"page":undefined,onClick:()=>navigateToPage(item.id),style:{...S.navItem(active),border:"none",borderLeft:horizontal?"none":S.navItem(active).borderLeft,borderRadius:horizontal?6:0,textAlign:"left",width:horizontal?"auto":"100%",minHeight:44,whiteSpace:"normal",flexShrink:0,maxWidth:"100%",overflowWrap:"anywhere",padding:horizontal?"8px 12px":"10px 16px"}},item.icon,item.label);
  };
  const brand=h("button",{type:"button","aria-label":"Return to Community Home",onClick:()=>navigateToPage("hub"),style:{...S.sidebarTop,background:"transparent",color:C.white,border:"none",width:"100%",textAlign:"left",cursor:"pointer",font:"inherit",borderBottom:horizontal?"none":S.sidebarTop.borderBottom,padding:horizontal?"14px 20px 8px":S.sidebarTop.padding,display:"flex",alignItems:"center",gap:10,minWidth:0}},
    brandingSettings.logoUrl&&h("img",{src:brandingSettings.logoUrl,alt:"Community logo",style:{width:42,height:42,objectFit:"contain",background:C.white,padding:4,borderRadius:6}}),
    h("div",{style:{minWidth:0,overflowWrap:"anywhere"}},h("div",{style:S.sidebarLogo},brandingSettings.portalTitle),h("div",{style:S.sidebarSub},brandingSettings.portalSubtitle==="Covenant Unification"?"Community Management":brandingSettings.portalSubtitle),brandingSettings.platformName!=="CommunityPortal"&&h("div",{style:{fontSize:11,color:C.stone}},brandingSettings.platformName)));
  const account=h("div",{style:{...S.sidebarUser,borderBottom:horizontal?"none":S.sidebarUser.borderBottom,padding:horizontal?"8px 20px":S.sidebarUser.padding,overflowWrap:"anywhere"}},
    h("div",{style:{display:"flex",alignItems:"center",gap:6}},h(Icon.user),user.name),
    h("div",{style:{marginTop:4}},getUserLotDisplay(user),user.isAdmin?" · Admin":" · "+accessRoleLabel(user.accessRole)));
  const signOut=h("button",{type:"button",onClick:onLogout,style:{...S.navItem(false),minHeight:44,border:"none",padding:"7px 10px",color:C.white}},h(Icon.logout),"Sign out");
  const nav=h("nav",{key:"navigation","aria-label":"Community navigation",style:{...S.sidebarNav,display:horizontal?"flex":"block",flexWrap:"wrap",gap:4,padding:horizontal?"6px 16px 12px":S.sidebarNav.padding,overflowY:horizontal?"visible":"auto",minWidth:0}},
    ...groups.map(g=>h("div",{key:g.label||"all",style:horizontal?{display:"flex",flexWrap:"wrap",gap:4,minWidth:0}:{}},
      g.label&&!horizontal&&h("div",{style:{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:C.stone,padding:"12px 16px 4px"}},g.label),...g.items.map(navButton))));
  const footer=brandingSettings.footerText&&h("div",{key:"footer-text",style:{fontSize:11,color:C.stone,padding:"0 16px 10px",overflowWrap:"anywhere"}},brandingSettings.footerText);
  return h("aside",{"data-portal-layout":layout,style:sidebarStyle},horizontal?
    [h("div",{key:"header",style:{display:"flex",alignItems:"center",flexWrap:"wrap",justifyContent:"space-between",gap:8}},brand,h("div",{style:{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,paddingRight:12}},account,signOut)),h("div",{key:"nav"},nav),footer]:
    [h("div",{key:"brand"},brand,account),nav,h("div",{key:"footer",style:S.sidebarBottom},signOut,footer)]);
}

function portalHistoryRoute(allowed,candidate){return allowed.has(candidate)?candidate:"hub";}
function PortalBreadcrumbs({page,title,navigateToPage}){
 const h=React.createElement;
 return h("nav",{"aria-label":"Breadcrumb",style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",minWidth:0}},
  page==="hub"?h("span",{"aria-current":"page",style:S.topbarTitle},"Community Home"):h("button",{type:"button",onClick:()=>navigateToPage("hub"),style:{...S.btn("outline"),minHeight:44}},"Community Home"),
  page!=="hub"&&h("span",{"aria-hidden":true},"/"),page!=="hub"&&h("span",{"aria-current":"page",style:S.topbarTitle},title));
}
function managementHomeTiles(navItems, adminSections, isAdmin) {
  const available = new Map([...navItems, ...adminSections].map(item => [item.id,item.label]));
  const links = ids => ids.filter(id => available.has(id)).map(id => ({id,label:available.get(id)}));
  const tiles = [
    {id:"dashboard",title:"Community Dashboard",icon:"dash",description:"Participation, outreach and governance status",ids:["dashboard"]},
    {id:"governance",title:"Governance & CC&Rs",icon:"doc",description:"Documents, assessment and optional comparison",ids:["home","documents","comparison","risks"],requiresAny:["documents","comparison","risks"]},
    {id:"unification",title:"Covenant Unification",icon:"compare",description:"Compare covenants, risks, owner feedback and campaign status",ids:["proposed"]},
    {id:"voting",title:"Voting & Community Feedback",icon:"vote",description:"Community initiatives, surveys and ballots",ids:["voting"]},
    {id:"architecture",title:"Architectural Review",icon:"home",description:"Build applications, construction progress and ACC documents",ids:["architecture"],planned:true},
    {id:"records",title:"Records Management",icon:"database",description:"Document library and version history",ids:["records"],planned:true,limited:"Private document library; secure upload connection pending."},
    {id:"finance",title:"Finance & Billing",icon:"doc",description:"Invoices, dues, expenses, budgets and taxes.",ids:[],planned:true},
    {id:"operations",title:"Maintenance & Operations",icon:"warn",description:"Work orders, contractors, inspections and maintenance records.",ids:[],planned:true},
    {id:"residents",title:"Residents & Lots",icon:"user",description:"Resident profile and voting roster",ids:isAdmin?["admin-votes"]:["profile"]},
    {id:"communications",title:"Communications",icon:"chat",description:"Community comments and feedback",ids:["comments"]},
    {id:"administration",title:"Administration Center",icon:"lock",description:"Modules, branding and database",ids:["admin-votes","admin-docs","admin-branding","admin-modules","admin-database"]}
  ];
  return tiles.flatMap(tile => {
    if (tile.requiresAny && !tile.requiresAny.some(id=>available.has(id))) return [];
    const actions=links(tile.ids).map(a=>a.id==="str"?{...a,label:"STR & CC&R voting"}:a.id==="comparison"&&a.label==="Side-by-side comparison"?{...a,label:"Compare CC&Rs"}:a);
    if (!actions.length && !(tile.planned && isAdmin)) return [];
    return [{...tile,actions,unavailable:actions.length===0}];
  });
}
function portalDocumentCategory(doc){
 const explicit=doc?.documentCategory;
 if(["ccr","acc_guidelines","building_requirements"].includes(explicit))return explicit;
 const text=[doc?.title,doc?.fileName].map(v=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ")).join(" ");
 // Only unmistakable titles or filenames are routed automatically; admin can correct.
 if(/\b(?:acc (?:guidelines?|standards?)|architectural (?:control |review |design )?(?:guidelines?|standards?))\b/.test(text))return "acc_guidelines";
 if(/\b(?:building|construction) (?:requirements?|guidelines?|standards?)\b/.test(text))return "building_requirements";
 return "ccr";
}
function governingDocumentRecords(docs){return (Array.isArray(docs)?docs:[]).filter(d=>d&&portalDocumentCategory(d)==="ccr");}
function architecturalDocumentRecords(docs){return (Array.isArray(docs)?docs:[]).filter(d=>d&&portalDocumentCategory(d)!=="ccr");}
function architecturalExternalUrl(raw){
 try{const u=new URL(String(raw||""));return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
function architecturalFileType(doc){
 const name=String(doc?.fileName||"").toLowerCase();
 if(/\.pdf$/.test(name))return "application/pdf";
 if(/\.(txt|md)$/.test(name))return "text/plain";
 if(/\.(docx?|rtf)$/.test(name))return "application/octet-stream";
 return "";
}
function ArchitecturalDocuments({docs=[],isAdmin,onClassify,navigateToPage}){
 const h=React.createElement;
 const [query,setQuery]=React.useState("");
 const [selected,setSelected]=React.useState("");
 const [category,setCategory]=React.useState("acc_guidelines");
 const [message,setMessage]=React.useState("");
 const [viewer,setViewer]=React.useState("");
 const [local,setLocal]=React.useState(null);
 const [error,setError]=React.useState("");
 const records=architecturalDocumentRecords(docs);
 const visible=records.filter(d=>[d.title,d.fileName,d.year].some(v=>String(v||"").toLowerCase().includes(query.trim().toLowerCase())));
 const selectedDoc=records.find(d=>d.id===viewer);
 const card={...S.card,margin:0,minWidth:0};
 const labels={ccr:"CC&R",acc_guidelines:"ACC Guidelines",building_requirements:"Building Requirements"};
 const external=architecturalExternalUrl(selectedDoc?.externalUrl);
 React.useEffect(()=>{
  let active=true,objectUrl="";
  setLocal(null);setError("");
  if(!selectedDoc)return;
  (async()=>{
   const type=architecturalFileType(selectedDoc);
   if(!type)throw Error("Unsupported local file format. Ask an administrator for a PDF or HTTPS link.");
   let blob=null;
   if(selectedDoc.fileDataUrl&&/^data:[a-z0-9.+/-]+(?:;charset=[a-z0-9-]+)?;base64,[a-z0-9+/=\s]+$/i.test(selectedDoc.fileDataUrl))blob=await (await fetch(selectedDoc.fileDataUrl)).blob();
   else if(selectedDoc.fileAssetKey)blob=await getCovenantAssetBlob(selectedDoc.fileAssetKey);
   if(!blob)throw Error("This original is not available in this browser.");
   if(type==="application/pdf"&&await blob.slice(0,5).text()!=="%PDF-")throw Error("The local file is not a valid PDF.");
   objectUrl=URL.createObjectURL(new Blob([blob],{type}));
   if(active)setLocal({id:selectedDoc.id,url:objectUrl,preview:type!=="application/octet-stream"});
   else URL.revokeObjectURL(objectUrl);
  })().catch(e=>{if(active)setError(e.message||"The file is unavailable.");});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[selectedDoc]);
 const link=(href,label,extra={})=>h("a",{href,style:{...S.btn("outline"),display:"inline-flex",alignItems:"center",minHeight:44,textDecoration:"none"},...extra},label);
 return h("section",{"aria-label":"Architectural Review",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Architectural Review"),h("p",{style:{margin:0,color:C.muted}},"ACC guidelines and building requirements"),h("p",{style:{fontSize:13,color:C.muted}},"Reference documents from the existing owner-visible upload library. The current preview uses browser storage or an HTTPS document link; secure ACC applications, approvals and private attachments are not enabled.")),
  h("section",{style:card},h("h2",{style:S.cardTitle},"ACC document library"),
   h("label",{style:{display:"grid",gap:6,marginBottom:12}},"Search guidelines and building requirements",h("input",{type:"search",style:S.input,value:query,onChange:e=>setQuery(e.target.value),placeholder:"Search by title, file name or year"})),
   !visible.length&&h("p",{role:"status"},"No matching architectural documents. "+(isAdmin?"Upload or classify an existing record below.":"Ask your HOA administrator to add the guidelines.")),
   ...visible.map(d=>h("article",{key:d.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:14,marginBottom:10}},h("strong",{style:{color:C.forest,overflowWrap:"anywhere"}},d.title||"Untitled document"),h("p",{style:{fontSize:13,color:C.muted,margin:"6px 0"}},labels[portalDocumentCategory(d)]," · ",d.year||"Date not specified",d.fileName?" · "+d.fileName:""),h("button",{type:"button",style:S.btn("primary"),onClick:()=>setViewer(d.id)},"View original / download")))),
  selectedDoc&&h("section",{style:card,"aria-label":"Selected document"},h("h2",{style:S.cardTitle},selectedDoc.title),h("p",{style:{fontSize:13,color:C.muted}},"Open the original to review or print using your document viewer. For Word documents, download and open in your preferred application."),
   error&&h("p",{role:"status"},error),!local&&!error&&h("p",{role:"status"},"Checking local attachment…"),
   h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},local?.id===selectedDoc.id&&local.preview&&link(local.url,"Open / print original",{target:"_blank",rel:"noopener noreferrer"}),local?.id===selectedDoc.id&&link(local.url,"Download original",{download:selectedDoc.fileName||"architectural-document"}),external&&link(external,"Open external document",{target:"_blank",rel:"noopener noreferrer"}),h("button",{type:"button",style:S.btn("outline"),onClick:()=>setViewer("")},"Close"))),
  isAdmin&&h("section",{style:card},h("h2",{style:S.cardTitle},"Manage architectural documents"),h("p",{style:{color:C.muted,fontSize:13}},"Choose a record already published in Document tools. Classification changes its library and comparison eligibility, not the original file."),
   h("label",{style:{display:"grid",gap:6,marginBottom:10}},"Existing document",h("select",{style:S.select,value:selected,onChange:e=>{const id=e.target.value;setSelected(id);setCategory(portalDocumentCategory(docs.find(d=>d.id===id)));setMessage("");}},h("option",{value:""},"Select an uploaded document"),...docs.map(d=>h("option",{key:d.id,value:d.id},d.title||d.fileName||d.id)))),
   h("label",{style:{display:"grid",gap:6,marginBottom:10}},"Document type",h("select",{style:S.select,value:category,onChange:e=>setCategory(e.target.value)},...Object.entries(labels).map(([id,label])=>h("option",{key:id,value:id},label)))),
   h("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},h("button",{type:"button",style:S.btn("primary"),disabled:!selected,onClick:()=>{const result=onClassify(selected,category);setMessage(result?.error||"Document classification saved in this browser.");}},"Save document type"),h("button",{type:"button",style:S.btn("outline"),onClick:()=>navigateToPage("admin-docs")},"Upload or manage documents")),
   message&&h("p",{role:"status"},message)));
}

const ACC_DEMO_KEY="cp_acc_synthetic_workflow_v2";
const ACC_STAGES={submitted:"Preliminary / improvement application submitted",under_review:"Application under review",revision_requested:"Revisions requested",preliminary_approved:"Preliminary design approved",final_submitted:"Final design submitted",final_review:"Final design under review",final_revision:"Final design revisions requested",approved:"Design approved — authorization pending",authorized:"Construction authorized",declined:"Declined",construction:"Under construction",inspection:"Final ACC inspection",non_compliant:"Corrective action required",site_requirements_outstanding:"Home complete · ACC requirements outstanding",site_verification:"Home complete · ACC site verification pending",completed:"ACC cleared",withdrawn:"Withdrawn"};
const ACC_TRANSITIONS={submitted:["under_review","withdrawn"],under_review:["revision_requested","preliminary_approved","approved","declined","withdrawn"],revision_requested:["submitted","withdrawn"],preliminary_approved:["final_submitted","withdrawn"],final_submitted:["final_review","withdrawn"],final_review:["final_revision","approved","declined","withdrawn"],final_revision:["final_submitted","withdrawn"],approved:["authorized","withdrawn"],authorized:["construction","withdrawn"],construction:["inspection","non_compliant","site_requirements_outstanding"],inspection:["construction","non_compliant","site_requirements_outstanding","completed"],non_compliant:["construction","site_requirements_outstanding"],site_requirements_outstanding:["site_verification"],site_verification:["site_requirements_outstanding","completed"],completed:["site_requirements_outstanding"],declined:[],withdrawn:[]};
const ACC_ACTIONS={submitted:"Simulate resubmission",under_review:"Begin review",revision_requested:"Request revisions",preliminary_approved:"Approve preliminary design (test)",final_submitted:"Submit final design (test)",final_review:"Begin final review",final_revision:"Request final revisions",approved:"Approve design (test)",authorized:"Record construction authorization (test)",declined:"Simulate decline",construction:"Mark construction started / resumed",inspection:"Request final inspection",non_compliant:"Flag non-compliance",site_requirements_outstanding:"Mark complete / ACC requirements open",site_verification:"Request ACC site verification",completed:"Simulate final acceptance",withdrawn:"Withdraw test submission"};
const ACC_ITEMS={preliminary:["Architectural schematics","Site plan and setbacks","Driveway / septic / tree information","Application checklist"],final:["Final architectural and site plans","Exterior colors and materials","Landscape plan","Builder licensing and insurance","Signed construction agreement"],improvement:["Project description","Plans / specifications / photographs","Contractor information (if required)"],authorization:["ACC written construction authorization","Required government permits (or documented not applicable)"],site:["Landscaping","Driveway","Other ACC site requirements"],inspection:["Final ACC inspection","No outstanding ACC requirements verified","Final compliance letter"]};
const ACC_BUILDERS=["Demo Builder A","Demo Builder B","Demo Builder C"];
const ACC_DEFAULT_POLICY={version:1,preliminary:ACC_ITEMS.preliminary,final:ACC_ITEMS.final,improvement:ACC_ITEMS.improvement,authorization:ACC_ITEMS.authorization,site:ACC_ITEMS.site,inspection:ACC_ITEMS.inspection,landscapeMonths:0,drivewayMonths:0};
function accPolicy(raw){
 const out={version:Number.isSafeInteger(raw?.version)&&raw.version>0?raw.version:1};
 for(const [key,items] of Object.entries(ACC_ITEMS))out[key]=Array.isArray(raw?.[key])?items.filter(item=>raw[key].includes(item)):[...items];
 // Authorization and inspection gates cannot be turned off in the preview.
 out.authorization=[...ACC_ITEMS.authorization];out.inspection=[...ACC_ITEMS.inspection];
 for(const key of ["landscapeMonths","drivewayMonths"])out[key]=Number.isInteger(raw?.[key])&&raw[key]>=0&&raw[key]<=36?raw[key]:0;
 return out;
}
function newAccDemoRecord(records,now=new Date().toISOString(),type="new_build",policy=ACC_DEFAULT_POLICY){
 const n=records.reduce((max,r)=>Math.max(max,Number(r.id.substring(11))||0),0)+1;
 return {id:"DEMO-BUILD-"+n,type:type==="improvement"?"improvement":"new_build",stage:"submitted",history:[{stage:"submitted",at:now}],builder:"",policy:accPolicy(policy),checked:[],siteItems:[],occupancyDate:"",homeComplete:false,coRecorded:false};
}
function accRequired(r){
 const stage=r.stage;
 if(["submitted","under_review","revision_requested"].includes(stage))return r.policy[r.type==="improvement"?"improvement":"preliminary"];
 if(["preliminary_approved","final_submitted","final_review","final_revision"].includes(stage))return r.policy.final;
 if(stage==="approved")return r.policy.authorization;
 if(["inspection","site_verification"].includes(stage))return r.policy.inspection;
 return [];
}
function accNext(r){
 return (ACC_TRANSITIONS[r.stage]||[]).filter(next=>{
  if(r.stage==="under_review"&&(next==="approved"||next==="preliminary_approved")&&next!==(r.type==="improvement"?"approved":"preliminary_approved"))return false;
  if(["preliminary_approved","approved","authorized","completed"].includes(next)&&accRequired(r).some(item=>!r.checked.includes(item)))return false;
  if(next==="completed"&&r.siteItems.length)return false;
  if(r.homeComplete&&["construction","non_compliant"].includes(next))return false;
  return true;
 });
}
function transitionAccDemoRecord(record,next,now=new Date().toISOString()){
 if(!accNext(record).includes(next))return record;
 const physical=record.homeComplete||next==="site_requirements_outstanding"||next==="completed";
 return {...record,stage:next,homeComplete:physical,checked:next==="site_requirements_outstanding"||next==="non_compliant"||next==="construction"?record.checked.filter(item=>!ACC_ITEMS.inspection.includes(item)):record.checked,siteItems:next==="site_requirements_outstanding"?[...record.policy.site]:record.siteItems,history:[...record.history,{stage:next,at:now}]};
}
function accDeadline(date,months){
 if(!date||!months||!/^\d{4}-\d{2}-\d{2}$/.test(date))return "";
 const d=new Date(date+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return "";
 const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);
}
const ACC_SAMPLE_REVIEW=["under_review","preliminary_approved","final_submitted","final_review","approved"];
const ACC_SAMPLE_ACTIVE=[...ACC_SAMPLE_REVIEW,"authorized","construction"];
const ACC_SAMPLE_IMPROVEMENT=["under_review","approved","authorized","construction"];
const ACC_SAMPLE_CASES=Object.freeze([
 {key:"new-submitted",title:"New home — preliminary application",path:[]},
 {key:"new-review",title:"New home — ACC review underway",path:["under_review"]},
 {key:"new-revisions",title:"New home — revise site plan",path:["under_review","revision_requested"]},
 {key:"new-preliminary",title:"New home — preliminary design approved",path:ACC_SAMPLE_REVIEW.slice(0,2)},
 {key:"new-final-submitted",title:"New home — final design submitted",path:ACC_SAMPLE_REVIEW.slice(0,3)},
 {key:"new-final-review",title:"New home — final review underway",path:ACC_SAMPLE_REVIEW.slice(0,4)},
 {key:"new-final-revisions",title:"New home — revise final materials",path:[...ACC_SAMPLE_REVIEW.slice(0,4),"final_revision"]},
 {key:"new-approved",title:"New home — design approved, permit pending",path:ACC_SAMPLE_REVIEW},
 {key:"new-authorized",title:"New home — construction authorized",path:ACC_SAMPLE_ACTIVE.slice(0,-1)},
 {key:"new-construction",title:"New home — active construction",path:ACC_SAMPLE_ACTIVE},
 {key:"new-inspection",title:"New home — awaiting final inspection",path:[...ACC_SAMPLE_ACTIVE,"inspection"]},
 {key:"new-corrective",title:"New home — construction corrective action",path:[...ACC_SAMPLE_ACTIVE,"non_compliant"]},
 {key:"new-outstanding",title:"Home complete — landscaping within deadline",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding"],occupancyDays:30,open:["Landscaping"]},
 {key:"new-overdue",title:"Home complete — driveway overdue",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding"],occupancyDays:180,open:["Driveway"]},
 {key:"new-site-verification",title:"Home complete — corrective work verified, final review pending",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding","site_verification"],occupancyDays:90,open:[]},
 {key:"new-cleared",title:"Home complete — final ACC clearance",path:[...ACC_SAMPLE_ACTIVE,"inspection","completed"],occupancyDays:60},
 {key:"new-declined",title:"New home — design declined",path:["under_review","declined"]},
 {key:"new-withdrawn",title:"New home — application withdrawn",path:["withdrawn"]},
 {key:"improve-submitted",title:"Deck addition — application submitted",type:"improvement",path:[]},
 {key:"improve-revisions",title:"Exterior renovation — revisions requested",type:"improvement",path:["under_review","revision_requested"]},
 {key:"improve-active",title:"Home improvement — authorized and underway",type:"improvement",path:ACC_SAMPLE_IMPROVEMENT},
 {key:"improve-cleared",title:"Home improvement — complete and ACC cleared",type:"improvement",path:[...ACC_SAMPLE_IMPROVEMENT,"inspection","completed"]}
]);
function accSampleCase(key){return ACC_SAMPLE_CASES.find(item=>item.key===key);}
function loadAccSampleRecords(existing,now=new Date().toISOString()){
 const stamp=Date.parse(now);
 if(!Number.isFinite(stamp))throw Error("Invalid test date");
 const dayAt=days=>new Date(stamp-days*86400000).toISOString();
 const records=[...existing];
 for(const scenario of ACC_SAMPLE_CASES){
  if(records.some(record=>record.sampleKey===scenario.key))continue;
  // Independent illustrative policy, not the HOA's saved configuration.
  const policy=accPolicy({...ACC_DEFAULT_POLICY,landscapeMonths:12,drivewayMonths:3});
  const initialAge=(scenario.occupancyDays||0)+Math.max(15,scenario.path.length+1)+(scenario.occupancyDays?120:0);
  let record=newAccDemoRecord(records,dayAt(initialAge),scenario.type||"new_build",policy);
  for(let i=0;i<scenario.path.length;i++){
   const next=scenario.path[i];
   // Only mark evidence when the actual transition requires it.
   if(["preliminary_approved","approved","authorized","completed"].includes(next))record={...record,checked:[...new Set([...record.checked,...accRequired(record)])]};
   const at=dayAt(Math.max(0,initialAge-Math.floor(initialAge*(i+1)/scenario.path.length)));
   const advanced=transitionAccDemoRecord(record,next,at);
   if(advanced===record)throw Error("Invalid sample lifecycle: "+scenario.key);
   record=advanced;
  }
  records.push({...record,sampleKey:scenario.key,builder:scenario.path.includes("authorized")?ACC_BUILDERS[records.length%ACC_BUILDERS.length]:"",siteItems:scenario.open??record.siteItems,coRecorded:record.homeComplete&&record.type==="new_build",occupancyDate:scenario.occupancyDays?dayAt(scenario.occupancyDays).slice(0,10):""});
 }
 return records;
}

function loadAccDemo(){
 try{
  const data=JSON.parse(localStorage.getItem(ACC_DEMO_KEY)||"null");
  const records=(Array.isArray(data?.records)?data.records:[]).filter(r=>r&&/^DEMO-BUILD-[1-9]\d*$/.test(r.id)&&["new_build","improvement"].includes(r.type)&&Object.hasOwn(ACC_STAGES,r.stage)&&Array.isArray(r.history)&&r.history.length&&r.history[0].stage==="submitted"&&r.history.at(-1).stage===r.stage&&r.history.every((e,i)=>Object.hasOwn(ACC_STAGES,e.stage)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.at)&&(!i||ACC_TRANSITIONS[r.history[i-1].stage]?.includes(e.stage)))).map(r=>({id:r.id,type:r.type,sampleKey:accSampleCase(r.sampleKey)?.key||"",stage:r.stage,history:r.history.map(e=>({stage:e.stage,at:e.at})),builder:ACC_BUILDERS.includes(r.builder)?r.builder:"",policy:accPolicy(r.policy),checked:Object.values(ACC_ITEMS).flat().filter(item=>Array.isArray(r.checked)&&r.checked.includes(item)),siteItems:ACC_ITEMS.site.filter(item=>Array.isArray(r.siteItems)&&r.siteItems.includes(item)),occupancyDate:accDeadline(r.occupancyDate,1)?r.occupancyDate:"",homeComplete:r.homeComplete===true||r.history.some(e=>["site_requirements_outstanding","completed"].includes(e.stage)),coRecorded:r.coRecorded===true}));
  return {records,policy:accPolicy(data?.policy)};
 }catch{return {records:[],policy:accPolicy(ACC_DEFAULT_POLICY)};}
}
function ArchitecturalReviewPage({docs=[],isAdmin,onClassify,navigateToPage}){
 const h=React.createElement;
 const [tab,setTab]=React.useState("overview");
 const [demo,setDemo]=React.useState(()=>isAdmin?loadAccDemo():{records:[],policy:accPolicy(ACC_DEFAULT_POLICY)});
 const [notice,setNotice]=React.useState("");
 const card={...S.card,margin:0,minWidth:0};
 const applicationStages=["submitted","under_review","revision_requested","preliminary_approved","final_submitted","final_review","final_revision","approved","declined","withdrawn"];
 const groups={applications:r=>r.type==="new_build"&&applicationStages.includes(r.stage),improvements:r=>r.type==="improvement"&&applicationStages.includes(r.stage),active:r=>!r.homeComplete&&["authorized","construction","inspection","non_compliant"].includes(r.stage),attention:r=>["non_compliant","site_requirements_outstanding","site_verification"].includes(r.stage),completed:r=>r.homeComplete};
 const tabs=[["overview","ACC Dashboard"],["applications","New build applications"],["improvements","Home improvements"],["active","Active builds"],["attention","Requirements & compliance"],["completed","Completed builds"],["builders","Builder directory"],["documents","ACC documents"],["reports","ACC reports"],...(isAdmin?[["configuration","ACC configuration"]]:[])];
 const rows=isAdmin?demo.records:[];
 const scoped=rows.filter(groups[tab]||(()=>false));
 const sampleCount=rows.filter(r=>accSampleCase(r.sampleKey)).length;
 const persist=next=>{if(!isAdmin)return;try{localStorage.setItem(ACC_DEMO_KEY,JSON.stringify(next));setDemo(next);setNotice("Synthetic development records saved in this browser.");}catch{setNotice("Browser storage unavailable; test change was not saved.");}};
 const updateRecord=(r,patch)=>persist({...demo,records:rows.map(item=>item.id===r.id?patch:item)});
 const btn=(label,action,active=false,disabled=false)=>h("button",{type:"button",style:{...S.btn(active?"primary":"outline"),minHeight:44},onClick:action,disabled},label);
 const setPolicy=patch=>persist({...demo,policy:accPolicy({...demo.policy,...patch,version:demo.policy.version+1})});
 const today=new Date().toISOString().slice(0,10);
 const itemStatus=(r,item)=>{if(!r.siteItems.includes(item))return "Verified / not open";const due=accDeadline(r.occupancyDate,item==="Landscaping"?r.policy.landscapeMonths:item==="Driveway"?r.policy.drivewayMonths:0);return due?(due<today?"Overdue · review required":"Outstanding")+" · due "+due:"Outstanding · due date not configured";};
 const toggle=(r,key,item,checked)=>updateRecord(r,{...r,[key]:checked?[...new Set([...r[key],item])]:r[key].filter(x=>x!==item)});
 return h("section",{"aria-label":"Architectural Review",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Architectural Review"),h("p",{style:{margin:0,color:C.muted}},"Applications, construction progress and ACC compliance")),
  h("nav",{"aria-label":"Architectural Review sections",style:{display:"flex",gap:8,flexWrap:"wrap"}},...tabs.map(([id,label])=>h("button",{key:id,type:"button","aria-current":tab===id?"page":undefined,style:{...S.btn("primary"),minHeight:44,background:tab===id?C.forest:C.white,color:tab===id?C.white:C.forest,border:"1px solid "+C.forest},onClick:()=>{setTab(id);setNotice("");}},label))),
  h("div",{role:"status",style:{...S.alert("info"),margin:0}},h("strong",null,"Development preview — synthetic records only. "),"Secure owner submissions, private attachment uploads, shared records and official approvals are not connected. Do not enter real owner or builder information. Earlier synthetic records are retained separately; start a new test for the expanded workflow."),
  notice&&h("p",{role:"status",style:{margin:0}},notice),
  tab==="overview"&&isAdmin&&h("section",{style:card,"aria-label":"Sample ACC projects"},h("h2",{style:S.cardTitle},"Try the ACC workflow"),h("p",{style:{color:C.muted,marginTop:0}},"Load 22 fictional projects covering every lifecycle stage, including home improvements, construction authorization, completed homes with outstanding or overdue site work, and final clearance. Sample deadlines are illustrative; your HOA configuration is not changed."),h("div",{style:{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}},btn(sampleCount===ACC_SAMPLE_CASES.length?"Sample projects loaded":"Load sample projects",()=>persist({...demo,records:loadAccSampleRecords(rows)}),true,sampleCount===ACC_SAMPLE_CASES.length),sampleCount>0&&btn("Remove generated samples",()=>{if(window.confirm("Remove generated sample projects and their test changes? Manually created test records will remain."))persist({...demo,records:rows.filter(r=>!accSampleCase(r.sampleKey))});}),h("span",{role:"status",style:{color:C.muted}},sampleCount+" / "+ACC_SAMPLE_CASES.length+" sample projects loaded"))),
  tab==="overview"&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC workspaces"),h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:12}},...tabs.filter(([id])=>id!=="overview").map(([id,label])=>h("button",{key:id,type:"button",style:{...S.btn("primary"),background:C.forest,color:C.white,textAlign:"center",padding:18,minHeight:100,whiteSpace:"normal"},onClick:()=>setTab(id)},h("strong",{style:{display:"block",fontSize:16}},label),isAdmin&&groups[id]?h("span",{style:{display:"block",marginTop:6}},rows.filter(groups[id]).length+" test records"):id==="documents"?h("span",null,architecturalDocumentRecords(docs).length+" reference documents"):null))),h("p",{style:{lineHeight:1.6,color:C.muted,margin:"16px 0 0"}},"Design approval is not construction authorization. Physical completion and occupancy are distinct from final ACC clearance; track outstanding requirements independently.")),
  !!groups[tab]&&h("section",{style:card},h("h2",{style:S.cardTitle},tabs.find(t=>t[0]===tab)[1]),!isAdmin?h("p",null,"Secure owner applications and individual project status are not available yet. Review the ACC documents for application instructions."):h("div",{style:{display:"grid",gap:12}},
   ["applications","improvements"].includes(tab)&&btn(tab==="applications"?"Create synthetic new-build submission":"Create synthetic improvement submission",()=>persist({...demo,records:[...rows,newAccDemoRecord(rows,new Date().toISOString(),tab==="improvements"?"improvement":"new_build",demo.policy)]}),true),
   !scoped.length&&h("p",{style:{color:C.muted}},"No synthetic records in this section."),
   ...scoped.map(r=>h("article",{key:r.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:14,display:"grid",gap:10}},
    h("div",{style:{display:"flex",flexWrap:"wrap",gap:10,justifyContent:"space-between"}},h("strong",null,r.id," · ",r.type==="new_build"?"New build":"Home improvement"),h("span",{style:groups.attention(r)?S.badge("#8a410a","#fff0d8"):S.badge(C.forest,C.parchmentDark)},ACC_STAGES[r.stage])),
    accSampleCase(r.sampleKey)&&h("strong",{style:{color:C.forest}},accSampleCase(r.sampleKey).title),
    h("p",{style:{margin:0,color:C.muted,fontSize:13}},r.sampleKey?"Generated sample · illustrative checklist and deadlines":"Application checklist version "+r.policy.version+" · synthetic property record"),
    accRequired(r).length>0&&h("fieldset",{style:{border:"1px solid "+C.border,borderRadius:8,padding:10}},h("legend",null,"Required checklist (simulate verified materials)"),...accRequired(r).map(item=>h("label",{key:item,style:{display:"flex",gap:8,margin:"6px 0"}},h("input",{type:"checkbox",checked:r.checked.includes(item),onChange:e=>toggle(r,"checked",item,e.target.checked)}),item))),
    r.homeComplete&&h("div",{style:{display:"grid",gap:8}},h("strong",null,"Physical project complete — separate from ACC clearance"),r.type==="new_build"&&h("label",null,h("input",{type:"checkbox",checked:r.coRecorded,onChange:e=>updateRecord(r,{...r,coRecorded:e.target.checked})})," Synthetic Certificate of Occupancy recorded"),r.type==="new_build"&&h("label",{style:{display:"grid",gap:5}},"Synthetic actual occupancy date (not CO date)",h("input",{type:"date",style:S.input,value:r.occupancyDate,onChange:e=>updateRecord(r,{...r,occupancyDate:accDeadline(e.target.value,1)?e.target.value:""})}))),
    groups.attention(r)&&r.homeComplete&&h("fieldset",{style:{border:"1px solid "+C.border,borderRadius:8,padding:10}},h("legend",null,"Outstanding ACC requirements (test)"),...r.policy.site.map(item=>h("label",{key:item,style:{display:"grid",gridTemplateColumns:"auto 1fr",gap:8,margin:"8px 0"}},h("input",{type:"checkbox",checked:r.siteItems.includes(item),onChange:e=>toggle(r,"siteItems",item,e.target.checked)}),h("span",null,item,h("small",{style:{display:"block",color:C.muted}},itemStatus(r,item)))))),
    h("label",{style:{display:"grid",gap:5}},"Synthetic builder",h("select",{style:S.select,value:r.builder,disabled:!ACC_TRANSITIONS[r.stage].length,onChange:e=>{if(e.target.value===""||ACC_BUILDERS.includes(e.target.value))updateRecord(r,{...r,builder:e.target.value});}},h("option",{value:""},"Not assigned"),...ACC_BUILDERS.map(name=>h("option",{key:name,value:name},name)))),
    h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},...accNext(r).map(next=>btn(r.stage==="completed"&&next==="site_requirements_outstanding"?"Reopen outstanding ACC requirements":ACC_ACTIONS[next],()=>updateRecord(r,transitionAccDemoRecord(r,next))))),
    h("details",null,h("summary",null,"Status history"),h("ol",{style:{lineHeight:1.7}},...r.history.map((e,i)=>h("li",{key:i},ACC_STAGES[e.stage]," · ",new Date(e.at).toLocaleString())))))))),
  tab==="configuration"&&isAdmin&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC configuration — synthetic template v"+demo.policy.version),h("p",null,"Select required checklist items and deadlines for future test applications. Existing records retain their original template version. No community rules are assumed; verify the adopted guidelines before setting deadlines."),...["preliminary","final","improvement","site"].map(key=>h("fieldset",{key,style:{border:"1px solid "+C.border,borderRadius:8,padding:12,marginBottom:10}},h("legend",null,{preliminary:"Preliminary application",final:"Final design application",improvement:"Home improvement application",site:"Site requirements"}[key]),...ACC_ITEMS[key].map(item=>h("label",{key:item,style:{display:"flex",gap:8,margin:"6px 0"}},h("input",{type:"checkbox",checked:demo.policy[key].includes(item),onChange:e=>setPolicy({[key]:e.target.checked?[...demo.policy[key],item]:demo.policy[key].filter(x=>x!==item)})}),item)))),...["landscapeMonths","drivewayMonths"].map(key=>h("label",{key,style:{display:"grid",gap:6,marginBottom:10}},(key==="landscapeMonths"?"Landscaping":"Driveway")+" deadline after actual occupancy",h("select",{style:S.select,value:demo.policy[key],onChange:e=>setPolicy({[key]:Number(e.target.value)})},h("option",{value:0},"Not configured"),...Array.from({length:36},(_,i)=>h("option",{key:i+1,value:i+1},(i+1)+" months"))))),h("p",{style:{color:C.muted,fontSize:13}},"Authorization and final inspection evidence remain mandatory. Fees, approved exceptions, custom evidence and notifications require the secure backend.")),
  tab==="builders"&&h("section",{style:card},h("h2",{style:S.cardTitle},"Builder & Contractor Directory"),h("p",{style:{color:C.muted}},"A neutral directory, not an HOA recommendation. Verified licenses, insurance and business details require secure records."),isAdmin?ACC_BUILDERS.map(name=>h("p",{key:name},name," — synthetic / not verified")):h("p",null,"No verified directory is published.")),
  tab==="reports"&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC status report"),!isAdmin?h("p",null,"Reports are restricted to authorized reviewers."):h("div",{style:{display:"grid",gap:10}},h("p",null,"Synthetic records — ",rows.length," projects"),...rows.map(r=>h("div",{key:r.id,style:{borderBottom:"1px solid "+C.border,padding:8}},h("strong",null,r.id," · ",ACC_STAGES[r.stage]),accSampleCase(r.sampleKey)&&h("p",null,accSampleCase(r.sampleKey).title),h("p",null,r.siteItems.length?r.siteItems.map(item=>item+": "+itemStatus(r,item)).join("; "):"No open site checklist items recorded."))),btn("Print synthetic report",()=>window.print()))),
  tab==="documents"&&h(ArchitecturalDocuments,{docs,isAdmin,onClassify,navigateToPage}));
}

function RecordsManagementPage(){
 const h=React.createElement;
 return h("section",{"aria-labelledby":"records-heading",style:{display:"grid",gap:16,minWidth:0}},
  h("div",{style:{...S.card,margin:0}},h("h1",{id:"records-heading",style:{fontFamily:"Georgia,serif",fontSize:26,color:C.forest,margin:"0 0 8px"}},"Records Management"),
   h("p",{style:{color:C.muted,margin:0,lineHeight:1.6}},"Organize non-CC&R HOA documents by title and category. CC&Rs remain in Governance & CC&Rs."),
   h("div",{role:"status",style:{...S.alert("info"),marginTop:16}},h("strong",null,"Secure repository connection pending.")," Upload, review, download and printing will be available after verified login, private storage and malware scanning are connected. Do not upload confidential files to this browser-only preview.")),
  h("div",{style:{...S.card,margin:0}},h("h2",{style:S.cardTitle},"Document categories"),
   h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,230px),1fr))",gap:12}},
    ...[["Governance & policies","Bylaws, rules, resolutions, community policies"],["Architectural records","ACC guidelines, building requirements, applications"],["Meetings & correspondence","Board minutes, meeting notices, correspondence"],["Finance & taxes","Invoices, budgets, financial statements, tax records"],["Maintenance & operations","Contracts, insurance, inspections, reserve studies"],["Restricted records","Owner records, legal correspondence and other private records"]].map(([label,desc])=>h("div",{key:label,style:{border:"1px solid "+C.border,borderRadius:8,padding:14}},h("strong",{style:{color:C.forest}},label),h("p",{style:{margin:"6px 0 0",fontSize:13,color:C.muted}},desc))))));
}
function ManagementHome({brandingSettings,navItems,adminSections,isAdmin,navigateToPage}) {
 const h=React.createElement;
 const tiles=managementHomeTiles(navItems,adminSections,isAdmin);
 const activeTiles=tiles.filter(tile=>!tile.unavailable),plannedTiles=tiles.filter(tile=>tile.unavailable);
 // Cap the responsive grid at three columns without viewport-dependent state.
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,max(220px,30%)),1fr))",gap:16,alignItems:"stretch"};
 return h("section",{"aria-labelledby":"management-home-heading",style:{display:"flex",flexDirection:"column",gap:22,minWidth:0}},
  h("header",{style:{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"6px 14px"}},
   h("h1",{id:"management-home-heading",style:{fontFamily:"Georgia,serif",fontSize:28,lineHeight:1.2,color:C.forest,margin:0,overflowWrap:"anywhere"}},brandingSettings.platformName||"CommunityPortal"),
   brandingSettings.portalTitle&&brandingSettings.portalTitle!==brandingSettings.platformName&&h("span",{style:{fontSize:14,color:C.muted,overflowWrap:"anywhere"}},brandingSettings.portalTitle)),
  h("div",{"aria-label":"Community modules",style:grid},
   ...activeTiles.map(tile=>{
    // One entry per module. Detailed links remain in the left navigation
    // and existing Administration Center tabs. Never invent an unauthorized route.
    const action=(tile.id==="governance"&&tile.actions.find(a=>a.id==="documents"))||tile.actions[0];
    return h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{minWidth:0,display:"flex"}},
     h("button",{type:"button","aria-labelledby":"module-"+tile.id,"aria-describedby":"module-description-"+tile.id,className:"portal-module-card",onClick:()=>navigateToPage(action.id),
      style:{background:C.forest,color:C.white,border:"1px solid "+C.forest,borderRadius:12,padding:"24px 16px",minWidth:0,width:"100%",minHeight:190,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,textAlign:"center",cursor:"pointer",font:"inherit",whiteSpace:"normal",overflowWrap:"anywhere"}},
      h("span",{"aria-hidden":true,style:{width:56,height:56,display:"grid",placeItems:"center",borderRadius:14,background:C.forest,border:"1px solid rgba(255,255,255,.18)",color:C.stone,fontSize:24}},h(Icon[tile.icon])),
      h("span",{id:"module-"+tile.id,style:{fontSize:17,fontWeight:700,color:C.white,lineHeight:1.3}},tile.title),
      h("span",{id:"module-description-"+tile.id,style:{color:C.parchmentDark,fontSize:13,lineHeight:1.45}},tile.description),
      tile.limited&&h("span",{style:{fontSize:11,color:C.parchmentDark,lineHeight:1.4}},"Secure upload pending")));
   })),
  plannedTiles.length>0&&h("section",{"aria-label":"Planned modules",style:{display:"grid",gap:12,marginTop:4}},h("h2",{style:{fontSize:16,margin:0,color:C.forest}},"Planned, not available yet"),
   h("div",{style:grid},...plannedTiles.map(tile=>h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{border:"1px solid "+C.border,borderRadius:12,padding:"16px 12px",minHeight:64,display:"flex",alignItems:"center",justifyContent:"center",gap:10,background:C.parchmentDark,textAlign:"center",minWidth:0}},
    h("span",{"aria-hidden":true,style:{color:C.muted,display:"grid",placeItems:"center",flexShrink:0}},h(Icon[tile.icon])),
    h("span",{id:"module-"+tile.id,style:{fontSize:14,color:C.muted,fontWeight:600,overflowWrap:"anywhere"}},tile.title))))));
}
/* MANAGEMENT_HOME_END */
export default function App() {
  const initialAdminAccessEntries = getInitialAdminAccessEntries();
  const [adminAccessEntries, setAdminAccessEntries] = useState(initialAdminAccessEntries);
  const [user, setUser] = useState(() => {
    const saved = store.get("cp_user");
    if (!saved) return null;
    const lots = normalizeUserLots(saved);
    const hasAdminApproval = isAdminUserAllowed(saved.name, initialAdminAccessEntries);
    const requestedAdmin = !!saved.isAdmin || (lots.length === 1 && lots[0] === "ADMIN");
    if (requestedAdmin && !hasAdminApproval) return null;
    if (!hasAdminApproval && lots.length === 0) return null;
    const isAdmin = hasAdminApproval || requestedAdmin;
    const effectiveLots = isAdmin ? ["ADMIN"] : lots;
    return {
      ...saved,
      isAdmin,
      accessRole: isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(saved.accessRole),
      userId: saved.userId || generateUserId(saved.name),
      lots: effectiveLots,
      lot: isAdmin ? "ADMIN" : effectiveLots.length === 1 ? effectiveLots[0] : effectiveLots.join(", "),
    };
  });
  const [page, setPage] = useState("hub");
  const selectedLayout="workspace";
  const publishedReview=usePublishedCovenantReview(user,page);
  const [moduleSettings,setModuleSettings] = useState(loadModulePreview);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopNavCollapsed,setDesktopNavCollapsed]=useState(false);
  const allowedPortalRoutes=useRef(new Set(["hub"]));
  useEffect(()=>{
    if(typeof window==="undefined")return;
    try{window.history.replaceState({...window.history.state,cpPage:"hub"},"",window.location.href);}catch{}
    const onPop=()=>{setPage(portalHistoryRoute(allowedPortalRoutes.current,window.history.state?.cpPage));setMobileNavOpen(false);};
    window.addEventListener("popstate",onPop);
    return()=>window.removeEventListener("popstate",onPop);
  },[!!user]);

  const [votes, setVotes] = useState(() => {
    const savedTotalLots = Number(store.get("cp_total_lots"));
    const effectiveTotalLots =
      Number.isInteger(savedTotalLots) && savedTotalLots >= MIN_TOTAL_LOTS && savedTotalLots <= MAX_TOTAL_LOTS
        ? savedTotalLots
        : DEFAULT_TOTAL_LOTS;
    const initialLotLabels = buildLotLabels(effectiveTotalLots);
    const savedLedger = normalizeVoteLedgerState(store.get("cp_vote_ledger")).value;
    return computeVoteTotalsFromLedger(savedLedger, initialLotLabels);
  });
  const [comments, setComments] = useState(() => {
    const savedComments = store.get("cp_comments");
    const safeSavedComments = Array.isArray(savedComments) ? savedComments : [];
    const savedVersion = store.get("cp_comments_data_version");
    if (savedVersion !== COMMENTS_DATA_VERSION) {
      const normalized = normalizeCommentCollectionLots(safeSavedComments).value;
      store.set("cp_comments", normalized);
      store.set("cp_comments_data_version", COMMENTS_DATA_VERSION);
      return normalized;
    }
    return normalizeCommentCollectionLots(safeSavedComments.length ? safeSavedComments : SEED_COMMENTS).value;
  });
  const [covenantDocs, setCovenantDocs] = useState(() => {
    const saved = store.get("cp_covenant_docs");
    const uploadDocs = toUploadDrivenDocs(saved);
    return uploadDocs.length ? uploadDocs : DEFAULT_COVENANT_DOCS;
  });
  const governingDocs=governingDocumentRecords(covenantDocs);
  const covenantPublishedReview=architecturalDocumentRecords(covenantDocs).length?null:publishedReview;
  const [ownerActivity, setOwnerActivity] = useState(() => normalizeLotKeyedObjectState(store.get("cp_owner_activity")).value);
  const [voteLedger, setVoteLedger] = useState(() => normalizeVoteLedgerState(store.get("cp_vote_ledger")).value);
  const [primaryVoterRegistry, setPrimaryVoterRegistry] = useState(() => {
    return normalizeLotKeyedObjectState(store.get("cp_primary_voter_registry")).value;
  });
  const [primaryVoterTransferAudit, setPrimaryVoterTransferAudit] = useState(() =>
    normalizePrimaryVoterTransferAuditEntries(store.get(PRIMARY_VOTER_TRANSFER_AUDIT_KEY))
  );
  const [outreachState, setOutreachState] = useState(() => {
    return normalizeLotKeyedObjectState(store.get("cp_outreach_state")).value;
  });
  const [userDirectory, setUserDirectory] = useState(() => {
    return normalizeUserDirectoryLotsState(store.get("cp_user_directory")).value;
  });
  const [adminAccessGrades, setAdminAccessGrades] = useState(() => {
    const saved = store.get("cp_admin_access_grades");
    return saved && typeof saved === "object" ? saved : {};
  });
  const [adminTwoFactorRegistry, setAdminTwoFactorRegistry] = useState(() =>
    normalizeAdminTwoFactorRegistry(store.get(ADMIN_TWO_FACTOR_REGISTRY_KEY))
  );
  const [brandingSettings, setBrandingSettings] = useState(() => {
    const settings = normalizeBrandingSettings(store.get(BRANDING_SETTINGS_KEY));
    applyPortalTheme(settings.themeId);
    return settings;
  });
  useEffect(() => {
    store.set(BRANDING_SETTINGS_KEY, brandingSettings);
    document.title = brandingSettings.platformName === "CommunityPortal" ? "communityportal" : brandingSettings.platformName;
  }, [brandingSettings]);
  const [totalLots, setTotalLots] = useState(() => {
    const saved = Number(store.get("cp_total_lots"));
    if (Number.isInteger(saved) && saved >= MIN_TOTAL_LOTS && saved <= MAX_TOTAL_LOTS) return saved;
    return DEFAULT_TOTAL_LOTS;
  });
  const [eligibilityState, setEligibilityState] = useState(() => {
    return normalizeLotKeyedObjectState(store.get("cp_vote_eligibility")).value;
  });
  const [lastBackupExportAt, setLastBackupExportAt] = useState(() => {
    const saved = store.get(LAST_BACKUP_EXPORT_KEY);
    return typeof saved === "string" && saved.trim() ? saved : "";
  });
  const [lastDbSyncAt, setLastDbSyncAt] = useState(() => {
    const saved = store.get(LAST_DB_SYNC_AT_KEY);
    return typeof saved === "string" && saved.trim() ? saved : "";
  });
  const [backupHealthThresholdDays, setBackupHealthThresholdDays] = useState(() => {
    const saved = Number(store.get(BACKUP_HEALTH_THRESHOLD_KEY));
    if (
      Number.isInteger(saved)
      && saved >= MIN_BACKUP_HEALTH_MAX_AGE_DAYS
      && saved <= MAX_BACKUP_HEALTH_MAX_AGE_DAYS
    ) {
      return saved;
    }
    return DEFAULT_BACKUP_HEALTH_MAX_AGE_DAYS;
  });
  const [dbApiBaseUrl, setDbApiBaseUrl] = useState(() => {
    const saved = store.get(DB_API_BASE_URL_KEY);
    const normalizedSaved = sanitizeDbApiBaseUrl(typeof saved === "string" ? saved : "", { allowEmpty: true });
    if (normalizedSaved?.value) return normalizedSaved.value;
    const normalizedDefault = sanitizeDbApiBaseUrl(DEFAULT_DB_API_BASE_URL, { allowEmpty: true });
    return normalizedDefault?.value || "";
  });
  const [sharedDataBusy, setSharedDataBusy] = useState(false);
  const [sharedDataMsg, setSharedDataMsg] = useState("");
  const [sharedDataErr, setSharedDataErr] = useState("");
  const [lastSharedRefreshAt, setLastSharedRefreshAt] = useState("");
  const sharedSyncScopeQueueRef = useRef(new Set());
  const sharedSyncModeRef = useRef("merge");
  const sharedRefreshSinceRef = useRef("");
  const sharedRefreshInFlightRef = useRef(null);
  const sharedRefreshLastAtRef = useRef(0);
  const [sharedSyncNonce, setSharedSyncNonce] = useState(0);
  const allLotLabels = buildLotLabels(totalLots);
  const votesNeeded = votesNeededForLots(totalLots);
  useEffect(()=>{if(!modulePageEnabled(page,moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)))setPage("hub");},[page,moduleSettings,covenantDocs]);
  const uploadDrivenDocCount = covenantDocs.length;
  const uploadDrivenStatusBadge = uploadDrivenDocCount > 0
    ? {
      label: `Upload-driven (${uploadDrivenDocCount} uploaded doc${uploadDrivenDocCount === 1 ? "" : "s"})`,
      color: C.success,
      bg: C.successLight,
      alertType: "success",
      detail: `${uploadDrivenDocCount} uploaded document${uploadDrivenDocCount === 1 ? "" : "s"} currently power Documents, Comparison, and Risks pages.`,
    }
    : {
      label: "Upload-driven (no uploads yet)",
      color: C.amber,
      bg: C.amberLight,
      alertType: "info",
      detail: "No uploaded covenant documents detected yet. Upload files in Admin Tools to populate Documents, Comparison, and Risks pages.",
    };

  useEffect(() => {
    const migratedLegacyVotes = migrateLegacyVoteStorageLots();
    if (migratedLegacyVotes) {
      setVoteLedger((prev) => normalizeVoteLedgerState(prev).value);
    }
  }, []);

  useEffect(() => { store.set("cp_votes", votes); }, [votes]);
  // Always-current snapshot of local comments so the shared-refresh flow can
  // detect (and preserve) locally created comments that have not yet reached the
  // database, instead of letting a full refresh silently drop them.
  const commentsRef = useRef(comments);
  useEffect(() => { store.set("cp_comments", comments); commentsRef.current = comments; }, [comments]);
  useEffect(() => {
    const deduped = mergeCommentsBySignature([], comments);
    if (deduped.length !== comments.length) {
      setComments(deduped);
    }
  }, [comments]);
  useEffect(() => { store.set("cp_covenant_docs", covenantDocs); }, [covenantDocs]);
  useEffect(() => { store.set("cp_owner_activity", ownerActivity); }, [ownerActivity]);
  useEffect(() => { store.set("cp_vote_ledger", voteLedger); }, [voteLedger]);
  useEffect(() => { store.set("cp_primary_voter_registry", primaryVoterRegistry); }, [primaryVoterRegistry]);
  useEffect(() => { store.set(PRIMARY_VOTER_TRANSFER_AUDIT_KEY, primaryVoterTransferAudit); }, [primaryVoterTransferAudit]);
  useEffect(() => { store.set("cp_outreach_state", outreachState); }, [outreachState]);
  useEffect(() => { store.set("cp_user_directory", userDirectory); }, [userDirectory]);
  useEffect(() => { store.set("cp_admin_access_entries", adminAccessEntries); }, [adminAccessEntries]);
  useEffect(() => { store.set("cp_admin_access_grades", adminAccessGrades); }, [adminAccessGrades]);
  useEffect(() => { store.set(ADMIN_TWO_FACTOR_REGISTRY_KEY, adminTwoFactorRegistry); }, [adminTwoFactorRegistry]);
  useEffect(() => { store.set("cp_total_lots", totalLots); }, [totalLots]);
  useEffect(() => { store.set("cp_vote_eligibility", eligibilityState); }, [eligibilityState]);
  useEffect(() => { store.set(LAST_BACKUP_EXPORT_KEY, lastBackupExportAt || ""); }, [lastBackupExportAt]);
  useEffect(() => { store.set(LAST_DB_SYNC_AT_KEY, lastDbSyncAt || ""); }, [lastDbSyncAt]);
  useEffect(() => { store.set(BACKUP_HEALTH_THRESHOLD_KEY, backupHealthThresholdDays); }, [backupHealthThresholdDays]);
  useEffect(() => { store.set(DB_API_BASE_URL_KEY, dbApiBaseUrl || ""); }, [dbApiBaseUrl]);
  useEffect(() => {
    if (typeof window === "undefined") return () => {};
    const updateViewport = () => setViewportWidth(window.innerWidth);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);
  useEffect(() => {
    if (viewportWidth > MOBILE_BREAKPOINT_PX && mobileNavOpen) {
      setMobileNavOpen(false);
    }
  }, [viewportWidth, mobileNavOpen]);
  useEffect(() => {
    setMobileNavOpen(false);
  }, [page]);
  useEffect(() => {
    const result = consolidateCovenantDocs(covenantDocs);
    if (result.removedCount > 0 || result.docs.length !== covenantDocs.length) {
      cleanupRemovedCovenantAssets(result.removedDocs, result.docs);
      setCovenantDocs(result.docs);
    }
  }, []);
  useEffect(() => {
    if (user?.isAdmin && !isAdminUserAllowed(user.name, adminAccessEntries)) {
      store.set("cp_user", null);
      setUser(null);
      setPage("hub");
    }
  }, [adminAccessEntries, user]);

  const trackOwner = (lot, patch = {}, options = {}) => {
    if (!lot) return;
    const markLogin = options?.markLogin === true;
    const nowIso = new Date().toISOString();
    setOwnerActivity((prev) => ({
      ...prev,
      [lot]: {
        ...prev[lot],
        hasLoggedIn: markLogin ? true : !!prev?.[lot]?.hasLoggedIn,
        lastLoginAt: markLogin ? formatIsoDateTime(nowIso) : (prev?.[lot]?.lastLoginAt || ""),
        lastActive: todayLabel(),
        ...patch,
      },
    }));
  };

  const handleUpdateEligibility = (lot, patch = {}) => {
    if (!lot || !allLotLabels.includes(lot)) return;
    setEligibilityState((prev) => {
      const next = { ...prev };
      const existing = next[lot] || {};
      const currentEligible = existing.eligible === false ? false : true;
      const targetEligible =
        patch.eligible === undefined
          ? currentEligible
          : patch.eligible !== false;
      if (targetEligible) {
        delete next[lot];
        return next;
      }
      const reason =
        patch.reason !== undefined
          ? String(patch.reason || "").trim()
          : String(existing.reason || "").trim();
      next[lot] = {
        eligible: false,
        reason,
        updatedAt: todayLabel(),
      };
      return next;
    });
  };

  const handleUpdateOutreach = (lot, patch = {}) => {
    if (!lot || !allLotLabels.includes(lot)) return;
    const updatedAt = formatIsoDateTime(new Date().toISOString());
    setOutreachState((prev) => {
      const next = { ...prev };
      const existing = { ...(next[lot] || {}) };
      const contacted =
        patch.contacted === undefined
          ? !!existing.contacted
          : patch.contacted === true;
      const notes =
        patch.notes === undefined
          ? String(existing.notes || "")
          : String(patch.notes || "");
      const lastContact =
        patch.lastContact === undefined
          ? String(existing.lastContact || "")
          : String(patch.lastContact || "").trim();
      const cleanedNotes = notes.trim();
      if (!contacted && !cleanedNotes && !lastContact) {
        delete next[lot];
        return next;
      }
      next[lot] = {
        contacted,
        notes,
        lastContact,
        updatedAt,
      };
      return next;
    });
    queueSharedChangesSync(["outreach"], { mode: "merge" });
  };

  const handleUpdateTotalLots = (nextTotalLots) => {
    const parsed = Number(nextTotalLots);
    if (!Number.isInteger(parsed) || parsed < MIN_TOTAL_LOTS || parsed > MAX_TOTAL_LOTS) return;
    setTotalLots(parsed);
  };

  const handleSetAdminAccessGrade = (name, grade) => {
    const safeName = String(name || "").trim();
    if (!safeName) return { error: "Admin name is required." };
    if (!isAdminUserAllowed(safeName, adminAccessEntries)) {
      return { error: `${safeName} is not currently in the approved admin list.` };
    }
    const key = normalizeNameKey(safeName);
    const normalizedGrade = normalizeAdminGrade(grade);
    setAdminAccessGrades((prev) => ({
      ...prev,
      [key]: {
        name: safeName,
        grade: normalizedGrade,
        updatedAt: todayLabel(),
      },
    }));
    queueSharedChangesSync(["adminAccess"], { mode: "replace" });
    return { message: `${safeName} grade set to ${adminGradeLabel(normalizedGrade)}.` };
  };

  const handleGrantAdminAccess = (name, grade = DEFAULT_ADMIN_GRADE) => {
    const safeName = String(name || "").trim();
    if (!safeName) return { error: "Enter a name to grant admin rights." };
    const key = normalizeNameKey(safeName);
    const exists = adminAccessEntries.some((entry) => normalizeNameKey(entry) === key);
    const normalizedGrade = normalizeAdminGrade(grade);
    if (!exists) {
      setAdminAccessEntries((prev) => normalizeAdminAccessEntries([...prev, safeName]));
    }
    setAdminAccessGrades((prev) => ({
      ...prev,
      [key]: {
        name: safeName,
        grade: normalizedGrade,
        updatedAt: todayLabel(),
      },
    }));
    queueSharedChangesSync(["adminAccess"], { mode: "replace" });
    return { message: exists ? `${safeName} already had admin rights; grade updated.` : `${safeName} now has admin rights.` };
  };

  const handleSetAdminTwoFactor = (name, options = {}) => {
    const safeName = String(name || "").trim();
    if (!safeName) return { error: "Admin name is required for 2FA settings." };
    if (!isAdminUserAllowed(safeName, adminAccessEntries)) {
      return { error: `${safeName} is not in the approved admin list.` };
    }
    const key = normalizeNameKey(safeName);
    const enable = options?.enabled !== false;
    const normalizedSecret = sanitizeBase32Secret(options?.secret);
    if (!enable) {
      setAdminTwoFactorRegistry((prev) => {
        const next = { ...normalizeAdminTwoFactorRegistry(prev) };
        delete next[key];
        return next;
      });
      queueSharedChangesSync(["adminAccess"], { mode: "replace" });
      return { message: `2FA disabled for ${safeName}.` };
    }
    if (normalizedSecret.length < 16) {
      return { error: "2FA secret is invalid. Generate a new authenticator secret and try again." };
    }
    const nowLabel = todayLabel();
    setAdminTwoFactorRegistry((prev) => {
      const normalizedPrev = normalizeAdminTwoFactorRegistry(prev);
      const existing = normalizedPrev[key] || {};
      return {
        ...normalizedPrev,
        [key]: {
          name: safeName,
          secret: normalizedSecret,
          enabled: true,
          enrolledAt: existing.enrolledAt || nowLabel,
          updatedAt: nowLabel,
        },
      };
    });
    queueSharedChangesSync(["adminAccess"], { mode: "replace" });
    return { message: `2FA enabled for ${safeName}. Use your authenticator app code at admin login.` };
  };

  const handleRevokeAdminAccess = (name) => {
    const safeName = String(name || "").trim();
    if (!safeName) return { error: "Admin name is required." };
    const key = normalizeNameKey(safeName);
    const remaining = adminAccessEntries.filter((entry) => normalizeNameKey(entry) !== key);
    if (remaining.length === 0) {
      return { error: "At least one admin must remain configured." };
    }
    setAdminAccessEntries(remaining);
    setAdminAccessGrades((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setAdminTwoFactorRegistry((prev) => {
      const next = { ...normalizeAdminTwoFactorRegistry(prev) };
      delete next[key];
      return next;
    });
    queueSharedChangesSync(["adminAccess"], { mode: "replace" });
    return { message: `${safeName} admin rights revoked.` };
  };

  const handleTransferPrimaryVoter = ({ lot, toName, note }) => {
    if (!user?.isAdmin) {
      return { error: "Only admins can transfer primary voter authority." };
    }
    const normalizedLot = normalizeLotLabel(lot);
    const safeName = String(toName || "").trim();
    const safeNote = String(note || "").trim();
    if (!normalizedLot || !allLotLabels.includes(normalizedLot)) {
      return { error: "Select a valid lot number before transferring primary voter authority." };
    }
    if (!safeName) {
      return { error: "New primary voter name is required." };
    }
    if (safeNote.length < 10) {
      return { error: "Audit note must be at least 10 characters." };
    }

    const previousRecord = primaryVoterRegistry?.[normalizedLot] || null;
    const previousName = String(previousRecord?.name || "").trim();
    const nextUserId = `usr_transfer_${normalizeNameKey(safeName).replace(/[^a-z0-9]+/g, "-") || "resident"}_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const nowLabel = todayLabel();

    setPrimaryVoterRegistry((prev) => ({
      ...prev,
      [normalizedLot]: {
        name: safeName,
        nameKey: normalizeNameKey(safeName),
        userId: nextUserId,
        assignedAt: nowLabel,
        credentialHash: null,
      },
    }));
    setOwnerActivity((prev) => ({
      ...prev,
      [normalizedLot]: {
        ...(prev[normalizedLot] || {}),
        hasLoggedIn: prev?.[normalizedLot]?.hasLoggedIn || false,
        name: safeName,
        lastActive: prev?.[normalizedLot]?.lastActive || nowLabel,
      },
    }));
    setUserDirectory((prev) => ({
      ...prev,
      [nextUserId]: {
        userId: nextUserId,
        name: safeName,
        nameKey: normalizeNameKey(safeName),
        isAdmin: false,
        accessRole: ACCESS_ROLES.primary,
        lots: [normalizedLot],
        lastSeen: nowLabel,
      },
    }));

    const auditEntry = {
      id: `pvt_${normalizedLot.replace(/\s+/g, "_")}_${Date.now()}`,
      lot: normalizedLot,
      fromName: previousName,
      toName: safeName,
      note: safeNote,
      byName: user.name,
      tsIso: nowIso,
      tsLabel: formatIsoDateTime(nowIso),
    };
    setPrimaryVoterTransferAudit((prev) => mergePrimaryVoterTransferAuditEntries([auditEntry], prev));

    return {
      message: `${normalizedLot} primary voter transferred to ${safeName}. New voter must sign in using this name and create their password for future lot votes.`,
    };
  };

  const trackUserAccess = (profile) => {
    if (!profile?.name) return;
    const profileLots = profile.isAdmin ? ["ADMIN"] : normalizeUserLots(profile).filter((lot) => lot !== "ADMIN");
    const userId = profile.userId || `usr_${normalizeNameKey(profile.name)}`;
    setUserDirectory((prev) =>
      dedupeUserDirectory({
        ...prev,
        [userId]: {
          userId,
          name: profile.name,
          nameKey: normalizeNameKey(profile.name),
          isAdmin: !!profile.isAdmin,
          accessRole: profile.isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(profile.accessRole),
          lots: profileLots,
          lastSeen: todayLabel(),
        },
      })
    );
  };

  const reconcilePrimaryVoterRegistry = (candidateUser, previousUser = null, options = {}) => {
    const nextRegistry = { ...primaryVoterRegistry };
    const candidateRole = normalizeAccessRole(candidateUser.accessRole);
    const candidateLots = normalizeUserLots(candidateUser).filter((lot) => lot !== "ADMIN");
    const candidateNameKey = normalizeNameKey(candidateUser.name);
    const enforceExistingIdentity = !!options.enforceExistingIdentity;
    const loginSecret = normalizeLoginSecret(candidateUser.loginSecret);
    const credentialHashesByLot = {};
    if (enforceExistingIdentity && candidateRole === ACCESS_ROLES.primary) {
      if (loginSecret.length < MIN_LOGIN_SECRET_LENGTH) {
        return {
          error: `Primary voter sign-in requires a password of at least ${MIN_LOGIN_SECRET_LENGTH} characters.`,
        };
      }
      candidateLots.forEach((lot) => {
        credentialHashesByLot[lot] = buildPrimaryCredentialHash(lot, loginSecret);
      });
    }

    if (previousUser && normalizeAccessRole(previousUser.accessRole) === ACCESS_ROLES.primary) {
      const previousLots = normalizeUserLots(previousUser).filter((lot) => lot !== "ADMIN");
      const previousNameKey = normalizeNameKey(previousUser.name);
      previousLots.forEach((lot) => {
        const existing = nextRegistry[lot];
        const stillPrimaryForLot = candidateRole === ACCESS_ROLES.primary && candidateLots.includes(lot);
        const sameProfile =
          existing &&
          ((previousUser.userId && existing.userId === previousUser.userId) ||
            (existing.nameKey && existing.nameKey === previousNameKey));
        if (sameProfile && !stillPrimaryForLot) {
          delete nextRegistry[lot];
        }
      });
    }

    if (candidateRole === ACCESS_ROLES.primary) {
      for (const lot of candidateLots) {
        const existing = nextRegistry[lot];
        const existingNameKey = normalizeNameKey(existing?.nameKey || existing?.name);
        if (enforceExistingIdentity && existing) {
          const credentialHash = credentialHashesByLot[lot];
          const sameName = existingNameKey && existingNameKey === candidateNameKey;
          const sameUser = candidateUser.userId && existing.userId && existing.userId === candidateUser.userId;
          if (!sameName && !sameUser) {
            return {
              error: `${lot} voting rights are already assigned to "${existing.name}". Use comment-only access for other household users or ask an admin to update the primary voter record.`,
            };
          }
          if (existing.credentialHash && credentialHash !== existing.credentialHash) {
            return {
              error: `Incorrect voting password for ${lot}.`,
            };
          }
        }
        if (
          existing &&
          !(
            (candidateUser.userId && existing.userId === candidateUser.userId) ||
            (existingNameKey && existingNameKey === candidateNameKey)
          )
        ) {
          return {
            error: `${lot} already has primary voter "${existing.name}". Use comment-only access for this account or contact admin.`,
          };
        }
      }

      candidateLots.forEach((lot) => {
        const existing = nextRegistry[lot] || {};
        nextRegistry[lot] = {
          name: candidateUser.name,
          nameKey: candidateNameKey,
          userId: candidateUser.userId,
          assignedAt: existing.assignedAt || todayLabel(),
          credentialHash: existing.credentialHash || credentialHashesByLot[lot] || null,
        };
      });
    }

    return { registry: nextRegistry };
  };

  const handleLogin = async (u) => {
    const lots = normalizeUserLots(u);
    const hasAdminApproval = isAdminUserAllowed(u.name, adminAccessEntries);
    const requestedAdmin = lots.length === 1 && lots[0] === "ADMIN";
    const loginSecret = normalizeLoginSecret(u.loginSecret);
    if (requestedAdmin && !hasAdminApproval) {
      return "This account is not authorized for admin access. Contact the HOA administrator.";
    }
    const isAdmin = hasAdminApproval || requestedAdmin;
    if (loginSecret.length < MIN_LOGIN_SECRET_LENGTH) {
      return `Password must be at least ${MIN_LOGIN_SECRET_LENGTH} characters.`;
    }
    const effectiveLots = isAdmin ? ["ADMIN"] : lots;
    const normalizedUser = {
      ...u,
      isAdmin,
      accessRole: isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(u.accessRole),
      userId: u.userId || generateUserId(u.name),
      lots: effectiveLots,
      lot: isAdmin ? "ADMIN" : effectiveLots.length === 1 ? effectiveLots[0] : effectiveLots.join(", "),
    };
    if (!isAdmin) {
      const check = reconcilePrimaryVoterRegistry(normalizedUser, null, {
        enforceExistingIdentity: true,
      });
      if (check.error) return check.error;
      setPrimaryVoterRegistry(check.registry);
    }
    const persistedUser = { ...normalizedUser };
    delete persistedUser.loginSecret;
    store.set("cp_user", persistedUser);
    setUser(persistedUser);
    setPage("hub");
    trackUserAccess(persistedUser);
    if (!isAdmin) {
      lots.forEach((lot) => trackOwner(lot, { name: persistedUser.name }, { markLogin: true }));
    }
    queueSharedChangesSync(
      isAdmin
        ? ["userDirectory"]
        : ["ownerActivity", "userDirectory", "primaryVoters"],
      { mode: "merge" }
    );
    return null;
  };
  const handleLogout = () => { store.set("cp_user", null); setUser(null); setPage("hub"); };
const handleSaveModuleSettings = draft => {
    if (!canEditBranding(user,adminAccessGrades,adminAccessEntries)) return {error:"Full admin access required."};
    try {
      const saved=writeModulePreview(draft);
      setModuleSettings(saved);
      if(!modulePageEnabled(page,saved.modules,saved.governance,eligibleCovenantCount(governingDocs))) setPage("hub");
      return {message:"Saved in this browser only. No AI requests or shared records changed."};
    } catch (error) {return {error:error?.message || "Could not save configuration."};}
  };
  const handleResetModuleSettings = () => handleSaveModuleSettings(defaultModulePreview());
  const handleSaveBranding = (nextSettings) => {
    if (!canEditBranding(user, adminAccessGrades, adminAccessEntries)) return {error:"Full admin access required."};
    const normalized = normalizeBrandingSettings(nextSettings);
    try { localStorage.setItem(BRANDING_SETTINGS_KEY, JSON.stringify(normalized)); } catch { return {error:"Could not save branding in this browser."}; }
    applyPortalTheme(normalized.themeId);
    setBrandingSettings(normalized);
    return {message:"Portal branding saved in this browser only."};
  };
  const handleResetBranding = () => handleSaveBranding(DEFAULT_BRANDING_SETTINGS);

  const handleVote = (choice, lotOverride = null) => {
    if (!modulePageEnabled("str",moduleSettings.modules,moduleSettings.governance)) return;
    if (!isPrimaryVoter(user)) return;
    const votingLots = normalizeUserLots(user).filter((lot) => lot !== "ADMIN" && allLotLabels.includes(lot));
    const userNameKey = normalizeNameKey(user?.name);
    const authorizedVotingLots = votingLots.filter((lot) => {
      const registryEntry = primaryVoterRegistry?.[lot];
      if (!registryEntry) return true;
      const registryNameKey = normalizeNameKey(registryEntry.nameKey || registryEntry.name);
      const sameUserId = !!(user?.userId && registryEntry.userId && user.userId === registryEntry.userId);
      return sameUserId || (registryNameKey && registryNameKey === userNameKey);
    });
    const targetLots = lotOverride ? authorizedVotingLots.filter((lot) => lot === lotOverride) : authorizedVotingLots;
    if (targetLots.length === 0) return;
    const previousChoices = targetLots.map((lot) => voteLedger[lot] || store.get(`vote_${lot}`) || null);
    if (previousChoices.every((prevChoice) => prevChoice === choice)) return;

    setVoteLedger((prevLedger) => {
      const nextLedger = { ...prevLedger };
      targetLots.forEach((lot) => { nextLedger[lot] = choice; });
      setVotes((prevVotes) => {
        const recomputed = recomputeVotesFromLedger(nextLedger);
        if (
          prevVotes.eliminate === recomputed.eliminate &&
          prevVotes.permit === recomputed.permit &&
          prevVotes.undecided === recomputed.undecided
        ) {
          return prevVotes;
        }
        return recomputed;
      });
      return nextLedger;
    });
    targetLots.forEach((lot) => {
      store.set(`vote_${lot}`, choice);
      trackOwner(lot, { voteChoice: choice, votedAt: todayLabel(), name: user.name });
    });
  };

  const handleAddComment = (c) => {
    setComments(prev => [c, ...prev]);
    const commentLots = normalizeCommentLots(c);
    commentLots.forEach((lot) => trackOwner(lot, { commented: true, name: c.name }));
    queueSharedChangesSync(["comments", "ownerActivity", "userDirectory"], { mode: "replace" });
  };
  const handleDeleteComment = (commentId) => {
    const targetId = String(commentId);
    const targetComment = comments.find((comment) => String(comment.id) === targetId);
    if (!targetComment) {
      return { error: "Comment not found." };
    }
    if (!userCanManageComment(user, targetComment)) {
      return { error: "You can only delete your own comments." };
    }
    const remainingComments = comments.filter((comment) => String(comment.id) !== targetId);
    setComments(remainingComments);
    const affectedLots = normalizeCommentLots(targetComment);
    if (affectedLots.length > 0) {
      setOwnerActivity((prev) => {
        const next = { ...prev };
        affectedLots.forEach((lot) => {
          const stillCommented = remainingComments.some((comment) => normalizeCommentLots(comment).includes(lot));
          if (!stillCommented && next[lot]) {
            next[lot] = {
              ...next[lot],
              commented: false,
            };
          }
        });
        return next;
      });
    }
    queueSharedChangesSync(["comments", "ownerActivity", "userDirectory"], { mode: "replace" });
    return { message: "Comment deleted." };
  };
  const handleUpdateComment = (commentId, updates = {}) => {
    const targetId = String(commentId);
    const targetComment = comments.find((comment) => String(comment.id) === targetId);
    if (!targetComment) {
      return { error: "Comment could not be updated because it was not found." };
    }
    if (!userCanManageComment(user, targetComment)) {
      return { error: "You can only edit your own comments." };
    }
    const nextText = String(updates.text || "").trim();
    if (nextText.length < 20) {
      return { error: "Comment must be at least 20 characters." };
    }
    const nextTopic = COMMENT_TOPIC_OPTIONS.some((topic) => topic.value === updates.topic)
      ? updates.topic
      : "general";
    const nextStanceOptions = commentStanceOptionsForTopic(nextTopic);
    const nextStance = nextStanceOptions.some((option) => option.value === updates.stance)
      ? updates.stance
      : "neutral";
    const nextConcernOptions = commentConcernOptionsForTopic(nextTopic);
    const nextConcern = nextConcernOptions.includes(updates.concern)
      ? updates.concern
      : nextConcernOptions[0];

    let updated = false;
    let editedComment = null;
    setComments((prev) =>
      prev.map((comment) => {
        if (String(comment.id) !== targetId) return comment;
        updated = true;
        const nextComment = {
          ...comment,
          topic: nextTopic,
          stance: nextStance,
          concern: nextConcern,
          text: nextText,
          editedAt: todayLabel(),
          editedBy: user?.name || comment.name,
        };
        editedComment = nextComment;
        return nextComment;
      })
    );
    if (!updated) {
      return { error: "Comment could not be updated because it was not found." };
    }
    const commentLots = (Array.isArray(editedComment?.lots) ? editedComment.lots : [editedComment?.lot])
      .map((lot) => normalizeLotLabel(lot))
      .filter((lot) => !!lot && lot !== "ADMIN");
    commentLots.forEach((lot) => trackOwner(lot, { commented: true, name: editedComment?.name || user?.name || "" }));
    queueSharedChangesSync(["comments", "ownerActivity", "userDirectory"], { mode: "replace" });
    return { message: "Comment updated." };
  };
  const handleClassifyDocument=(id,documentCategory)=>{
    if(!user?.isAdmin||!["ccr","acc_guidelines","building_requirements"].includes(documentCategory)||!covenantDocs.some(d=>d.id===id))return {error:"Document or classification unavailable."};
    setCovenantDocs(prev=>prev.map(d=>d.id===id?{...d,documentCategory}:d));
    return {message:"Classification saved."};
  };
  const handleAddDocument = (doc) =>
    setCovenantDocs((prev) => {
      const result = consolidateCovenantDocs([doc, ...prev]);
      cleanupRemovedCovenantAssets(result.removedDocs, result.docs);
      return result.docs;
    });
  const handleDeleteDocument = (docId) =>
    setCovenantDocs((prev) => {
      const target = prev.find((doc) => doc.id === docId);
      if (target?.fileAssetKey) {
        deleteCovenantAssetBlob(target.fileAssetKey).catch(() => {});
      }
      return prev.filter((doc) => doc.id !== docId);
    });
  const handleConsolidateDocuments = () => {
    const result = consolidateCovenantDocs(covenantDocs);
    if (result.removedCount === 0) {
      return { message: "No duplicate covenant entries were found." };
    }
    cleanupRemovedCovenantAssets(result.removedDocs, result.docs);
    setCovenantDocs(result.docs);
    return {
      message: `Consolidated ${result.removedCount} duplicate entr${result.removedCount === 1 ? "y" : "ies"} across ${result.consolidatedGroups} covenant group${result.consolidatedGroups === 1 ? "" : "s"}.`,
    };
  };
  const handleUpdateProfile = ({ name, lots, accessRole }) => {
    const isAdmin = user.isAdmin;
    const normalizedLots = isAdmin ? ["ADMIN"] : [...new Set((lots || []).map((lot) => normalizeLotLabel(lot)).filter(Boolean))];
    if (!isAdmin) {
      normalizedLots.forEach((lot) => trackOwner(lot, { name }));
    }
    const updatedUser = {
      ...user,
      name: name || user.name,
      accessRole: isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(accessRole || user.accessRole),
      lots: normalizedLots,
      lot: isAdmin ? "ADMIN" : normalizedLots.join(", "),
    };
    if (!isAdmin) {
      const check = reconcilePrimaryVoterRegistry(updatedUser, user);
      if (check.error) return check.error;
      setPrimaryVoterRegistry(check.registry);
    }
    store.set("cp_user", updatedUser);
    setUser(updatedUser);
    trackUserAccess(updatedUser);
    queueSharedChangesSync(
      isAdmin
        ? ["userDirectory"]
        : ["ownerActivity", "userDirectory", "primaryVoters"],
      { mode: "merge" }
    );
    return null;
  };

  const recomputeVotesFromLedger = (ledger, lotLabels = allLotLabels) => {
    return computeVoteTotalsFromLedger(ledger, lotLabels);
  };

  useEffect(() => {
    setVotes((prev) => {
      const recomputed = recomputeVotesFromLedger(voteLedger, allLotLabels);
      if (
        prev.eliminate === recomputed.eliminate &&
        prev.permit === recomputed.permit &&
        prev.undecided === recomputed.undecided
      ) {
        return prev;
      }
      return recomputed;
    });
  }, [totalLots, voteLedger]);

  const handleImportCsv = (rows) => {
    if (!Array.isArray(rows) || rows.length === 0) {
      return { error: "No CSV rows found to import." };
    }

    const nextVoteLedger = { ...voteLedger };
    const nextOwnerActivity = { ...ownerActivity };
    const nextPrimaryRegistry = { ...primaryVoterRegistry };
    const nextOutreach = { ...outreachState };
    const nextEligibility = { ...eligibilityState };
    const touchedVoteLots = new Set();
    const touchedEligibilityLots = new Set();
    let recognizedLots = 0;

    rows.forEach((row) => {
      const lower = Object.entries(row || {}).reduce((acc, [key, value]) => {
        acc[String(key || "").trim().toLowerCase()] = value;
        return acc;
      }, {});

      const pick = (aliases) => {
        for (const alias of aliases) {
          if (Object.prototype.hasOwnProperty.call(lower, alias)) return lower[alias];
        }
        return undefined;
      };
      const hasColumn = (aliases) => aliases.some((alias) => Object.prototype.hasOwnProperty.call(lower, alias));

      const lotRaw = pick(["lot", "lot number", "lot #"]);
      const lot = normalizeLotLabel(lotRaw);
      if (!lot || !allLotLabels.includes(lot)) return;
      recognizedLots += 1;

      const voteAliases = ["vote choice", "vote", "vote_choice", "choice"];
      if (hasColumn(voteAliases)) {
        const normalizedChoice = normalizeImportedVoteChoice(pick(voteAliases));
        if (normalizedChoice) nextVoteLedger[lot] = normalizedChoice;
        else delete nextVoteLedger[lot];
        touchedVoteLots.add(lot);
      }

      const ownerNameRaw = pick(["owner name (if known)", "owner name", "owner", "voter name"]);
      const commentedAliases = ["commented", "has commented"];
      const lastActiveRaw = pick(["last active", "last active date"]);
      if (ownerNameRaw !== undefined || hasColumn(commentedAliases) || lastActiveRaw !== undefined) {
        const existing = nextOwnerActivity[lot] || { hasLoggedIn: true };
        if (ownerNameRaw !== undefined && String(ownerNameRaw || "").trim()) {
          existing.name = String(ownerNameRaw || "").trim();
        }
        if (hasColumn(commentedAliases)) {
          existing.commented = normalizeBoolean(pick(commentedAliases));
        }
        if (lastActiveRaw !== undefined && String(lastActiveRaw || "").trim()) {
          existing.lastActive = String(lastActiveRaw || "").trim();
        }
        nextOwnerActivity[lot] = existing;
      }

      const primaryAliases = ["primary voter", "primary voter name"];
      if (hasColumn(primaryAliases)) {
        const primaryName = String(pick(primaryAliases) || "").trim();
        if (primaryName) {
          const existingPrimary = nextPrimaryRegistry[lot] || {};
          const existingNameKey = normalizeNameKey(existingPrimary.nameKey || existingPrimary.name);
          const nextNameKey = normalizeNameKey(primaryName);
          nextPrimaryRegistry[lot] = {
            name: primaryName,
            nameKey: nextNameKey,
            userId: existingPrimary.userId || generateUserId(primaryName),
            assignedAt: todayLabel(),
            credentialHash: existingNameKey === nextNameKey ? existingPrimary.credentialHash || null : null,
          };
        } else {
          delete nextPrimaryRegistry[lot];
        }
      }

      const contactedAliases = ["contacted", "outreach contacted"];
      const notesAliases = ["outreach notes", "notes"];
      const lastContactAliases = ["last contact date", "last contact"];
      if (hasColumn(contactedAliases) || hasColumn(notesAliases) || hasColumn(lastContactAliases)) {
        const existingOutreach = { ...(nextOutreach[lot] || {}) };
        if (hasColumn(contactedAliases)) {
          existingOutreach.contacted = normalizeBoolean(pick(contactedAliases));
        }
        if (hasColumn(notesAliases)) {
          existingOutreach.notes = String(pick(notesAliases) || "").trim();
        }
        if (hasColumn(lastContactAliases)) {
          existingOutreach.lastContact = String(pick(lastContactAliases) || "").trim();
        }
        const shouldKeep =
          existingOutreach.contacted ||
          String(existingOutreach.notes || "").trim().length > 0 ||
          String(existingOutreach.lastContact || "").trim().length > 0;
        if (shouldKeep) {
          existingOutreach.updatedAt = formatIsoDateTime(new Date().toISOString());
          nextOutreach[lot] = existingOutreach;
        }
        else delete nextOutreach[lot];
      }

      const eligibleAliases = ["vote eligible", "eligible", "eligibility", "eligibility status", "eligible to vote", "dues paid", "dues current"];
      const ineligibleReasonAliases = ["ineligible reason", "reason ineligible", "disqualification reason", "eligibility notes", "eligibility reason"];
      if (hasColumn(eligibleAliases) || hasColumn(ineligibleReasonAliases)) {
        const existingEligibility = { ...(nextEligibility[lot] || {}) };
        const importedEligible = normalizeImportedEligibility(pick(eligibleAliases));
        const importedReason = hasColumn(ineligibleReasonAliases) ? String(pick(ineligibleReasonAliases) || "").trim() : undefined;
        let voteEligible = existingEligibility.eligible === false ? false : true;
        if (importedEligible !== null) voteEligible = importedEligible;
        const reason = importedReason !== undefined ? importedReason : String(existingEligibility.reason || "").trim();

        if (voteEligible) {
          delete nextEligibility[lot];
        } else {
          nextEligibility[lot] = {
            eligible: false,
            reason,
            updatedAt: todayLabel(),
          };
        }
        touchedEligibilityLots.add(lot);
      }
    });

    touchedVoteLots.forEach((lot) => {
      if (nextVoteLedger[lot]) store.set(`vote_${lot}`, nextVoteLedger[lot]);
      else store.del(`vote_${lot}`);
    });

    setVoteLedger(nextVoteLedger);
    setVotes(recomputeVotesFromLedger(nextVoteLedger));
    setOwnerActivity(nextOwnerActivity);
    setPrimaryVoterRegistry(nextPrimaryRegistry);
    setOutreachState(nextOutreach);
    setEligibilityState(nextEligibility);

    return {
      message: `Imported ${rows.length} rows (${recognizedLots} recognized lots). Updated ${touchedVoteLots.size} lot vote records, ${touchedEligibilityLots.size} eligibility records, and outreach/owner fields where provided.`,
    };
  };

  const buildPortalBackupPayload = async ({ scopes = defaultBackupRestoreScopes(), includeAssets = true } = {}) => {
    const scopeFlags = normalizeRestoreScopes(scopes);
    const covenantAssetRecords =
      includeAssets && scopeFlags.covenantFiles
        ? await listCovenantAssetRecords().catch(() => [])
        : [];
    return {
      backupType: PORTAL_BACKUP_TYPE,
      version: PORTAL_BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      payload: {
        ...(scopeFlags.sessionUser ? { cp_user: user } : {}),
        ...(scopeFlags.votes ? { cp_votes: votes } : {}),
        ...(scopeFlags.comments ? { cp_comments: comments, cp_comments_data_version: COMMENTS_DATA_VERSION } : {}),
        ...(scopeFlags.covenantDocs ? { cp_covenant_docs: covenantDocs } : {}),
        ...(scopeFlags.ownerActivity ? { cp_owner_activity: ownerActivity } : {}),
        ...(scopeFlags.votes ? { cp_vote_ledger: voteLedger, legacy_vote_entries: collectLegacyVoteEntries() } : {}),
        ...(scopeFlags.primaryVoters
          ? {
              cp_primary_voter_registry: primaryVoterRegistry,
              cp_primary_voter_transfer_audit: primaryVoterTransferAudit,
            }
          : {}),
        ...(scopeFlags.outreach ? { cp_outreach_state: outreachState } : {}),
        ...(scopeFlags.userDirectory ? { cp_user_directory: userDirectory } : {}),
        ...(scopeFlags.adminAccess
          ? {
              cp_admin_access_entries: adminAccessEntries,
              cp_admin_access_grades: adminAccessGrades,
              cp_admin_two_factor_registry: adminTwoFactorRegistry,
            }
          : {}),
        ...(scopeFlags.lotSettings
          ? {
              cp_total_lots: totalLots,
              cp_backup_health_threshold_days: backupHealthThresholdDays,
            }
          : {}),
        ...(scopeFlags.eligibility ? { cp_vote_eligibility: eligibilityState } : {}),
        ...(scopeFlags.sessionUser ? { cp_last_backup_export_at: lastBackupExportAt || null } : {}),
        ...(scopeFlags.covenantFiles ? { covenant_asset_records: covenantAssetRecords } : {}),
      },
    };
  };

  const handleExportBackup = async () => {
    const backup = await buildPortalBackupPayload({ scopes: defaultBackupRestoreScopes(), includeAssets: true });
    const exportedAssets = Array.isArray(backup?.payload?.covenant_asset_records)
      ? backup.payload.covenant_asset_records
      : [];

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fw-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return {
      message: `Full backup exported (${Object.keys(voteLedger || {}).length} vote records, ${comments.length} comments, ${exportedAssets.length} stored covenant attachments).`,
    };
  };

  const handleRestoreBackup = async (rawBackup, restoreOptions = {}) => {
    const candidate = rawBackup?.payload && typeof rawBackup.payload === "object" ? rawBackup.payload : rawBackup;
    if (!candidate || typeof candidate !== "object") {
      return { error: "Backup JSON format is invalid." };
    }
    if (rawBackup?.backupType && rawBackup.backupType !== PORTAL_BACKUP_TYPE) {
      return { error: `Unsupported backup type "${rawBackup.backupType}".` };
    }
    if (rawBackup?.version && Number(rawBackup.version) > PORTAL_BACKUP_VERSION) {
      return { error: `Backup version ${rawBackup.version} is newer than this portal supports.` };
    }
    const restoreMode =
      restoreOptions?.mode === "merge" || restoreOptions?.mode === "missing"
        ? restoreOptions.mode
        : "replace";
    const scopeFlags = normalizeRestoreScopes(restoreOptions?.scopes);
    if (!hasSelectedRestoreScope(scopeFlags)) {
      return { error: "Select at least one section to restore." };
    }

    const sanitizeObj = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});
    const mergeObjectState = (currentState, incomingState) => {
      if (restoreMode === "replace") return sanitizeObj(incomingState);
      if (restoreMode === "merge") {
        const current = { ...sanitizeObj(currentState) };
        const incoming = sanitizeObj(incomingState);
        Object.entries(incoming).forEach(([key, value]) => {
          const existing = current[key];
          if (
            existing
            && typeof existing === "object"
            && !Array.isArray(existing)
            && value
            && typeof value === "object"
            && !Array.isArray(value)
          ) {
            current[key] = { ...existing, ...value };
            return;
          }
          current[key] = value;
        });
        return current;
      }
      const current = { ...sanitizeObj(currentState) };
      const incoming = sanitizeObj(incomingState);
      Object.entries(incoming).forEach(([key, value]) => {
        const existing = current[key];
        const isMissing = existing === undefined || existing === null || existing === "";
        if (isMissing) current[key] = value;
      });
      return current;
    };

    const parsedTotalLots = Number(candidate.cp_total_lots);
    const restoredTotalLots =
      Number.isInteger(parsedTotalLots) && parsedTotalLots >= MIN_TOTAL_LOTS && parsedTotalLots <= MAX_TOTAL_LOTS
        ? parsedTotalLots
        : totalLots;
    const parsedThreshold = Number(candidate.cp_backup_health_threshold_days);
    const restoredThreshold =
      Number.isInteger(parsedThreshold)
      && parsedThreshold >= MIN_BACKUP_HEALTH_MAX_AGE_DAYS
      && parsedThreshold <= MAX_BACKUP_HEALTH_MAX_AGE_DAYS
        ? parsedThreshold
        : backupHealthThresholdDays;
    const nextTotalLots = scopeFlags.lotSettings ? restoredTotalLots : totalLots;
    const nextLotLabels = buildLotLabels(nextTotalLots);
    const nextLotSet = new Set(nextLotLabels);

    const importedLedgerRaw = sanitizeObj(candidate.cp_vote_ledger);
    const importedVoteLedger = {};
    Object.entries(importedLedgerRaw).forEach(([lotLabel, choice]) => {
      const normalizedLot = normalizeLotLabel(lotLabel);
      if (!normalizedLot || !nextLotSet.has(normalizedLot)) return;
      if (!VALID_VOTE_CHOICES.has(choice)) return;
      importedVoteLedger[normalizedLot] = choice;
    });
    const currentVoteLedgerForScope = {};
    Object.entries(sanitizeObj(voteLedger)).forEach(([lotLabel, choice]) => {
      const normalizedLot = normalizeLotLabel(lotLabel);
      if (!normalizedLot || !nextLotSet.has(normalizedLot)) return;
      if (!VALID_VOTE_CHOICES.has(choice)) return;
      currentVoteLedgerForScope[normalizedLot] = choice;
    });
    const nextVoteLedger =
      scopeFlags.votes
        ? (() => {
            if (restoreMode === "replace") return importedVoteLedger;
            if (restoreMode === "merge") return { ...currentVoteLedgerForScope, ...importedVoteLedger };
            const merged = { ...currentVoteLedgerForScope };
            Object.entries(importedVoteLedger).forEach(([lotLabel, choice]) => {
              if (!merged[lotLabel]) merged[lotLabel] = choice;
            });
            return merged;
          })()
        : currentVoteLedgerForScope;

    if (scopeFlags.votes) {
      const importedLegacyVotes = sanitizeObj(candidate.legacy_vote_entries);
      if (restoreMode === "replace") {
        clearLegacyVoteEntries();
      }
      Object.entries(importedLegacyVotes).forEach(([key, choice]) => {
        if (!String(key).startsWith("vote_")) return;
        if (!VALID_VOTE_CHOICES.has(choice)) return;
        const importedLot = normalizeLotLabel(String(key).slice(5));
        const normalizedKey = importedLot ? `vote_${importedLot}` : key;
        if (restoreMode === "missing" && store.get(normalizedKey)) return;
        store.set(normalizedKey, choice);
      });
      Object.entries(nextVoteLedger).forEach(([lotLabel, choice]) => {
        store.set(`vote_${lotLabel}`, choice);
      });
      migrateLegacyVoteStorageLots();
    }

    const importedComments = normalizeCommentCollectionLots(Array.isArray(candidate.cp_comments) ? candidate.cp_comments : []).value;
    const nextCommentsRaw =
      scopeFlags.comments
        ? (restoreMode === "replace" ? importedComments : mergeCommentsBySignature(comments, importedComments))
        : comments;
    const nextComments = normalizeCommentCollectionLots(nextCommentsRaw).value;

    const importedCovenantDocs = Array.isArray(candidate.cp_covenant_docs) ? candidate.cp_covenant_docs : [];
    const nextCovenantDocsRaw =
      scopeFlags.covenantDocs
        ? (restoreMode === "replace" ? importedCovenantDocs : mergeCovenantDocsById(covenantDocs, importedCovenantDocs))
        : covenantDocs;
    const nextCovenantDocs = consolidateCovenantDocs(nextCovenantDocsRaw).docs;

    const nextOwnerActivity = scopeFlags.ownerActivity
      ? normalizeLotKeyedObjectState(mergeObjectState(ownerActivity, candidate.cp_owner_activity)).value
      : ownerActivity;
    const nextPrimaryRegistry = scopeFlags.primaryVoters
      ? normalizeLotKeyedObjectState(mergeObjectState(primaryVoterRegistry, candidate.cp_primary_voter_registry)).value
      : primaryVoterRegistry;
    const importedTransferAudit = normalizePrimaryVoterTransferAuditEntries(candidate.cp_primary_voter_transfer_audit);
    const nextPrimaryTransferAudit = scopeFlags.primaryVoters
      ? (
        restoreMode === "replace"
          ? importedTransferAudit
          : mergePrimaryVoterTransferAuditEntries(primaryVoterTransferAudit, importedTransferAudit)
      )
      : primaryVoterTransferAudit;
    const nextOutreach = scopeFlags.outreach
      ? normalizeLotKeyedObjectState(mergeObjectState(outreachState, candidate.cp_outreach_state)).value
      : outreachState;
    const nextUserDirectory = scopeFlags.userDirectory
      ? normalizeUserDirectoryLotsState(mergeObjectState(userDirectory, candidate.cp_user_directory)).value
      : userDirectory;
    const nextEligibility = scopeFlags.eligibility
      ? normalizeLotKeyedObjectState(mergeObjectState(eligibilityState, candidate.cp_vote_eligibility)).value
      : eligibilityState;
    const nextAdminEntries = normalizeAdminAccessEntries(candidate.cp_admin_access_entries);
    const effectiveAdminEntries = scopeFlags.adminAccess
      ? (() => {
          if (restoreMode === "merge" || restoreMode === "missing") {
            const mergedEntries = normalizeAdminAccessEntries([...adminAccessEntries, ...nextAdminEntries]);
            return mergedEntries.length > 0 ? mergedEntries : adminAccessEntries;
          }
          return nextAdminEntries.length > 0 ? nextAdminEntries : adminAccessEntries;
        })()
      : adminAccessEntries;
    const nextAdminGrades = scopeFlags.adminAccess
      ? mergeObjectState(adminAccessGrades, candidate.cp_admin_access_grades)
      : adminAccessGrades;
    const importedAdminTwoFactorRegistry = normalizeAdminTwoFactorRegistry(candidate.cp_admin_two_factor_registry);
    const nextAdminTwoFactorRegistry = scopeFlags.adminAccess
      ? (() => {
          const merged =
            restoreMode === "replace"
              ? importedAdminTwoFactorRegistry
              : {
                  ...normalizeAdminTwoFactorRegistry(adminTwoFactorRegistry),
                  ...importedAdminTwoFactorRegistry,
                };
          const allowed = new Set(effectiveAdminEntries.map((entry) => normalizeNameKey(entry)));
          const filtered = {};
          Object.entries(merged).forEach(([key, value]) => {
            if (allowed.has(key)) {
              filtered[key] = value;
            }
          });
          return filtered;
        })()
      : adminTwoFactorRegistry;
    const restoredAssets = Array.isArray(candidate.covenant_asset_records) ? candidate.covenant_asset_records : [];
    if (scopeFlags.covenantFiles) {
      if (restoreMode === "merge" || restoreMode === "missing") {
        const existingAssets = await listCovenantAssetRecords().catch(() => []);
        const assetMap = new Map();
        existingAssets.forEach((record) => assetMap.set(record.id, record));
        restoredAssets.forEach((record) => {
          const id = String(record?.id || "").trim();
          if (!id) return;
          if (restoreMode === "missing" && assetMap.has(id)) return;
          assetMap.set(id, record);
        });
        await replaceCovenantAssetRecords(Array.from(assetMap.values()));
      } else {
        await replaceCovenantAssetRecords(restoredAssets);
      }
    }

    if (scopeFlags.lotSettings) {
      setTotalLots(nextTotalLots);
      setBackupHealthThresholdDays(restoredThreshold);
    }
    if (scopeFlags.votes) setVoteLedger(nextVoteLedger);
    setVotes(computeVoteTotalsFromLedger(nextVoteLedger, nextLotLabels));
    if (scopeFlags.comments) {
      setComments(nextComments);
      store.set("cp_comments_data_version", COMMENTS_DATA_VERSION);
    }
    if (scopeFlags.covenantDocs) setCovenantDocs(nextCovenantDocs);
    if (scopeFlags.ownerActivity) setOwnerActivity(nextOwnerActivity);
    if (scopeFlags.primaryVoters) {
      setPrimaryVoterRegistry(nextPrimaryRegistry);
      setPrimaryVoterTransferAudit(nextPrimaryTransferAudit);
    }
    if (scopeFlags.outreach) setOutreachState(nextOutreach);
    if (scopeFlags.userDirectory) setUserDirectory(nextUserDirectory);
    if (scopeFlags.eligibility) setEligibilityState(nextEligibility);
    if (scopeFlags.adminAccess) {
      setAdminAccessEntries(effectiveAdminEntries);
      setAdminAccessGrades(nextAdminGrades);
      setAdminTwoFactorRegistry(nextAdminTwoFactorRegistry);
    }

    const restoredUserRaw = candidate.cp_user;
    const restoredUser =
      scopeFlags.sessionUser && restoredUserRaw && typeof restoredUserRaw === "object"
        ? (() => {
            const lots = normalizeUserLots(restoredUserRaw);
            const hasAdminApproval = isAdminUserAllowed(restoredUserRaw.name, effectiveAdminEntries);
            const requestedAdmin = !!restoredUserRaw.isAdmin || (lots.length === 1 && lots[0] === "ADMIN");
            if (requestedAdmin && !hasAdminApproval) return null;
            if (!hasAdminApproval && lots.length === 0) return null;
            const isAdmin = hasAdminApproval || requestedAdmin;
            const effectiveLots = isAdmin ? ["ADMIN"] : lots;
            return {
              ...restoredUserRaw,
              isAdmin,
              accessRole: isAdmin ? ACCESS_ROLES.primary : normalizeAccessRole(restoredUserRaw.accessRole),
              userId: restoredUserRaw.userId || generateUserId(restoredUserRaw.name),
              lots: effectiveLots,
              lot: isAdmin ? "ADMIN" : effectiveLots.length === 1 ? effectiveLots[0] : effectiveLots.join(", "),
            };
          })()
        : user;
    if (scopeFlags.sessionUser) {
      store.set("cp_user", restoredUser);
      setUser(restoredUser);
      setPage("hub");
      if (candidate.cp_last_backup_export_at && !Number.isNaN(Date.parse(String(candidate.cp_last_backup_export_at)))) {
        setLastBackupExportAt(new Date(String(candidate.cp_last_backup_export_at)).toISOString());
      }
    }
    const appliedScopeLabels = BACKUP_RESTORE_SCOPE_OPTIONS
      .filter((scope) => scopeFlags[scope.key] !== false)
      .map((scope) => scope.label);

    return {
      message: `Backup restored (${restoreMode}): ${appliedScopeLabels.join(", ")}. Vote records now ${Object.keys(nextVoteLedger).length}; comments ${nextComments.length}.`,
    };
  };

  const handleRecordBackupExport = (isoTimestamp = new Date().toISOString()) => {
    const safeIso = String(isoTimestamp || "").trim();
    const parsed = Date.parse(safeIso);
    if (Number.isNaN(parsed)) return;
    setLastBackupExportAt(new Date(parsed).toISOString());
  };

  const handleUpdateBackupHealthThresholdDays = (nextDays) => {
    const parsed = Number.parseInt(String(nextDays || "").trim(), 10);
    if (
      Number.isNaN(parsed)
      || parsed < MIN_BACKUP_HEALTH_MAX_AGE_DAYS
      || parsed > MAX_BACKUP_HEALTH_MAX_AGE_DAYS
    ) {
      return {
        error: `Backup threshold must be between ${MIN_BACKUP_HEALTH_MAX_AGE_DAYS} and ${MAX_BACKUP_HEALTH_MAX_AGE_DAYS} days.`,
      };
    }
    setBackupHealthThresholdDays(parsed);
    return { message: `Backup health threshold set to ${parsed} days.` };
  };

  const handleUpdateDbApiBaseUrl = (nextUrl = "") => {
    const normalized = sanitizeDbApiBaseUrl(nextUrl, { allowEmpty: true });
    if (normalized.error) {
      return { error: normalized.error };
    }
    setDbApiBaseUrl(normalized.value);
    return {
      value: normalized.value,
      message: normalized.value
        ? "Database API URL updated."
        : "Database API URL cleared (same-origin /api will be used).",
    };
  };

  const isLoopbackHost = (host) => /^(localhost|127\.0\.0\.1)$/i.test(String(host || "").trim());

  const buildDbApiRequestUrls = (path) => {
    const safePath = String(path || "");
    const urls = [];
    const seen = new Set();
    const addBase = (baseValue) => {
      const base = String(baseValue || "").trim();
      const url = base ? `${base.replace(/\/+$/, "")}${safePath}` : safePath;
      if (seen.has(url)) return;
      seen.add(url);
      urls.push(url);
    };

    const explicitBase = String(dbApiBaseUrl || "").trim();
    addBase(explicitBase);

    const normalizedDefault = sanitizeDbApiBaseUrl(DEFAULT_DB_API_BASE_URL, { allowEmpty: true });
    const defaultBase = String(normalizedDefault?.value || "").trim();
    if (!defaultBase || defaultBase === explicitBase) return urls;

    let shouldTryDefaultFallback = !explicitBase;
    if (!shouldTryDefaultFallback && explicitBase) {
      let explicitHost = "";
      try {
        explicitHost = String(new URL(explicitBase).hostname || "");
      } catch {
        explicitHost = "";
      }
      const pageHost = typeof window !== "undefined" ? String(window.location?.hostname || "") : "";
      if (isLoopbackHost(explicitHost) && !isLoopbackHost(pageHost)) {
        shouldTryDefaultFallback = true;
      }
    }
    if (shouldTryDefaultFallback) {
      addBase(defaultBase);
    }
    return urls.length > 0 ? urls : [safePath];
  };

  const buildDbApiNetworkErrorMessage = (requestUrl, error) => {
    const baseMessage = error?.message || "Network request failed.";
    const hints = [
      "confirm the API server is running",
      "verify the saved API URL is reachable from this browser",
    ];

    if (typeof window !== "undefined") {
      const pageProtocol = String(window.location?.protocol || "");
      const pageHost = String(window.location?.hostname || "");
      let requestProtocol = "";
      let requestHost = "";
      try {
        const parsed = new URL(requestUrl, window.location.href);
        requestProtocol = String(parsed.protocol || "");
        requestHost = String(parsed.hostname || "");
      } catch {
        requestProtocol = "";
        requestHost = "";
      }

      if (pageProtocol === "https:" && requestProtocol === "http:") {
        hints.push("the page is HTTPS and cannot call an HTTP API URL (mixed content); use an HTTPS API URL or open the portal over HTTP");
      }
      if (requestHost && /^(localhost|127\.0\.0\.1)$/i.test(requestHost) && !/^(localhost|127\.0\.0\.1)$/i.test(pageHost)) {
        hints.push("localhost points to this browser machine; if your API runs elsewhere, replace localhost with that host");
      }
    }

    return `Could not reach Database API (${baseMessage}). ${hints.join("; ")}. Request URL: ${requestUrl}`;
  };

  const callDbApi = async (path, options = {}) => {
    const requestUrls = buildDbApiRequestUrls(path);
    const failedMessages = [];
    for (const requestUrl of requestUrls) {
      let response;
      try {
        response = await fetch(requestUrl, {
          headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
          },
          ...options,
        });
      } catch (error) {
        failedMessages.push(buildDbApiNetworkErrorMessage(requestUrl, error));
        continue;
      }
      const text = await response.text();
      let parsed = {};
      try {
        parsed = text ? JSON.parse(text) : {};
      } catch {
        parsed = {};
      }
      if (response.ok && parsed?.ok !== false) {
        return parsed;
      }
      if (parsed?.error) {
        failedMessages.push(parsed.error);
        continue;
      }
      if (response.status === 404) {
        failedMessages.push(
          `Database API request failed (404). Check that the saved API URL is only the API host (example: http://localhost:8787), not a command, and that the server is running. Request URL: ${requestUrl}`
        );
        continue;
      }
      failedMessages.push(`Database API request failed (${response.status}). Request URL: ${requestUrl}`);
    }
    const suffix = requestUrls.length > 1 ? ` Tried URLs: ${requestUrls.join(", ")}` : "";
    throw new Error(`${failedMessages[failedMessages.length - 1] || "Database API request failed."}${suffix}`);
  };

  const handleTestDbConnection = async () => {
    const result = await callDbApi("/api/db/health", { method: "GET" });
    return {
      message: `Connected to PostgreSQL API. Server time: ${result?.now || "unknown"}`,
    };
  };

  const handleSyncToDb = async ({
    mode = "replace",
    scopes = defaultBackupRestoreScopes(),
    trackSnapshot = true,
    includeAssets = true,
  } = {}) => {
    const backup = await buildPortalBackupPayload({ scopes, includeAssets });
    const result = await callDbApi("/api/db/sync", {
      method: "POST",
      body: JSON.stringify({
        backup,
        mode,
        scopes,
        trackSnapshot,
      }),
    });
    const syncedAt = new Date().toISOString();
    setLastDbSyncAt(syncedAt);
    return {
      syncedAt,
      message: result?.message || `PostgreSQL sync completed at ${formatIsoDateTime(syncedAt)}.`,
    };
  };

  const handleRestoreFromDb = async ({ mode = "replace", scopes = defaultBackupRestoreScopes() } = {}) => {
    const result = await callDbApi("/api/db/export", {
      method: "POST",
      headers: {
        "x-portal-admin-action": "restore",
      },
      body: JSON.stringify({}),
    });
    return handleRestoreBackup(result?.backup || {}, { mode, scopes });
  };

  const handleFetchDbSummary = async () => {
    const result = await callDbApi("/api/db/summary", { method: "GET" });
    return { summary: result?.summary || null };
  };

  const handleFetchDbRecords = async (table, limit = 200, offset = 0) => {
    const safeTable = encodeURIComponent(String(table || "state_values"));
    const result = await callDbApi(`/api/db/records/${safeTable}?limit=${Number(limit) || 200}&offset=${Number(offset) || 0}`, {
      method: "GET",
    });
    return { records: Array.isArray(result?.records) ? result.records : [] };
  };

  const handleRefreshSharedData = async ({ silent = false, forceFull = false } = {}) => {
    if (!dbApiBaseUrl) {
      return { error: "Database API URL is not configured for this device." };
    }
    if (sharedRefreshInFlightRef.current) {
      return sharedRefreshInFlightRef.current;
    }

    const refreshPromise = (async () => {
      const since = forceFull ? "" : String(sharedRefreshSinceRef.current || "").trim();
      const refreshPath = since ? `/api/db/shared/changes?since=${encodeURIComponent(since)}` : "/api/db/shared/changes";
      const scopes = buildScopedRestoreSelection(SHARED_REFRESH_SCOPE_KEYS, false);

      if (!silent) {
        setSharedDataErr("");
        setSharedDataMsg("");
        setSharedDataBusy(true);
      }

      // Snapshot local comments before a full (replace) refresh so we can rescue
      // any that never made it to the database (e.g. a save that failed while the
      // API was unavailable). Without this, the replace silently drops them.
      const priorComments = Array.isArray(commentsRef.current) ? commentsRef.current : [];

      try {
        const apiResult = await callDbApi(refreshPath, { method: "GET" });
        const sharedRefresh = apiResult?.result || {};
        const restoreMode = sharedRefresh.incremental ? "merge" : "replace";
        const restoreResult = await handleRestoreBackup(sharedRefresh.backup || {}, { mode: restoreMode, scopes });
        if (restoreResult?.error) {
          if (!silent) setSharedDataErr(restoreResult.error);
          return restoreResult;
        }

        // A full refresh replaces the comment list with the database copy. Re-add
        // any local comments the database doesn't have yet and re-queue them for
        // sync, so unsynced comments are preserved and self-heal once the API is
        // reachable again (rather than disappearing on reload).
        if (!sharedRefresh.incremental && scopes?.comments && priorComments.length > 0) {
          const incomingComments = Array.isArray(sharedRefresh.backup?.payload?.cp_comments)
            ? sharedRefresh.backup.payload.cp_comments
            : [];
          const incomingIds = new Set(incomingComments.map((c) => String(c?.id)));
          const localOnly = priorComments.filter((c) => c && c.id != null && !incomingIds.has(String(c.id)));
          if (localOnly.length > 0) {
            setComments((prev) => {
              const seen = new Set((prev || []).map((c) => String(c?.id)));
              const additions = localOnly.filter((c) => !seen.has(String(c.id)));
              return additions.length > 0 ? [...additions, ...prev] : prev;
            });
            queueSharedChangesSync(["comments"], { mode: "replace" });
          }
        }

        const nextSince = String(sharedRefresh.nextSince || sharedRefresh.refreshedAt || "").trim();
        if (nextSince) {
          sharedRefreshSinceRef.current = nextSince;
          setLastSharedRefreshAt(nextSince);
        }
        if (!silent) {
          const modeLabel = sharedRefresh.incremental ? "incremental" : "full";
          setSharedDataMsg(`Shared portal data refreshed (${modeLabel}).`);
          setTimeout(() => setSharedDataMsg(""), 5000);
        }
        return {
          message: "Shared portal data refreshed from PostgreSQL.",
          refreshedAt: nextSince || null,
          incremental: !!sharedRefresh.incremental,
        };
      } catch (error) {
        if (!silent) setSharedDataErr(error?.message || "Could not refresh shared data from PostgreSQL.");
        return { error: error?.message || "Could not refresh shared data from PostgreSQL." };
      } finally {
        if (!silent) setSharedDataBusy(false);
        sharedRefreshInFlightRef.current = null;
      }
    })();

    sharedRefreshInFlightRef.current = refreshPromise;
    return refreshPromise;
  };

  const pushSharedChangesToDb = async (scopeKeys = [], { mode = "merge", reportError = false } = {}) => {
    const explicitBase = String(dbApiBaseUrl || "").trim();
    const defaultBase = String(sanitizeDbApiBaseUrl(DEFAULT_DB_API_BASE_URL, { allowEmpty: true })?.value || "").trim();
    if (!explicitBase && !defaultBase) {
      const error = "Database API URL is not configured for shared sync.";
      if (reportError) {
        setSharedDataErr(error);
      }
      return { skipped: true, error };
    }
    const scopes = buildScopedRestoreSelection(scopeKeys, false);
    if (!hasSelectedRestoreScope(scopes)) {
      return { skipped: true };
    }
    try {
      return await handleSyncToDb({
        mode,
        scopes,
        trackSnapshot: false,
        includeAssets: false,
      });
    } catch (error) {
      const message = error?.message || "Could not sync shared data to PostgreSQL.";
      if (reportError) {
        setSharedDataErr(message);
      }
      return { error: message };
    }
  };

  const queueSharedChangesSync = (scopeKeys = [], { mode = "merge" } = {}) => {
    const keys = Array.isArray(scopeKeys) ? scopeKeys : [];
    if (keys.length === 0) return;
    keys.forEach((key) => sharedSyncScopeQueueRef.current.add(key));
    if (mode === "replace") {
      sharedSyncModeRef.current = "replace";
    }
    setSharedSyncNonce((value) => value + 1);
  };

  useEffect(() => {
    if (sharedSyncNonce === 0) return;
    const queuedScopes = Array.from(sharedSyncScopeQueueRef.current);
    if (queuedScopes.length === 0) return;
    const queuedMode = sharedSyncModeRef.current === "replace" ? "replace" : "merge";
    sharedSyncScopeQueueRef.current.clear();
    sharedSyncModeRef.current = "merge";
    void pushSharedChangesToDb(queuedScopes, { mode: queuedMode, reportError: true });
  }, [dbApiBaseUrl, sharedSyncNonce, comments, ownerActivity, userDirectory, outreachState, primaryVoterRegistry]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const runRefresh = async (forceFull = false) => {
      const result = await handleRefreshSharedData({ silent: true, forceFull });
      sharedRefreshLastAtRef.current = Date.now();
      if (cancelled) return;
      if (result?.error) {
        setSharedDataErr(result.error);
      }
    };

    // Opportunistic (focus / tab-visible) refreshes are rate-limited so rapid
    // tab switching does not fire a delta request every time; the periodic
    // interval below is unaffected. This trims redundant Render calls.
    const runOpportunisticRefresh = () => {
      if (Date.now() - sharedRefreshLastAtRef.current < SHARED_REFRESH_MIN_GAP_MS) return;
      void runRefresh(false);
    };

    // First refresh after login/session restore is a full baseline. After it
    // completes, re-stamp the current user's directory record so "last seen"
    // reflects today's login — the refresh pulls the older synced record, which
    // would otherwise mask the current sign-in — and persist that update.
    void runRefresh(true).then(() => {
      if (cancelled) return;
      trackUserAccess(user);
      queueSharedChangesSync(["userDirectory"], { mode: "merge" });
    });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void runRefresh(false);
    }, SHARED_REFRESH_INTERVAL_MS);

    const onFocus = () => {
      runOpportunisticRefresh();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        runOpportunisticRefresh();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user?.userId, dbApiBaseUrl]);

  useEffect(() => {
    if (user) return;
    sharedRefreshSinceRef.current = "";
    sharedRefreshInFlightRef.current = null;
    setLastSharedRefreshAt("");
  }, [user]);

  const handleRunDbChecklist = async () => {
    const checkedAt = new Date().toISOString();
    const buildLastSyncRow = () => ({
      key: "lastSync",
      label: "Last DB sync",
      status: lastDbSyncAt ? "pass" : "warn",
      detail: lastDbSyncAt
        ? `Last successful sync: ${formatIsoDateTime(lastDbSyncAt)}`
        : "No successful sync recorded yet. Use \"Sync current portal to PostgreSQL\" after connection passes.",
    });

    const rows = [
      { key: "api", label: "API reachable", status: "unknown", detail: "Checking API health endpoint..." },
      { key: "browser", label: "Browser/CORS access", status: "unknown", detail: "Checking browser access from this page origin..." },
      { key: "schema", label: "DB schema ready", status: "unknown", detail: "Checking schema summary endpoint..." },
      buildLastSyncRow(),
    ];

    try {
      const health = await callDbApi("/api/db/health", { method: "GET" });
      rows[0] = {
        key: "api",
        label: "API reachable",
        status: "pass",
        detail: `Health endpoint responded. Server time: ${health?.now || "unknown"}.`,
      };
      rows[1] = {
        key: "browser",
        label: "Browser/CORS access",
        status: "pass",
        detail: "Browser request succeeded from this portal origin.",
      };
    } catch (error) {
      const message = error?.message || "Could not reach API.";
      rows[0] = { key: "api", label: "API reachable", status: "fail", detail: message };
      rows[1] = { key: "browser", label: "Browser/CORS access", status: "fail", detail: message };
      rows[2] = {
        key: "schema",
        label: "DB schema ready",
        status: "warn",
        detail: "Skipped because API/CORS check failed.",
      };
      return {
        checklist: { checkedAt, rows },
        message: "Checklist completed with blockers.",
      };
    }

    try {
      const summaryResult = await callDbApi("/api/db/summary", { method: "GET" });
      const summary = summaryResult?.summary || {};
      rows[2] = {
        key: "schema",
        label: "DB schema ready",
        status: "pass",
        detail: `Summary loaded: ${summary.state_values || 0} state keys, ${summary.covenant_assets || 0} covenant assets, ${summary.backup_snapshots || 0} snapshots.`,
      };
    } catch (error) {
      rows[2] = {
        key: "schema",
        label: "DB schema ready",
        status: "fail",
        detail: error?.message || "Schema summary request failed.",
      };
    }

    rows[3] = buildLastSyncRow();
    return {
      checklist: { checkedAt, rows },
      message: "Checklist completed.",
    };
  };

  // ── PASSWORD RESET ─────────────────────────────────────────────────────────
  // Locked-out residents (forgot their per-lot voting password) submit a request
  // from the sign-in screen; it is stored server-side for an admin to review.
  const handleRequestPasswordReset = async ({ name, lots, message } = {}) => {
    const safeName = String(name || "").trim();
    const safeLots = parseLotsInput(Array.isArray(lots) ? lots.join(", ") : lots).filter((lot) => lot !== "ADMIN");
    if (!safeName) return { error: "Please enter your name." };
    if (safeLots.length === 0) return { error: "Please enter at least one lot number." };
    try {
      const result = await callDbApi("/api/db/reset-requests", {
        method: "POST",
        body: JSON.stringify({ name: safeName, lots: safeLots, message: String(message || "").trim() }),
      });
      return {
        message:
          result?.message ||
          "Password reset request submitted. An administrator will clear your voting password so you can set a new one.",
      };
    } catch (error) {
      return { error: error?.message || "Could not submit your password reset request." };
    }
  };

  // Signed-in primary voters rotate their own voting password (requires the
  // current one where a credential is already set).
  const handleChangeVotingPassword = ({ currentSecret, newSecret } = {}) => {
    if (!user || user.isAdmin) {
      return { error: "Only primary voters can change a voting password." };
    }
    const lots = normalizeUserLots(user).filter((lot) => lot !== "ADMIN");
    if (lots.length === 0) {
      return { error: "No voting lots are associated with your account." };
    }
    const nextSecret = normalizeLoginSecret(newSecret);
    if (nextSecret.length < MIN_LOGIN_SECRET_LENGTH) {
      return { error: `New password must be at least ${MIN_LOGIN_SECRET_LENGTH} characters.` };
    }
    const currentHashInput = normalizeLoginSecret(currentSecret);
    for (const lot of lots) {
      const existing = primaryVoterRegistry?.[lot];
      if (existing?.credentialHash && buildPrimaryCredentialHash(lot, currentHashInput) !== existing.credentialHash) {
        return { error: `Current password is incorrect for ${lot}.` };
      }
    }
    setPrimaryVoterRegistry((prev) => {
      const next = { ...prev };
      lots.forEach((lot) => {
        const existing = next[lot] || {
          name: user.name,
          nameKey: normalizeNameKey(user.name),
          userId: user.userId,
          assignedAt: todayLabel(),
        };
        next[lot] = { ...existing, credentialHash: buildPrimaryCredentialHash(lot, nextSecret) };
      });
      return next;
    });
    queueSharedChangesSync(["primaryVoters"], { mode: "replace" });
    return {
      message: `Voting password updated for ${lots.length} lot${lots.length === 1 ? "" : "s"}.`,
    };
  };

  // Admin: fetch pending reset requests on demand (kept out of the periodic
  // shared refresh to avoid extra bandwidth).
  const handleFetchResetRequests = async () => {
    if (!user?.isAdmin) return { error: "Admin access required.", requests: [] };
    try {
      const result = await callDbApi("/api/db/reset-requests?status=pending", {
        method: "GET",
        headers: { "x-portal-admin-action": "reset-review" },
      });
      return { requests: Array.isArray(result?.requests) ? result.requests : [] };
    } catch (error) {
      return { error: error?.message || "Could not load password reset requests.", requests: [] };
    }
  };

  const handleResolveResetRequest = async ({ id, status = "resolved" } = {}) => {
    if (!user?.isAdmin) return { error: "Admin access required." };
    try {
      const result = await callDbApi("/api/db/reset-requests/resolve", {
        method: "POST",
        headers: { "x-portal-admin-action": "reset-resolve" },
        body: JSON.stringify({ id, status, resolvedBy: user?.name || "" }),
      });
      return { message: result?.message || "Request updated." };
    } catch (error) {
      return { error: error?.message || "Could not update the reset request." };
    }
  };

  // Admin: clear a lot's stored voting password so the primary voter can set a
  // new one at next sign-in, without changing who the primary voter is.
  const handleClearLotPassword = (lot) => {
    if (!user?.isAdmin) return { error: "Admin access required." };
    const normalizedLot = normalizeLotLabel(lot);
    if (!normalizedLot) return { error: "Select a valid lot number." };
    const existing = primaryVoterRegistry?.[normalizedLot];
    if (!existing) {
      return { message: `${normalizedLot} has no primary voter on record yet; nothing to clear.` };
    }
    setPrimaryVoterRegistry((prev) => {
      const current = prev?.[normalizedLot];
      if (!current) return prev;
      return { ...prev, [normalizedLot]: { ...current, credentialHash: null } };
    });
    queueSharedChangesSync(["primaryVoters"], { mode: "replace" });
    return {
      message: `${normalizedLot} voting password cleared. ${existing.name || "The primary voter"} can set a new password at next sign-in.`,
    };
  };

  const activityRows = Object.values(ownerActivity);
  const votedLotsFromLedger = allLotLabels.filter((lot) => !!(voteLedger[lot] || store.get(`vote_${lot}`))).length;
  const commentedLotsFromActivity = allLotLabels.filter((lot) => !!ownerActivity?.[lot]?.commented).length;
  const contactedLotsFromOutreach = allLotLabels.filter((lot) => !!outreachState?.[lot]?.contacted).length;
  const nonEligibleLotsCount = allLotLabels.filter((lot) => eligibilityState?.[lot]?.eligible === false).length;
  const nonEligibleVotedLotsCount = allLotLabels.filter(
    (lot) => eligibilityState?.[lot]?.eligible === false && !!(voteLedger[lot] || store.get(`vote_${lot}`))
  ).length;
  // Count every distinct registered account holder — residents and admins who
  // also own lots (e.g. an owner who administers the portal). Keyed by identity
  // so one person is counted once regardless of role.
  const accountDirectoryMap = new Map();
  Object.values(userDirectory || {}).forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const key = normalizeNameKey(entry.name) || String(entry.userId || "").trim();
    if (!key || accountDirectoryMap.has(key)) return;
    accountDirectoryMap.set(key, entry);
  });
  if (user) {
    const currentKey = normalizeNameKey(user.name) || String(user.userId || "").trim();
    if (currentKey && !accountDirectoryMap.has(currentKey)) {
      accountDirectoryMap.set(currentKey, user);
    }
  }
  const residentDirectoryRows = Array.from(accountDirectoryMap.values());
  const hasUserEngagement = (profile) => {
    const profileLots = normalizeUserLots(profile).filter((lot) => lot !== "ADMIN" && allLotLabels.includes(lot));
    if (profileLots.some((lot) => !!(voteLedger[lot] || store.get(`vote_${lot}`) || ownerActivity?.[lot]?.commented))) {
      return true;
    }
    const profileNameKey = normalizeNameKey(profile?.name);
    if (!profileNameKey) return false;
    return comments.some((comment) => normalizeNameKey(comment?.name) === profileNameKey);
  };
  const registeredUsersCount = residentDirectoryRows.length;
  const engagedUsersCount = residentDirectoryRows.filter((profile) => hasUserEngagement(profile)).length;
  const stats = {
    loggedInLots: activityRows.length,
    commentedLots: commentedLotsFromActivity,
    votedLots: votedLotsFromLedger,
    registeredUsers: registeredUsersCount,
    engagedUsers: engagedUsersCount,
    totalVotesCast: votedLotsFromLedger,
  };
  const operationalStats = {
    contactedLots: contactedLotsFromOutreach,
    uncontactedLots: Math.max(totalLots - contactedLotsFromOutreach, 0),
    votedLots: votedLotsFromLedger,
    nonEligibleLots: nonEligibleLotsCount,
    nonEligibleVotedLots: nonEligibleVotedLotsCount,
  };

  if (!user) {
    allowedPortalRoutes.current=new Set(["hub"]);
    return (
      <LoginScreen
        onLogin={handleLogin}
        adminAccessEntries={adminAccessEntries}
        onRequestReset={handleRequestPasswordReset}
        brandingSettings={brandingSettings}
      />
    );
  }

  const adminSections = [
    ...(user.isAdmin ? [{ id:"admin-votes", label:"Voting roster" }, { id:"admin-docs", label:"CC&R upload" }] : []),
    ...(canEditBranding(user, adminAccessGrades, adminAccessEntries) ? [{ id:"admin-branding", label:"Branding" }, { id:"admin-modules", label:"Modules & AI" }, { id:"admin-database", label:"Database & Backup" }] : []),
  ];
  const activeAdminSection = adminSections.some(item => item.id === page);
  const navItems = [
    ...(canEditBranding(user,adminAccessGrades,adminAccessEntries)?[{id:"records",label:"Records Management",icon:React.createElement(Icon.database,null)}]:[]),
    { id:"hub", label:"Community Home", icon:React.createElement(Icon.dash,null) },
    { id:"home", label:brandingSettings.overviewTitle, icon:<Icon.home/> },
    { id:"architecture", label:"Architectural Review", icon:<Icon.home/> },
    { id:"documents", label:brandingSettings.documentsLabel, icon:<Icon.doc/> },
    { id:"comparison", label:brandingSettings.comparisonLabel, icon:<Icon.compare/> },
    { id:"proposed", label:"Covenant Unification", icon:<Icon.star/> },
    { id:"risks", label:"Covenant assessment & risks", icon:<Icon.home2/> },
    { id:"voting", label:"Voting & Community Feedback", icon:<Icon.vote/> },
    { id:"str", label:"Legacy STR preference survey", icon:<Icon.vote/> },
    ...(!user.isAdmin ? [{ id:"profile", label:"My profile", icon:<Icon.user/> }] : []),
    { id:"comments", label:brandingSettings.commentsLabel, icon:<Icon.chat/> },
    { id:"dashboard", label:brandingSettings.dashboardLabel, icon:<Icon.dash/> },
    ...(user.isAdmin ? [{ id:"admin-votes", label:"Administration", icon:<Icon.lock/> }] : []),
  ].filter(item=>modulePageEnabled(item.id,moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)));

  allowedPortalRoutes.current=new Set([...navItems,...adminSections].map(item=>item.id));
  const pageTitles = {
    hub:"Community Home",
    records:"Records Management",
    architecture:"Architectural Review",
    home:brandingSettings.overviewTitle,
    documents:brandingSettings.documentsLabel !== DEFAULT_BRANDING_SETTINGS.documentsLabel ? brandingSettings.documentsLabel : "CC&R Documents",
    comparison:brandingSettings.comparisonLabel !== DEFAULT_BRANDING_SETTINGS.comparisonLabel ? brandingSettings.comparisonLabel : "Side-by-side comparison",
    proposed:"Covenant Unification",
    risks:brandingSettings.risksLabel !== DEFAULT_BRANDING_SETTINGS.risksLabel ? brandingSettings.risksLabel : "Risks of inaction",
    voting:"Voting & Community Feedback",
    str:"Legacy STR preference survey",
    profile:"Resident profile",
    comments:brandingSettings.commentsLabel !== DEFAULT_BRANDING_SETTINGS.commentsLabel ? brandingSettings.commentsLabel : "Community comments",
    dashboard:brandingSettings.dashboardLabel !== DEFAULT_BRANDING_SETTINGS.dashboardLabel ? brandingSettings.dashboardLabel : "Community dashboard",
    "admin-votes":"Admin voting roster",
    "admin-database":"Database & Backup",
    "admin-branding":"Admin branding controls",
    "admin-modules":"Administrator module and AI settings",
    "admin-docs":"Admin document upload",
  };
  const isMobile = viewportWidth <= MOBILE_BREAKPOINT_PX;
  const horizontalLayout=false;
  const appStyle = {
    ...S.app,
    flexDirection: isMobile||horizontalLayout ? "column" : "row", width:"100%",maxWidth:"100%",minWidth:0,boxSizing:"border-box",
  };
  const sidebarStyle = horizontalLayout ? {...S.sidebar,width:"100%",height:"auto",position:"relative",top:"auto",minWidth:0} : isMobile
    ? {
        ...S.sidebar,
        position: "fixed",
        top: 0,
        left: 0,
        bottom: 0,
        width: 260,
        zIndex: 40,
        transform: mobileNavOpen ? "translateX(0)" : "translateX(-110%)",
        transition: "transform 180ms ease",
        boxShadow: mobileNavOpen ? "0 14px 30px rgba(0,0,0,0.28)" : "none",
      }
    : S.sidebar;
  const topbarStyle = {
    ...S.topbar,
    padding: isMobile ? "12px 14px" : S.topbar.padding,
    flexWrap: "wrap",
    rowGap: 8,
  };
  const topbarMetaStyle = {
    display: "flex",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
    width: isMobile ? "100%" : "auto", minWidth:0,maxWidth:"100%",
  };
  const contentStyle = {
    ...S.content,
    padding: isMobile ? "16px 12px 24px" : S.content.padding,
    maxWidth: isMobile ? "100%" : page==="hub"?1280:S.content.maxWidth,width:"100%",boxSizing:"border-box",minWidth:0,
  };
  const closeMobileNav = () => setMobileNavOpen(false);
  const navigateToPage = (nextPage) => {
    if (!navItems.some(item=>item.id===nextPage) && !adminSections.some(item=>item.id===nextPage)) return;
    if(nextPage!==page){try{window.history.pushState({...window.history.state,cpPage:nextPage},"",window.location.href);}catch{}}
    setPage(nextPage);
    closeMobileNav();
  };

  return (
    <div style={appStyle}>
      {isMobile && mobileNavOpen && (
        <button
          type="button"
          onClick={closeMobileNav}
          aria-label="Close menu overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.35)",
            border: "none",
            zIndex: 30,
            cursor: "pointer",
          }}
        />
      )}
      {(isMobile?mobileNavOpen:!desktopNavCollapsed)&&React.createElement(PortalLayoutNav,{layout:selectedLayout,horizontal:horizontalLayout,sidebarStyle,brandingSettings,user,navItems,page,activeAdminSection,navigateToPage,onLogout:()=>{closeMobileNav();handleLogout();}})}
      <div style={{...S.main,flex:"1 1 0%",width:isMobile||horizontalLayout?"100%":0,maxWidth:"100%",minWidth:0,boxSizing:"border-box"}}>
        <div style={topbarStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {(
              <button
                type="button"
                style={{ ...S.btn("outline"), padding: "6px 9px" }}
                onClick={() => isMobile?setMobileNavOpen(prev=>!prev):setDesktopNavCollapsed(prev=>!prev)}
                aria-expanded={isMobile?mobileNavOpen:!desktopNavCollapsed}
                aria-label={(isMobile?mobileNavOpen:!desktopNavCollapsed) ? "Close navigation menu" : "Open navigation menu"}
              >
                {(isMobile?mobileNavOpen:!desktopNavCollapsed) ? <Icon.close/> : <Icon.menu/>}
              </button>
            )}
            <PortalBreadcrumbs page={page} title={pageTitles[page]} navigateToPage={navigateToPage}/>
            
          </div>
          <div style={topbarMetaStyle}>
            
            <span style={S.badge(C.forest, C.parchmentDark)}>
              Build {PORTAL_BUILD_VERSION}
            </span>
            <span style={S.badge(uploadDrivenStatusBadge.color, uploadDrivenStatusBadge.bg)}>
              {uploadDrivenStatusBadge.label}
            </span>
            <button
              style={{ ...S.btn("outline"), padding: "7px 10px" }}
              onClick={() => handleRefreshSharedData({ silent: false, forceFull: true })}
              disabled={sharedDataBusy}
            >
              {sharedDataBusy ? "Refreshing…" : "Refresh shared data"}
            </button>
            {modulePageEnabled("voting",moduleSettings.modules) && page !== "voting" && page !== "hub" && <button style={S.btn("stone")} onClick={() => navigateToPage("voting")}>Voting & feedback →</button>}
          </div>
        </div>
        <div style={contentStyle}>
          <div role="status" style={S.alert("info")}><strong>Development preview — synthetic data only.</strong> Browser sign-in and local records are not a secure HOA system. Do not enter real owner information, passwords, ballots, or private attachments.</div>
          {sharedDataErr && (
            <div style={S.alert("danger")}>
              <strong>Shared data sync issue:</strong> {sharedDataErr}
            </div>
          )}
          {sharedDataMsg && (
            <div style={S.alert("success")}>
              {sharedDataMsg}
              {lastSharedRefreshAt ? ` Last refresh: ${formatIsoDateTime(lastSharedRefreshAt)}.` : ""}
            </div>
          )}
          <div style={S.alert(uploadDrivenStatusBadge.alertType)}>
            <strong>Portal build/status:</strong> Build {PORTAL_BUILD_VERSION} · {uploadDrivenStatusBadge.detail}
          </div>
          {activeAdminSection && (
            <div style={S.card}>
              <div style={S.cardTitle}>Administration Center</div>
              <nav aria-label="Administration sections" style={{display:"flex",flexWrap:"wrap",gap:8}}>
                {adminSections.map(section => <button key={section.id} type="button" aria-current={page===section.id ? "page" : undefined} style={{...S.btn(page===section.id ? "primary" : "outline"),minHeight:44}} onClick={()=>navigateToPage(section.id)}>{section.label}</button>)}
              </nav>
            </div>
          )}
          {page === "hub" && <ManagementHome brandingSettings={brandingSettings} navItems={navItems} adminSections={adminSections} isAdmin={user.isAdmin} navigateToPage={navigateToPage} layout={selectedLayout} totalLots={totalLots} stats={stats} sharedDataErr={sharedDataErr}/>}
          {page === "records" && canEditBranding(user,adminAccessGrades,adminAccessEntries) && <RecordsManagementPage/>}
          {page === "architecture" && <ArchitecturalReviewPage docs={covenantDocs} isAdmin={user.isAdmin} onClassify={handleClassifyDocument} navigateToPage={navigateToPage}/>}
          {page === "home" && <CommunityOverview stats={stats} totalLots={totalLots} documentCount={eligibleCovenantCount(governingDocs)} settings={moduleSettings} operationalStats={operationalStats} votes={votes} comments={comments} navigateToPage={navigateToPage} publishedReview={covenantPublishedReview} sharedDataErr={sharedDataErr} lastSharedRefreshAt={lastSharedRefreshAt}/>}
          {page === "admin-modules" && canEditBranding(user,adminAccessGrades,adminAccessEntries) && <><AdminCovenantReviewPanel/><AdminModulesPage settings={moduleSettings} onSave={handleSaveModuleSettings} onReset={handleResetModuleSettings} documentCount={eligibleCovenantCount(governingDocs)}/></>}
          
          {page === "admin-branding" && canEditBranding(user,adminAccessGrades,adminAccessEntries) && <AdminBrandingPage brandingSettings={brandingSettings} onSaveBranding={handleSaveBranding} onResetBranding={handleResetBranding}/>}
          {page === "documents" && modulePageEnabled("documents",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <><ReviewPublishedSection kind="documents" record={covenantPublishedReview}/><DocumentsPage docs={governingDocs} publishedReview={covenantPublishedReview}/></>}
          {page === "comparison" && modulePageEnabled("comparison",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <ComparisonPage docs={governingDocs} publishedReview={covenantPublishedReview}/>}
          {page === "proposed" && modulePageEnabled("proposed",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <ConsolidationWorkspace settings={moduleSettings} navigateToPage={navigateToPage} docs={governingDocs} stats={stats} operationalStats={operationalStats} totalLots={totalLots} publishedReview={covenantPublishedReview} comparisonAnalysis={buildUploadDrivenAnalysisModel(governingDocs)} sharedDataErr={sharedDataErr} lastSharedRefreshAt={lastSharedRefreshAt}/>}
          {page === "risks" && modulePageEnabled("risks",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && !modulePageEnabled("comparison",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <CovenantAssessmentWorkspace documentCount={eligibleCovenantCount(governingDocs)} navigateToPage={navigateToPage}/>}
          {page === "risks" && modulePageEnabled("risks",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && modulePageEnabled("comparison",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <><CovenantReportButton docs={governingDocs} record={covenantPublishedReview}/><ReviewPublishedSection kind="risks" record={covenantPublishedReview}/>{covenantPublishedReview?.state!=="published"&&<RisksPage docs={governingDocs}/>}</>}
          {page === "voting" && modulePageEnabled("voting",moduleSettings.modules) && <VotingWorkspace settings={moduleSettings} navigateToPage={navigateToPage}/>}
          {page === "str" && modulePageEnabled("str",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <STRPage user={user} votes={votes} voteLedger={voteLedger} onVote={handleVote} totalLots={totalLots} votesNeeded={votesNeeded}/>}
          {page === "profile" && !user.isAdmin && <ProfilePage user={user} voteLedger={voteLedger} onUpdateProfile={handleUpdateProfile} onChangeVotingPassword={handleChangeVotingPassword}/>}
          {page === "comments" && modulePageEnabled("comments",moduleSettings.modules,moduleSettings.governance,eligibleCovenantCount(governingDocs)) && <CommentsPage user={user} comments={comments} onAdd={handleAddComment} onUpdate={handleUpdateComment} onDelete={handleDeleteComment}/>}
          {page === "dashboard" && modulePageEnabled("dashboard",moduleSettings.modules) && <CommunityOverview stats={stats} totalLots={totalLots} documentCount={eligibleCovenantCount(governingDocs)} settings={moduleSettings} operationalStats={operationalStats} votes={votes} comments={comments} navigateToPage={navigateToPage} publishedReview={covenantPublishedReview} sharedDataErr={sharedDataErr} lastSharedRefreshAt={lastSharedRefreshAt} dashboard={true}/>}
          {((page === "admin-votes" && user.isAdmin) || (page === "admin-database" && canEditBranding(user, adminAccessGrades, adminAccessEntries))) && (
            <AdminVotingPage
              key={page}
              databaseOnly={page === "admin-database"}
              comments={comments}
              ownerActivity={ownerActivity}
              voteLedger={voteLedger}
              primaryVoterRegistry={primaryVoterRegistry}
              primaryVoterTransferAudit={primaryVoterTransferAudit}
              outreachState={outreachState}
              eligibilityState={eligibilityState}
              userDirectory={userDirectory}
              adminAccessEntries={adminAccessEntries}
              adminAccessGrades={adminAccessGrades}
              totalLots={totalLots}
              votesNeeded={votesNeeded}
              isMobile={isMobile}
              lastBackupExportAt={lastBackupExportAt}
              backupHealthThresholdDays={backupHealthThresholdDays}
              dbApiBaseUrl={dbApiBaseUrl}
              lastDbSyncAt={lastDbSyncAt}
              onImportCsv={handleImportCsv}
              onExportBackup={handleExportBackup}
              onRestoreBackup={handleRestoreBackup}
              onRecordBackupExport={handleRecordBackupExport}
              onUpdateBackupHealthThresholdDays={handleUpdateBackupHealthThresholdDays}
              onUpdateDbApiBaseUrl={handleUpdateDbApiBaseUrl}
              onTestDbConnection={handleTestDbConnection}
              onSyncToDb={handleSyncToDb}
              onRestoreFromDb={handleRestoreFromDb}
              onFetchDbSummary={handleFetchDbSummary}
              onFetchDbRecords={handleFetchDbRecords}
              onRunDbChecklist={handleRunDbChecklist}
              onUpdateEligibility={handleUpdateEligibility}
              onUpdateOutreach={handleUpdateOutreach}
              onUpdateTotalLots={handleUpdateTotalLots}
              onSetAdminAccessGrade={handleSetAdminAccessGrade}
              onGrantAdminAccess={handleGrantAdminAccess}
              onRevokeAdminAccess={handleRevokeAdminAccess}
              onTransferPrimaryVoter={handleTransferPrimaryVoter}
              onFetchResetRequests={handleFetchResetRequests}
              onResolveResetRequest={handleResolveResetRequest}
              onClearLotPassword={handleClearLotPassword}
            />
          )}
          {page === "admin-docs" && user.isAdmin && (
            <AdminDocumentsPage
              user={user}
              docs={covenantDocs}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
              onConsolidateDocuments={handleConsolidateDocuments}
            />
          )}
        </div>
      </div>
    </div>
  );
}
