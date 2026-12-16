// 구슬 충전분(lot) 관리 — 먼저 충전한 구슬부터 차감하고, 환불은 충전분별로 계산한다.
// 시연님 결정(2026-12-16): 구슬 소멸 없음. 환불은 결제일로부터 1년 이내 안 쓴 만큼만.
// 예) 10구슬 충전 후 2개 사용 → 남은 8개 환불. 또 충전하면 첫 충전분부터 쓰고,
//     두 번째 충전분이 1년 이내면 그 남은 만큼 환불 가능.

/** 충전분 합계 */
export function lotsTotal(lots) {
  return (lots || []).reduce((sum, lot) => sum + Math.max(0, Number(lot.remaining) || 0), 0);
}

/** 새 충전분 추가 (같은 주문번호는 중복 추가하지 않는다) */
export function addLot(lots, { id, at, beads, amount }) {
  const list = [...(lots || [])];
  if (id && list.some((lot) => lot.id === id)) return list;
  list.push({ id: id || `lot-${at}`, at, beads, remaining: beads, amount });
  return list;
}

/** 먼저 충전한 것부터 차감. 부족하면 null (아무것도 차감하지 않음). */
export function spendLots(lots, count) {
  if (lotsTotal(lots) < count) return null;
  let left = count;
  const sorted = [...(lots || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const next = sorted.map((lot) => {
    if (left <= 0) return { ...lot };
    const use = Math.min(left, Math.max(0, Number(lot.remaining) || 0));
    left -= use;
    return { ...lot, remaining: (Number(lot.remaining) || 0) - use };
  });
  return next;
}

/** 결제일로부터 1년 이내인가 (1년 되는 날까지 포함) */
export function withinRefundYear(at, now = new Date()) {
  const paid = new Date(at);
  if (Number.isNaN(paid.getTime())) return false;
  const limit = new Date(paid);
  limit.setFullYear(limit.getFullYear() + 1);
  return now.getTime() <= limit.getTime();
}

/** 환불 가능 금액 — 1년 이내 충전분의 남은 구슬 비율만큼. */
export function refundableAmount(lots, now = new Date()) {
  let total = 0;
  for (const lot of lots || []) {
    if (!withinRefundYear(lot.at, now)) continue;
    const beads = Number(lot.beads) || 0;
    const remaining = Math.max(0, Number(lot.remaining) || 0);
    if (!beads || !remaining) continue;
    total += Math.round(((Number(lot.amount) || 0) * remaining) / beads);
  }
  return total;
}

/** 기존 잔액(충전분 기록 없음)을 충전분으로 옮긴다 — 가장 오래된 구슬 주문 날짜 기준. */
export function migrateLots(data) {
  if (Array.isArray(data.beadLots) && data.beadLots.length) return data.beadLots;
  const beads = Number(data.beads) || 0;
  if (beads <= 0) return Array.isArray(data.beadLots) ? data.beadLots : [];
  const beadOrders = (data.orders || []).filter((o) => o.productId === 'beads');
  const oldest = beadOrders.length ? beadOrders[beadOrders.length - 1].at : (data.createdAt || new Date().toISOString());
  return [{ id: 'legacy', at: oldest, beads, remaining: beads, amount: beads * 990 }];
}
