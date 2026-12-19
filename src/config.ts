// The web app address from Apps Script (Deploy > Manage deployments). It ends in /exec.
const SHEET_URL = ''

export const SHEET_API: string = import.meta.env.VITE_SHEET_API || SHEET_URL
