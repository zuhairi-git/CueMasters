import { translate } from './i18n';
import type { Backdrop } from './lobby-backdrop';

/** A row of toggle buttons, one preview and name each; the pressed one is the saved choice. */
export function swatches(options: readonly Backdrop[], current: string | undefined,
  look: (option: Backdrop) => { className: string; data: Record<string, string> }, pick: (option: Backdrop) => void) {
  const buttons = options.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'world-gate__swatch';
    button.setAttribute('aria-pressed', String(option.id === current));
    const preview = document.createElement('span');
    preview.setAttribute('aria-hidden', 'true');
    const { className, data } = look(option);
    preview.className = ('backdrop-swatch ' + className).trim();
    Object.assign(preview.dataset, data);
    const name = document.createElement('span');
    name.className = 'world-gate__swatch-name';
    name.textContent = translate(option.name);
    button.append(preview, name);
    button.onclick = () => {
      pick(option);
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    };
    return button;
  });
  return buttons;
}
