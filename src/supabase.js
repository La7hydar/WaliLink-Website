import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !publishableKey) {
  throw new Error("Konfigurasi Supabase website belum lengkap.");
}

let projectRef;
try {
  const parsedUrl = new URL(supabaseUrl);
  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname.endsWith(".supabase.co")) {
    throw new Error("Invalid Supabase URL.");
  }
  projectRef = parsedUrl.hostname.split(".")[0];
} catch {
  throw new Error("URL Supabase website harus berupa URL HTTPS project yang valid.");
}

const stagingProjectRef = "nffiajlhubdcrsciqlxp";
const supportedProjectRefs = new Set([stagingProjectRef, "rmwfyfabalbxebutvkwh"]);
if (!supportedProjectRefs.has(projectRef)) {
  throw new Error("Website menunjuk project Supabase WaliLink yang tidak dikenal.");
}

export const isStagingProject = projectRef === stagingProjectRef;
export const onlineAdmissionsEnabled =
  isStagingProject || import.meta.env.VITE_ONLINE_ADMISSIONS_ENABLED === "true";

export const supabase = createClient(supabaseUrl, publishableKey, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    persistSession: true,
  },
});

const siteBaseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);

export function sitePath(value = "") {
  const url = new URL(String(value).replace(/^\/+/, ""), siteBaseUrl);
  if (url.origin !== siteBaseUrl.origin || !url.pathname.startsWith(siteBaseUrl.pathname)) {
    return siteBaseUrl.pathname;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function getSupabaseFunctionName(name) {
  return isStagingProject ? "walilink-demo-api" : name;
}

export function getSafeReturnPath(value, fallback = sitePath("appointment.html")) {
  if (!value || typeof value !== "string" || value.startsWith("//")) return fallback;
  try {
    const relativeValue = value.startsWith(siteBaseUrl.pathname)
      ? value.slice(siteBaseUrl.pathname.length)
      : value.replace(/^\/+/, "");
    const url = new URL(relativeValue, siteBaseUrl);
    if (url.origin !== siteBaseUrl.origin || !url.pathname.startsWith(siteBaseUrl.pathname)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function loginUrl(returnPath) {
  return `${sitePath("auth.html")}?next=${encodeURIComponent(getSafeReturnPath(returnPath))}`;
}

export function errorMessage(error) {
  const message = String(error?.message || "").toLowerCase();
  if (message.includes("captcha")) return "Verifikasi keamanan gagal. Silakan coba lagi.";
  if (message.includes("already registered") || message.includes("already exists")) {
    return "Email ini sudah terdaftar. Silakan masuk atau gunakan fitur lupa kata sandi.";
  }
  if (message.includes("invalid login credentials")) return "Email atau kata sandi tidak cocok.";
  if (message.includes("email not confirmed")) return "Konfirmasi email terlebih dahulu dari tautan yang kami kirim.";
  if (message.includes("rate limit") || message.includes("too many requests")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  return "Permintaan belum dapat diproses. Periksa data Anda atau coba kembali nanti.";
}
