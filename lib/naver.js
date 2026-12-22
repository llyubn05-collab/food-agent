// NAVER API HUB 호출 (서버에서만). 키는 화면으로 나가지 않는다. 검색 결과는 저장하지 않고 AI에도 보내지 않는다
const HOST = "https://naverapihub.apigw.ntruss.com";
export const hasNaver = () => Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);

async function call(path, options = {}) {
  const res = await fetch(HOST + path, {
    cache: "no-store", signal: AbortSignal.timeout(5000), ...options,
    headers: { "X-NCP-APIGW-API-KEY-ID": process.env.NAVER_CLIENT_ID, "X-NCP-APIGW-API-KEY": process.env.NAVER_CLIENT_SECRET, ...options.headers },
  });
  if (!res.ok) {
    console.log("네이버 API 실패:", path.split("?")[0], res.status, (await res.text()).slice(0, 300));
    throw new Error(`네이버 응답 ${res.status}`);
  }
  return res.json();
}

// kind: blog(블로그) / image(이미지) / local(지역)
export const naverSearch = (kind, params) => call(`/search/v1/${kind}?${new URLSearchParams(params)}`);
export const naverTrend = (body) => call("/search-trend/v1/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

// 아무 검색어나 받지 않고 우리 DB에 있는 가게만 찾는다 (남이 키를 마음대로 쓰지 못하게)
export async function findShop(supabase, id) {
  if (!/^\d+$/.test(id ?? "")) return null;
  const { data } = await supabase.from("restaurants").select("id,name,road_address,lat,lon").eq("id", Number(id)).maybeSingle();
  return data;
}
