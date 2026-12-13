import { getSafeReturnPath, getSupabaseFunctionName, loginUrl, supabase } from "./supabase.js";
import { enhancePasswordInputs } from "./password-toggle.js";

enhancePasswordInputs();
const form = document.querySelector("#registration-form");
const status = document.querySelector("#registration-status");
const submitButton = form?.querySelector('button[type="submit"]');

const copyByLanguage = {
  id: {
    intro: "Masuk atau buat akun WaliLink dan verifikasi email terlebih dahulu. Formulir ini khusus untuk wali yang anaknya sudah resmi terdaftar dan tercatat di pondok.",
    consent: "Saya setuju mengirim data ini agar operator dapat mencocokkannya dengan catatan resmi pondok. *",
    stepsTitle: "Langkah mengajukan akses akun wali",
    steps: [
      ["1. Masuk dan isi data", "Gunakan email yang sama dengan akun WaliLink Anda. Jangan masukkan kata sandi di formulir ini."],
      ["2. Kirim data akses akun", "Data masuk ke antrean operator setelah berhasil dikirim."],
      ["3. Tunggu persetujuan", "Operator mencocokkan email wali, nama anak, dan tanggal lahir. Akses data anak dibuka setelah disetujui."],
    ],
    privacyNote: "Pengajuan akses akun bukan pendaftaran resmi santri. Operator perlu mencocokkan data dengan catatan pondok sebelum menyetujui akses.",
    submit: "Ajukan Akses Akun",
    sessionError: "Status akun belum dapat diperiksa. Coba muat ulang halaman.",
    emailMismatch: "Gunakan alamat email yang sama dengan akun yang sedang masuk.",
    sending: "Mengirim pengajuan akses akun ke operator...",
    pending: "Pengajuan akses akun berhasil dikirim dan sedang menunggu persetujuan operator.",
    approved: "Akses akun Anda sudah disetujui. Silakan masuk ke aplikasi WaliLink.",
    rejected: "Pengajuan akses akun Anda sudah ditinjau. Hubungi operator pondok untuk tindak lanjut.",
    error: "Pengajuan akses akun belum dapat dikirim. Periksa data Anda atau coba lagi nanti.",
  },
  en: {
    intro: "Sign in to or create a WaliLink account and verify your email first. This form is for guardians whose child is already officially enrolled and recorded by the pondok.",
    consent: "I agree to send these details so the operator can match them with official pondok records. *",
    stepsTitle: "WaliLink account access request steps",
    steps: [
      ["1. Sign in and enter details", "Use the same email as your WaliLink account. Do not enter your password in this form."],
      ["2. Submit account access details", "Your details enter the operator queue after they are successfully sent."],
      ["3. Wait for approval", "The operator matches the guardian email, child's name, and date of birth. Access to child data begins after approval."],
    ],
    privacyNote: "This request does not officially enroll a student. The operator must match the details with pondok records before approving access.",
    submit: "Request Account Access",
    sessionError: "Your account status could not be checked. Please reload the page.",
    emailMismatch: "Use the same email address as the account currently signed in.",
    sending: "Sending your account access request to the operator...",
    pending: "Your account access request was sent and is waiting for operator approval.",
    approved: "Your account access has been approved. You can now sign in to the WaliLink app.",
    rejected: "Your account access request has been reviewed. Contact the pondok operator for next steps.",
    error: "Your account access request could not be sent. Check the details or try again later.",
  },
  ar: {
    intro: "سجل الدخول إلى حساب WaliLink أو أنشئ حسابًا وأكد بريدك أولاً. ثم أدخل بيانات ولي الأمر والطفل لإرسال الطلب إلى المشرف.",
    consent: "أوافق على إرسال هذه البيانات ليطابقها المشرف مع السجلات الرسمية للمعهد. *",
    stepsTitle: "خطوات طلب حساب ولي الأمر",
    steps: [
      ["1. سجل الدخول وأدخل البيانات", "استخدم البريد نفسه لحساب WaliLink. لا تدخل كلمة المرور في هذا النموذج."],
      ["2. أرسل الطلب", "ينتقل طلبك إلى قائمة المشرف بعد إرساله بنجاح."],
      ["3. انتظر الموافقة", "يطابق المشرف البريد واسم الطفل وتاريخ ميلاده. يبدأ الوصول إلى بيانات الطفل بعد الموافقة."],
    ],
    privacyNote: "هذا الطلب لا يسجل الطالب رسميًا. يجب على المشرف مطابقة البيانات مع سجلات المعهد قبل الموافقة.",
    submit: "إرسال طلب التسجيل",
    sessionError: "تعذر التحقق من حالة الحساب. أعد تحميل الصفحة.",
    emailMismatch: "استخدم البريد نفسه للحساب المسجل دخوله الآن.",
    sending: "جارٍ إرسال الطلب إلى المشرف...",
    pending: "تم إرسال الطلب وهو بانتظار موافقة المشرف.",
    approved: "تمت الموافقة على طلبك. يمكنك الآن تسجيل الدخول إلى تطبيق WaliLink.",
    rejected: "تمت مراجعة طلبك. تواصل مع مشرف المعهد لمعرفة الخطوات التالية.",
    error: "تعذر إرسال الطلب. تحقق من البيانات أو حاول مرة أخرى لاحقًا.",
  },
};

