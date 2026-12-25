// SPDX-License-Identifier: MPL-2.0
import { helpTip, wireHelpTips, unwireHelpTips } from '../components/help-tip.ts';

export function paintLabShell(view: HTMLElement, html: string, cleanups: Array<() => void>): void {
  view.innerHTML = html;
  wireHelpTips(view);
  cleanups.push(() => unwireHelpTips(view));
}

export function labHeadingTip(text: string): string {
  const tip = helpTip(text);
  return `<span class="help-tip-host lab-heading-tip">${tip.button}${tip.pop}</span>`;
}
