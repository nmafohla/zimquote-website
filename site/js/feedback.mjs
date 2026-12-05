import { validateFeedbackInput } from '/js/feedback-validation.mjs';

function initFeedbackForm(form) {
  const alertEl = form.querySelector('[data-feedback-alert]');
  const submitBtn = form.querySelector('button[type="submit"]');
  const lang = form.dataset.feedbackLang === 'fr' ? 'fr' : 'en';
  const defaultBtnText = submitBtn ? submitBtn.textContent : '';

  const showStatus = (message, isSuccess) => {
    if (!alertEl) return;
    alertEl.hidden = false;
    alertEl.textContent = message;
    alertEl.classList.toggle('feedback-status--ok', isSuccess);
    alertEl.classList.toggle('feedback-status--err', !isSuccess);
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (alertEl) alertEl.hidden = true;

    const fd = new FormData(form);
    const payload = {
      name: fd.get('name'),
      email: fd.get('email'),
      phone: fd.get('phone'),
      platform: fd.get('platform'),
      feedback: fd.get('feedback'),
      termsAccepted: fd.get('termsAccepted') === 'on',
      website: fd.get('website') ?? '',
    };

    const check = validateFeedbackInput(payload, { lang });
    if (!check.ok) {
      showStatus(check.error, false);
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = lang === 'fr' ? 'Envoi...' : 'Sending...';
    }

    try {
      const response = await fetch(form.getAttribute('action') || '/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.ok) {
        showStatus(
          body.error ||
            (lang === 'fr'
              ? 'Échec de l’envoi. Veuillez écrire à support@hakili.co.zw.'
              : 'Could not submit right now. Please email support@hakili.co.zw.'),
          false
        );
        return;
      }

      form.reset();
      showStatus(
        body.message ||
          (lang === 'fr'
            ? 'Merci ! Votre avis est enregistré et vous participez au tirage du mois (gagnant contacté le 2 du mois suivant).'
            : 'Thank you! Your feedback is in and you are entered into this month’s draw (winner contacted on the 2nd of each month).'),
        true
      );
    } catch {
      showStatus(
        lang === 'fr'
          ? 'Erreur réseau. Veuillez réessayer ou écrire à support@hakili.co.zw.'
          : 'Network error. Please try again or email support@hakili.co.zw.',
        false
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultBtnText;
      }
    }
  });
}

document.querySelectorAll('form[data-feedback-form]').forEach(initFeedbackForm);
