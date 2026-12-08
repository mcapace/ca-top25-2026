/* Select a verbatim tasting note from the published review. */
(() => {
  const FLAVOUR = /\b(notes?|flavou?rs?|finish|taste[sd]?|sweet\w*|earth\w*|cedar|coffee|cocoa|nut\w*|leather\w*|spic\w*|caramel|cream\w*|pepper\w*|wood\w*|oak|fruit\w*|chocolate|almond|hickory|toast\w*|rais\w*|vanilla|honey|cinnamon|citrus|smok\w*|tea|tann\w*|mineral\w*|licorice|espresso|walnut|hazelnut|molasses|graham|floral|orange|cherry|palate)\b/gi;
  function tasting(c) {
    if (c.taste) return c.taste;            // an editor's own choice of sentence wins
    const text = c.note.join(" ").replace(/\b(No|St|Dr|Mr|Jr)\.(\s)/g, "$1\u0001$2"), parts = text.match(/[^.!?]+[.!?]+(?=["”’)]*\s|["”’)]*$)/g) || [text];
    let best = null, top = 0;
    for (const raw of parts) { const t = raw.trim().replace(/^["”’)]+\s*/, ""), n = (t.match(FLAVOUR) || []).length, sc = n / Math.sqrt(Math.max(12, t.split(/\s+/).length)); if (n >= 2 && t.length > 90 && t.length < 330 && sc > top) { top = sc; best = t; } }
    return (best || parts[parts.length - 1].trim()).replace(/\u0001/g, ".");
  }
  window.caTastingLine = tasting;
})();
