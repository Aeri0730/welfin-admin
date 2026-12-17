import { usePatchSettlement } from '@/api/queries';
import { settlementIsPaid, settlementTotal, type Settlement } from '@/api/types';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Toast';
import { Badge } from '@/components/ui';
import { formatDateLabel, today } from '@/lib/format';

/** 입금 완료일 칩. 완료 전이면 완료 버튼을 보여준다 */
export function PaidOnCell({ item }: { item: Settlement }) {
  if (item.paidOn) return <Badge tone="green">{formatDateLabel(item.paidOn)} 완료</Badge>;
  // 완료일 칸이 생기기 전에 입금이 끝난 건. 실제 날짜를 몰라 수정 창에서 직접 넣는다
  if (settlementIsPaid(item)) return <Badge tone="green">입금 완료</Badge>;
  return <CompletePaymentButton item={item} />;
}

/** 입금 금액을 총 금액으로 채우고 완료일을 오늘로 저장한다 */
function CompletePaymentButton({ item }: { item: Settlement }) {
  const toast = useToast();
  const save = usePatchSettlement();

  const handleComplete = () =>
    save.mutate(
      { id: item.id, paidOn: today(), receivedAmount: Math.max(item.receivedAmount, settlementTotal(item)) },
      {
        onSuccess: () => toast('전액 입금으로 저장했어요'),
        onError: (error) => toast(error.message),
      },
    );

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={save.isPending}
      onClick={(e) => {
        // 행 클릭으로 열리는 수정 창은 띄우지 않는다
        e.stopPropagation();
        handleComplete();
      }}
      aria-label={`${item.seller} ${item.productText} 입금 완료`}
    >
      완료
    </Button>
  );
}
