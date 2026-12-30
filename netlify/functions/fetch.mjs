import { handleFetch } from '../../server/proxy.js'

export default request => handleFetch(request)

export const config = { path: '/api/fetch' }
