// The files a Card waits for, its fonts and logo: it waits only so long, and is redrawn if one arrives after all.

/** How long a Card waits for a file before it is drawn without it. */
const WAIT = 4000;

let redraw = () => {};

/** Sets what to call when a file arrives after a Card stopped waiting for it, so that the Card can be redrawn. */
export function onLate(fn) { redraw = fn; }

const overdue = new WeakSet(); // loads that a Card has stopped waiting for

/**
 * Resolves as `load` does, or to null if that takes too long. `load` resolves to something falsy if the file
 * can't be had. A load that was once given up on is not waited for again: it redraws when it arrives.
 */
export function inTime(load) {
  if (overdue.has(load)) return Promise.race([load, null]); // whatever it holds by now
  let timer;
  const late = new Promise((done) => {
    timer = setTimeout(() => {
      if (!overdue.has(load)) {
        overdue.add(load);
        load.then((file) => file && redraw());
      }
      done(null);
    }, WAIT);
  });
  return Promise.race([load, late]).finally(() => clearTimeout(timer));
}
