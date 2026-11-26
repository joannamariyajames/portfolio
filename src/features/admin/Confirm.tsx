import { useId } from 'react'
import { Dialog } from '../../components/Dialog'

interface Props {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function Confirm({ open, title, body, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const id = useId()
  return (
    <Dialog open={open} onClose={onCancel} labelledBy={id} className="dialog--confirm">
      <div className="confirm">
        <h2 id={id}>{title}</h2>
        <p>{body}</p>
        <div className="confirm__actions">
          <button type="button" className="button button--ghost" onClick={onCancel} autoFocus>Cancel</button>
          <button type="button" className="button button--danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </div>
      </div>
    </Dialog>
  )
}
