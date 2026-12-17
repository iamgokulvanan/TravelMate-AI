export interface Budget { travelers: number; days: number; transport: number; stay: number; food: number; activities: number; misc: number; total: number }
export const totalCost = (b: Pick<Budget,'transport'|'stay'|'food'|'activities'|'misc'>) => b.transport + b.stay + b.food + b.activities + b.misc
export const perPerson = (t: number, n: number) => (n > 0 ? t / n : 0)
export const dailyAverage = (t: number, d: number) => (d > 0 ? t / d : 0)
export const remaining = (limit: number, spent: number) => limit - spent
export const isOverBudget = (limit: number, spent: number) => spent > limit
