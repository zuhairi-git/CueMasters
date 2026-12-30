// The way from the profile to the Trophy Room. The lobby sets it while it is on show; over a match there is none.
let show: (() => void) | undefined;

export function onOpenTrophies(handler: (() => void) | undefined) { show = handler; }

/** Opens the Trophy Room, or undefined where there is none to go to: over a match, or with the world gate in front. */
export function trophyDoor() {
  const gate = document.querySelector<HTMLElement>('#worldGate');
  return gate && !gate.hidden ? undefined : show;
}
