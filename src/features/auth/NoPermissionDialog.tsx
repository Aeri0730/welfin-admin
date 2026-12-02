import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';

export function NoPermissionDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="권한이 없습니다"
      footer={<Button onClick={onClose}>확인</Button>}
    >
      이 메뉴는 볼 수 있는 권한이 없어요.
    </Dialog>
  );
}
