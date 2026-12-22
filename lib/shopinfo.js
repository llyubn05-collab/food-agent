// 네이버에 등록된 이름, 업종, 사진을 서버에 물어본다. 같은 가게를 다시 묻지 않게 화면이 떠 있는 동안만 기억한다
import { useEffect, useState } from "react";

const known = new Map(); // 가게 번호 → 답을 기다리는 약속(Promise)
const SIZE = 12;

export async function getInfo(ids) {
  const fresh = [...new Set(ids)].filter((id) => id != null && !known.has(id));
  for (let i = 0; i < fresh.length; i += SIZE) {
    const part = fresh.slice(i, i + SIZE);
    const answer = fetch(`/api/shops?ids=${part.join(",")}`).then((r) => r.json()).then((d) => d.shops ?? {}).catch(() => ({}));
    part.forEach((id) => known.set(id, answer.then((shops) => {
      if (shops[id] === undefined) known.delete(id); // 확인하지 못했으면 다음에 다시 묻는다
      return shops[id];
    })));
  }
  return Object.fromEntries(await Promise.all(ids.filter((id) => id != null).map(async (id) => [id, await known.get(id)])));
}

// 답이 오기 전에는 null, 온 뒤에는 { 번호: 정보 }
export function useShopInfo(ids) {
  const [info, setInfo] = useState(null);
  const key = ids.join(",");
  useEffect(() => {
    let live = true;
    getInfo(ids).then((d) => live && setInfo(d));
    return () => { live = false; };
  }, [key]);
  return info;
}
