/**
 * Progressive landing enhancements. Without JavaScript, links target the published
 * dashboard and the pitch video keeps its preparation placeholder.
 */

export const DEFAULT_DASHBOARD_URL = 'https://dash.agrover.ar';
export const LOCAL_DASHBOARD_URL = 'http://127.0.0.1:5173';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Resolve the dashboard URL for the landing environment.
 * Localhost uses dashboard `vite dev`; other hosts use `agrover:dashboard-url`.
 * Destination hosts come from page configuration rather than incoming URL parameters.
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

/** Show the pitch video only when its asset exists; otherwise keep the placeholder. */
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
  video.setAttribute('aria-label', '3D animation of the proposed T.A.T.U. operation');
  video.dataset.i18nLabel = 'site.videoLabel';
  slot.querySelector('[data-video-pending]')?.remove();
  slot.append(video);
  document.dispatchEvent(new Event('agrover:content-ready'));
}

/**
 * Pause the background video and show the poster for reduced-motion preferences.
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
      // Playback may be rejected (data-saving policies, etc.); retain the poster.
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