function currentCopy() {
  return copyByLanguage[document.documentElement.lang] || copyByLanguage.id;
}

function updateRegistrationCopy() {
  const copy = currentCopy();
  const text = {
    "registration-form-intro": copy.intro,
    "registration-steps-title": copy.stepsTitle,
    "registration-step1-title": copy.steps[0][0],
    "registration-step1-text": copy.steps[0][1],
    "registration-step2-title": copy.steps[1][0],
    "registration-step2-text": copy.steps[1][1],
    "registration-step3-title": copy.steps[2][0],
    "registration-step3-text": copy.steps[2][1],
    "registration-privacy-note": copy.privacyNote,
  };
  Object.entries(text).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  });
  const consent = form?.querySelector('label[for="registration-consent"]');
  if (consent) consent.textContent = copy.consent;
  if (submitButton) submitButton.textContent = copy.submit;
}

if (form && status && submitButton) {
  updateRegistrationCopy();
  window.addEventListener("site-language-change", updateRegistrationCopy);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const copy = currentCopy();
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.error("Unable to check the guardian session before submission.", error);
      status.textContent = copy.sessionError;
      status.classList.add("text-danger");
      return;
    }

    const user = data.session?.user;
    if (!user || !user.email_confirmed_at) {
      const returnPath = getSafeReturnPath(
        `${location.pathname}${location.search}${location.hash}`,
        "/appointment.html",
      );
      location.assign(loginUrl(returnPath));
      return;
    }

    const values = new FormData(form);
    const guardianName = String(values.get("guardianName") || "").trim();
    const email = String(values.get("email") || "").trim().toLowerCase();
    const studentName = String(values.get("studentName") || "").trim();
    const studentBirthDate = String(values.get("studentBirthDate") || "");
    const message = String(values.get("message") || "").trim();
    const userEmail = user.email?.trim().toLowerCase();

    if (email !== userEmail) {
      status.textContent = copy.emailMismatch;
      status.classList.add("text-danger");
      return;
    }

    submitButton.disabled = true;
    status.textContent = copy.sending;
    status.classList.remove("text-danger");

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          guardian_name: guardianName,
          student_full_name: studentName,
          student_birth_date: studentBirthDate,
          message,
          account_request_consent: values.get("consent") === "on",
          lang: document.documentElement.lang,
        },
      });
      if (updateError) throw updateError;

      const { data: request, error: requestError } = await supabase.functions.invoke(
        getSupabaseFunctionName("guardian-account-requests"),
        { body: { action: "submit" } },
      );
      if (requestError) throw requestError;

      if (request?.status === "pending") {
        status.textContent = copy.pending;
      } else if (request?.status === "approved") {
        status.textContent = copy.approved;
      } else if (request?.status === "rejected") {
        status.textContent = copy.rejected;
      } else {
        throw new Error("Status pengajuan akses akun tidak dikenali.");
      }
    } catch (submissionError) {
      console.error("Unable to submit the guardian account request.", submissionError);
      status.textContent = currentCopy().error;
      status.classList.add("text-danger");
    } finally {
      submitButton.disabled = false;
    }
  });
}
