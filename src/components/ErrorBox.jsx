import { useConverter } from '../context/ConverterContext'

const ErrorBox = () => {
  const { status } = useConverter()
  if (!status.error) return null
  return (
    <div className="error" role="alert">
      <strong>{status.error.message}</strong>
    </div>
  )
}

export default ErrorBox
