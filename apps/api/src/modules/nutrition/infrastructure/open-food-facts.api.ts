import { readFileSync } from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type AppConfig } from '../../../shared/config/config.js';
import type { OpenFoodFactsApi } from '../domain/ports.js';

/** src/modules/nutrition/infrastructure and its dist twin are both four levels under apps/api. */
const version = (
  JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

/** The fields our product needs (domain offProduct), so the answer stays small. */
const FIELDS = [
  'code',
  'product_name',
  'product_name_ru',
  'product_name_kk',
  'product_name_en',
  'brands',
  'quantity',
  'nutriments',
].join(',');

/**
 * GET /api/v2/product/{code} of Open Food Facts (task 041). They ask every app to name itself and
 * a contact in the User-Agent; the nutrients come back nested, ours are flat as in the export.
 */
@Injectable()
export class HttpOpenFoodFactsApi implements OpenFoodFactsApi {
  private readonly userAgent: string;

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {
    const { contact } = config.openFoodFacts;
    this.userAgent = `Athletic/${version}${contact ? ` (${contact})` : ''}`;
  }

  async product(barcode: string): Promise<Record<string, unknown> | null> {
    const url = `${this.config.openFoodFacts.url}/api/v2/product/${barcode}?fields=${FIELDS}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Open Food Facts: ${String(res.status)}`);
    const body = (await res.json()) as {
      status?: number;
      product?: { nutriments?: Record<string, unknown> } & Record<string, unknown>;
    };
    if (body.status !== 1 || !body.product) return null;
    const { nutriments, ...product } = body.product;
    return { code: barcode, ...product, ...nutriments };
  }
}
