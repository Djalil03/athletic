import { DISHES } from './dishes.js';
import { PRODUCTS } from './products.js';

export type { SeedFood } from './types.js';
/** Our own base of foods and dishes (task 040). */
export const SEED_FOODS = [...PRODUCTS, ...DISHES];
