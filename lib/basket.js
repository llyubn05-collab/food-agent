// 같이 먹기에 담은 후보 가게 (이 브라우저에만 저장, 새로고침해도 남는다)
import { useCallback, useEffect, useState } from "react";
const KEY = "matjip_basket";
export const MAX_SHOPS = 6;

export function useBasket() {
  const [shops, setShops] = useState([]);
  useEffect(() => {
    try { setShops(JSON.parse(localStorage.getItem(KEY)) ?? []); } catch { /* 저장된 게 없으면 빈 채로 시작 */ }
  }, []);

  const save = useCallback((next) => {
    setShops(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 저장이 막혀도 이번 화면에서는 쓸 수 있다 */ }
  }, []);

  const has = (id) => shops.some((s) => s.id === id);
  return {
    shops,
    has,
    full: shops.length >= MAX_SHOPS,
    toggle: ({ id, name }) =>
      save(has(id) ? shops.filter((s) => s.id !== id) : [...shops, { id, name }].slice(0, MAX_SHOPS)),
    clear: () => save([]),
  };
}
