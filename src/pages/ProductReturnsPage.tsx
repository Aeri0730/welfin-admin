import { useParams } from 'react-router';
import { useProducts, useReturnHistory } from '@/api/queries';
import { RETURN_KIND_LABEL, type ReturnHistoryItem, type ReturnKind } from '@/api/types';
import { Card, EmptyState, ErrorBox, PageHeader, Skeleton } from '@/components/ui';
import { combinedReasonSlices, isReturnOf, reasonSlices, type ReasonSlice } from '@/features/returns/productReturns';
import { ReasonDonut } from '@/features/returns/ReasonDonut';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/format';
import * as s from './pages.css';
import * as styles from './ProductReturnsPage.css';

/** 기준 정보에서 제품을 누르면 새 창으로 뜨는 화면: 그 제품의 회수 사유 그래프 */
export function ProductReturnsPage() {
  const { productId } = useParams();
  const products = useProducts();
  const history = useReturnHistory();

  const error = products.error ?? history.error;
  if (error) return <ErrorBox error={error} />;
  if (!products.data || !history.data) return <Skeleton height={320} />;

  const product = products.data.find((p) => String(p.id) === productId);
  if (!product) return <EmptyState title="제품을 찾을 수 없어요" />;

  const items = history.data.filter((item) => isReturnOf(product, item));
  return (
    <div className={s.stack}>
      <PageHeader title={product.name} description={`${product.sku} · ${summarize(items)}`} />
      <div className={styles.reasonGrid}>
        <ReasonCard name="반품" slices={reasonSlices(items, 'return')} />
        <ReasonCard name="교환" slices={reasonSlices(items, 'exchange')} />
        <ReasonCard name="반품·교환 통합" slices={combinedReasonSlices(items)} note="단순변심과 오배송·지연은 기타에 포함했어요" />
      </div>
    </div>
  );
}

function ReasonCard({ name, slices, note }: { name: string; slices: ReasonSlice[]; note?: string }) {
  const title = `${name} 사유`;
  return (
    <Card title={title} className={styles.reasonCard}>
      {slices.length === 0 ? (
        <EmptyState title={`${name} 내역이 없어요`} />
      ) : (
        <ReasonDonut title={title} slices={slices} />
      )}
      {note && <p className={cx(s.listMeta, styles.note)}>{note}</p>}
    </Card>
  );
}

/** '회수 12건 (반품 8 · 교환 3 · 구분 없음 1)' */
function summarize(items: ReturnHistoryItem[]): string {
  const countOf = (kind: ReturnKind | null) => items.filter((item) => item.kind === kind).length;
  const parts = [
    ...(Object.keys(RETURN_KIND_LABEL) as ReturnKind[]).map((kind) => ({ label: RETURN_KIND_LABEL[kind], count: countOf(kind) })),
    { label: '구분 없음', count: countOf(null) },
  ].filter((part) => part.count > 0);
  const detail = parts.map((part) => `${part.label} ${formatNumber(part.count)}`).join(' · ');
  return `회수 ${formatNumber(items.length)}건${detail && ` (${detail})`}`;
}
