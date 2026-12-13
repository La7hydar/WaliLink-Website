(function () {
    "use strict";

    var form = document.getElementById("registration-form");
    if (!form) return;

    var status = document.getElementById("registration-status");
    var submitButton = document.getElementById("registration-submit");
    var successDialog = document.getElementById("registration-success-dialog");
    var successEmail = document.getElementById("registration-success-email");
    var successTitle = document.getElementById("registration-success-title");
    var successDescription = document.getElementById("registration-success-description");
    var closeDialogButton = document.getElementById("registration-success-close");
    var passwordFields = document.getElementById("guardian-password-fields");
    var passwordConfirmFields = document.getElementById("guardian-password-confirm-fields");
    var passwordInput = document.getElementById("guardian-password");
    var passwordConfirmInput = document.getElementById("guardian-password-confirm");
    var isStaging = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    var supabaseUrl = isStaging
        ? "https://nffiajlhubdcrsciqlxp.supabase.co"
        : "https://rmwfyfabalbxebutvkwh.supabase.co";
    var publishableKey = isStaging
        ? "sb_publishable_H60vpTXkgNrgAiVsBtCJIg_pD3ZMGjh"
        : "sb_publishable_kh1KQ37VGfzr7AT5iooxiA_6YimDarf";
    var legacyEndpoint = "https://rmwfyfabalbxebutvkwh.supabase.co/functions/v1/guardian-registration-requests";
    var client = null;
    var processedUserId = "";
    var submissionInProgress = false;

    if (
        !status
        || !submitButton
        || !successDialog
        || !successEmail
        || !successTitle
        || !successDescription
        || !closeDialogButton
    ) {
        console.error("The guardian registration form is missing a required status or confirmation element.");
        return;
    }

    var messages = {
        id: {
            sending: "Membuat akun dan mengirim permohonan...",
            error: "Permohonan belum dapat diproses. Periksa data Anda atau coba lagi nanti.",
            rateLimit: "Terlalu banyak permintaan. Coba lagi nanti.",
            popupEmail: "Email akun: ",
            popupTitle: "Periksa email Anda",
            popupText: "Akun dibuat. Buka tautan konfirmasi email agar permohonan masuk antrean operator. Kata sandi tidak pernah terlihat oleh operator.",
            pendingTitle: "Permohonan menunggu persetujuan",
            pendingText: "Email sudah dikonfirmasi dan permohonan sedang ditinjau operator. Muat ulang halaman ini atau masuk ke aplikasi untuk memeriksa status.",
            approvedTitle: "Permohonan disetujui",
            approvedText: "Akun WaliLink Anda sudah aktif. Silakan masuk ke aplikasi menggunakan email dan kata sandi yang dibuat di website.",
            rejectedTitle: "Permohonan tidak disetujui",
            rejectedText: "Hubungi operator pondok untuk mendapatkan tindak lanjut.",
            passwordMismatch: "Konfirmasi kata sandi tidak cocok.",
            accountExists: "Akun dengan email ini mungkin sudah ada. Masuk ke aplikasi atau gunakan alamat email lain.",
            close: "Tutup",
            consent: "Saya setuju membuat akun WaliLink, memverifikasi email, dan mengizinkan operator mencocokkan data ini dengan record resmi pondok. *",
            intro: "Buat akun WaliLink dan ajukan akses wali sekaligus. Setelah email diverifikasi, operator mencocokkan data Anda dengan record resmi pondok. Akses data anak baru aktif setelah disetujui.",
            stepsTitle: "Alur akun wali",
            step1Title: "1. Buat akun dan ajukan permohonan",
            step1Text: "Buat kata sandi Anda sendiri. Kata sandi dikirim langsung ke Supabase Auth dan tidak terlihat oleh operator.",
            step2Title: "2. Verifikasi email",
            step2Text: "Permohonan hanya masuk antrean setelah Anda membuka tautan konfirmasi email.",
            step3Title: "3. Tunggu pencocokan operator",
            step3Text: "Operator mencocokkan email wali, nama anak, dan tanggal lahir. Akun belum dapat membaca data anak sebelum disetujui.",
            privacyNote: "Pengajuan akun tidak otomatis mendaftarkan santri. Operator hanya dapat menyetujui jika email, nama anak, dan tanggal lahir cocok dengan record resmi. Jangan masukkan kata sandi, detail pembayaran, atau informasi kesehatan sensitif pada pesan.",
            submit: "Buat akun dan kirim permohonan"
        },
        en: {
            sending: "Creating your account and sending the request...",
            error: "Your request could not be processed. Check your details or try again later.",
            rateLimit: "Too many requests. Please try again later.",
            popupEmail: "Account email: ",
            popupTitle: "Check your email",
            popupText: "Your account is created. Confirm your email so the request enters the operator queue. The operator never sees your password.",
            pendingTitle: "Request awaiting approval",
            pendingText: "Your email is confirmed and the operator is reviewing your request. Refresh this page or sign in to the app to check its status.",
            approvedTitle: "Request approved",
            approvedText: "Your WaliLink account is active. Sign in to the app with the email and password you created on the website.",
            rejectedTitle: "Request not approved",
            rejectedText: "Contact the pondok operator for next steps.",
            passwordMismatch: "The password confirmation does not match.",
            accountExists: "An account with this email may already exist. Sign in to the app or use another email address.",
            close: "Close",
            consent: "I agree to create a WaliLink account, verify my email, and let the operator match these details with official pondok records. *",
            intro: "Create a WaliLink account and request guardian access in one step. After email confirmation, the operator matches your details with official pondok records. Access to child data begins only after approval.",
            stepsTitle: "Guardian account steps",
            step1Title: "1. Create your account and request access",
            step1Text: "Choose your own password. It goes directly to Supabase Auth and is never visible to the operator.",
            step2Title: "2. Verify your email",
            step2Text: "Your request enters the queue only after you open the email confirmation link.",
            step3Title: "3. Wait for operator matching",
            step3Text: "The operator matches the guardian email, child's name, and date of birth. Your account cannot read child data before approval.",
            privacyNote: "An account request does not enroll a student. The operator can approve only if the email, child's name, and date of birth match official records. Do not include passwords, payment details, or sensitive health information in the message.",
            submit: "Create account and submit request"
        },
        ar: {
            sending: "جارٍ إنشاء الحساب وإرسال الطلب...",
            error: "تعذر معالجة الطلب. تحقق من البيانات أو حاول مرة أخرى لاحقًا.",
            rateLimit: "عدد الطلبات كبير. يرجى المحاولة لاحقًا.",
            popupEmail: "بريد الحساب: ",
            popupTitle: "تحقق من بريدك الإلكتروني",
            popupText: "تم إنشاء حسابك. أكد بريدك الإلكتروني لينتقل الطلب إلى قائمة المشرف. لا يستطيع المشرف رؤية كلمة مرورك.",
            pendingTitle: "الطلب بانتظار الموافقة",
            pendingText: "تم تأكيد بريدك والطلب قيد مراجعة المشرف. أعد تحميل الصفحة أو سجل الدخول إلى التطبيق للتحقق من الحالة.",
            approvedTitle: "تمت الموافقة على الطلب",
            approvedText: "حساب WaliLink الخاص بك نشط. سجل الدخول إلى التطبيق بالبريد وكلمة المرور اللذين أنشأتهما على الموقع.",
            rejectedTitle: "لم تتم الموافقة على الطلب",
            rejectedText: "تواصل مع مشرف المعهد لمعرفة الخطوات التالية.",
            passwordMismatch: "تأكيد كلمة المرور غير مطابق.",
            accountExists: "قد يكون هناك حساب بهذا البريد بالفعل. سجل الدخول إلى التطبيق أو استخدم بريدًا آخر.",
            close: "إغلاق",
            consent: "أوافق على إنشاء حساب WaliLink وتأكيد بريدي والسماح للمشرف بمطابقة هذه البيانات مع السجلات الرسمية للمعهد. *",
            intro: "أنشئ حساب WaliLink واطلب صلاحية ولي الأمر في خطوة واحدة. بعد تأكيد البريد، يطابق المشرف بياناتك مع السجلات الرسمية. لا يمكن الوصول إلى بيانات الطفل إلا بعد الموافقة.",
            stepsTitle: "خطوات حساب ولي الأمر",
            step1Title: "1. أنشئ الحساب واطلب الصلاحية",
            step1Text: "اختر كلمة مرورك بنفسك. تُرسل مباشرة إلى Supabase Auth ولا يراها المشرف.",
            step2Title: "2. أكد بريدك الإلكتروني",
            step2Text: "ينتقل طلبك إلى القائمة بعد فتح رابط تأكيد البريد.",
            step3Title: "3. انتظر مطابقة المشرف",
            step3Text: "يطابق المشرف بريد ولي الأمر واسم الطفل وتاريخ ميلاده. لا يمكن للحساب قراءة بيانات الطفل قبل الموافقة.",
            privacyNote: "لا يؤدي طلب الحساب إلى تسجيل الطالب تلقائيًا. لا يوافق المشرف إلا إذا طابق البريد واسم الطفل وتاريخ الميلاد السجلات الرسمية. لا تذكر كلمات المرور أو بيانات الدفع أو المعلومات الصحية الحساسة في الرسالة.",
            submit: "إنشاء الحساب وإرسال الطلب"
        }
    };

    var legacyMessages = {
        id: {
            sending: "Mengirim permohonan...",
            error: "Permohonan belum dapat dikirim. Periksa kembali data Anda atau coba lagi nanti.",
            rateLimit: "Terlalu banyak permintaan tautan verifikasi. Coba lagi nanti.",
            popupEmail: "Email permohonan: ",
            popupTitle: "Periksa email Anda",
            popupText: "Tautan verifikasi telah dikirim ke alamat ini. Klik tautan agar permohonan masuk antrean operator. Setelah disetujui, buat akun WaliLink di aplikasi.",
            emailVerifiedTitle: "Email sudah diverifikasi",
            emailVerifiedText: "Email permohonan ini sudah diverifikasi dan sedang menunggu tinjauan operator. Setelah disetujui, buat akun WaliLink di aplikasi.",
            alreadyProcessedTitle: "Permohonan sudah diproses",
            alreadyProcessedText: "Permohonan ini sudah diproses. Hubungi pondok jika Anda memerlukan bantuan.",
            close: "Tutup"
        },
        en: {
            sending: "Sending your request...",
            error: "Your request could not be sent. Check your details or try again later.",
            rateLimit: "Too many verification links were requested. Please try again later.",
            popupEmail: "Request email: ",
            popupTitle: "Check your email",
            popupText: "We sent a verification link to this email. Verify it so your request enters the operator review queue. After approval, create your WaliLink account in the app.",
            emailVerifiedTitle: "Email already verified",
            emailVerifiedText: "This request's email has already been verified and is waiting for operator review. After approval, create your WaliLink account in the app.",
            alreadyProcessedTitle: "Request already processed",
            alreadyProcessedText: "This request has already been processed. Contact the pondok if you need help.",
            close: "Close"
        },
        ar: {
            sending: "جارٍ إرسال الطلب...",
            error: "تعذر إرسال الطلب. تحقق من البيانات أو حاول مرة أخرى لاحقًا.",
            rateLimit: "طُلبت روابط تأكيد كثيرة. يرجى المحاولة لاحقًا.",
            popupEmail: "بريد الطلب: ",
            popupTitle: "تحقق من بريدك الإلكتروني",
            popupText: "أرسلنا رابط التأكيد إلى هذا البريد. أكد بريدك لينتقل الطلب إلى قائمة مراجعة المشرف. بعد الموافقة، أنشئ حساب WaliLink في التطبيق.",
            emailVerifiedTitle: "تم تأكيد البريد الإلكتروني",
            emailVerifiedText: "تم تأكيد بريد هذا الطلب وهو بانتظار مراجعة المشرف. بعد الموافقة، أنشئ حساب WaliLink في التطبيق.",
            alreadyProcessedTitle: "تمت معالجة الطلب",
            alreadyProcessedText: "تمت معالجة هذا الطلب. تواصل مع المعهد إذا احتجت إلى المساعدة.",
            close: "إغلاق"
        }
    };

    function currentLanguage() {
        var language = document.documentElement.lang;
        return Object.prototype.hasOwnProperty.call(messages, language) ? language : "en";
    }

    function showStatus(message, isError) {
        status.textContent = message;
        status.setAttribute("aria-live", isError ? "assertive" : "polite");
        status.classList.toggle("text-danger", Boolean(isError));
    }

    function setBusy(isBusy) {
        submitButton.disabled = isBusy;
        form.setAttribute("aria-busy", String(isBusy));
    }

    function isValidBirthDate(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        var date = new Date(value + "T00:00:00.000Z");
        return !Number.isNaN(date.getTime())
            && date.toISOString().slice(0, 10) === value
            && value <= new Date().toISOString().slice(0, 10);
    }

    function closeSuccessDialog() {
        if (successDialog.open) successDialog.close();
    }

    function showSuccess(title, description, email) {
        var language = currentLanguage();
        successTitle.textContent = title;
        successDescription.textContent = description;
        successEmail.textContent = email ? (isStaging ? messages[language].popupEmail : legacyMessages[language].popupEmail) + email : "";
        closeDialogButton.setAttribute("aria-label", isStaging ? messages[language].close : legacyMessages[language].close);
        showStatus("", false);
        if (!successDialog.open) successDialog.showModal();
    }

    function updateStagingCopy() {
        if (!isStaging) return;
        var language = currentLanguage();
        var copy = messages[language];
        var text = {
            "registration-form-intro": copy.intro,
            "registration-steps-title": copy.stepsTitle,
            "registration-step1-title": copy.step1Title,
            "registration-step1-text": copy.step1Text,
            "registration-step2-title": copy.step2Title,
            "registration-step2-text": copy.step2Text,
            "registration-step3-title": copy.step3Title,
            "registration-step3-text": copy.step3Text,
            "registration-privacy-note": copy.privacyNote
        };
        Object.keys(text).forEach(function (id) {
            var element = document.getElementById(id);
            if (element) element.textContent = text[id];
        });
        var consent = form.querySelector('label[for="registration-consent"]');
        if (consent) consent.textContent = copy.consent;
        submitButton.textContent = copy.submit;
    }

    async function handleStagingSession(session) {
        var user = session && session.user;
        if (
            !user
            || !user.email_confirmed_at
            || user.user_metadata.account_request_consent !== true
            || processedUserId === user.id
            || submissionInProgress
        ) return;

        processedUserId = user.id;
        submissionInProgress = true;
        setBusy(true);
        showStatus(messages[currentLanguage()].sending, false);
        try {
            var result = await client.functions.invoke("walilink-demo-api", { body: { action: "submit" } });
            if (result.error) {
                processedUserId = "";
                throw result.error;
            }
            if (result.data.status === "approved") {
                showSuccess(messages[currentLanguage()].approvedTitle, messages[currentLanguage()].approvedText, user.email);
            } else if (result.data.status === "rejected") {
                showSuccess(messages[currentLanguage()].rejectedTitle, messages[currentLanguage()].rejectedText, user.email);
            } else if (result.data.status === "pending") {
                showSuccess(messages[currentLanguage()].pendingTitle, messages[currentLanguage()].pendingText, user.email);
            } else {
                processedUserId = "";
                showStatus(messages[currentLanguage()].error, true);
            }
        } catch (error) {
            console.error("Unable to submit the verified guardian account request.", error);
            showStatus(messages[currentLanguage()].error, true);
        } finally {
            submissionInProgress = false;
            setBusy(false);
        }
    }

    closeDialogButton.addEventListener("click", closeSuccessDialog);
    successDialog.addEventListener("click", function (event) {
        if (event.target === successDialog) closeSuccessDialog();
    });

    if (isStaging) {
        if (!window.supabase || typeof window.supabase.createClient !== "function") {
            console.error("Supabase JS did not load for the staging registration form.");
            showStatus(messages[currentLanguage()].error, true);
            return;
        }
        client = window.supabase.createClient(supabaseUrl, publishableKey, {
            auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
        });
        if (passwordFields) passwordFields.classList.remove("d-none");
        if (passwordConfirmFields) passwordConfirmFields.classList.remove("d-none");
        if (passwordInput) passwordInput.required = true;
        if (passwordConfirmInput) passwordConfirmInput.required = true;
        updateStagingCopy();
        window.addEventListener("site-language-change", updateStagingCopy);
        client.auth.onAuthStateChange(function (_event, session) {
            window.setTimeout(function () {
                void handleStagingSession(session);
            }, 0);
        });
        client.auth.getSession().then(function (result) {
            if (result.error) throw result.error;
            void handleStagingSession(result.data.session);
        }).catch(function (error) {
            console.error("Unable to restore the guardian email-confirmation session.", error);
            showStatus(messages[currentLanguage()].error, true);
        });
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!form.reportValidity()) return;

        var values = new FormData(form);
        var guardianName = String(values.get("guardianName") || "").trim();
        var email = String(values.get("email") || "").trim().toLowerCase();
        var studentName = String(values.get("studentName") || "").trim();
        var studentBirthDate = String(values.get("studentBirthDate") || "");
        var message = String(values.get("message") || "").trim();
        var consent = values.get("consent") === "on";
        var honeypot = String(values.get("website") || "");
        var language = currentLanguage();

        if (
            guardianName.length < 2
            || !email
            || studentName.length < 2
            || !isValidBirthDate(studentBirthDate)
            || !consent
        ) {
            showStatus(isStaging ? messages[language].error : legacyMessages[language].error, true);
            return;
        }

        setBusy(true);
        showStatus(isStaging ? messages[language].sending : legacyMessages[language].sending, false);
        try {
            if (isStaging) {
                var password = String(values.get("password") || "");
                var passwordConfirm = String(values.get("passwordConfirm") || "");
                if (password.length < 8 || password.length > 72) {
                    showStatus(messages[language].error, true);
                    return;
                }
                if (password !== passwordConfirm) {
                    showStatus(messages[language].passwordMismatch, true);
                    return;
                }

                var signup = await client.auth.signUp({
                    email: email,
                    password: password,
                    options: {
                        emailRedirectTo: window.location.origin + window.location.pathname,
                        data: {
                            guardian_name: guardianName,
                            student_full_name: studentName,
                            student_birth_date: studentBirthDate,
                            message: message,
                            account_request_consent: consent,
                            lang: language
                        }
                    }
                });
                if (signup.error) {
                    console.error("Guardian account signup failed.", signup.error);
                    showStatus(
                        /already registered|already exists/i.test(signup.error.message)
                            ? messages[language].accountExists
                            : signup.error.message,
                        true
                    );
                    return;
                }

                form.reset();
                if (signup.data.session) {
                    await handleStagingSession(signup.data.session);
                } else {
                    showSuccess(messages[language].popupTitle, messages[language].popupText, email);
                }
                return;
            }

            var response = await fetch(legacyEndpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "apikey": publishableKey
                },
                body: JSON.stringify({
                    action: "submit",
                    guardianName: guardianName,
                    email: email,
                    studentName: studentName,
                    studentBirthDate: studentBirthDate,
                    message: message,
                    consent: consent,
                    language: language,
                    website: honeypot
                })
            });
            var result = await response.json();
            if (
                !response.ok
                || result.received !== true
                || (
                    result.verificationEmailSent !== true
                    && result.emailVerified !== true
                    && result.alreadyProcessed !== true
                )
            ) {
                console.error("Guardian registration request failed or email delivery was not confirmed.", response.status);
                showStatus(
                    response.status === 429 ? legacyMessages[language].rateLimit : legacyMessages[language].error,
                    true
                );
                return;
            }

            form.reset();
            if (result.emailVerified === true) {
                showSuccess(legacyMessages[language].emailVerifiedTitle, legacyMessages[language].emailVerifiedText, email);
            } else if (result.alreadyProcessed === true) {
                showSuccess(legacyMessages[language].alreadyProcessedTitle, legacyMessages[language].alreadyProcessedText, email);
            } else {
                showSuccess(legacyMessages[language].popupTitle, legacyMessages[language].popupText, email);
            }
        } catch (error) {
            console.error("Unable to submit the guardian registration request.", error);
            showStatus(isStaging ? messages[language].error : legacyMessages[language].error, true);
        } finally {
            setBusy(false);
        }
    });
})();
