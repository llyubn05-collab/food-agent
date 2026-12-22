"use client";
// 카드 안에서 네이버 블로그 검색 결과를 보여 준다. 순서와 내용은 네이버가 준 그대로 둔다
import { useEffect, useState } from "react";
import { naverBlog, shopQuery } from "../lib/links";

// 네이버는 검색어를 <b>로 감싸서 준다. HTML로 넣지 않고 글자와 굵은 글씨로만 바꾼다
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const bold = (s) => s.split(/(<b>.*?<\/b>)/).map((part, i) =>
  part.startsWith("<b>") ? <b key={i}>{unescape(part.slice(3, -4))}</b> : unescape(part));

export default function BlogPosts({ r }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch(`/api/blog?id=${r.id}`).then((x) => x.json()).then(setData).catch(() => setData({ error: true }));
  }, [r.id]);

  const more = <a href={naverBlog(shopQuery(r))} target="_blank" rel="noreferrer">네이버에서 더 보기</a>;
  if (!data) return <p className="meta">블로그 글을 찾는 중...</p>;
  if (!data.items) return <p className="meta">여기서는 블로그 글을 못 불러왔어요. {more}</p>;
  return (
    <div className="blogs">
      <p className="meta">네이버 블로그 검색 결과 · {more}</p>
      {data.items.length === 0 && <p className="meta">검색된 글이 없어요.</p>}
      <ul>
        {data.items.map((b) => (
          <li key={b.link}>
            <a href={b.link} target="_blank" rel="noreferrer">{bold(b.title)}</a>
            <p>{bold(b.description)}</p>
            <span className="meta">{b.bloggername} · {b.postdate?.replace(/(\d{4})(\d\d)(\d\d)/, "$1.$2.$3")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
