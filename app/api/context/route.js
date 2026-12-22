// 화면 위쪽에 "지금 상황"을 보여 주기 위한 주소
import { contextText, getContext } from "../../../lib/context";

export const dynamic = "force-dynamic"; // 시간은 매번 새로 계산해야 하므로 미리 만들어 두지 않는다

export async function GET() {
  const c = await getContext();
  const short = c.weather ? `${c.meal} · ${c.weather.text} ${c.weather.temp}°C` : c.meal;
  return Response.json({ text: contextText(c), short });
}
