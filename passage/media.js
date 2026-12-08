// The offline edition embeds the same photographs as data URLs.
export function mediaURL(path) {
  return window.CA_ASSETS?.[path] ?? path;
}
