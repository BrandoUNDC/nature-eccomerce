import { describe, expect, it } from 'vitest';
import {
  assertValidProductNumbers,
  computeStockStatus,
  slugify,
} from '../domain/entities/catalog';

describe('Catalog Domain Rules', () => {
  it('computes stock status thresholds accurately (RF-02)', () => {
    expect(computeStockStatus(0)).toBe('OUT_OF_STOCK');
    expect(computeStockStatus(1)).toBe('LOW_STOCK');
    expect(computeStockStatus(5)).toBe('LOW_STOCK');
    expect(computeStockStatus(6)).toBe('AVAILABLE');
  });

  it('normalizes accents and punctuation in slugs', () => {
    expect(slugify('Aceite de Orégano · 30 ml')).toBe('aceite-de-oregano-30-ml');
    expect(slugify('Infusión Muña & Lavanda')).toBe('infusion-muna-lavanda');
  });

  it('rejects non-positive price or negative/decimal stock', () => {
    expect(() => assertValidProductNumbers(0, 10)).toThrow();
    expect(() => assertValidProductNumbers(-5, 10)).toThrow();
    expect(() => assertValidProductNumbers(25, -1)).toThrow();
    expect(() => assertValidProductNumbers(25, 2.5)).toThrow();
    expect(() => assertValidProductNumbers(35.5, 0)).not.toThrow();
  });
});
