import { askReviews } from "../../../lib/reviews";
const Q = [["친절한 초밥집", { lat: 37.4812, lon: 126.9527 }], ["룸 있는 분위기 좋은 곳", { lat: 37.4842, lon: 126.9297 }]];
export async function GET(req) {
  const q = Q[Number(new URL(req.url).searchParams.get("i"))];
  if (!q) return new Response("", { status: 404 });
  const logs = []; const log = console.log; console.log = (...a) => logs.push(a.join(" "));
  const out = await askReviews(q[1], q[0]); console.log = log;
  return Response.json({ out, logs });
}
