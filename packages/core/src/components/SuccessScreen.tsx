/** @jsxImportSource preact */
import { useStore } from '../store'
import { IconCheckCircle } from '../icons'

export function SuccessScreen() {
  const store = useStore()

  return (
    <div class="of-success">
      <div class="of-success-badge">
        <IconCheckCircle />
      </div>
      <h3>Thanks — your feedback was sent.</h3>
      <button type="button" class="of-submit" onClick={store.close}>
        Done
      </button>
    </div>
  )
}
