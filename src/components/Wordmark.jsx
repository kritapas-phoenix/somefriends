import { Link } from 'react-router-dom'
import { APP_NAME } from '../lib/config'

export default function Wordmark() {
  return (
    <Link to="/" className="wordmark" aria-label={`${APP_NAME} home`}>
      <span className="wordmark-mark" aria-hidden="true" />
      <span>{APP_NAME}</span>
    </Link>
  )
}