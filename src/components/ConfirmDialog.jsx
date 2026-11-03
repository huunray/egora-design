import { AlertTriangle, Send } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';

// Yes/no confirmation. tone="danger" for destructive actions, "primary" for submit-style ones.
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Recycle', onConfirm, onCancel, tone = 'danger' }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={message}
      icon={tone === 'danger' ? AlertTriangle : Send}
      tone={tone === 'danger' ? 'danger' : 'neutral'}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} block={false} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
