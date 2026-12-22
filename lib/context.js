// 날씨와 시간: 추천할 때 참고할 "지금 상황"을 만든다 (서버에서만 실행)
const WEATHER = [
  [[0, 1], "맑음"], [[2], "구름 조금"], [[3], "흐림"], [[45, 48], "안개"],
  [[51, 53, 55, 56, 57], "이슬비"], [[61, 63, 65, 66, 67], "비"], [[71, 73, 75, 77], "눈"],
  [[80, 81, 82], "소나기"], [[85, 86], "소낙눈"], [[95, 96, 97, 99], "천둥번개"],
];

function mealTime(hour) {
  if (hour >= 5 && hour < 10) return "아침";
  if (hour >= 10 && hour < 15) return "점심";
  if (hour >= 15 && hour < 17) return "간식 시간";
  if (hour >= 17 && hour < 21) return "저녁";
  return "야식 시간";
}

export async function getContext() {
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const hour = kst.getUTCHours();
  const day = "일월화수목금토"[kst.getUTCDay()];
  const ctx = { day, hour, meal: mealTime(hour), weather: null };
  try {
    // 관악구 한 점의 날씨만 묻는다. 사용자의 실제 위치는 보내지 않는다
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=37.48&longitude=126.95&current=temperature_2m,apparent_temperature,weather_code",
      { next: { revalidate: 900 }, signal: AbortSignal.timeout(2500) } // 15분 동안 재사용, 2.5초 넘으면 포기
    );
    const { current: c } = await res.json();
    ctx.weather = {
      text: WEATHER.find(([codes]) => codes.includes(c.weather_code))?.[1] ?? "알 수 없음",
      temp: Math.round(c.temperature_2m),
      feels: Math.round(c.apparent_temperature),
    };
  } catch {
    // 날씨를 못 받아도 추천은 계속한다
  }
  return ctx;
}

export const contextText = (c) =>
  `${c.day}요일 ${c.hour}시, ${c.meal}` +
  (c.weather ? `, ${c.weather.text} ${c.weather.temp}°C (체감 ${c.weather.feels}°C)` : ", 날씨 정보 없음");
