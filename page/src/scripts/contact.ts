const form = document.getElementById('contact-form') as HTMLFormElement | null;
const submitBtn = document.getElementById(
  'submit-btn'
) as HTMLButtonElement | null;
const success = document.getElementById('form-success');
const errorBox = document.getElementById('form-error');
let submissionId = '';
let submissionFingerprint = '';

// Cadenas traducidas inyectadas como data-* desde el componente (i18n)
const labelSending = form?.dataset.sending ?? 'Enviando...';
const labelError = form?.dataset.error ?? 'No se pudo enviar el mensaje.';
const labelSubmit = submitBtn?.textContent?.trim() ?? '';

// Asociacion de errores por campo (WCAG 3.3.1 / 4.1.3). Usamos el mensaje
// nativo del navegador (`validationMessage`), ya localizado, y lo volcamos en
// el nodo referenciado por aria-describedby; aria-invalid marca el campo.
const fields = form
  ? Array.from(
      form.querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >('input[aria-describedby], textarea[aria-describedby]')
    )
  : [];

const errNodeOf = (el: Element) => {
  const errId = el.getAttribute('aria-describedby');
  return errId ? document.getElementById(errId) : null;
};

fields.forEach((el) => {
  el.addEventListener('invalid', () => {
    el.setAttribute('aria-invalid', 'true');
    const errEl = errNodeOf(el);
    if (errEl) errEl.textContent = el.validationMessage;
  });
});

// Limpiar a nivel de formulario: cubre tambien los grupos de radio, donde el
// `change` ocurre en una opcion distinta a la que porta el aria-describedby.
const refreshErrors = () => {
  fields.forEach((el) => {
    if (el.getAttribute('aria-invalid') === 'true' && el.checkValidity()) {
      el.removeAttribute('aria-invalid');
      const errEl = errNodeOf(el);
      if (errEl) errEl.textContent = '';
    }
  });
};
form?.addEventListener('input', refreshErrors);
form?.addEventListener('change', refreshErrors);

const showError = () => {
  if (errorBox) {
    errorBox.textContent = labelError;
    errorBox.hidden = false;
  }
  if (submitBtn) {
    submitBtn.textContent = labelSubmit;
    submitBtn.disabled = false;
  }
};

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!submitBtn) return;

  // Limpiar error previo
  if (errorBox) {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }

  submitBtn.textContent = labelSending;
  submitBtn.disabled = true;

  const data: Record<string, unknown> = Object.fromEntries(
    new FormData(form).entries()
  );
  const token = data['cf-turnstile-response'];
  const payload = {
    name: data.name,
    company: data.company,
    email: data.email,
    phone: data.phone,
    interest: data.need,
    declared_stage: data.stage,
    message: data.message,
    consent: form.querySelector<HTMLInputElement>('#c-consent')?.checked,
    locale: document.documentElement.lang,
    source: window.location.pathname,
  };
  try {
    const endpoint = form.dataset.endpoint;
    if (
      !endpoint ||
      window.location.origin !== form.dataset.origin ||
      data.website ||
      !token
    )
      throw new Error('unavailable');
    const target = new URL(endpoint);
    if (
      target.protocol !== 'https:' ||
      target.pathname !== '/api/public/v1/leads/'
    )
      throw new Error('unavailable');
    const fingerprint = JSON.stringify(payload);
    if (fingerprint !== submissionFingerprint) {
      submissionFingerprint = fingerprint;
      submissionId = crypto.randomUUID();
    }
    const res = await fetch(target, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        submission_id: submissionId,
        bot_token: token,
      }),
    });

    if (res.ok) {
      form.style.display = 'none';
      if (success) {
        // Inyectar el contenido DESPUES de revelar la region role="status" para
        // que los lectores de pantalla lo anuncien (un toggle de display sobre
        // contenido preexistente no se anuncia de forma fiable).
        const h = document.createElement('h3');
        h.textContent = success.dataset.title ?? '';
        const p = document.createElement('p');
        p.textContent = success.dataset.text ?? '';
        success.append(h, p);
        success.classList.add('show');
        success.focus();
      }
    } else {
      (
        window as typeof window & { turnstile?: { reset: () => void } }
      ).turnstile?.reset();
      showError();
    }
  } catch {
    (
      window as typeof window & { turnstile?: { reset: () => void } }
    ).turnstile?.reset();
    showError();
  }
});
