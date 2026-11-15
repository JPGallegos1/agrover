/**
 * Mejoras progresivas de la landing. Sin JavaScript, los enlaces apuntan al dashboard
 * publicado y el video muestra su estado "en preparación".
 */

export const DEFAULT_DASHBOARD_URL = 'https://dash.agrover.lat';
export const LOCAL_DASHBOARD_URL = 'http://127.0.0.1:5173';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Resuelve la URL del dashboard para el entorno donde se sirve la landing.
 * - En localhost se usa el dashboard de `vite dev`.
 * - En cualquier otro host, el valor configurado en la página (meta `agrover:dashboard-url`).
 * No se aceptan destinos desde la URL, para que un enlace manipulado no redirija la demo.
 */
export function resolveDashboardUrl({ hostname, configured }) {
  if (LOCAL_HOSTNAMES.has(hostname)) {
    return LOCAL_DASHBOARD_URL;
  }
  return configured || DEFAULT_DASHBOARD_URL;
}

function readMeta(name) {
  return document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? undefined;
}

function wireDashboardLinks() {
  const target = resolveDashboardUrl({
    hostname: window.location.hostname,
    configured: readMeta('agrover:dashboard-url'),
  });
  for (const link of document.querySelectorAll('a[data-dashboard-link]')) {
    link.setAttribute('href', target);
  }
}

/** Muestra el video sólo si el activo existe; si no, conserva el estado "en preparación". */
async function mountVideoIfAvailable() {
  const slot = document.querySelector('[data-video-slot]');
  const src = readMeta('agrover:video-src');
  if (!slot || !src) {
    return;
  }
  try {
    const response = await fetch(src, { method: 'HEAD' });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.startsWith('video/')) {
      return;
    }
  } catch {
    return;
  }
  const video = document.createElement('video');
  video.src = src;
  video.controls = true;
  video.preload = 'metadata';
  video.playsInline = true;
  video.setAttribute('aria-label', 'Animación 3D de la actuación propuesta de un T.A.T.U.');
  slot.querySelector('[data-video-pending]')?.remove();
  slot.append(video);
}

/**
 * Decide si el video de fondo debe reproducirse. Con `prefers-reduced-motion: reduce`
 * queda en pausa y se ve el poster (primer cuadro).
 */
export function shouldPlayHeroVideo(prefersReducedMotion) {
  return !prefersReducedMotion;
}

function wireHeroVideo() {
  const video = document.querySelector('[data-hero-video]');
  if (!video || typeof window.matchMedia !== 'function') {
    return;
  }
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  const apply = () => {
    if (shouldPlayHeroVideo(query.matches)) {
      video.autoplay = true;
      // El navegador puede rechazar la reproducción (ahorro de datos, etc.): queda el poster.
      video.play?.()?.catch?.(() => {});
    } else {
      video.autoplay = false;
      video.pause();
      video.currentTime = 0;
    }
  };
  apply();
  query.addEventListener?.('change', apply);
}

/** Umbral de scroll (px) a partir del cual el header pasa de transparente a vidrio. */
export const HEADER_GLASS_THRESHOLD = 8;

/** El header es transparente sólo mientras la página está arriba de todo, sobre el hero. */
export function isHeaderAtTop(scrollY) {
  return scrollY <= HEADER_GLASS_THRESHOLD;
}

function wireHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) {
    return;
  }
  let scheduled = false;
  const update = () => {
    scheduled = false;
    header.classList.toggle('is-top', isHeaderAtTop(window.scrollY));
  };
  update();
  window.addEventListener(
    'scroll',
    () => {
      if (!scheduled) {
        scheduled = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
}

export const CONTACT_EMAIL = 'contacto@agrover.lat';
export const CONTACT_API_PATH = '/api/contact';
export const CONTACT_CONFIG_PATH = '/api/config';
export const CONTACT_SEND_ERROR =
  'No pudimos enviar tu mensaje. Probá de nuevo o escribinos a contacto@agrover.lat.';

export const REQUIRED_CONTACT_FIELDS = ['nombre', 'empresa', 'email'];

/**
 * Valida los datos del formulario de contacto. Devuelve un objeto campo → mensaje
 * (vacío si todo es válido). El envío real lo hace POST /api/contact.
 */
export function validateContact(values) {
  const errors = {};
  const value = (name) => String(values[name] ?? '').trim();
  for (const name of REQUIRED_CONTACT_FIELDS) {
    if (!value(name)) {
      errors[name] = 'Completá este campo.';
    }
  }
  if (value('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email'))) {
    errors.email = 'Ingresá un email válido.';
  }
  if (value('telefono') && !/^\+?[\d\s()-]{6,}$/.test(value('telefono'))) {
    errors.telefono = 'Ingresá un teléfono válido.';
  }
  if (value('hectareas')) {
    const hectareas = Number(value('hectareas').replace(',', '.'));
    if (!Number.isFinite(hectareas) || hectareas < 0) {
      errors.hectareas = 'Ingresá una cantidad de hectáreas válida.';
    }
  }
  return errors;
}

function loadTurnstileScript() {
  if (document.querySelector('script[data-agrover-turnstile]')) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.dataset.agroverTurnstile = '1';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar Turnstile'));
    document.head.append(script);
  });
}

