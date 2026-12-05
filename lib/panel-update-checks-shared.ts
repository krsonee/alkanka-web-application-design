export type CheckStatus = 'ok' | 'issue'

/** One staff member's answer to one announcement. */
export type UpdateCheck = {
  updateId: string
  username: string
  displayName: string
  status: CheckStatus
  note: string
  images: string[]
  at: string
}

export type StaffAccount = { username: string; displayName: string }

/** What the owner sees: every staff answer, plus who has not answered yet. */
export type TeamChecks = { staff: StaffAccount[]; checks: UpdateCheck[] }

export const CHECK_NOTE_MAX = 4000
export const CHECK_IMAGES_MAX = 4
/** Vercel request bodies stop at 4.5 MB, so all images of one answer must fit together. */
export const CHECK_UPLOAD_MAX_BYTES = 4 * 1024 * 1024

export const checkImageUrl = (path: string) => `/api/panel/update-check/${encodeURIComponent(path.replace(/^panel-kontrol\//, ''))}`
