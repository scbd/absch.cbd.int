import { describe, expect, it } from 'vitest'
import {
  clearUnselectedAssessments,
  mergeAssessments,
  type EbsaAssessment
} from '~/views/forms/edit/chm/marine-ebsa-assessments'

const translate = (key: string): string => `title ${key}`

// Shape returned by the API: no `selected` and no `title`.
function buildSavedAssessments (): EbsaAssessment[] {
  return ['high', 'high', 'high', 'medium', 'medium', 'low', 'noInformation'].map((level, index) => ({
    identifier: `criteria${index + 1}`,
    level,
    justification: { en: `justification ${index + 1}` }
  }))
}

describe('mergeAssessments', () => {
  it('keeps and ticks the ratings of a saved record', () => {
    const merged = mergeAssessments(buildSavedAssessments(), translate)

    expect(merged).toEqual(buildSavedAssessments().map((row, index) => ({
      ...row,
      title: `title c${index + 1}`,
      selected: true
    })))
  })

  it('returns seven blank, unticked rows for a new record', () => {
    const merged = mergeAssessments(undefined, translate)

    expect(merged.map((row) => row.identifier)).toEqual([
      'criteria1', 'criteria2', 'criteria3', 'criteria4', 'criteria5', 'criteria6', 'criteria7'
    ])
    expect(merged.every((row) => row.selected === false && row.level === undefined)).toBe(true)
  })

  it('ticks a row that only has a justification, not one that is empty', () => {
    const [first, second] = mergeAssessments([
      { identifier: 'criteria1', justification: { en: 'text' } },
      { identifier: 'criteria2', justification: { en: '' } }
    ], translate)

    expect(first.selected).toBe(true)
    expect(second.selected).toBe(false)
  })

  it('keeps the current checkbox state when merged again', () => {
    const rows = mergeAssessments(buildSavedAssessments(), translate)
    rows[0].selected = false
    rows[1].level = undefined
    rows[1].justification = undefined

    const merged = mergeAssessments(rows, translate)

    expect(merged[0].selected).toBe(false)
    expect(merged[1].selected).toBe(true)
  })
})

describe('clearUnselectedAssessments', () => {
  it('keeps the ratings of rows loaded from the API', () => {
    const rows = buildSavedAssessments()

    clearUnselectedAssessments(rows)

    expect(rows).toEqual(buildSavedAssessments())
  })

  it('clears only the row the user unticked', () => {
    const rows = mergeAssessments(buildSavedAssessments(), translate)
    rows[1].selected = false

    clearUnselectedAssessments(rows)

    expect(rows[1].level).toBeUndefined()
    expect(rows[1].justification).toBeUndefined()
    expect(rows.filter((row) => row.level && row.justification)).toHaveLength(6)
  })

  it('accepts a record without assessments', () => {
    expect(() => { clearUnselectedAssessments(undefined) }).not.toThrow()
  })
})
