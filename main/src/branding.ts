import path from 'node:path'

export const APP_NAME = 'Awakened PoE Trade Faustus'
export const APP_ICON = path.join(
  __dirname,
  process.env.VITE_DEV_SERVER_URL ? '../../renderer/public' : '.',
  process.platform === 'win32' ? 'faustus.ico' : 'faustus.png'
)
