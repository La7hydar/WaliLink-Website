import {
  errorMessage,
  getSupabaseFunctionName,
  loginUrl,
  onlineAdmissionsEnabled,
  sitePath,
  supabase,
} from "./supabase.js";
import { enhancePasswordInputs } from "./password-toggle.js";

enhancePasswordInputs();
const statusElement = document.querySelector("#portal-status");
const loginSection = document.querySelector("#portal-login");
const dashboard = document.querySelector("#portal-dashboard");
const identity = document.querySelector("#portal-identity");
const applicationList = document.querySelector("#application-list");
const newApplicationButton = document.querySelector("#new-application");
const editor = document.querySelector("#application-editor");
const form = document.querySelector("#admission-form");
const documentList = document.querySelector("#document-list");
const approvedAccount = document.querySelector("#approved-account");
const appUrl = import.meta.env.VITE_WALILINK_APP_URL
  || (["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:5173" : "");
const openAppLink = document.querySelector("#open-app");
if (appUrl) openAppLink.href = appUrl;
else openAppLink.hidden = true;

const fields = [
  "guardian_name", "guardian_phone", "guardian_relationship", "guardian_address",
  "student_full_name", "student_birth_date", "student_birth_place", "student_gender", "previous_school",
];
const documentKinds = [
  ["family_card", "Kartu Keluarga"],
  ["birth_certificate", "Akta kelahiran"],
  ["guardian_identity", "KTP wali"],
];
const labels = {
  draft: "Draf — dapat dilanjutkan",
  submitted: "Terkirim — menunggu pemeriksaan",
  under_review: "Sedang ditinjau",
  needs_information: "Perlu informasi tambahan — hubungi pondok",
  approved: "Diterima",
  rejected: "Belum dapat diterima — hubungi pondok",
  withdrawn: "Dibatalkan",
};

let activeApplication = null;
let applications = [];
let saveTimer = 0;

function showStatus(message, kind = "info") {
  statusElement.textContent = message;
  statusElement.className = `alert alert-${kind}`;
}

async function callApi(action, body = {}) {
  const { data, error } = await supabase.functions.invoke(
    getSupabaseFunctionName("online-admissions"),
    { body: { action, ...body } },
  );
  if (error) {
    let message = errorMessage(error);
    if (error.context instanceof Response) {
      try {
        const detail = await error.context.clone().json();
        if (typeof detail.error === "string") message = detail.error;
      } catch {
        // Keep the safe generic error when the response is not JSON.
      }
    }
    throw new Error(message);
  }
  if (!data || typeof data !== "object") throw new Error("Respons server tidak valid.");
  if (typeof data.error === "string") throw new Error(data.error);
  return data;
}

function valuesFromForm() {
  const values = {};
  for (const name of fields) values[name] = form.elements.namedItem(name).value;
  return values;
}

function setFormValues(application) {
  for (const name of fields) form.elements.namedItem(name).value = application[name] ?? "";
}

async function loadApplications() {
  const result = await callApi("admission_list_mine");
  if (!Array.isArray(result.applications)) throw new Error("Daftar pendaftaran tidak dapat dibaca.");
  applications = result.applications;
  renderApplications();
}

function renderApplications() {
  applicationList.replaceChildren();
  newApplicationButton.textContent = applications.length > 0
    ? "Ajukan pendaftaran anak lain"
    : "Ajukan pendaftaran anak";
  for (const application of applications) {
    const card = document.createElement("article");
    card.className = "application-card bg-light shadow-sm p-4";
    const heading = document.createElement("h3");
    heading.className = "h5";
    heading.textContent = application.student_full_name || "Calon santri (nama belum diisi)";
    const badge = document.createElement("p");
    badge.className = "mb-2 fw-semibold";
    badge.textContent = labels[application.status] || "Status tidak diketahui";
    const date = document.createElement("p");
    date.className = "small text-muted";
    date.textContent = `Dibuat ${new Date(application.created_at).toLocaleString("id-ID")}`;
    card.append(heading, badge, date);
    const details = document.createElement("details");
    details.className = "mt-3";
    const summary = document.createElement("summary");
    summary.className = "small fw-semibold";
    summary.textContent = "Lihat data dan dokumen";
    const detailList = document.createElement("dl");
    detailList.className = "row small mt-2";
    const detailFields = [
      ["Nama wali", "guardian_name"],
      ["Telepon wali", "guardian_phone"],
      ["Hubungan", "guardian_relationship"],
      ["Alamat", "guardian_address"],
      ["Nama calon santri", "student_full_name"],
      ["Tanggal lahir", "student_birth_date"],
      ["Tempat lahir", "student_birth_place"],
      ["Jenis kelamin", "student_gender"],
      ["Sekolah asal", "previous_school"],
    ];
    for (const [label, field] of detailFields) {
      const term = document.createElement("dt");
      term.className = "col-sm-4";
      term.textContent = label;
      const value = document.createElement("dd");
      value.className = "col-sm-8";
      value.textContent = application[field] || "Belum diisi";
      detailList.append(term, value);
    }
    details.append(summary, detailList);
    const docs = Array.isArray(application.admission_application_documents) ? application.admission_application_documents : [];
    for (const doc of docs) {
      const openDocument = document.createElement("button");
      openDocument.type = "button";
      openDocument.className = "btn btn-sm btn-outline-secondary me-2 mb-2";
      openDocument.textContent = `Buka ${documentKinds.find(([kind]) => kind === doc.document_type)?.[1] || "dokumen"}: ${doc.original_name}`;
      openDocument.addEventListener("click", () => {
        void callApi("admission_document_url", { applicationId: application.id, documentId: doc.id })
          .then((result) => {
            if (typeof result.url !== "string") throw new Error("Tautan dokumen privat tidak tersedia.");
            window.open(result.url, "_blank", "noopener,noreferrer");
          })
          .catch((error) => showStatus(error.message, "danger"));
      });
      details.append(openDocument);
    }
    card.append(details);
    if (application.review_note) {
      const note = document.createElement("p");
      note.className = "small";
      note.textContent = `Catatan pondok: ${application.review_note}`;
      card.append(note);
    }
    if (application.status === "draft") {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn btn-outline-primary btn-sm";
      edit.textContent = "Lanjutkan / edit draf";
      edit.addEventListener("click", () => openEditor(application));
      card.append(edit);
    } else if (application.status === "approved") {
      approvedAccount.hidden = false;
    } else {
      const contact = document.createElement("a");
      contact.href = "contact.html";
      contact.className = "btn btn-outline-secondary btn-sm";
      contact.textContent = "Hubungi pondok untuk perubahan";
      card.append(contact);
    }
    applicationList.append(card);
  }
  if (applications.length === 0) {
    const empty = document.createElement("p");
    empty.className = "text-muted";
    empty.textContent = "Belum ada pendaftaran pada akun ini. Gunakan tombol “Ajukan pendaftaran anak” untuk memulai.";
    applicationList.append(empty);
  }
  if (applications.some((application) => application.status === "approved")) approvedAccount.hidden = false;
}

async function openEditor(application) {
  activeApplication = application;
  setFormValues(application);
  document.querySelector("#editor-title").textContent = application.student_full_name
    ? `Draf: ${application.student_full_name}`
    : "Draf pendaftaran";
  editor.hidden = false;
  approvedAccount.hidden = true;
  await renderDocuments(application);
  editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function renderDocuments(application) {
  documentList.replaceChildren();
  const docs = Array.isArray(application.admission_application_documents) ? application.admission_application_documents : [];
  for (const [kind, title] of documentKinds) {
    const row = document.createElement("div");
    row.className = "document-row d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2";
    const details = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;
    const existing = docs.find((doc) => doc.document_type === kind);
    const fileLabel = document.createElement("div");
    fileLabel.className = "small text-muted";
    fileLabel.textContent = existing ? `${existing.original_name} · ${Math.ceil(existing.file_size_bytes / 1024)} KB` : "Belum diunggah";
    details.append(heading, fileLabel);
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
    input.className = "form-control form-control-sm";
    input.setAttribute("aria-label", `Unggah ${title}`);
    input.disabled = application.status !== "draft" || Boolean(existing);
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) void uploadDocument(application, kind, file).catch((error) => showStatus(error.message, "danger"));
    });
    row.append(details);
    if (existing && application.status === "draft") {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn btn-outline-danger btn-sm";
      remove.textContent = "Hapus dokumen";
      remove.addEventListener("click", async () => {
        if (!window.confirm(`Hapus ${title} yang sudah diunggah? Anda dapat mengunggah pengganti setelahnya.`)) return;
        try {
          await callApi("admission_delete_document", {
            applicationId: application.id,
            documentId: existing.id,
          });
          await loadApplications();
          activeApplication = applications.find((item) => item.id === application.id);
          if (activeApplication) await renderDocuments(activeApplication);
          showStatus("Dokumen dihapus. Anda dapat mengunggah pengganti.", "success");
        } catch (error) {
          showStatus(error.message, "danger");
        }
      });
      row.append(remove);
    } else {
      row.append(input);
    }
    documentList.append(row);
  }
}

