// Both settings dialogs are split into tabs: a rail on the left on wide screens and a phone held
// sideways, a strip under the header on a phone held upright. Nothing here touches the DOM at
// import, so the pure helpers can be tested on their own.
import { hudLayout, onLayoutChange } from './layout';

/** Which tab index a key moves to; undefined when the key is not a tab key. */
export function tabAfterKey(current: number, count: number, key: string, vertical: boolean): number | undefined {
  if (!count) return undefined;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === (vertical ? 'ArrowUp' : 'ArrowLeft')) return (current - 1 + count) % count;
  if (key === (vertical ? 'ArrowDown' : 'ArrowRight')) return (current + 1) % count;
  return undefined;
}

/** On/off settings are role="switch" buttons; this is the only place their state is written. */
export function setSwitch(button: { setAttribute(name: string, value: string): void; disabled: boolean }, on: boolean, disabled = false) {
  button.setAttribute('aria-checked', String(on && !disabled));
  button.disabled = disabled;
}

/** The saved tab if it is still offered, else the first one shown. */
export function pickTab(saved: string | null, offered: string[]) {
  return saved && offered.includes(saved) ? saved : offered[0];
}

/** Wires the tab list of a settings dialog; returns `restore`, to call just after showModal(). */
export function installSettingsTabs(dialog: HTMLDialogElement, storageKey: string, tvMode: () => boolean) {
  const list = dialog.querySelector<HTMLElement>('[role="tablist"]')!;
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const shown = () => tabs.filter(tab => tab.getClientRects().length > 0);
  const orient = () => list.setAttribute('aria-orientation', hudLayout() === 'phone-portrait' ? 'horizontal' : 'vertical');
  function select(tab: HTMLButtonElement, focus = false) {
    for (const each of tabs) {
      const on = each === tab;
      each.setAttribute('aria-selected', String(on));
      each.tabIndex = on ? 0 : -1;
      document.getElementById(each.getAttribute('aria-controls')!)!.hidden = !on;
    }
    dialog.querySelector('.dialog-body')?.scrollTo?.({ top: 0 });
    tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    try { localStorage.setItem(storageKey, tab.dataset.tab!); } catch {}
    if (focus) tab.focus();
  }
  function restore() {
    orient();
    let saved: string | null = null;
    try { saved = localStorage.getItem(storageKey); } catch {}
    const visible = shown();
    const name = pickTab(saved, visible.map(tab => tab.dataset.tab!));
    select(visible.find(tab => tab.dataset.tab === name) ?? tabs[0]);
  }
  list.addEventListener('click', event => {
    const tab = (event.target as Element).closest<HTMLButtonElement>('[role="tab"]');
    if (tab) select(tab);
  });
  list.addEventListener('keydown', event => {
    if (tvMode()) return; // the TV remote handler on the dialog owns the arrows
    const visible = shown();
    const next = tabAfterKey(visible.indexOf(document.activeElement as HTMLButtonElement), visible.length, event.key, list.getAttribute('aria-orientation') === 'vertical');
    if (next === undefined) return;
    event.preventDefault();
    // The key is used up here: the page's own arrow handling (the 2D fallback table's) must not move focus again.
    event.stopPropagation();
    select(visible[next], true);
  });
  orient();
  onLayoutChange(() => {
    orient();
    // Turning a phone upright hides the Controls tab; fall back to one that is still shown.
    const selected = tabs.find(tab => tab.getAttribute('aria-selected') === 'true');
    if (dialog.open && (!selected || selected.getClientRects().length === 0)) restore();
  });
  return restore;
}
