const choices = document.querySelector("[data-privacy-choices]");

choices.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (typeof window.Cookiebot?.renew !== "function") return;
  try {
    choices.focus({ preventScroll: true });
    window.Cookiebot.renew();
    event.preventDefault();
  } catch {
    // The link leads to the publisher’s privacy instructions if Cookiebot is unavailable.
  }
});

// A native modal makes a consent banner attached to the page body inert.
// Keep the reader in place below Cookiebot until the visitor dismisses it.
export function syncPrivacyDialog() {
  const reader = document.querySelector("#panel:modal");
  const banner = document.getElementById("CybotCookiebotDialog");
  if (!reader || !banner?.getClientRects().length) return;

  const focus = document.activeElement;
  const top = reader.scrollTop;
  reader.close();
  reader.show();
  reader.scrollTop = top;
  banner.focus({ preventScroll: true });

  const observer = new MutationObserver(() => {
    if (banner.isConnected && banner.getClientRects().length) return;
    observer.disconnect();
    if (!reader.open || reader.matches(":modal")) return;
    const position = reader.scrollTop;
    reader.close();
    reader.showModal();
    if (reader.contains(focus)) focus.focus({ preventScroll: true });
    reader.scrollTop = position;
  });
  observer.observe(banner, { attributes: true, attributeFilter: ["style", "class", "hidden"] });
  observer.observe(banner.parentElement, { childList: true });
}
window.addEventListener("CookiebotOnDialogDisplay", syncPrivacyDialog);
