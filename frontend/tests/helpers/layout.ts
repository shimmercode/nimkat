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
    const de = document.documentElement, bd = document.body;
    const wide = Array.from(document.querySelectorAll('body *')).filter((el) => (el as HTMLElement).scrollWidth > vw + 1).slice(0, 4).map((el) => `${el.tagName.toLowerCase()}${(el as HTMLElement).className && typeof (el as HTMLElement).className === 'string' ? '.' + (el as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join('.') : ''} sw=${(el as HTMLElement).scrollWidth}`);
    // Leaf culprits: the deepest elements whose own content (text or pseudo-element) is wider than the viewport.
    const leaves = Array.from(document.querySelectorAll('body *')).filter((el) => {
      const h = el as HTMLElement;
      if (h.scrollWidth <= vw + 1) return false;
      return !Array.from(h.children).some((c) => (c as HTMLElement).scrollWidth > vw + 1);
    }).slice(0, 4).map((el) => {
      const h = el as HTMLElement, cs = getComputedStyle(h);
      const text = (h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const cls = typeof h.className === 'string' ? h.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      return `LEAF ${h.tagName.toLowerCase()}${cls ? '.' + cls : ''} sw=${h.scrollWidth} cw=${h.clientWidth} ws=${cs.whiteSpace} text="${text}"`;
    });
    return `leaves: ${leaves.join(' || ')} :: viewport=${vw} html.sw=${de.scrollWidth} body.sw=${bd.scrollWidth} overflowing=${hits.length}: ${hits.slice(0, 6).join(' | ')} | wideScrollers: ${wide.join(' | ')}`;
  });
}
