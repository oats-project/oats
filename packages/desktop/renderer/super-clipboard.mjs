/* oats desktop — Super+C copies and Super+V pastes in a terminal on Omarchy.

   Omarchy's universal clipboard (its default/hypr/bindings/clipboard.lua) turns Super+C and Super+V into
   Ctrl+C and Ctrl+V for a window it does not tag as a terminal, and into Ctrl+Shift+C and Ctrl+Shift+V for
   one it does. Hyprland does not tag the Desktop's window, so an agent's terminal got Ctrl+C, the interrupt,
   which stopped the agent, and Ctrl+V, a control byte, which pasted no text.

   The compositor sends that Ctrl+C with modifiers of its own, so the event carries no trace of Super. Super's
   own press and release do reach the window, because nothing binds Super alone. So the window tracks Super
   (trackSuperKey), and a Ctrl+C or Ctrl+V that arrives while Super is down is the person's Super+C or Super+V
   (superClipboardChord). In a terminal they copy the selection and paste, as Ctrl+Shift+C and Ctrl+Shift+V do
   (shell.mjs, the terminal's interceptKey). A Ctrl+C pressed without Super is still the interrupt.

   The tracking fails safe. A missed release would turn the next real Ctrl+C into a copy, so any other key
   pressed without Super, Ctrl itself included, ends the held state; so does the window losing focus. Only the
   two chords keep it: they are what the compositor sends while Super is down. Linux only: on macOS ⌘C and ⌘V
   never reach the pty.

   Pure: no node: imports. */

/** The `KeyboardEvent.key` names Chromium has given the Super key on Linux. */
export const SUPER_KEYS = new Set(['Meta', 'OS', 'Super', 'Hyper']);
const CHORDS = new Map([['c', 'copy'], ['v', 'paste']]);

/** 'copy' or 'paste' when `ev` is Ctrl+C or Ctrl+V (Shift and Alt up) while Super is held (`superHeld`),
 * else null. The event's own metaKey is not read: the compositor's chord never carries it. */
export function superClipboardChord(ev, superHeld) {
  if (superHeld !== true || !ev?.ctrlKey || ev.shiftKey || ev.altKey || typeof ev.key !== 'string') return null;
  return CHORDS.get(ev.key.toLowerCase()) ?? null;
}

/** A terminal's part, in front of xterm (shell.mjs, its interceptKey): true when `ev` is Super+C or Super+V
 * (superClipboardChord) and is taken, so xterm sends the program nothing for it. Super+C runs `copy()` (the
 * selection to the clipboard) on its keydown and prevents the browser's own copy. Super+V is let through
 * (`letThrough(ev)`, so no action takes it) and not prevented, so Chromium pastes into xterm's input, as it does
 * for Ctrl+Shift+V. False for any other key, which goes on as before. */
export function superClipboardKey(ev, superHeld, { copy, letThrough }) {
  const chord = superClipboardChord(ev, superHeld);
  if (chord === 'copy') {
    ev.preventDefault();
    if (ev.type === 'keydown') copy();
    return true;
  }
  if (chord === 'paste') {
    letThrough(ev);
    return true;
  }
  return false;
}

/** Track whether Super is held while `win` (the window) has the keyboard. Its keydown and keyup listeners
 * are in the capture phase, so the state is current before any element's key handler reads it.
 * Returns { held(), dispose() }. */
export function trackSuperKey(win) {
  let down = false;
  const onKeyDown = ev => {
    if (SUPER_KEYS.has(ev.key) || ev.metaKey) down = true;
    else if (!superClipboardChord(ev, true)) down = false;
  };
  const onKeyUp = ev => { if (SUPER_KEYS.has(ev.key)) down = false; };
  const onBlur = () => { down = false; };
  win.addEventListener('keydown', onKeyDown, true);
  win.addEventListener('keyup', onKeyUp, true);
  win.addEventListener('blur', onBlur);
  return {
    held: () => down,
    dispose() {
      down = false;
      win.removeEventListener('keydown', onKeyDown, true);
      win.removeEventListener('keyup', onKeyUp, true);
      win.removeEventListener('blur', onBlur);
    },
  };
}