async function maybeMountTurnstile(slot) {
  if (!slot) {
    return null;
  }
  try {
    const res = await fetch(CONTACT_CONFIG_PATH, { headers: { accept: 'application/json' } });
    if (!res.ok) {
      return null;
    }
    const config = await res.json();
    const siteKey = typeof config?.turnstileSiteKey === 'string' ? config.turnstileSiteKey.trim() : '';
    if (!siteKey) {
      return null;
    }
    await loadTurnstileScript();
    // Esperar a que el global esté listo (el script con render=explicit lo define).
    const turnstile = globalThis.turnstile;
    if (!turnstile?.render) {
      return null;
    }
    slot.hidden = false;
    const widgetId = turnstile.render(slot, { sitekey: siteKey, theme: 'light' });
    return {
      getToken: () => turnstile.getResponse?.(widgetId) || '',
      reset: () => turnstile.reset?.(widgetId),
    };
  } catch {
    return null;
  }
}

function wireContactForm() {
  const direct = document.querySelector('[data-contact-direct]');
  if (direct && CONTACT_EMAIL) {
    const link = document.createElement('a');
    link.href = `mailto:${CONTACT_EMAIL}`;
    link.textContent = CONTACT_EMAIL;
    direct.replaceChildren('También podés escribirnos a ', link, '.');
    direct.hidden = false;
  }

  const form = document.querySelector('[data-contact-form]');
  const success = document.querySelector('[data-contact-success]');
  const errorEl = document.querySelector('[data-contact-error]');
  if (!form || !success) {
    return;
  }
  const submit = form.querySelector('[type="submit"]');
  const defaultLabel = submit?.textContent?.trim() || 'Quiero ver la demo →';
  const inputs = [...form.querySelectorAll('input')].filter((input) => input.name !== 'website');
  const clear = (input) => {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
  };
  for (const input of inputs) {
    input.addEventListener('input', () => clear(input));
  }

  let turnstileApi = null;
  void maybeMountTurnstile(form.querySelector('[data-contact-turnstile]')).then((api) => {
    turnstileApi = api;
  });

  // Sin JavaScript el botón queda deshabilitado: el formulario no tiene adónde enviarse.
  submit?.removeAttribute('disabled');

  const showError = (message) => {
    if (!errorEl) {
      return;
    }
    errorEl.textContent = message;
    errorEl.hidden = false;
  };
  const clearError = () => {
    if (!errorEl) {
      return;
    }
    errorEl.textContent = '';
    errorEl.hidden = true;
  };
  const setSending = (sending) => {
    if (!submit) {
      return;
    }
    submit.disabled = sending;
    submit.textContent = sending ? 'Enviando…' : defaultLabel;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    inputs.forEach(clear);
    const values = Object.fromEntries(new FormData(form));
    const errors = validateContact(values);
    const invalid = inputs.filter((input) => errors[input.name]);
    for (const input of invalid) {
      input.setCustomValidity(errors[input.name]);
      input.setAttribute('aria-invalid', 'true');
    }
    if (invalid.length > 0) {
      form.reportValidity();
      invalid[0].focus();
      return;
    }

    const payload = {
      nombre: String(values.nombre ?? '').trim(),
      empresa: String(values.empresa ?? '').trim(),
      email: String(values.email ?? '').trim(),
      telefono: String(values.telefono ?? '').trim(),
      localidad: String(values.localidad ?? '').trim(),
      hectareas: String(values.hectareas ?? '').trim(),
      website: String(values.website ?? '').trim(),
    };
    const token = turnstileApi?.getToken?.() || '';
    if (token) {
      payload['cf-turnstile-response'] = token;
    }

    setSending(true);
    try {
      const res = await fetch(CONTACT_API_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (!res.ok || !body?.ok) {
        turnstileApi?.reset?.();
        showError(
          typeof body?.error === 'string' && body.error
            ? body.error
            : CONTACT_SEND_ERROR,
        );
        return;
      }
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      turnstileApi?.reset?.();
      showError(CONTACT_SEND_ERROR);
    } finally {
      setSending(false);
    }
  });
}

if (typeof document !== 'undefined') {
  wireHeader();
  wireDashboardLinks();
  wireHeroVideo();
  wireContactForm();
  void mountVideoIfAvailable();
}
