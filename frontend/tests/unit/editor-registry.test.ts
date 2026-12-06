import {describe,it,expect} from 'vitest';
import {registry, categories} from '../../src/blocks/registry';
import {defaultHomeSchema} from '../../src/blocks/homeSchema';

/* Field types the Inspector can actually render (incl. the media library picker). */
const SUPPORTED_FIELD_TYPES = new Set(['text','number','textarea','toggle','select','tags','list','media']);

describe('editor registry integrity', () => {
  it('exposes every block with label, category, component and renderable field types', () => {
    const types = Object.keys(registry);
    expect(types.length).toBeGreaterThan(20);
    for (const [type, spec] of Object.entries(registry)) {
      expect(spec.label, `label of ${type}`).toBeTruthy();
      expect(categories, `category of ${type}`).toContain(spec.category);
      expect(typeof spec.component, `component of ${type}`).toBe('function');
      expect(spec.defaults, `defaults of ${type}`).toBeTruthy();
      for (const f of spec.fields || []) {
        expect(SUPPORTED_FIELD_TYPES.has(f.type), `field ${type}.${f.key} type`).toBe(true);
        if (f.type === 'list') expect(Array.isArray(f.fields), `${type}.${f.key} item fields`).toBe(true);
        if (f.type === 'select') expect(Array.isArray(f.options), `${type}.${f.key} options`).toBe(true);
      }
    }
  });

  it('keeps the intro-video placeholder text-free by default and wired to the media library', () => {
    const spec = registry['intro-video'];
    expect(spec, 'intro-video block registered').toBeTruthy();
    expect(spec.defaults.heading).toBe('');
    expect(spec.defaults.poster).toBe('');
    expect(spec.defaults.videoHref).toBe('');
    expect(spec.fields.find((f) => f.key === 'poster')?.type).toBe('media');
    expect(spec.fields.find((f) => f.key === 'heading')?.type).toBe('text');
  });

  it('places intro-video right after the hero in the default home schema', () => {
    const types = defaultHomeSchema().root.children.map((c) => c.type);
    expect(types.indexOf('intro-video')).toBe(types.indexOf('hero') + 1);
    expect(types.filter((t) => t === 'intro-video')).toHaveLength(1);
  });
});
