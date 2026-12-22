// 평가를 남긴 사람을 구분하는 "내 코드" (로그인 없이, 이 브라우저에만 저장)
// 이 코드를 아는 사람만 월간 리포트를 볼 수 있으니 비밀번호처럼 다룬다
const KEY = "matjip_uid";

export function getUserId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}

// 다른 기기에서 쓰던 코드를 붙여 넣으면 기록이 이어진다
export function setUserId(id) {
  const ok = /^[0-9a-f-]{36}$/i.test(id.trim());
  if (ok) localStorage.setItem(KEY, id.trim().toLowerCase());
  return ok;
}

// 한국 시간 기준 오늘 (예: 2026-12-22)
export const todayKST = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
