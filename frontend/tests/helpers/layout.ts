import type { Page } from '@playwright/test';

// Diagnostic helper for overflow assertions. It does not change any condition: it only names the
// widest elements that extend past the viewport, so a failure says which element overflows.
export async function overflowCulprits(page: Page): Promise<string> {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const hits: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > vw + 1) {
        const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
        hits.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''} right=${Math.round(r.right)}`);
      }
    }
    return `viewport=${vw} overflowing=${hits.length}: ${hits.slice(0, 6).join(' | ')}`;
  });
}