async function saveDraft(showMessage = true) {
  if (!activeApplication) return;
  await callApi("admission_save_draft", {
    applicationId: activeApplication.id,
    fields: valuesFromForm(),
  });
  activeApplication = { ...activeApplication, ...valuesFromForm() };
  if (showMessage) showStatus("Draf berhasil disimpan. Anda dapat melanjutkan nanti.", "success");
  return activeApplication;
}

async function uploadDocument(application, documentType, file) {
  if (file.size > 10 * 1024 * 1024) throw new Error("Ukuran file maksimal 10 MB.");
  if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
    throw new Error("Gunakan dokumen PDF, JPG, atau PNG.");
  }
  if (activeApplication?.id === application.id) await saveDraft(false);
  showStatus(`Mengunggah dokumen: ${file.name}...`);
  const signed = await callApi("admission_prepare_upload", {
    applicationId: application.id,
    documentType,
    fileName: file.name,
    contentType: file.type,
    fileSize: file.size,
  });
  const { error } = await supabase.storage.from("walilink-admission-private")
    .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Dokumen gagal diunggah. Silakan coba kembali.");
  await loadApplications();
  activeApplication = applications.find((item) => item.id === application.id);
  if (activeApplication) await renderDocuments(activeApplication);
  showStatus("Dokumen tersimpan secara privat.", "success");
}

