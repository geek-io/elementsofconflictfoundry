/**
 * Draw a window again after one of its fields changed.
 *
 * Leaving a field by pressing a button changes the field first. Drawing right then would take the
 * button away from under the press and lose the click, so the redraw waits until the press is over.
 * Returns a function that takes the parts to draw; with none it draws the whole window.
 */
export function redrawAfterPress(app, target = globalThis.window) {
  let pressing = false,
    waiting = null;
  const draw = (parts) => {
    if (app.rendered) app.render(parts ? { parts } : {});
  };
  app.element.addEventListener(
    'pointerdown',
    () => {
      pressing = true;
      const over = () => {
        target.removeEventListener('pointerup', over, true);
        target.removeEventListener('pointercancel', over, true);
        // The click comes right after the release.
        setTimeout(() => {
          pressing = false;
          const next = waiting;
          waiting = null;
          if (next) draw(next.parts);
        });
      };
      target.addEventListener('pointerup', over, true);
      target.addEventListener('pointercancel', over, true);
    },
    { capture: true },
  );
  return (parts = null) => {
    if (pressing) {
      // Two changes in one press: draw everything either of them asked for.
      const both = waiting?.parts && parts ? [...new Set([...waiting.parts, ...parts])] : null;
      waiting = { parts: waiting ? both : parts };
    }
    // A moment later even without a press, so the Tab key has reached the next field first.
    else setTimeout(() => draw(parts));
  };
}

/**
 * Lets a window wait for a press to finish before it redraws, so a button is never replaced between
 * the press and its click. Returns a function whose promise settles once nothing is being pressed.
 */
export function pressWatcher(element, target = globalThis.window) {
  let pressing = null;
  element.addEventListener(
    'pointerdown',
    () => {
      if (pressing) return;
      pressing = new Promise((resolve) => {
        const over = () => {
          target.removeEventListener('pointerup', over, true);
          target.removeEventListener('pointercancel', over, true);
          setTimeout(() => {
            pressing = null;
            resolve();
          });
        };
        target.addEventListener('pointerup', over, true);
        target.addEventListener('pointercancel', over, true);
      });
    },
    { capture: true },
  );
  // Without a press, wait a moment all the same, so the Tab key has reached the next field.
  return () => pressing ?? new Promise((resolve) => setTimeout(resolve));
}
