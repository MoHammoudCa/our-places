// The web app address from Apps Script (Deploy > Manage deployments). It ends in /exec.
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxoV-mx4Bjx1cOsiO0e_FMQMUzYKouDZt6WvA8U08JMxCWcQGAL03c2a4UgHswvFY0MmQ/exec'

export const SHEET_API: string = import.meta.env.VITE_SHEET_API || SHEET_URL