document.querySelector("#magic-link-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const email = document.querySelector("#portal-email").value.trim();
    const redirectTo = new URL(sitePath("appointment.html"), location.origin);
    redirectTo.searchParams.set("auth_next", sitePath("pendaftaran-resmi.html"));
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo.href },
    });
    if (error) throw error;
    showStatus("Tautan masuk telah dikirim. Buka email tersebut pada perangkat/browser ini.", "success");
  } catch (error) {
    showStatus(errorMessage(error), "danger");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#new-application").addEventListener("click", async () => {
  newApplicationButton.disabled = true;
  try {
    const result = await callApi("admission_create_draft");
    if (!result.application?.id) throw new Error("Draf tidak berhasil dibuat.");
    await loadApplications();
    const created = applications.find((item) => item.id === result.application.id);
    if (created) await openEditor(created);
  } catch (error) {
    showStatus(error.message, "danger");
  } finally {
    newApplicationButton.disabled = false;
  }
});

document.querySelector("#save-draft").addEventListener("click", () => {
  void saveDraft().catch((error) => showStatus(error.message, "danger"));
});
document.querySelector("#close-editor").addEventListener("click", async () => {
  window.clearTimeout(saveTimer);
  if (activeApplication) {
    try { await saveDraft(false); } catch (error) { showStatus(error.message, "danger"); return; }
  }
  activeApplication = null;
  editor.hidden = true;
  await loadApplications();
});
form.addEventListener("input", () => {
  if (!activeApplication) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void saveDraft(false).catch((error) => showStatus(error.message, "danger"));
  }, 900);
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeApplication || !form.reportValidity()) return;
  const submit = document.querySelector("#submit-application");
  submit.disabled = true;
  try {
    await saveDraft(false);
    await callApi("admission_submit", { applicationId: activeApplication.id, consent: document.querySelector("#admission-consent").checked });
    showStatus("Pendaftaran berhasil dikirim dan dikunci untuk pemeriksaan pondok.", "success");
    activeApplication = null;
    editor.hidden = true;
    await loadApplications();
  } catch (error) {
    showStatus(error.message, "danger");
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.querySelector("#new-password").value;
  if (password.length < 8) return;
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    showStatus(errorMessage(error), "danger");
    return;
  }
  showStatus("Kata sandi berhasil dibuat. Gunakan email ini untuk masuk ke aplikasi WaliLink.", "success");
  if (appUrl) location.assign(`${appUrl}/`);
});

async function initialize() {
  if (!onlineAdmissionsEnabled) {
    loginSection.hidden = true;
    showStatus("Pendaftaran resmi online belum diaktifkan untuk database ini. Hubungi pondok untuk informasi pendaftaran.", "warning");
    return;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    showStatus("Sesi portal tidak dapat diperiksa. Muat ulang halaman atau minta tautan masuk baru.", "danger");
    return;
  }
  if (!data.session?.user) {
    loginSection.hidden = false;
    return;
  }
  loginSection.hidden = true;
  dashboard.hidden = false;
  identity.textContent = data.session.user.email || "";
  try {
    await loadApplications();
  } catch (loadError) {
    showStatus(loadError.message || "Data pendaftaran gagal dimuat.", "danger");
  }
}

void initialize();
