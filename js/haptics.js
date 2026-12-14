// Haptics with a fixed vocabulary, Duolingo style: each game event always feels the same.
// Android (Chrome): navigator.vibrate with patterns.
// iPhone (Safari 18+): no vibrate; the trick is clicking a hidden native switch, which gives a
// system tick. It only works inside a user touch and is a single tap, so on iPhone every event is one tick.

const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;
let label = null;
if (!canVibrate && typeof document !== 'undefined') {
  const input = document.createElement('input');
  input.type = 'checkbox'; input.setAttribute('switch', ''); input.id = 'haptic-switch';
  label = document.createElement('label'); label.htmlFor = input.id;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
  box.append(input, label); document.body.append(box);
}
// Off unless the player turns it on in Ajustes (pipo-haptics).
let on = typeof localStorage !== 'undefined' && localStorage.getItem('pipo-haptics') === '1';
export const hapticsOn = () => on;
export function setHaptics(v) { on = !!v; localStorage.setItem('pipo-haptics', on ? '1' : '0'); }
// Shown in Ajustes only where something can buzz: Android, or a phone with the iPhone switch trick.
export const canBuzz = canVibrate || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);

function tick() { label?.click(); }
function run(pattern) {
  if (!on) return;
  if (canVibrate) { navigator.vibrate(pattern); return; }
  // iPhone (Mau, 14 dic 2026): one tick, and only while the touch still counts; what comes after an animation (records,
  // ¡Impecable!, the end of the game) does not try. Older Safari without userActivation gets the tick anyway.
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  tick();
}

// Game vocabulary.
export const haptic = {
  pick:   () => run([8]),                       // lift a piece: tiny tap
  snap:   () => run([4]),                       // the piece enters a new board cell
  place:  () => run([18]),                      // good drop: firm tap
  no:     () => run([12, 60, 12]),              // does not fit: dry double
  clear:  lines => run(lines > 1 ? [25, 50, 25, 50, 40] : [25, 50, 35]), // line: 'nice!'
  combo:  n => run([20, 40, 20, 40, 20, 40, Math.min(80, 30 + n * 10)]),  // combo: rising
  record: () => run([30, 60, 30, 60, 30, 60, 120]),                        // new record
  over:   () => run([60, 100, 120]),            // game over: slow and heavy
  button: () => run([6]),
};
