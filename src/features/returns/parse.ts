/**
 * 회수 입력칸에 붙여넣은 텍스트를 줄 단위로 읽어서
 * "신규 접수 / 송장 등록 / 반품·교환·협찬 지정" 작업으로 바꾼다.
 *
 * 지원하는 줄 형태
 *  [접수 1] 관리번호  주문번호  발주일  배송일  수령자  판매처상품  수량  (전화번호)
 *  [접수 2] 수령자  주소  제품  수량  연락처
 *  [접수 3] 판매처명  반품/교환 사유  원송장번호  이름  연락처  주소  수량  제품  (스타팩, 원송장은 비어 있어도 됨)
 *  [송장 1] 관리번호  회수송장번호
 *  [송장 2] 회수송장번호  이름  연락처
 *  [구분]   (관리번호)  이름  반품(사유) / 교환(사유) / 협찬(사유)
 *  [검수]   회수송장번호 (한 줄에 여러 개도 가능) → 회수완료 건을 검수완료로
 *
 * 송장 줄에 '롯데' / '직접' 이 들어 있으면 그 택배사로, 없으면 기본 택배사로 등록한다.
 */
import { currentInvoice } from '@/api/returns';
import {
  RETURN_KIND_LABEL,
  type Carrier,
  type NewReturnInput,
  type Product,
  type ReturnItem,
  type ReturnKind,
  type ReturnPatch,
} from '@/api/types';
import { reasonCodeFromText } from './reasons';

export type InputMode = 'auto' | 'intake' | 'invoice' | 'kind' | 'inspect';

export const INPUT_MODE_LABEL: Record<InputMode, string> = {
  auto: '통합 (자동 판별)',
  intake: '회수 접수',
  invoice: '회수 송장',
  kind: '반품/교환/협찬 구분',
  inspect: '회수완료 → 검수완료',
};

/* ------------------------------------------------------------------ */
/* 1. 줄 읽기                                                           */
/* ------------------------------------------------------------------ */

const PHONE_RE = /(?<!\d)(0\d{1,3})[-.\s]?(\d{3,4})[-.\s]?(\d{4})(?!\d)/;
const DATE_RE = /\d{4}[-./]\d{1,2}[-./]\d{1,2}/;
const DATETIME_SRC = String.raw`\d{4}[-./]\d{1,2}[-./]\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?`;
const KIND_RE = /(반품|교환|협찬)/;
/** 붙여넣은 글자 → 구분 (KIND_RE 에 걸린 글자만 들어온다) */
const KIND_BY_WORD: Record<string, ReturnKind> = { 반품: 'return', 교환: 'exchange', 협찬: 'sponsored' };
const SKU_RE = /WELFIN-\d+/i;

const INTAKE1_RE = new RegExp(
  String.raw`^(\d{4,10})\s+(\S+)\s+(${DATETIME_SRC})\s+(${DATETIME_SRC})\s+(\S+)\s+(.+?)\s+(\d{1,4})(?:\s+(0\d{1,3}[-.]?\d{3,4}[-.]?\d{4}))?\s*$`,
);

type Parsed =
  | { type: 'intake1'; mgmtNo: string; orderNo: string; orderedAt: string; shippedAt: string; recipient: string; productText: string; quantity: number; phone: string | null }
  | {
      type: 'intake2';
      recipient: string;
      address: string;
      productText: string;
      quantity: number;
      phone: string;
      warning?: string;
      /** 아래는 스타팩 접수 형식(접수 3)에서만 */
      sellerName?: string | null;
      kind?: ReturnKind | null;
      reason?: string | null;
      originalInvoiceNo?: string | null;
    }
  | { type: 'invoice1'; mgmtNo: string; invoiceNo: string; carrier: Carrier | null }
  | { type: 'invoice2'; invoiceNo: string; recipient: string; phone: string; carrier: Carrier | null }
  | { type: 'kind'; mgmtNo: string | null; recipient: string; kind: ReturnKind; reason: string | null }
  | { type: 'unknown'; message: string };

