import type { ServerEvents } from '../server'
import { app } from 'electron'
import fs from 'fs/promises'
import path from 'path'
import { readFaustusView } from '../../../ipc/faustus-view'

export class ConfigStore {
  private isTmpFile = false
  private cfgPath = path.join(app.getPath('userData'), 'apt-data', 'config.json')
  private faustusViewPath = path.join(path.dirname(this.cfgPath), 'faustus-view.json')
  private saveFaustusView = Promise.resolve()

  constructor (server: ServerEvents) {
    server.onEventAnyClient('CLIENT->MAIN::save-config', (cfg) => {
      this.save(cfg.contents, cfg.isTemporary)
      server.sendEventTo('broadcast', {
        name: 'MAIN->CLIENT::config-changed',
        payload: { contents: cfg.contents }
      })
    })
    server.onEventAnyClient('CLIENT->MAIN::save-faustus-view', value => {
      const view = readFaustusView(value)
      this.saveFaustusView = this.saveFaustusView.then(async () => {
        const staging = this.faustusViewPath + '.tmp'
        await fs.mkdir(path.dirname(this.faustusViewPath), { recursive: true })
        await fs.writeFile(staging, JSON.stringify(view))
        await fs.rename(staging, this.faustusViewPath)
      }).catch(() => {})
      server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::faustus-view-changed', payload: view })
    })
  }

  async load (): Promise<string | null> {
    let contents: string | null = null
    try {
      contents = await fs.readFile(this.cfgPath, 'utf8')
    } catch {}
    return contents
  }

  async loadFaustusView () {
    try {
      return readFaustusView(JSON.parse(await fs.readFile(this.faustusViewPath, 'utf8')))
    } catch {
      return readFaustusView(undefined)
    }
  }

  private async save (contents: string, tmp: boolean) {
    if (process.env.VITE_DEV_SERVER_URL) return

    if (tmp && !this.isTmpFile) {
      this.cfgPath += '.tmp'
      this.isTmpFile = true
    }
    try {
      await fs.mkdir(path.dirname(this.cfgPath), { recursive: true })
      await fs.writeFile(this.cfgPath, contents)
    } catch {
      app.exit(1)
    }
  }
}
