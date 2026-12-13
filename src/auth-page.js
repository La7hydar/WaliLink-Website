import { supabase, getSafeReturnPath, errorMessage, sitePath } from "./supabase.js";
import { enhancePasswordInputs } from "./password-toggle.js";

enhancePasswordInputs();
const params = new URLSearchParams(location.search);
const returnPath = getSafeReturnPath(params.get("next"));
const message = document.querySelector("#auth-message");
const turnstileRoot = document.querySelector("#turnstile-widget");
const themeToggle = document.querySelector("#auth-theme-toggle");
const themeIcon = document.querySelector("#auth-theme-icon");
const themeLabel = document.querySelector("#auth-theme-label");
const forms = {
  login: document.querySelector("#login-form"),
  signup: document.querySelector("#signup-form"),
  reset: document.querySelector("#reset-form"),
  password: document.querySelector("#new-password-form"),
  confirmation: document.querySelector("#email-confirmation-panel"),
};
let turnstileId;
let cooldownTimer;
const resendCooldownStorageKey = "walilink-verification-resend-available-at";

function applyTheme(theme) {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
  localStorage.setItem("am-theme", isLight ? "light" : "dark");
  themeToggle.setAttribute("aria-label", isLight ? "Aktifkan mode gelap" : "Aktifkan mode terang");
  themeIcon.textContent = isLight ? "☾" : "☼";
  themeLabel.textContent = isLight ? "Mode gelap" : "Mode terang";
}

applyTheme(localStorage.getItem("am-theme") === "light" ? "light" : "dark");
themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
});

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("text-danger", isError);
  message.classList.toggle("text-success", !isError);
}

function showForm(name) {
  Object.entries(forms).forEach(([key, form]) => {
    form.hidden = key !== name;
  });
  showMessage("");
  if (turnstileId !== undefined && window.turnstile) window.turnstile.reset(turnstileId);
}

function loadTurnstile() {
  if (!window.turnstile) {
    showMessage("Verifikasi keamanan belum siap. Muat ulang halaman atau coba kembali nanti.", true);
    return;
  }
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  if (!siteKey) {
    showMessage("Konfigurasi verifikasi keamanan belum lengkap.", true);
    return;
  }
  turnstileId = window.turnstile.render(turnstileRoot, {
    sitekey: siteKey,
    theme: "auto",
    retry: "never",
    "error-callback": (code) => {
      const codeLabel = code ? ` (kode ${code})` : "";
      showMessage(`Verifikasi keamanan gagal${codeLabel}. Muat ulang atau coba browser/jaringan lain.`, true);
      return true;
    },
    "timeout-callback": () => showMessage("Verifikasi keamanan kedaluwarsa. Selesaikan tantangan lagi.", true),
    "expired-callback": () => showMessage("Verifikasi keamanan kedaluwarsa. Selesaikan tantangan lagi.", true),
  });
}

function captchaToken() {
  const token = turnstileId === undefined ? "" : window.turnstile?.getResponse(turnstileId);
  if (!token) throw new Error("Selesaikan verifikasi keamanan terlebih dahulu.");
  return token;
}

function startResendCooldown(availableAt = Date.now() + 60000) {
  const button = document.querySelector("#resend-confirmation");
  const baseLabel = "Kirim ulang email verifikasi";
  window.clearInterval(cooldownTimer);
  sessionStorage.setItem(resendCooldownStorageKey, String(availableAt));
  const update = () => {
    const seconds = Math.max(0, Math.ceil((availableAt - Date.now()) / 1000));
    button.disabled = seconds > 0;
    button.textContent = seconds > 0 ? `${baseLabel} (${seconds})` : baseLabel;
    if (seconds === 0) window.clearInterval(cooldownTimer);
  };
  update();
  cooldownTimer = window.setInterval(() => {
    update();
  }, 1000);
}

function authRedirectUrl(path = "appointment.html") {
  const callback = new URL(sitePath(path), location.origin);
  callback.searchParams.set("auth_next", returnPath);
  return callback.href;
}

forms.login.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    const token = captchaToken();
    const { error } = await supabase.auth.signInWithPassword({
      email: forms.login.elements.email.value.trim(),
      password: forms.login.elements.password.value,
      options: { captchaToken: token },
    });
    if (error) throw error;
    location.assign(returnPath);
  } catch (error) {
    showMessage(error.message === "Selesaikan verifikasi keamanan terlebih dahulu."
      ? error.message
      : errorMessage(error), true);
  } finally {
    button.disabled = false;
    if (turnstileId !== undefined) window.turnstile.reset(turnstileId);
  }
});

