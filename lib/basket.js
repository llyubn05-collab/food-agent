// 같이 먹기에 담은 후보 가게 (이 브라우저에만 저장, 새로고침해도 남는다)
import { pickShop } from "./notes";
import { useCallback, useEffect, useState } from "react";
const KEY = "matjip_basket";
export const MAX_SHOPS = 5;

export function useBasket() {
  const [shops, setShops] = useState([]);
  useEffect(() => {
    try { setShops((JSON.parse(localStorage.getItem(KEY)) ?? []).slice(0, MAX_SHOPS)); } catch { /* 저장된 게 없으면 빈 채로 시작 */ }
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
    toggle: ({ id, name }) => {
      if (!has(id)) pickShop(id);
      save(has(id) ? shops.filter((s) => s.id !== id) : [...shops, { id, name }].slice(0, MAX_SHOPS));
    },
    clear: () => save([]),
  };
}

// 내가 만든 모임 목록 (링크를 잃어버리지 않게 최근 10개만 이 브라우저에 저장)
const PARTY_KEY = "matjip_parties";
export function loadParties() {
  try { return JSON.parse(localStorage.getItem(PARTY_KEY)) ?? []; } catch { return []; }
}
export function saveParty(party) {
  try { localStorage.setItem(PARTY_KEY, JSON.stringify([party, ...loadParties()].slice(0, 10))); } catch { /* 저장이 막혀도 링크는 화면에 보인다 */ }
}
