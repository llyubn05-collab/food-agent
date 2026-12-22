"use client";
// 네이버 블로그 검색 결과. 순서와 내용은 네이버가 준 그대로 둔다
import { useEffect, useState } from "react";
import { naverBlog, shopQuery } from "../lib/links";

// 네이버는 검색어를 <b>로 감싸서 준다. HTML로 넣지 않고 글자와 굵은 글씨로만 바꾼다
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const bold = (s) => s.split(/(<b>.*?<\/b>)/).map((part, i) =>
  part.startsWith("<b>") ? <b key={i}>{unescape(part.slice(3, -4))}</b> : unescape(part));

export default function BlogPosts({ r }) {
  const [sort, setSort] = useState("sim"); // sim 관련 높은 순 / date 최신 순
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    setData(null);
    fetch(`/api/blog?id=${r.id}&sort=${sort}`).then((x) => x.json()).then((d) => live && setData(d)).catch(() => live && setData({ error: true }));
    return () => { live = false; };
  }, [r.id, sort]);

  const link = naverBlog(shopQuery(r));
  return (
    <div className="blogs">
      <div className="seg" role="group" aria-label="블로그 글 순서">
        {[["sim", "관련 글"], ["date", "최신 글"]].map(([key, label]) => (
          <button type="button" key={key} className={sort === key ? "on" : ""} aria-pressed={sort === key} onClick={() => setSort(key)}>{label}</button>
        ))}
      </div>
      {!data && <p className="meta">불러오는 중...</p>}
      {data?.error && <p className="meta">지금은 글을 못 불러왔어요.</p>}
      {data?.items?.length === 0 && <p className="meta">검색된 글이 없어요.</p>}
      {data?.items?.map((b) => (
        <a key={b.link} className="post" href={b.link} target="_blank" rel="noreferrer">
          <strong>{bold(b.title)}</strong>
          <span className="body">{bold(b.description)}</span>
          <span className="meta">{b.bloggername} · {b.postdate?.replace(/(\d{4})(\d\d)(\d\d)/, "$1.$2.$3")}</span>
        </a>
      ))}
      <a className="btn wide" href={link} target="_blank" rel="noreferrer">네이버 블로그 검색 결과 더 보기</a>
    </div>
  );
}
