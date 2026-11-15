/**
 * Mejoras progresivas de la landing. Sin JavaScript, los enlaces apuntan al dashboard
 * publicado y el video muestra su estado "en preparación".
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

if (typeof document !== 'undefined') {
  wireDashboardLinks();
  wireHeroVideo();
  void mountVideoIfAvailable();
}
