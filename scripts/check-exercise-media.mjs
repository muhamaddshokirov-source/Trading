import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const exerciseFile = resolve(process.cwd(), 'src/data/exercises.ts')
const source = readFileSync(exerciseFile, 'utf8').split('export const MUSCLES =', 1)[0]
const rows = [...source.matchAll(/\{\s*id:'([^']+)'([^\n]*)/g)]
const problems = []
const exerciseIds = new Set()

function valueFor(line, key) {
  const mediaMatch = line.match(new RegExp(`\\b${key}:media\\('([^']*)'\\)`))
  if (mediaMatch) return `/exercise-media/${mediaMatch[1]}`
  const match = line.match(new RegExp(`\\b${key}:'([^']*)'`))
  return match?.[1]
}

for (const [, id, line] of rows) {
  if (exerciseIds.has(id)) problems.push(`${id}: duplicate exercise id`)
  exerciseIds.add(id)

  const image = valueFor(line, 'image')
  if (!image || !image.startsWith('/exercise-media/')) {
    problems.push(`${id}: image must use a local /exercise-media/ asset`)
  } else if (!existsSync(resolve(process.cwd(), 'public', image.slice(1)))) {
    problems.push(`${id}: missing image file ${image}`)
  }

  const localVideo = valueFor(line, 'video')
  const externalVideo = valueFor(line, 'videoUrl')
  if (!localVideo && !externalVideo) {
    problems.push(`${id}: no how-to video is configured`)
    continue
  }

  if (localVideo) {
    if (!localVideo.startsWith('/exercise-media/videos/')) {
      problems.push(`${id}: local video must use /exercise-media/videos/`)
    } else if (!existsSync(resolve(process.cwd(), 'public', localVideo.slice(1)))) {
      problems.push(`${id}: missing video file ${localVideo}`)
    }
  }

  if (externalVideo) {
    try {
      const url = new URL(externalVideo)
      const videoId = url.searchParams.get('v')
      if (url.hostname !== 'www.youtube.com' || url.pathname !== '/watch' || !videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        problems.push(`${id}: expected a direct YouTube watch URL, received ${externalVideo}`)
      }
    } catch {
      problems.push(`${id}: invalid video URL ${externalVideo}`)
    }
  }
}

if (rows.length === 0) problems.push('No exercise entries were found')
if (problems.length) {
  console.error('Exercise media check failed:')
  for (const problem of problems) console.error(`- ${problem}`)
  process.exitCode = 1
} else {
  const localCount = rows.filter(([, , line]) => Boolean(valueFor(line, 'video'))).length
  const externalCount = rows.filter(([, , line]) => Boolean(valueFor(line, 'videoUrl'))).length
  console.log(`Exercise media OK: ${rows.length} entries, all with a local image and how-to video (${localCount} local MP4, ${externalCount} YouTube).`)
}
