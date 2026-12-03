// What the Progress tab needs from a guide (lib/guideFormat.mjs parseGuide):
// its "I can" list and its topics with practice. A topic's index counts only
// sections that have a practice block, in guide order; GuideBody uses the
// same numbering when it saves a practice score, so both agree.
export function practiceIndexes(sections = []) {
  let n = 0
  return sections.map(s => (s.blocks.some(b => b.type === 'practice') ? n++ : null))
}

export function outlineOf(guide) {
  if (!guide) return { can: [], topics: [] }
  const blocks = [...(guide.intro || []), ...guide.sections.flatMap(s => s.blocks)]
  const can = blocks.find(b => b.type === 'checklist')?.items || []
  const idx = practiceIndexes(guide.sections)
  const topics = guide.sections
    .map((s, i) => idx[i] === null ? null : {
      index: idx[i], id: s.id, title: s.title,
      total: s.blocks.find(b => b.type === 'practice').items.length,
    })
    .filter(Boolean)
  return { can, topics }
}
