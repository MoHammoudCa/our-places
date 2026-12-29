// Everything to change when you make this site your own is in this file.

// 1. The web app address from Apps Script (Deploy > Manage deployments). It ends in /exec.
// The address alone opens nothing: the script answers only to the passcode, which is never kept in this code.
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxoV-mx4Bjx1cOsiO0e_FMQMUzYKouDZt6WvA8U08JMxCWcQGAL03c2a4UgHswvFY0MmQ/exec'

// 2. The people who use it. The sign-in screen offers these names.
export const PEOPLE = [
  { name: 'Mhmd', color: '#FFE14D', tilt: -8 },
  { name: 'Rimo', color: '#FF9EBB', tilt: 7 },
]

export const SHEET_API: string = import.meta.env.VITE_SHEET_API || SHEET_URL
