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

// 다른 기기에서 이어 볼 때 쓰는 링크. # 뒤는 서버로 보내지지 않는다
export const myLink = () => `${location.origin}/#my=${getUserId()}`;

// 붙여 넣은 링크나 코드에서 코드만 꺼낸다. 없으면 null
export const codeIn = (text) => text.match(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i)?.[0].toLowerCase() ?? null;

// 이 기기를 그 기록에 연결한다
export function setUserId(text) {
  const id = codeIn(text);
  if (id) localStorage.setItem(KEY, id);
  return Boolean(id);
}

// 한국 시간 기준 오늘 (예: 2026-12-22)
export const todayKST = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
