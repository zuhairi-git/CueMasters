// Which HUD the screen gets. A phone held upright and a phone held sideways each have their own;
// everything else (tablets, desktops, TVs) is 'wide'. The answer is written to html[data-layout] so
// the stylesheets key on the same decision the code makes and the two can never disagree.
export type HudLayout = 'phone-portrait' | 'phone-landscape' | 'wide';

/** Width decides first, matching every `(max-width: 600px)` rule in the stylesheets. */
export const phonePortraitQuery = '(max-width: 600px)';
/** The same "phone held sideways" test the lobby and match intro already use. */
export const phoneLandscapeQuery = '(orientation: landscape) and (max-height: 520px)';

type Query = { matches: boolean; addEventListener?: (type: 'change', listener: () => void) => void };
type MatchMedia = (query: string) => Query;

export function layoutFor(portrait: boolean, landscape: boolean): HudLayout {
  return portrait ? 'phone-portrait' : landscape ? 'phone-landscape' : 'wide';
}

export function createLayout(match: MatchMedia | undefined, root?: { dataset: Record<string, string | undefined> }) {
  const portrait = match?.(phonePortraitQuery);
  const landscape = match?.(phoneLandscapeQuery);
  const listeners = new Set<(layout: HudLayout, previous: HudLayout) => void>();
  const read = () => layoutFor(Boolean(portrait?.matches), Boolean(landscape?.matches));
  let current = read();
  if (root) root.dataset.layout = current;
  // Both queries can flip in one turn of the phone; report the settled layout once.
  const sync = () => {
    const next = read();
    if (root) root.dataset.layout = next;
    if (next === current) return;
    const previous = current;
    current = next;
    for (const listener of listeners) listener(next, previous);
  };
  portrait?.addEventListener?.('change', sync);
  landscape?.addEventListener?.('change', sync);
  return {
    current: () => current,
    sync,
    onChange(listener: (layout: HudLayout, previous: HudLayout) => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

let shared: ReturnType<typeof createLayout> | undefined;
function layout() {
  return shared ??= createLayout(
    typeof matchMedia === 'function' ? query => matchMedia(query) : undefined,
    typeof document === 'undefined' ? undefined : document.documentElement,
  );
}

/** The HUD for the screen right now; also stamps html[data-layout] on first use. */
export const hudLayout = (): HudLayout => layout().current();
export const isPhoneLayout = () => hudLayout() !== 'wide';
/** Runs after the layout changes, once per change, with the new and the previous layout. */
export const onLayoutChange = (listener: (layout: HudLayout, previous: HudLayout) => void) => layout().onChange(listener);
