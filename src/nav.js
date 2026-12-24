// Tiny app-wide signals, so a page can switch tabs or open the tour without prop drilling.
export const goTo = (tab) => window.dispatchEvent(new CustomEvent('fittrack:nav', { detail: tab }));
export const openTour = () => window.dispatchEvent(new Event('fittrack:tour'));

/** Scrolls the app back to the top. The page scrolls inside .content (the bars stay put), so window.scrollTo isn't enough. */
export const scrollToTop = (smooth = false) => {
  const el = document.querySelector('.app .content');
  const opts = { top: 0, behavior: smooth ? 'smooth' : 'auto' };
  if (el) el.scrollTo(opts); else window.scrollTo(opts);
};
