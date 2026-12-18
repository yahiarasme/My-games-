// Cloudflare Worker in front of the static assets, only for room links (/r/*; see
// wrangler.jsonc run_worker_first). Link-preview crawlers (WhatsApp, Messenger, X)
// do not run JavaScript, so the room code has to be in the HTML they receive.
// It rewrites the preview tags of index.html with the code from the URL and changes
// nothing else: no database lookup, no other data.

const ROOM = /^\/r\/([A-Za-z0-9]{6})(?:\/settings)?\/?$/

class SetContent {
  constructor(value) { this.value = value }
  element(el) { el.setAttribute('content', this.value) }
}

class SetText {
  constructor(value) { this.value = value }
  element(el) { el.setInnerContent(this.value) }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const res = await env.ASSETS.fetch(request)
    const match = url.pathname.match(ROOM)
    if (!match || !(res.headers.get('content-type') ?? '').includes('text/html')) return res

    const code = match[1].toUpperCase()
    const title = `تعالى العب معايا قِشطة 🎲 · كود الأوضة ${code}`
    const description = `كود الأوضة ${code}. دوس على اللينك وادخل الأوضة على طول من موبايلك.`
    const roomUrl = `${url.origin}/r/${code}`

    return new HTMLRewriter()
      .on('title', new SetText(title))
      .on('meta[property="og:title"]', new SetContent(title))
      .on('meta[name="twitter:title"]', new SetContent(title))
      .on('meta[property="og:description"]', new SetContent(description))
      .on('meta[name="twitter:description"]', new SetContent(description))
      .on('meta[name="description"]', new SetContent(description))
      .on('meta[property="og:url"]', new SetContent(roomUrl))
      .transform(res)
  },
}
