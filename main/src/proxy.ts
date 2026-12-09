import type { Server } from 'http'
import { app, net, session } from 'electron'
import type { Logger } from './RemoteLogger'
import { gggExchangeQuotes } from './GggExchange'

const PROXY_HOSTS = [
  { host: 'www.pathofexile.com', official: true },
  { host: 'ru.pathofexile.com', official: true },
  { host: 'pathofexile.tw', official: true },
  { host: 'poe.kakaogames.com', official: true },
  { host: 'poe.ninja', official: false },
  { host: 'www.poeprices.info', official: false },
]

export class HttpProxy {
  constructor (
    server: Server,
    logger: Logger
  ) {
    server.addListener('request', (req, res) => {
      if (!req.url?.startsWith('/proxy/')) return
      if (req.url.startsWith('/proxy/faustus-reference?')) {
        const query = new URLSearchParams(req.url.slice('/proxy/faustus-reference?'.length))
        const source = query.get('source')
        const league = query.get('league')
        const category = query.get('category')
        if (req.method !== 'GET' || !league || !/^[a-z\d][a-z\d '-]{0,99}$/i.test(league)) {
          res.writeHead(400).end()
          return
        }
        if (source === 'ggg') {
          void gggExchangeQuotes(league).then(snapshot => {
            if (!snapshot) {
              res.writeHead(502).end()
              return
            }
            res.writeHead(200, {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-store'
            }).end(JSON.stringify(snapshot))
          }).catch(() => res.writeHead(502).end())
          return
        }
        if (source !== 'wealthy' || !category || !/^[a-z][a-z -]{0,49}$/i.test(category)) {
          res.writeHead(400).end()
          return
        }
        const url = `https://wealthyexile.com/economy?${new URLSearchParams({ league, category })}`
        void net.fetch(url, {
          credentials: 'omit',
          redirect: 'error',
          signal: AbortSignal.timeout(12000)
        }).then(async (response) => {
          if (!response.ok) {
            res.writeHead(response.status).end()
            return
          }
          const html = await response.text()
          res.writeHead(200, {
            'content-type': 'text/plain; charset=utf-8',
            'x-content-type-options': 'nosniff'
          }).end(html)
        }).catch(() => res.writeHead(502).end())
        return
      }
      if (req.url.startsWith('/proxy/faustus?')) {
        const league = new URLSearchParams(req.url.slice('/proxy/faustus?'.length)).get('league')
        if (req.method !== 'GET' || !league || league.length > 100) {
          res.writeHead(400).end()
          return
        }
        const query = new URLSearchParams({ league, game: 'poe1' })
        void net.fetch(`https://api.poe.watch/exchange/ratios?${query}`, {
          credentials: 'omit',
          redirect: 'error',
          cache: 'no-cache',
          signal: AbortSignal.timeout(12000)
        }).then(async (response) => {
          if (!response.ok) {
            res.writeHead(response.status).end()
            return
          }
          const json = await response.text()
          res.writeHead(200, {
            'content-type': 'application/json',
            'cache-control': 'no-cache'
          }).end(json)
        }).catch(() => res.writeHead(502).end())
        return
      }
      const host = req.url.split('/', 3)[2]

      const official = PROXY_HOSTS.find(entry => entry.host === host)?.official
      if (official === undefined) return req.destroy()

      for (const key in req.headers) {
        if (key.startsWith('sec-') || key === 'host' || key === 'origin' || key === 'content-length') {
          delete req.headers[key]
        }
      }

      const proxyReq = net.request({
        url: 'https://' + req.url.slice('/proxy/'.length),
        method: req.method,
        headers: {
          ...req.headers,
          'user-agent': app.userAgentFallback
        },
        useSessionCookies: true,
        referrerPolicy: 'no-referrer-when-downgrade'
      })
      proxyReq.addListener('response', (proxyRes) => {
        const resHeaders = { ...proxyRes.headers }
        // `net.request` returns an already decoded body
        delete resHeaders['content-encoding']
        res.writeHead(proxyRes.statusCode, proxyRes.statusMessage, resHeaders)
        ;(proxyRes as unknown as NodeJS.ReadableStream).pipe(res)
      })
      proxyReq.addListener('error', (err) => {
        logger.write(`error [cors-proxy] ${err.message} (${host})`)
        res.destroy(err)
      })
      req.pipe(proxyReq as unknown as NodeJS.WritableStream)
    })

    session.defaultSession.webRequest.onHeadersReceived((details, next) => {
      // Cloudflare sets cookies with Partitioned attribute, however `net.request` API
      // doesn't provide a way to specify partition key, so we simply remove it.
      const cookies = details.responseHeaders?.['set-cookie']
      if (cookies) {
        details.responseHeaders!['set-cookie'] = cookies.map(cookie => {
          return cookie.split(';')
            .filter(part => part.trim().toLowerCase() !== 'partitioned')
            .join(';')
        })
      }
      next({ responseHeaders: details.responseHeaders })
    })
  }
}
