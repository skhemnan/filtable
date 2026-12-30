// Serves the Netlify Functions under /api during `npm run dev`, so no Netlify CLI is needed locally.
const toRequest = async req => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return new Request(`http://localhost${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
  })
}

export const apiDevServer = routes => ({
  name: 'filtable-api-dev',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = req.url.split('?')[0]
      const load = routes[path]
      if (!load) return next()
      const handler = await load()
      const response = await handler(await toRequest(req))
      res.statusCode = response.status
      response.headers.forEach((value, name) => res.setHeader(name, value))
      res.end(Buffer.from(await response.arrayBuffer()))
    })
  },
})
