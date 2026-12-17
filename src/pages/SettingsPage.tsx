import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  useCreatePartner,
  useCreateProduct,
  useCreateSalesChannel,
  useDeletePartner,
  useDeleteProduct,
  useDeleteSalesChannel,
  usePartners,
  useProducts,
  useReturnHistory,
  useSalesChannels,
  useSetPartnerActive,
  useSetProductActive,
  useSetSalesChannelActive,
} from '@/api/queries';
import { PRODUCT_CATEGORY_LABEL, type Product, type ProductCategory } from '@/api/types';
import { ALL_PARTNERS, matchesPartner } from '@/features/inventory/productPartner';
import { ProductPartnerField } from '@/features/inventory/ProductPartnerField';
import { PartnerFilter } from '@/features/inventory/PartnerFilter';
import { isReturnOf, productReturnsPath } from '@/features/returns/productReturns';
import { ProductEditDialog } from '@/features/inventory/ProductEditDialog';
import { WarehouseSection } from '@/features/inventory/WarehouseSection';
import { DEFAULT_SAFETY_STOCK } from '@/features/inventory/useStockMatrix';
import { Button } from '@/components/Button';
import { SelectField, TextField } from '@/components/Field';
import { useToast } from '@/components/Toast';
import { Badge, Card, EmptyState, ErrorBox, PageHeader } from '@/components/ui';
import { useProfile } from '@/features/auth/session';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/format';
import { matchesKeyword } from '@/lib/search';
import * as s from './pages.css';
import * as styles from './SettingsPage.css';

export function SettingsPage() {
  const { data: profile } = useProfile();
  const isAdmin = profile?.role === 'admin';

  return (
    <div className={s.stack}>
      <PageHeader
        title="기준 정보"
        description={isAdmin ? '제품과 창고·매입처·판매처를 관리해요' : '기준 정보는 관리자만 수정할 수 있어요'}
      />
      <div className={s.twoColumn}>
        <ProductSection isAdmin={isAdmin} />
        <div className={s.stack}>
          <WarehouseSection isAdmin={isAdmin} />
          <PartnerSection isAdmin={isAdmin} />
          <SalesChannelSection isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  );
}

