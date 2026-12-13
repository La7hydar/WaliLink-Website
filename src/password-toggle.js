const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const eyeOffIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"></path><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 3-.4"></path></svg>';

export function enhancePasswordInputs(root = document) {
  root.querySelectorAll('input[type="password"]:not([data-password-toggle-ready])').forEach((input) => {
    input.dataset.passwordToggleReady = "true";
    input.classList.add("password-toggle-input");

    const button = document.createElement("button");
    button.type = "button";
    button.className = "password-toggle-button";
    button.innerHTML = eyeIcon;
    button.setAttribute("aria-label", "Tampilkan kata sandi");
    button.title = "Tampilkan kata sandi";

    if (input.parentElement.classList.contains("form-floating")) {
      input.parentElement.classList.add("password-toggle-container");
      input.parentElement.append(button);
    } else {
      const wrapper = document.createElement("div");
      wrapper.className = "password-toggle-wrapper";
      if (input.classList.contains("mb-3")) {
        input.classList.remove("mb-3");
        wrapper.classList.add("mb-3");
      }
      input.parentElement.insertBefore(wrapper, input);
      wrapper.append(input, button);
    }

    button.addEventListener("click", () => {
      const showPassword = input.type === "password";
      input.type = showPassword ? "text" : "password";
      button.innerHTML = showPassword ? eyeOffIcon : eyeIcon;
      button.setAttribute("aria-label", showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
      button.title = showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi";
    });
  });
}
