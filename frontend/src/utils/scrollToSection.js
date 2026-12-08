// Shared "scroll to a section on the landing page" helper, used by both
// Header's same-page nav clicks and LandingPage's cross-page "/#id" hash
// pickup. Exists because `.site-header` is `position: sticky` — a plain
// `element.scrollIntoView()` lines the section's top edge up with y=0,
// but the sticky header then pins itself over that same y=0 stripe,
// covering the first ~header-height px of the section (badge/heading
// looked cramped/cut off right under the nav). This measures the header's
// real rendered height and scrolls just far enough short of the element's
// top to leave it fully visible below the header, plus a little breathing
// room.
const EXTRA_GAP = 16;

export function scrollToSection(id, { behavior = 'smooth' } = {}) {
  // "top" is the very first section (the hero) — the correct destination
  // there is simply the very top of the page, not an offset scroll.
  if (id === 'top') {
    window.scrollTo({ top: 0, behavior });
    return;
  }

  const el = document.getElementById(id);
  if (!el) return;

  const header = document.querySelector('.site-header');
  const headerHeight = header ? header.getBoundingClientRect().height : 0;
  const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - EXTRA_GAP;

  window.scrollTo({ top: Math.max(top, 0), behavior });
}