export const digits = (value: string) => value.replace(/\D/g, '');

export function formatPhone(value: string): string {
  const d = digits(value);
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 12) return `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}`;
  if (d.length === 10) return d.startsWith('02') ? `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return value.trim();
}

/** 'A B A B' 처럼 같은 상품명이 두 번 붙어 있으면 한 번만 남긴다 */
export function cleanProductText(text: string): string {
  const words = text.trim().split(/\s+/);
  if (words.length % 2 === 0) {
    const half = words.length / 2;
    const first = words.slice(0, half).join(' ');
    if (first === words.slice(half).join(' ')) return first;
  }
  return words.join(' ');
}

export function findSku(text: string): string | null {
  return text.match(SKU_RE)?.[0].toUpperCase() ?? null;
}

function detectCarrier(line: string): Carrier | null {
  if (/롯데/.test(line)) return 'lotte';
  if (/직접|직발/.test(line)) return 'direct';
  if (/cj|대한통운/i.test(line)) return 'cj';
  return null;
}

function splitColumns(line: string): string[] {
  const parts = line.includes('\t') ? line.split('\t') : line.split(/\s{2,}/);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function isHeader(line: string) {
  return /관리번호|수령자|송장번호|주문번호|연락처|전화번호/.test(line) && !/\d{5,}/.test(line);
}

/** 주소·제품이 띄어쓰기로만 이어진 경우: 제품이 시작되는 위치를 찾는다 */
function splitAddressAndProduct(text: string, products: Product[]): { address: string; product: string } | null {
  const candidates: number[] = [];
  const sku = text.search(SKU_RE);
  if (sku >= 0) candidates.push(sku);
  const brand = text.search(/웰핀|welfin/i);
  if (brand >= 0) candidates.push(brand);
  for (const p of products) {
    const idx = text.indexOf(p.name);
    if (idx >= 0) candidates.push(idx);
  }
  const start = candidates.filter((i) => i > 0).sort((a, b) => a - b)[0];
  if (start === undefined) return null;
  return { address: text.slice(0, start).trim(), product: text.slice(start).trim() };
}

function parseKind(line: string): Parsed | null {
  const match = line.match(KIND_RE);
  if (!match || match.index === undefined) return null;
  const kind = KIND_BY_WORD[match[1]];
  const before = line.slice(0, match.index).trim();
  const after = line.slice(match.index + match[1].length).trim();

  const mgmtNo = before.match(/(?<!\d)\d{4,10}(?!\d)/)?.[0] ?? null;
  const recipient = before.replace(/(?<!\d)\d{4,10}(?!\d)/, '').replace(/[,:/-]/g, ' ').trim().split(/\s+/)[0] ?? '';

  let reason = after.replace(/^[\s:,-]+/, '');
  const paren = reason.match(/^[(（\[]([^)）\]]*)[)）\]]/);
  if (paren) reason = paren[1];
  reason = reason.trim();

  if (!recipient && !mgmtNo) return { type: 'unknown', message: '이름이나 관리번호를 찾지 못했어요' };
  return { type: 'kind', mgmtNo, recipient, kind, reason: reason || null };
}

function parseInvoice(line: string): Parsed | null {
  const carrier = detectCarrier(line);
  const phoneMatch = line.match(PHONE_RE);
  const withoutPhone = phoneMatch ? line.replace(phoneMatch[0], ' ') : line;
  // 하이픈으로 끊긴 송장(1234-5678-9012)도 하나로 본다
  const numbers = (withoutPhone.match(/\d[\d-]*\d/g) ?? []).map(digits);
  const invoice = numbers.find((n) => n.length >= 10 && n.length <= 14);
  if (!invoice) return null;

  if (phoneMatch) {
    const name = withoutPhone
      .replace(/\d[\d-]*\d/g, ' ')
      .replace(/롯데택배|롯데|직접발송|직접|CJ대한통운|대한통운|CJ/gi, ' ')
      .trim()
      .split(/\s+/)[0];
    if (!name) return null;
    return { type: 'invoice2', invoiceNo: invoice, recipient: name, phone: formatPhone(phoneMatch[0]), carrier };
  }

  const mgmtNo = numbers.find((n) => n.length >= 4 && n.length <= 9);
  if (!mgmtNo) return null;
  return { type: 'invoice1', mgmtNo, invoiceNo: invoice, carrier };
}

/** '반품(단순변심)', '교환 불량', '협찬', '단순변심' → 구분·사유 */
function splitKindReason(text: string): { kind: ReturnKind | null; reason: string | null } {
  const match = text.match(KIND_RE);
  if (!match || match.index === undefined) return { kind: null, reason: text.trim() || null };
  const kind = KIND_BY_WORD[match[1]];
  const rest = (text.slice(0, match.index) + ' ' + text.slice(match.index + match[1].length))
    .replace(/[()（）[\]:,/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { kind, reason: rest || null };
}

/** 칸 전체가 연락처 (0 으로 시작) */
const isPhoneColumn = (value: string) => /^0\d{1,3}[-.\s]?\d{3,4}[-.\s]?\d{4}$/.test(value);

/** 칸 전체가 송장번호 (10~14자리, 연락처 모양은 제외) */
const isInvoiceColumn = (value: string) => {
  const d = digits(value);
  return /^[\d\s-]+$/.test(value) && d.length >= 10 && d.length <= 14 && !isPhoneColumn(value);
};

/**
 * 스타팩 접수 형식: 판매처명 · 반품/교환 사유 · 원송장번호 · 이름 · 연락처 · 주소 · 수량 · 제품.
 * 연락처 칸을 기준으로 앞뒤 칸을 읽는다. 원송장번호는 비어 있어도 된다.
 * 연락처 뒤에 주소·수량·제품이 없으면(예전 형식) null.
 */
function parseStarpackIntake(line: string): Parsed | null {
  const columns = (line.includes('\t') ? line.split('\t') : line.split(/\s{2,}/)).map((c) => c.trim());
  const phoneIdx = columns.findIndex(isPhoneColumn);
  if (phoneIdx < 2 || columns.length < phoneIdx + 4) return null;
  const quantityText = columns[phoneIdx + 2];
  if (!/^\d{1,4}\s*개?$/.test(quantityText)) return null;
  const recipient = columns[phoneIdx - 1];
  if (!recipient) return null;

  // 송장 칸이 있으면 그 앞이 사유, 없으면(빈 칸이 사라진 경우) 바로 앞이 사유
  const hasInvoiceColumn = isInvoiceColumn(columns[phoneIdx - 2]) || (columns[phoneIdx - 2] === '' && phoneIdx >= 3);
  const kindIdx = hasInvoiceColumn ? phoneIdx - 3 : phoneIdx - 2;
  if (kindIdx < 0) return null;
  const originalInvoiceNo = hasInvoiceColumn ? digits(columns[phoneIdx - 2]) || null : null;
  const { kind, reason } = splitKindReason(columns[kindIdx]);
  const productText = cleanProductText(columns.slice(phoneIdx + 3).filter(Boolean).join(' '));

  return {
    type: 'intake2',
    sellerName: columns.slice(0, kindIdx).filter(Boolean).join(' ') || null,
    kind,
    reason,
    originalInvoiceNo,
    recipient,
    phone: formatPhone(columns[phoneIdx]),
    address: columns[phoneIdx + 1],
    quantity: Number(digits(quantityText)),
    productText,
    warning: productText ? undefined : '제품을 찾지 못했어요. 등록 후 수정해주세요',
  };
}

function parseIntake(line: string, products: Product[]): Parsed | null {
  const normalized = line.replace(/\s+/g, ' ').trim();
  const m1 = normalized.match(INTAKE1_RE);
  if (m1) {
    return {
      type: 'intake1',
      mgmtNo: m1[1],
      orderNo: m1[2],
      orderedAt: m1[3],
      shippedAt: m1[4],
      recipient: m1[5],
      productText: cleanProductText(m1[6]),
      quantity: Number(m1[7]),
      phone: m1[8] ? formatPhone(m1[8]) : null,
    };
  }

  const phoneMatch = line.match(PHONE_RE);
  if (!phoneMatch || DATE_RE.test(line)) return null;
  const phone = formatPhone(phoneMatch[0]);

  // 엑셀에서 복사한 경우: 수령자 / 주소 / 제품 / 수량 / 연락처
  const columns = splitColumns(line);
  if (columns.length >= 5) {
    const phoneIdx = columns.findIndex((c) => PHONE_RE.test(c));
    const rest = columns.filter((_, i) => i !== phoneIdx);
    const qtyIdx = rest.findIndex((c, i) => i > 0 && /^\d{1,4}$/.test(c));
    if (rest.length >= 4 && qtyIdx >= 0) {
      const middle = rest.slice(1, qtyIdx);
      return {
        type: 'intake2',
        recipient: rest[0],
        address: middle.slice(0, -1).join(' ') || middle[0] || '',
        productText: cleanProductText(middle.length > 1 ? middle[middle.length - 1] : ''),
        quantity: Number(rest[qtyIdx]),
        phone,
      };
    }
  }

  // 띄어쓰기로만 이어진 경우
  const body = line.replace(phoneMatch[0], ' ').replace(/\s+/g, ' ').trim();
  const words = body.split(' ');
  if (words.length < 3) return null;
  const recipient = words[0];
  let quantity = 1;
  let restWords = words.slice(1);
  const last = restWords[restWords.length - 1];
  if (/^\d{1,4}$/.test(last) || /^\d{1,4}개$/.test(last)) {
    quantity = Number(digits(last));
    restWords = restWords.slice(0, -1);
  }
  const rest = restWords.join(' ');
  const split = splitAddressAndProduct(rest, products);
  if (split) {
    return { type: 'intake2', recipient, address: split.address, productText: cleanProductText(split.product), quantity, phone };
  }
  return {
    type: 'intake2',
    recipient,
    address: rest,
    productText: '',
    quantity,
    phone,
    warning: '제품을 찾지 못했어요. 등록 후 수정해주세요',
  };
}

function parseLine(line: string, mode: InputMode, products: Product[]): Parsed {
  const tryKind = () => (KIND_RE.test(line) && !DATE_RE.test(line) ? parseKind(line) : null);
  const tryInvoice = () => (!DATE_RE.test(line) ? parseInvoice(line) : null);
  const tryIntake = () => parseIntake(line, products);
  const tryStarpack = () => parseStarpackIntake(line);

  const order =
    mode === 'kind' || mode === 'inspect' ? [parseKind.bind(null, line)]
    : mode === 'invoice' ? [tryInvoice]
    : mode === 'intake' ? [tryStarpack, tryIntake]
    : (() => {
        // 통합: 날짜가 있으면 접수1, 반품/교환/협찬 글자가 있으면 구분,
        // 짧은 줄(5칸 이하)에 송장 길이 숫자가 있으면 송장, 나머지는 접수2
        const short = line.trim().split(/\s+/).length <= 5;
        // 스타팩 접수 형식은 반품/교환/협찬 글자가 들어 있으니 가장 먼저 본다
        return short ? [tryStarpack, tryKind, tryInvoice, tryIntake] : [tryStarpack, tryKind, tryIntake, tryInvoice];
      })();

  for (const attempt of order) {
    const parsed = attempt();
    if (parsed) return parsed;
  }
  return {
    type: 'unknown',
    message:
      mode === 'auto' ? '어떤 형태인지 알 수 없어요'
      : mode === 'intake' ? '접수 형태가 아니에요 (관리번호 형태 또는 판매처명·사유·원송장번호·이름·연락처·주소·수량·제품)'
      : mode === 'invoice' ? '송장 형태가 아니에요 (관리번호+송장 또는 송장+이름+연락처)'
      : '반품/교환/협찬 글자를 찾지 못했어요',
  };
}

/* ------------------------------------------------------------------ */
/* 2. 기존 회수 건과 매칭                                                */
/* ------------------------------------------------------------------ */

export type PlanRow =
  | { status: 'create'; lineNo: number; raw: string; input: NewReturnInput; warning?: string }
  | { status: 'update'; lineNo: number; raw: string; target: ReturnItem; label: string; patch: ReturnPatch; warning?: string }
  | { status: 'skip'; lineNo: number; raw: string; message: string }
  | { status: 'error'; lineNo: number; raw: string; message: string }
  /**
   * 이름·주소가 같은 진행 중인 건이 이미 있음 → 사용자에게 물어본다.
   * new: 새로 접수 / rerequest: 기존 건에 재접수(2차) / n차 접수로 기록 / null: 아직 안 고름
   */
  | {
      status: 'duplicate';
      lineNo: number;
      raw: string;
      input: NewReturnInput;
      target: ReturnItem;
      choice: 'new' | 'rerequest' | null;
      warning?: string;
    };

/** 주소 비교용: 띄어쓰기·쉼표·괄호 차이는 무시 */
export const normalizeAddress = (value: string | null) => (value ?? '').replace(/[\s,()\-]/g, '').toLowerCase();

/** 붙여넣은 사유의 코드. 바뀔 때만 보낸다 (0042 실행 전에도 다른 칸은 저장되게) */
function reasonCodePatch(target: ReturnItem, reason: string | null): Pick<ReturnPatch, 'reasonCode'> {
  const reasonCode = reasonCodeFromText(reason);
  return reasonCode === target.reasonCode ? {} : { reasonCode };
}

/** 재접수로 고른 중복 줄을 기존 건 수정 내용으로 바꾼다 */
export function rerequestPatch(row: Extract<PlanRow, { status: 'duplicate' }>): ReturnPatch {
  const next = row.target.rerequestCount + 1;
  // 2차 = 재접수, 3차부터 n차 접수
  const note = `${next === 1 ? '재접수' : `${next + 1}차 접수`} (${row.input.receivedOn})`;
  const patch: ReturnPatch = {
    rerequestCount: next,
    rerequestedOn: row.input.receivedOn,
    memo: row.target.memo ? `${row.target.memo}\n${note}` : note,
  };
  if (row.input.kind) {
    patch.kind = row.input.kind;
    patch.reason = row.input.reason;
    Object.assign(patch, reasonCodePatch(row.target, row.input.reason));
  }
  if (row.input.sellerName) patch.sellerName = row.input.sellerName;
  // 이미 적힌 원송장은 덮어쓰지 않는다
  if (row.input.originalInvoiceNo && !row.target.originalInvoiceNo) patch.originalInvoiceNo = row.input.originalInvoiceNo;
  return patch;
}

export interface PasteOptions {
  mode: InputMode;
  receivedOn: string;
  defaultCarrier: Carrier;
  existing: ReturnItem[];
  products: Product[];
}

/** 송장번호만 붙여넣으면 회수완료 건을 검수완료로 바꾼다 */
function planInspect(text: string, existing: ReturnItem[]): PlanRow[] {
  const rows: PlanRow[] = [];
  const seen = new Map<string, number>();
  let lineNo = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const raw = rawLine.trim();
    if (!raw || isHeader(raw)) continue;
    // 하이픈으로 끊긴 송장(1234-5678-9012)도 하나로 본다
    const numbers = (raw.match(/\d[\d-]*\d/g) ?? []).map(digits).filter((n) => n.length >= 10 && n.length <= 14);
    if (numbers.length === 0) {
      rows.push({ status: 'error', lineNo: ++lineNo, raw, message: '송장번호(10~14자리)를 찾지 못했어요' });
      continue;
    }
    for (const invoiceNo of numbers) {
      const no = ++lineNo;
      const label = numbers.length > 1 ? invoiceNo : raw;
      const prev = seen.get(invoiceNo);
      if (prev !== undefined) {
        rows.push({ status: 'skip', lineNo: no, raw: label, message: `${prev}번째와 같은 송장이에요` });
        continue;
      }
      seen.set(invoiceNo, no);
      // 재접수 전 송장으로 찍어도 찾는다
      const matches = existing.filter(
        (r) =>
          (r.invoiceNo && digits(r.invoiceNo) === invoiceNo) ||
          r.previousInvoices.some((i) => digits(i.invoiceNo) === invoiceNo),
      );
      if (matches.length === 0) {
        rows.push({ status: 'error', lineNo: no, raw: label, message: `송장 ${invoiceNo} 회수 건이 없어요` });
        continue;
      }
      const collected = matches.filter((r) => r.status === 'collected');
      if (collected.length === 0) {
        const already = matches.some((r) => r.status === 'inspected');
        rows.push(
          already
            ? { status: 'skip', lineNo: no, raw: label, message: `송장 ${invoiceNo} 는 이미 검수완료예요` }
            : { status: 'error', lineNo: no, raw: label, message: `송장 ${invoiceNo} 는 아직 회수완료가 아니에요` },
        );
        continue;
      }
      // 같은 송장으로 묶인 회수 건(여러 제품)은 모두 검수완료
      collected.forEach((target, i) =>
        rows.push({
          status: 'update',
          lineNo: i === 0 ? no : ++lineNo,
          raw: label,
          target,
          label: `송장 ${invoiceNo} 검수완료`,
          patch: { status: 'inspected' },
        }),
      );
    }
  }
  return rows;
}

export function planPaste(text: string, options: PasteOptions): PlanRow[] {
  const { mode, receivedOn, defaultCarrier, existing, products } = options;
  if (mode === 'inspect') return planInspect(text, existing);
  const rows: PlanRow[] = [];
  const active = existing.filter((r) => r.status !== 'inspected');
  const byMgmt = new Map(existing.filter((r) => r.mgmtNo).map((r) => [r.mgmtNo as string, r]));
  /** 같은 붙여넣기 안에서 새로 접수되는 건 (반품/교환/협찬 구분을 바로 붙이기 위해) */
  const pending: Array<Extract<PlanRow, { status: 'create' | 'duplicate' }>> = [];
  /** 같은 건에 대한 여러 줄의 변경을 하나로 합친다 */
  const updates = new Map<number, Extract<PlanRow, { status: 'update' }>>();

  const pushUpdate = (lineNo: number, raw: string, target: ReturnItem, label: string, patch: ReturnPatch, warning?: string) => {
    const prev = updates.get(target.id);
    if (prev) {
      Object.assign(prev.patch, patch);
      prev.label = `${prev.label} · ${label}`;
      rows.push({ status: 'skip', lineNo, raw, message: `${prev.lineNo}번째 줄과 같은 건이라 합쳐서 저장해요` });
      return;
    }
    const row = { status: 'update' as const, lineNo, raw, target, label, patch, warning };
    updates.set(target.id, row);
    rows.push(row);
  };

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const raw = rawLine.trim();
    const lineNo = index + 1;
    if (!raw || isHeader(raw)) return;

    const parsed = parseLine(raw, mode, products);

    switch (parsed.type) {
      case 'unknown':
        rows.push({ status: 'error', lineNo, raw, message: parsed.message });
        return;

      case 'intake1': {
        if (byMgmt.has(parsed.mgmtNo) || pending.some((p) => p.input.mgmtNo === parsed.mgmtNo)) {
          rows.push({ status: 'skip', lineNo, raw, message: `관리번호 ${parsed.mgmtNo} 는 이미 접수돼 있어요` });
          return;
        }
        const row = {
          status: 'create' as const,
          lineNo,
          raw,
          input: {
            receivedOn,
            sourceFormat: 1 as const,
            mgmtNo: parsed.mgmtNo,
            orderNo: parsed.orderNo,
            orderedAt: parsed.orderedAt,
            shippedAt: parsed.shippedAt,
            recipient: parsed.recipient,
            phone: parsed.phone,
            address: null,
            productText: parsed.productText,
            sku: findSku(parsed.productText),
            quantity: parsed.quantity,
            kind: null,
            reason: null,
          },
        };
        pending.push(row);
        rows.push(row);
        return;
      }

      case 'intake2': {
        const dup = [...active, ...pending.map((p) => p.input)].some(
          (r) => r.recipient === parsed.recipient && digits(r.phone ?? '') === digits(parsed.phone) && r.receivedOn === receivedOn,
        );
        if (dup) {
          rows.push({ status: 'skip', lineNo, raw, message: '같은 날 같은 이름·연락처로 이미 접수돼 있어요' });
          return;
        }
        const input: NewReturnInput = {
            receivedOn,
            sourceFormat: 2 as const,
            mgmtNo: null,
            orderNo: null,
            orderedAt: null,
            shippedAt: null,
            recipient: parsed.recipient,
            phone: parsed.phone,
            address: parsed.address || null,
            productText: parsed.productText || '(제품 미확인)',
            sku: findSku(parsed.productText),
            quantity: parsed.quantity,
            kind: parsed.kind ?? null,
            reason: parsed.reason ?? null,
            reasonCode: reasonCodeFromText(parsed.reason ?? null),
            sellerName: parsed.sellerName ?? null,
            originalInvoiceNo: parsed.originalInvoiceNo ?? null,
        };
        // 이름·주소가 같은 진행 중인 건이 있으면 새 접수인지 재접수인지 물어본다
        const address = normalizeAddress(parsed.address);
        const same = address
          ? existing.filter(
              (r) =>
                (r.status === 'requested' || r.status === 'in_transit') &&
                r.recipient === parsed.recipient &&
                normalizeAddress(r.address) === address,
            )
          : [];
        if (same.length > 0) {
          // 여러 건이면 가장 최근에 접수한 건
          const target = same.reduce((a, b) => (b.receivedOn > a.receivedOn || (b.receivedOn === a.receivedOn && b.id > a.id) ? b : a));
          const row = { status: 'duplicate' as const, lineNo, raw, input, target, choice: null, warning: parsed.warning };
          pending.push(row);
          rows.push(row);
          return;
        }
        const row = { status: 'create' as const, lineNo, raw, warning: parsed.warning, input };
        pending.push(row);
        rows.push(row);
        return;
      }

      case 'invoice1': {
        const target = byMgmt.get(parsed.mgmtNo);
        if (!target) {
          rows.push({ status: 'error', lineNo, raw, message: `관리번호 ${parsed.mgmtNo} 접수 건이 없어요` });
          return;
        }
        applyInvoice(lineNo, raw, target, parsed.invoiceNo, parsed.carrier ?? defaultCarrier);
        return;
      }

      case 'invoice2': {
        const sameName = active.filter((r) => r.recipient === parsed.recipient);
        const samePhone = sameName.filter((r) => r.phone && digits(r.phone) === digits(parsed.phone));
        let candidates = samePhone.length ? samePhone : sameName.length === 1 ? sameName : [];
        if (candidates.length > 1) {
          const waiting = candidates.filter((r) => !r.invoiceNo);
          if (waiting.length) candidates = waiting;
        }
        if (candidates.length === 0) {
          rows.push({ status: 'error', lineNo, raw, message: `${parsed.recipient} (${parsed.phone}) 접수 건이 없어요` });
          return;
        }
        if (candidates.length > 1) {
          rows.push({ status: 'error', lineNo, raw, message: `${parsed.recipient} 님 접수 건이 ${candidates.length}개예요. 관리번호로 입력해주세요` });
          return;
        }
        const warning = samePhone.length ? undefined : '연락처가 달라서 이름으로만 찾았어요';
        applyInvoice(lineNo, raw, candidates[0], parsed.invoiceNo, parsed.carrier ?? defaultCarrier, warning);
        return;
      }

      case 'kind': {
        const label = `${RETURN_KIND_LABEL[parsed.kind]}${parsed.reason ? `(${parsed.reason})` : ''}`;

        // 1) 같은 붙여넣기에서 접수하는 건
        const pendingMatch = parsed.mgmtNo
          ? pending.filter((p) => p.input.mgmtNo === parsed.mgmtNo)
          : pending.filter((p) => p.input.recipient === parsed.recipient);
        if (pendingMatch.length === 1) {
          pendingMatch[0].input.kind = parsed.kind;
          pendingMatch[0].input.reason = parsed.reason;
          pendingMatch[0].input.reasonCode = reasonCodeFromText(parsed.reason);
          rows.push({ status: 'skip', lineNo, raw, message: `${pendingMatch[0].lineNo}번째 줄 접수 건에 ${label} 로 함께 저장해요` });
          return;
        }

        // 2) 이미 접수된 건
        let candidates = parsed.mgmtNo
          ? existing.filter((r) => r.mgmtNo === parsed.mgmtNo)
          : active.filter((r) => r.recipient === parsed.recipient);
        if (candidates.length > 1) {
          const unset = candidates.filter((r) => !r.kind);
          if (unset.length === 1) candidates = unset;
        }
        if (candidates.length + pendingMatch.length === 0) {
          rows.push({
            status: 'error',
            lineNo,
            raw,
            message: parsed.mgmtNo ? `관리번호 ${parsed.mgmtNo} 접수 건이 없어요` : `${parsed.recipient} 님 접수 건이 없어요`,
          });
          return;
        }
        if (candidates.length + pendingMatch.length > 1) {
          rows.push({
            status: 'error',
            lineNo,
            raw,
            message: `${parsed.recipient || parsed.mgmtNo} 님 건이 ${candidates.length + pendingMatch.length}개예요 (동명이인). 관리번호를 같이 적어주세요`,
          });
          return;
        }
        pushUpdate(lineNo, raw, candidates[0], label, {
          kind: parsed.kind,
          reason: parsed.reason,
          ...reasonCodePatch(candidates[0], parsed.reason),
        });
        return;
      }
    }
  });

  return rows;

  function applyInvoice(lineNo: number, raw: string, target: ReturnItem, invoiceNo: string, carrier: Carrier, warning?: string) {
    if (target.invoiceNo === invoiceNo && target.carrier === carrier) {
      rows.push({ status: 'skip', lineNo, raw, message: '이미 같은 송장이 등록돼 있어요' });
      return;
    }
    if (target.previousInvoices.some((i) => i.invoiceNo === invoiceNo)) {
      rows.push({ status: 'skip', lineNo, raw, message: '재접수 전 송장으로 이미 등록돼 있어요' });
      return;
    }
    // 재접수로 송장이 새로 나왔으면 기존 송장은 지우지 않고 아래로 쌓는다
    const current = target.invoiceNo !== invoiceNo ? currentInvoice(target) : null;
    const patch: ReturnPatch = current
      ? { invoiceNo, carrier, previousInvoices: [current, ...target.previousInvoices] }
      : { invoiceNo, carrier };
    pushUpdate(
      lineNo,
      raw,
      target,
      `송장 ${invoiceNo}`,
      patch,
      [warning, current ? `기존 송장 ${current.invoiceNo} 는 이전 송장으로 남겨요` : undefined].filter(Boolean).join(' · ') ||
        undefined,
    );
  }
}
