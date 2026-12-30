import { useConverter } from '../context/ConverterContext'
import { explainError } from '../lib/explain'

const ErrorBox = () => {
  const { status } = useConverter()
  const explained = explainError(status.error)
  if (!explained) return null
  return (
    <div className="error" role="alert">
      <strong>{explained.title}</strong>
      {explained.detail && <p>{explained.detail}</p>}
      {explained.fix && (
        <p>
          <b>Try:</b> {explained.fix}
        </p>
      )}
      {explained.apiSaid && <p className="api-said">The API said: "{explained.apiSaid}"</p>}
    </div>
  )
}

export default ErrorBox
