/**
 * Mejoras progresivas de la landing. Sin JavaScript, los enlaces apuntan al dashboard
 * publicado y los videos se ven con sus controles nativos.
 */

export const DEFAULT_DASHBOARD_URL = 'https://dash.agrover.ar';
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

/**
 * Decide si el video de fondo debe reproducirse. Con `prefers-reduced-motion: reduce`
 * queda en pausa y se ve el poster (primer cuadro).
 */
export function shouldPlayHeroVideo(prefersReducedMotion) {
  return !prefersReducedMotion;
}

const reducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : undefined;

function playAmbient(video) {
  video.autoplay = true;
  // El navegador puede rechazar la reproducción (ahorro de datos, etc.): queda el poster.
  video.play?.()?.catch?.(() => {});
}

/** Videos de fondo (hero y recorrido): en pausa y con su poster si se pide menos movimiento. */
function wireAmbientVideos() {
  const videos = [...document.querySelectorAll('[data-hero-video], [data-ambient-video]')];
  if (videos.length === 0 || !reducedMotion) {
    return;
  }
  const apply = () => {
    for (const video of videos) {
      if (shouldPlayHeroVideo(reducedMotion.matches)) {
        playAmbient(video);
      } else {
        video.autoplay = false;
        video.pause();
        // Volver a cargar sin autoplay muestra otra vez el poster en lugar del último cuadro.
        video.load();
      }
    }
  };
  apply();
  reducedMotion.addEventListener?.('change', apply);
}

/** Abre el video completo con controles en un modal a pantalla completa (Esc o "Cerrar"). */
function wireVideoModal() {
  const opener = document.querySelector('[data-video-open]');
  const modal = document.querySelector('[data-video-modal]');
  const player = modal?.querySelector('video');
  if (!opener || !modal || !player) {
    return;
  }
  const ambient = document.querySelector('[data-ambient-video]');

  if (typeof modal.showModal !== 'function') {
    // Sin <dialog>: pantalla completa nativa del navegador.
    opener.addEventListener('click', () => {
      modal.hidden = false;
      player.requestFullscreen?.()?.catch?.(() => {});
      player.play?.()?.catch?.(() => {});
    });
    return;
  }

  opener.addEventListener('click', () => {
    modal.showModal();
    ambient?.pause();
    player.muted = false;
    player.currentTime = 0;
    player.play?.()?.catch?.(() => {});
    modal.querySelector('[data-video-close]')?.focus();
  });
  modal.querySelector('[data-video-close]')?.addEventListener('click', () => modal.close());
  // Clic fuera del video (sobre el fondo del modal) también cierra.
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      modal.close();
    }
  });
  // Esc cierra el <dialog> de forma nativa; en todos los casos se detiene el video.
  modal.addEventListener('close', () => {
    player.pause();
    if (ambient && reducedMotion && shouldPlayHeroVideo(reducedMotion.matches)) {
      playAmbient(ambient);
    }
    opener.focus();
  });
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

// TODO: completar con el email del equipo.
export const CONTACT_EMAIL = '';

export const REQUIRED_CONTACT_FIELDS = ['nombre', 'empresa', 'email'];

/**
 * Valida los datos del formulario de contacto. Devuelve un objeto campo → mensaje
 * (vacío si todo es válido). No hay backend: los datos no se envían ni se guardan.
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
  if (!form || !success) {
    return;
  }
  const inputs = [...form.querySelectorAll('input')];
  const clear = (input) => {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
  };
  for (const input of inputs) {
    input.addEventListener('input', () => clear(input));
  }
  // Sin JavaScript el botón queda deshabilitado: el formulario no tiene adónde enviarse.
  form.querySelector('[type="submit"]')?.removeAttribute('disabled');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    inputs.forEach(clear);
    const errors = validateContact(Object.fromEntries(new FormData(form)));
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
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
}

if (typeof document !== 'undefined') {
  wireHeader();
  wireDashboardLinks();
  wireAmbientVideos();
  wireVideoModal();
  wireContactForm();
}
