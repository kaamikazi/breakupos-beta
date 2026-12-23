// The dating form schemas pull in zod (~60 kB gzipped). Forms only need them on
// submit, so client components load them on demand instead of at page load.
// The promise is shared, so warming it early and awaiting it later costs one download.
let schemas: Promise<typeof import('@/lib/dating')> | null = null

export function loadDatingSchemas() {
  schemas ??= import('@/lib/dating')
  return schemas
}
