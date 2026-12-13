import { getSafeReturnPath, loginUrl, sitePath, supabase } from "./supabase.js";

const navbar = document.querySelector("#navbarCollapse");
if (navbar) {
  const enrollmentCta = navbar.querySelector(":scope > a.btn-primary");
  enrollmentCta?.remove();

  const registrationLink = navbar.querySelector('.navbar-nav a[data-i18n="nav.register"]');
  const authControls = navbar.querySelector(".auth-shell-controls") || document.createElement("div");
  authControls.className = "auth-shell-controls d-flex flex-wrap align-items-center gap-2";
  authControls.setAttribute("aria-live", "polite");
  if (!navbar.contains(authControls)) navbar.append(authControls);
  let currentSession = null;

  const render = async (session) => {
    currentSession = session;
    authControls.replaceChildren();
    if (!session?.user) {
      const link = document.createElement("a");
      link.className = "btn btn-outline-primary btn-sm auth-login-button";
      link.href = loginUrl(`${location.pathname}${location.search}${location.hash}`);
      link.dataset.i18n = "nav.login";
      const labels = { en: "Log in", id: "Masuk", ar: "تسجيل الدخول" };
      link.textContent = labels[document.documentElement.lang] || labels.en;
      authControls.append(link);
      return;
    }

    const user = session.user;
    const startEnrollment = document.createElement("a");
    startEnrollment.className = "btn btn-primary btn-sm";
    startEnrollment.href = sitePath("pendaftaran-resmi.html");
    startEnrollment.textContent = "Pendaftaran Resmi";
    authControls.append(startEnrollment);

    const identity = document.createElement("span");
    identity.className = "small text-break auth-shell-identity";
    identity.textContent = user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Wali";
    authControls.append(identity);

    const logout = document.createElement("button");
    logout.className = "btn btn-outline-secondary btn-sm";
    logout.type = "button";
    logout.textContent = "Keluar";
    logout.addEventListener("click", async () => {
      logout.disabled = true;
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) {
        logout.disabled = false;
        window.alert("Tidak dapat keluar saat ini. Silakan coba kembali.");
      } else {
        location.assign(sitePath());
      }
    });
    authControls.append(logout);
  };

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      authControls.textContent = "Status akun belum dapat diperiksa.";
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get("flow") === "recovery" && data.session) {
      location.replace(`${sitePath("auth.html")}?flow=recovery`);
      return;
    }
    const authReturn = params.get("auth_next");
    if (data.session?.user && authReturn) {
      const returnPath = getSafeReturnPath(authReturn);
      history.replaceState(null, "", location.pathname);
      location.replace(returnPath);
      return;
    }
    void render(data.session);
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => void render(session), 0);
  });

  registrationLink?.addEventListener("click", (event) => {
    event.preventDefault();
    if (currentSession?.user?.email_confirmed_at) {
      location.assign(sitePath("pendaftaran-resmi.html"));
      return;
    }
    location.assign(loginUrl("pendaftaran-resmi.html"));
  });
}
