// Runs before first paint: play the opening once per visit, never for reduced motion or deep links.
try {
  if (!sessionStorage.getItem('seen') && !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('intro');
  }
  sessionStorage.setItem('seen', '1');
} catch { /* storage blocked: skip the opening */ }