function ProductSection({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const products = useProducts();
  const createProduct = useCreateProduct();
  const setActive = useSetProductActive();
  const deleteProduct = useDeleteProduct();

  /** 삭제는 두 번 눌러서 (다른 화면과 같은 방식). 처음 누르면 '정말 삭제' 로 바뀐다 */
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const handleDelete = (id: number, productName: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    deleteProduct.mutate(id, {
      onSuccess: () => toast(`${productName}을(를) 삭제했어요`),
      onSettled: () => setConfirmDeleteId(null),
    });
  };

  const [sku, setSku] = useState('');
  const [productKeyword, setProductKeyword] = useState('');
  const [partnerFilter, setPartnerFilter] = useState(ALL_PARTNERS);
  const [name, setName] = useState('');
  const [safetyStock, setSafetyStock] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('etc');
  const [editing, setEditing] = useState<Product | null>(null);

  const returnHistory = useReturnHistory();
  const hasReturns = (product: Product) => (returnHistory.data ?? []).some((item) => isReturnOf(product, item));

  const visibleProducts = (products.data ?? [])
    .filter((p) => matchesPartner(p, partnerFilter))
    .filter((p) => matchesKeyword(productKeyword, [p.name, p.sku, p.ezadminCode, p.partnerName]));

  const canSubmit = sku.trim() && name.trim();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    createProduct.mutate(
      {
        sku: sku.trim(),
        name: name.trim(),
        safetyStock: Number(safetyStock) || DEFAULT_SAFETY_STOCK,
        unitCost: Number(unitCost) || 0,
        category,
        partnerName: partnerName.trim() || null,
      },
      {
        onSuccess: () => {
          toast(`${name.trim()}을(를) 추가했어요`);
          setSku('');
          setName('');
          setSafetyStock('');
          setUnitCost('');
          setPartnerName('');
        },
      },
    );
  };

  return (
    <Card title={`제품 ${products.data ? products.data.length : ''}`}>
      {isAdmin && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formGrid}>
            <TextField label="제품명" placeholder="예: 미니 선풍기 화이트" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="SKU (품번)" placeholder="예: WF-FAN-01" value={sku} onChange={(e) => setSku(e.target.value)} />
            <ProductPartnerField value={partnerName} onChange={setPartnerName} />
            <TextField
              label="안전재고"
              inputMode="numeric"
              placeholder="15"
              hint="합계 재고가 이 개수 이하이면 '미달'로 알려드려요"
              value={safetyStock ? formatNumber(Number(safetyStock)) : ''}
              onChange={(e) => setSafetyStock(e.target.value.replace(/\D/g, '').slice(0, 7))}
            />
            <TextField
              label="입고단가(원)"
              inputMode="numeric"
              placeholder="0"
              hint="재고금액 = 수량 × 입고단가"
              value={unitCost ? formatNumber(Number(unitCost)) : ''}
              onChange={(e) => setUnitCost(e.target.value.replace(/\D/g, '').slice(0, 9))}
            />
            <SelectField label="사용 계절" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
              {(Object.keys(PRODUCT_CATEGORY_LABEL) as ProductCategory[]).map((key) => (
                <option key={key} value={key}>
                  {PRODUCT_CATEGORY_LABEL[key]}
                </option>
              ))}
            </SelectField>
          </div>
          {createProduct.error && <ErrorBox error={createProduct.error} />}
          <Button type="submit" variant="secondary" fullWidth disabled={!canSubmit} loading={createProduct.isPending}>
            제품 추가
          </Button>
        </form>
      )}

      {products.error && <ErrorBox error={products.error} />}
      {deleteProduct.error && <ErrorBox error={deleteProduct.error} />}
      {(products.data?.length ?? 0) > 0 && (
        <div className={styles.productFilters}>
          <PartnerFilter products={products.data ?? []} value={partnerFilter} onChange={setPartnerFilter} />
          <TextField
            label="검색"
            type="search"
            placeholder="제품명 · SKU · 매입처"
            value={productKeyword}
            onChange={(e) => setProductKeyword(e.target.value)}
          />
        </div>
      )}
      {products.data?.length === 0 ? (
        <EmptyState title="등록된 제품이 없어요" description="제품을 등록해야 입출고할 수 있어요" />
      ) : products.data && visibleProducts.length === 0 ? (
        <EmptyState title="조건에 맞는 제품이 없어요" />
      ) : (
        <ul>
          {visibleProducts.map((p) => (
            <li key={p.id} className={s.listItem}>
              <ProductSummary returnsPath={hasReturns(p) ? productReturnsPath(p.id) : null}>
                <p className={s.listTitle}>
                  {p.name}
                  {!p.isActive && <Badge>미사용</Badge>}
                </p>
                <p className={s.listMeta}>
                  {p.sku} · 매입처 {p.partnerName ?? '-'} · {PRODUCT_CATEGORY_LABEL[p.category]} · 단가 {p.unitCost ? `${formatNumber(p.unitCost)}원` : '-'} · 안전재고{' '}
                  {formatNumber(p.safetyStock)}개{p.reportOrder !== null && ` · 매출 탭 ${p.reportOrder}번`}
                </p>
              </ProductSummary>
              {isAdmin && (
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <Button variant="weak" size="sm" onClick={() => setEditing(p)}>
                    수정
                  </Button>
                  <Button
                    variant="weak"
                    size="sm"
                    onClick={() => setActive.mutate({ id: p.id, isActive: !p.isActive })}
                    disabled={setActive.isPending}
                  >
                    {p.isActive ? '사용 중지' : '다시 사용'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(p.id, p.name)}
                    onBlur={() => setConfirmDeleteId((current) => (current === p.id ? null : current))}
                    disabled={deleteProduct.isPending}
                  >
                    {confirmDeleteId === p.id ? '정말 삭제' : '삭제'}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <ProductEditDialog key={editing.id} product={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function PartnerSection({ isAdmin }: { isAdmin: boolean }) {
  return (
    <CounterpartSection
      isAdmin={isAdmin}
      label="매입처"
      placeholder="예: OO전자"
      list={usePartners()}
      create={useCreatePartner()}
      setActive={useSetPartnerActive()}
      remove={useDeletePartner()}
    />
  );
}

/** 제품 이름·정보. 회수 내역이 있는 제품만 누르면 회수 사유 화면이 새 창으로 뜬다 */
function ProductSummary({ returnsPath, children }: { returnsPath: string | null; children: ReactNode }) {
  if (!returnsPath) return <div className={s.listMain}>{children}</div>;
  return (
    <Link to={returnsPath} target="_blank" rel="noreferrer" className={cx(s.listMain, styles.productLink)} title="회수 사유 보기 (새 창)">
      {children}
    </Link>
  );
}

function SalesChannelSection({ isAdmin }: { isAdmin: boolean }) {
  return (
    <CounterpartSection
      isAdmin={isAdmin}
      label="판매처"
      placeholder="예: 쿠팡, 스마트스토어"
      emptyDescription="여기서 등록한 판매처를 출고할 때 고를 수 있어요"
      list={useSalesChannels()}
      create={useCreateSalesChannel()}
      setActive={useSetSalesChannelActive()}
      remove={useDeleteSalesChannel()}
    />
  );
}

/** 이름·메모만 있는 거래 상대 목록 (매입처, 판매처) */
function CounterpartSection({
  isAdmin,
  label,
  placeholder,
  emptyDescription,
  list,
  create,
  setActive,
  remove,
}: {
  isAdmin: boolean;
  label: string;
  placeholder: string;
  emptyDescription?: string;
  list: { data?: Array<{ id: number; name: string; memo: string | null; isActive: boolean }>; error: Error | null };
  create: {
    mutate: (input: { name: string; memo: string }, options: { onSuccess: () => void }) => void;
    error: Error | null;
    isPending: boolean;
  };
  setActive: { mutate: (input: { id: number; isActive: boolean }) => void; isPending: boolean };
  remove: {
    mutate: (id: number, options: { onSuccess: () => void; onSettled: () => void }) => void;
    error: Error | null;
    isPending: boolean;
  };
}) {
  const toast = useToast();
  const partners = list;
  const createPartner = create;

  const [name, setName] = useState('');
  const [memo, setMemo] = useState('');
  const [keyword, setKeyword] = useState('');

  /** 삭제는 두 번 눌러서 (제품과 같은 방식) */
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const handleDelete = (id: number, itemName: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    remove.mutate(id, {
      onSuccess: () => toast(`${itemName}을(를) 삭제했어요`),
      onSettled: () => setConfirmDeleteId(null),
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    createPartner.mutate(
      { name: name.trim(), memo: memo.trim() },
      {
        onSuccess: () => {
          toast(`${name.trim()}을(를) 추가했어요`);
          setName('');
          setMemo('');
        },
      },
    );
  };

  return (
    <Card title={`${label} ${partners.data ? partners.data.length : ''}`}>
      {isAdmin && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formGrid}>
            <TextField label={`${label}명`} placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="메모 (선택)" placeholder="담당자, 연락처 등" value={memo} onChange={(e) => setMemo(e.target.value)} />
          </div>
          {createPartner.error && <ErrorBox error={createPartner.error} />}
          <Button type="submit" variant="secondary" fullWidth disabled={!name.trim()} loading={createPartner.isPending}>
            {label} 추가
          </Button>
        </form>
      )}

      {partners.error && <ErrorBox error={partners.error} />}
      {remove.error && <ErrorBox error={remove.error} />}
      {(partners.data?.length ?? 0) > 0 && (
        <TextField
          label="검색"
          type="search"
          placeholder={`${label}명 · 메모`}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      )}
      {partners.data?.length === 0 ? (
        <EmptyState title={`등록된 ${label}가 없어요`} description={emptyDescription} />
      ) : (
        <ul>
          {(partners.data ?? [])
            .filter((p) => matchesKeyword(keyword, [p.name, p.memo]))
            .map((p) => (
            <li key={p.id} className={s.listItem}>
              <div className={s.listMain}>
                <p className={s.listTitle}>
                  {p.name}
                  {!p.isActive && <Badge>미사용</Badge>}
                </p>
                {p.memo && <p className={s.listMeta}>{p.memo}</p>}
              </div>
              {isAdmin && (
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <Button
                    variant="weak"
                    size="sm"
                    onClick={() => setActive.mutate({ id: p.id, isActive: !p.isActive })}
                    disabled={setActive.isPending}
                  >
                    {p.isActive ? '사용 중지' : '다시 사용'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(p.id, p.name)}
                    onBlur={() => setConfirmDeleteId((current) => (current === p.id ? null : current))}
                    disabled={remove.isPending}
                  >
                    {confirmDeleteId === p.id ? '정말 삭제' : '삭제'}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
