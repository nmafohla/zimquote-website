const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const ALLOWED_PLATFORMS = new Set(['ios', 'android']);

/**
 * Normalize an email address for duplicate monthly entry checks.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeEmail(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

/**
 * Validate a feedback & promo-draw submission payload.
 * @param {Record<string, unknown>} raw
 * @param {{ lang?: 'en' | 'fr' }} [opts]
 * @returns {{ ok: true, data: { name: string, email: string, phone: string, platform: 'ios' | 'android', feedback: string, termsAccepted: true } } | { ok: false, error: string }}
 */
export function validateFeedbackInput(raw, opts = {}) {
  const isFr = opts.lang === 'fr';
  const name = String(raw?.name ?? '').trim();
  if (name.length < 2 || name.length > 120) {
    return {
      ok: false,
      error: isFr
        ? 'Veuillez saisir votre nom (au moins 2 caractères).'
        : 'Please enter your name (at least 2 characters).',
    };
  }

  const email = normalizeEmail(raw?.email);
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    return {
      ok: false,
      error: isFr
        ? 'Veuillez saisir une adresse e-mail valide.'
        : 'Please enter a valid email address.',
    };
  }

  const phone = String(raw?.phone ?? '').trim();
  if (phone.length > 40) {
    return {
      ok: false,
      error: isFr
        ? 'Le numéro de téléphone ne doit pas dépasser 40 caractères.'
        : 'Phone number must be 40 characters or fewer.',
    };
  }

  const platform = String(raw?.platform ?? '').trim().toLowerCase();
  if (!ALLOWED_PLATFORMS.has(platform)) {
    return {
      ok: false,
      error: isFr
        ? 'Veuillez sélectionner votre plateforme (iOS ou Android).'
        : 'Please select your platform (iOS or Android).',
    };
  }

  const feedback = String(raw?.feedback ?? '').trim();
  if (feedback.length < 10 || feedback.length > 2000) {
    return {
      ok: false,
      error: isFr
        ? 'Veuillez partager au moins 10 caractères de commentaire (max 2000).'
        : 'Please share at least 10 characters of feedback (max 2000).',
    };
  }

  const accepted =
    raw?.termsAccepted === true ||
    raw?.termsAccepted === 'true' ||
    raw?.termsAccepted === 'on' ||
    raw?.termsAccepted === '1';

  if (!accepted) {
    return {
      ok: false,
      error: isFr
        ? 'Veuillez accepter le règlement du tirage au sort pour participer.'
        : 'Please accept the draw Terms & Conditions to enter.',
    };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      phone,
      platform: /** @type {'ios' | 'android'} */ (platform),
      feedback,
      termsAccepted: true,
    },
  };
}
