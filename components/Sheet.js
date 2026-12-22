"use client";
// 화면 아래에서 올라오는 창 (블로그 글, 평가, 조건 고르기에 같이 쓴다). 바깥이나 X를 누르면 닫힌다
import { useEffect, useRef } from "react";
import { CloseIcon } from "./Icons";

export default function Sheet({ title, onClose, children }) {
  const box = useRef(null);
  useEffect(() => { if (!box.current.open) box.current.showModal(); }, []);
  return (
    <dialog ref={box} className="sheet" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <div className="sheetbody">
        <div className="sheethead">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="닫기" onClick={() => box.current.close()}><CloseIcon /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
