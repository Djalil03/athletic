/** Kilograms without trailing zeros: 32.5, 15, 1.25 */
export const kg = (value: number) => (Math.round(value * 100) / 100).toString().replace('.', ',');
