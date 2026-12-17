import { test, expect } from 'vitest'
import { totalCost, perPerson, dailyAverage, remaining } from './budget'
test('budget math', () => {
  const t = totalCost({ transport: 1000, stay: 2000, food: 500, activities: 300, misc: 200 })
  expect(t).toBe(4000); expect(perPerson(t, 4)).toBe(1000); expect(dailyAverage(t, 2)).toBe(2000); expect(remaining(5000, t)).toBe(1000)
  expect(perPerson(t, 0)).toBe(0)
})