forms.signup.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const password = forms.signup.elements.password.value;
  if (password.length < 8) {
    showMessage("Kata sandi harus terdiri dari minimal 8 karakter.", true);
    return;
  }
  if (password !== forms.signup.elements.passwordConfirm.value) {
    showMessage("Konfirmasi kata sandi tidak sama.", true);
    return;
  }
  button.disabled = true;
  try {
    const token = captchaToken();
    const { error } = await supabase.auth.signUp({
      email: forms.signup.elements.email.value.trim().toLowerCase(),
      password,
      options: {
        captchaToken: token,
        emailRedirectTo: authRedirectUrl(),
        data: { full_name: forms.signup.elements.fullName.value.trim() },
      },
    });
    if (error) throw error;
    document.querySelector("#confirmation-email").textContent =
      `Email akun: ${forms.signup.elements.email.value.trim().toLowerCase()}`;
    showForm("confirmation");
    showMessage("Cek email kamu. Buka tautan verifikasi yang kami kirim sebelum masuk atau mengajukan pendaftaran.");
    startResendCooldown();
  } catch (error) {
    showMessage(error.message === "Selesaikan verifikasi keamanan terlebih dahulu."
      ? error.message
      : errorMessage(error), true);
  } finally {
    button.disabled = false;
    if (turnstileId !== undefined) window.turnstile.reset(turnstileId);
  }
});

document.querySelector("#resend-confirmation").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const email = forms.signup.elements.email.value.trim().toLowerCase();
  if (!email) {
    showMessage("Masukkan email akun yang perlu diverifikasi.", true);
    return;
  }
  button.disabled = true;
  try {
    const token = captchaToken();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        captchaToken: token,
        emailRedirectTo: authRedirectUrl(),
      },
    });
    if (error) throw error;
    showMessage("Email verifikasi sudah dikirim ulang. Periksa kotak masuk dan folder spam.");
    startResendCooldown();
  } catch (error) {
    button.disabled = false;
    showMessage(error.message === "Selesaikan verifikasi keamanan terlebih dahulu."
      ? error.message
      : errorMessage(error), true);
  } finally {
    if (turnstileId !== undefined) window.turnstile.reset(turnstileId);
  }
});

forms.reset.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    const token = captchaToken();
    const { error } = await supabase.auth.resetPasswordForEmail(
      forms.reset.elements.email.value.trim().toLowerCase(),
      {
        redirectTo: authRedirectUrl("/appointment.html?flow=recovery"),
        captchaToken: token,
      },
    );
    if (error) throw error;
    showMessage("Jika email terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim.");
  } catch (error) {
    showMessage(error.message === "Selesaikan verifikasi keamanan terlebih dahulu."
      ? error.message
      : errorMessage(error), true);
  } finally {
    button.disabled = false;
    if (turnstileId !== undefined) window.turnstile.reset(turnstileId);
  }
});

forms.password.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = forms.password.elements.password.value;
  if (password.length < 8) {
    showMessage("Kata sandi harus terdiri dari minimal 8 karakter.", true);
    return;
  }
  if (password !== forms.password.elements.passwordConfirm.value) {
    showMessage("Konfirmasi kata sandi tidak sama.", true);
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    showMessage("Kata sandi berhasil diperbarui. Kamu akan diarahkan kembali.");
    window.setTimeout(() => location.assign(returnPath), 1200);
  } catch (error) {
    showMessage(errorMessage(error), true);
  } finally {
    button.disabled = false;
  }
});

document.querySelectorAll("[data-auth-view]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showForm(link.dataset.authView);
  });
});

document.querySelector("#google-login").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authRedirectUrl() },
    });
    if (error) throw error;
  } catch (error) {
    button.disabled = false;
    showMessage(errorMessage(error), true);
  }
});

supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    showMessage("Sesi belum dapat diperiksa. Coba muat ulang halaman.", true);
    return;
  }
  const isRecovery = params.get("flow") === "recovery";
  if (isRecovery) {
    showForm("password");
  } else if (data.session?.user?.email_confirmed_at) {
    location.replace(returnPath);
  } else if (data.session?.user && !data.session.user.email_confirmed_at) {
    forms.signup.elements.email.value = data.session.user.email || "";
    document.querySelector("#confirmation-email").textContent =
      `Email akun: ${data.session.user.email || ""}`;
    showForm("confirmation");
    showMessage("Cek email kamu untuk menyelesaikan verifikasi.");
    const availableAt = Number(sessionStorage.getItem(resendCooldownStorageKey));
    if (availableAt > Date.now()) startResendCooldown(availableAt);
  }
});
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") showForm("password");
  if (event === "SIGNED_IN" && session?.user?.email_confirmed_at && params.get("flow") !== "recovery") {
    location.assign(returnPath);
  }
});

const turnstileReady = window.setInterval(() => {
  if (!window.turnstile) return;
  window.clearInterval(turnstileReady);
  loadTurnstile();
}, 100);
window.setTimeout(() => {
  if (turnstileId === undefined) {
    window.clearInterval(turnstileReady);
    showMessage("Verifikasi keamanan belum siap. Muat ulang halaman atau coba kembali nanti.", true);
  }
}, 10000);
