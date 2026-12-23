export interface EbsaAssessment {
  identifier: string
  title?: string
  // Checkbox state of the edit form. Published records do not have it.
  selected?: boolean
  level?: string
  justification?: Record<string, string>
}

// Suffix shared by the stored identifiers (criteria1) and the label keys (c1).
const CRITERIA = ['1', '2', '3', '4', '5', '6', '7']

function hasRating (assessment?: EbsaAssessment): boolean {
  const texts = Object.values(assessment?.justification ?? {})

  return Boolean(assessment?.level) || texts.some(Boolean)
}

// One row per EBSA criterion, keeping what the record already holds.
// The form must keep using the row object as v-for key: v-vue-ng binds its
// handlers once, so a reused row would write to a stale object.
export function mergeAssessments (
  saved: EbsaAssessment[] | undefined,
  translate: (key: string)=> string
): EbsaAssessment[] {
  return CRITERIA.map((criterion) => {
    const identifier = `criteria${criterion}`
    const assessment = saved?.find((row) => row.identifier === identifier)

    return {
      ...assessment,
      identifier,
      title: translate(`c${criterion}`),
      selected: assessment?.selected ?? hasRating(assessment)
    }
  })
}

// Only an explicit false means the user unticked the criterion: rows loaded
// from the API have no `selected` and must keep their rating.
export function clearUnselectedAssessments (assessments?: EbsaAssessment[]): void {
  for (const assessment of assessments ?? []) {
    if (assessment.selected === false) {
      assessment.level = undefined
      assessment.justification = undefined
    }
  }
}
