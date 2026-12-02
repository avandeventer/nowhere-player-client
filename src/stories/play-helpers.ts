// Small helpers for story `play` functions: click through to states that only exist after
// player input (a card selected, votes submitted) so they can be designed directly.

/** A CSS selector, or a selector plus which match to click (0-based). */
export type ClickStep = string | { selector: string; index: number };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForElement(root: HTMLElement, step: ClickStep, timeoutMs = 2000): Promise<HTMLElement> {
  const { selector, index } = typeof step === 'string' ? { selector: step, index: 0 } : step;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const el = root.querySelectorAll<HTMLElement>(selector)[index];
    if (el) return el;
    await pause(50);
  }
  throw new Error(`Story play: no match #${index} for "${selector}"`);
}

/** Clicks each step in turn, waiting for its element to appear first. */
export async function clickInOrder(root: HTMLElement, ...steps: ClickStep[]): Promise<void> {
  for (const step of steps) {
    (await waitForElement(root, step)).click();
    await pause(50);
  }
}
