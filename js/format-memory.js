// Format memory: the Format picked last, kept apart from the per-article edits.
// Browser storage may be unavailable (private mode, blocked site data); then nothing is remembered and nothing breaks.

const KEY = "linkcard.format";

/** The saved Format identifier (unchecked; see formatFor), or null. */
export function recallFormat() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberFormat(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Storage unavailable: the page simply doesn't remember.
  }
}
