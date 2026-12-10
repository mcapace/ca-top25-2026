// Embedded assets take precedence in the downloadable archive.
export function mediaURL(path) {
  return window.CA_ASSETS?.[path] ?? "/" + path;
}
