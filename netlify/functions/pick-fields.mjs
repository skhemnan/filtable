import { handlePickFields } from '../../server/pickFields.js'

export default request => handlePickFields(request)

export const config = { path: '/api/pick-fields' }
