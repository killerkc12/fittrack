// Tiny app-wide signals, so a page can switch tabs or open the tour without prop drilling.
export const goTo = (tab) => window.dispatchEvent(new CustomEvent('fittrack:nav', { detail: tab }));
export const openTour = () => window.dispatchEvent(new Event('fittrack:tour'));
