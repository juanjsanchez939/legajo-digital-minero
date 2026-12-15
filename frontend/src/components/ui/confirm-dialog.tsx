import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { Button } from './button';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'default',
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const esDestructivo = variant === 'destructive';

  function handleConfirm() {
    if (loading) return;
    void onConfirm();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (loading && !nextOpen) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!loading}>
        <div className="flex items-start gap-3.5">
          <div
            className={
              esDestructivo
                ? 'flex size-10 shrink-0 items-center justify-center rounded-full border border-signal-red-border bg-signal-red-soft text-signal-red'
                : 'flex size-10 shrink-0 items-center justify-center rounded-full border border-mining-100 bg-mining-50 text-mining-900'
            }
            aria-hidden="true"
          >
            {esDestructivo ? (
              <AlertTriangle size={20} strokeWidth={1.75} />
            ) : (
              <Info size={20} strokeWidth={1.75} />
            )}
          </div>
          <DialogHeader className="flex-1 pr-4">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => handleOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={esDestructivo ? 'destructive' : 'default'}
            disabled={loading}
            onClick={handleConfirm}
          >
            {loading && (
              <Loader2
                size={15}
                strokeWidth={1.75}
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
