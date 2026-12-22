// 선으로 그린 아이콘과 밥공기 캐릭터 "밥이" (모두 직접 그린 그림)
const Icon = ({ children, size = 24 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
export const ForkIcon = () => <Icon><path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 3c-2 2-2.5 5-2.5 8H17zM17 11v10" /></Icon>;
export const PeopleIcon = () => <Icon><circle cx="8.5" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 2.7-6 6-6s6 2.500 6 6" /><circle cx="17" cy="9.5" r="2.5" /><path d="M17 14.500c2.600 0 4.500 2 4.500 4.500" /></Icon>;
export const StoreIcon = () => <Icon><path d="M4 10l1.500-5h13L20 10M5 10v10h14V10M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M10 20v-5h4v5" /></Icon>;
export const BookIcon = () => <Icon><path d="M6 3h11a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V4M9 8h6M9 12h6" /></Icon>;
export const PinIcon = () => <Icon size={20}><path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Icon>;
export const PenIcon = () => <Icon size={20}><path d="M5 4h14v16H5zM9 9h6M9 13h6" /></Icon>;
export const StarIcon = () => <Icon size={20}><path d="M12 3.500l2.600 5.300 5.900.9-4.200 4.100 1 5.800-5.300-2.700-5.300 2.700 1-5.800-4.200-4.100 5.900-.9z" /></Icon>;
export const PlusIcon = () => <Icon size={20}><path d="M12 5v14M5 12h14" /></Icon>;
export const CheckIcon = () => <Icon size={20}><path d="M5 12.500l4.500 4.500L19 7.500" /></Icon>;
export const CloseIcon = () => <Icon size={20}><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const SearchIcon = () => <Icon size={20}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.500 4.500" /></Icon>;
export const FilterIcon = () => <Icon size={20}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></Icon>;

const MOUTH = { 1: "M9 14q3 4 6 0", 0: "M9 15h6", [-1]: "M9 16q3-3 6 0" };
export const FaceIcon = ({ value, size = 20 }) => <Icon size={size}><circle cx="12" cy="12" r="9" /><path d="M9 9.500v.5M15 9.500v.5" /><path d={MOUTH[value]} /></Icon>;

const INK = "#3A2B17";
// mood: happy(기본) / joy(활짝 웃음)
export function Bob({ width = 200, mood = "happy" }) {
  return (
    <svg className="bob" role="img" aria-label="밥공기 캐릭터 밥이" width={width} height={Math.round((width * 190) / 220)} viewBox="0 0 220 190">
      <ellipse cx="110" cy="180" rx="66" ry="7" fill={INK} opacity=".12" />
      <path d="M40 88C38 60 60 62 62 48 70 30 92 40 104 26c14-10 28 2 34 12 18-4 26 8 26 20 16 4 18 18 16 30z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M78 58l8 5M106 44l3 9M132 58l-8 4M98 70l9-2M146 72l-7 3M66 76l8-1" stroke="#F1E3B8" strokeWidth="5" strokeLinecap="round" />
      <path d="M30 116c-14 2-20 14-16 24M190 114c12-4 16-18 14-30M204 88V52" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="204" cy="38" rx="10" ry="15" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M26 88h168c0 46-26 80-56 84H82C52 168 26 134 26 88z" fill="#FFD84D" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M34 90h152c0 4-.5 8-1.300 12H35.300C34.500 98 34 94 34 90z" fill="#fff" />
      <path d="M76 172h68v8H76z" fill="#F2BE1E" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="66" cy="132" rx="9" ry="5.5" fill="#FF9C86" /><ellipse cx="154" cy="132" rx="9" ry="5.5" fill="#FF9C86" />
      {mood === "joy" ? (
        <>
          <path d="M75 121q7-9 14 0M131 121q7-9 14 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M100 124h20q-2 13-10 13t-10-13z" fill={INK} /><path d="M105 133q5-4 10 0-2 4-5 4t-5-4z" fill="#FF9C86" />
        </>
      ) : (
        <>
          <circle cx="82" cy="120" r="5.5" fill={INK} /><circle cx="138" cy="120" r="5.5" fill={INK} />
          <circle cx="84" cy="118" r="1.8" fill="#fff" /><circle cx="140" cy="118" r="1.8" fill="#fff" />
          <path d="M102 124q8 9 16 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

// 사진이 없는 가게에 쓰는 업종 그림
const TOPS = {
  soup: <><path d="M14 40q26-14 52 0z" fill="#FFB65C" stroke={INK} strokeWidth="3" /><circle cx="32" cy="36" r="4" fill="#fff" /><circle cx="46" cy="37" r="3" fill="#7DB85A" /><path d="M28 24q-4-5 0-10M40 22q-4-5 0-10M52 24q-4-5 0-10" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>,
  noodle: <><path d="M16 40c2-14 46-14 48 0z" fill="#FFF3C4" stroke={INK} strokeWidth="3" /><path d="M26 39c1-7 8-7 9 0M36 39c1-8 8-8 9 0M46 39c1-7 7-7 8 0" fill="none" stroke="#E0B23A" strokeWidth="2.5" /><path d="M34 30L58 8M42 31L66 12" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>,
  rice: <><path d="M16 40c0-10 8-10 10-16 6-8 22-8 26 0 4 4 12 6 12 16z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M40 12c6-6 12-4 14-4-1 7-6 10-14 9z" fill="#7DB85A" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></>,
};
const FACE = <><circle cx="33" cy="52" r="2.3" fill={INK} /><circle cx="47" cy="52" r="2.3" fill={INK} /><path d="M37 55q3 3 6 0" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" /></>;
const face = (x, y) => <g transform={`translate(${x - 40} ${y - 52})`} stroke="none">{FACE}</g>;
const WHOLE = {
  burger: <><path d="M12 36c0-16 13-23 28-23s28 7 28 23z" fill="#FFD84D" /><path d="M10 42q7 7 15 0t15 0 15 0 15 0" fill="none" stroke="#7DB85A" strokeWidth="5" /><path d="M12 49h56v7H12z" fill="#A8653A" /><path d="M13 57h54c0 8-5 11-12 11H25c-7 0-12-3-12-11z" fill="#FFD84D" /><path d="M30 20l2 1M44 18l2 1" stroke="#fff" />{face(40, 29)}</>,
  pizza: <><path d="M12 24c16-12 40-12 56 0L40 70z" fill="#FFD84D" /><path d="M10 25c17-14 43-14 60 0" fill="none" stroke="#C98A3C" strokeWidth="8" /><circle cx="27" cy="33" r="4.500" fill="#FF9C86" /><circle cx="53" cy="33" r="4.500" fill="#FF9C86" />{face(40, 43)}</>,
  sushi: <><path d="M14 46h52c4 14-2 20-10 20H24c-8 0-14-6-10-20z" fill="#fff" /><path d="M8 46c4-18 18-25 34-25 18 0 28 10 30 25-20 5-44 5-64 0z" fill="#FF9C86" /><path d="M28 27l-5 14M44 25l-4 16M58 29l-4 13" stroke="#FFE3DB" />{face(40, 55)}</>,
  chicken: <><path d="M50 50l12 12" stroke={INK} strokeWidth="11" /><path d="M50 50l12 12" stroke="#fff" strokeWidth="6" /><circle cx="64" cy="60" r="5" fill="#fff" /><circle cx="60" cy="65" r="5" fill="#fff" /><path d="M14 34c-2-16 14-24 28-19 14 5 20 21 12 33-6 9-14 6-22 5-9-1-17-7-18-19z" fill="#F2B84B" />{face(34, 35)}</>,
};
function kindOf(category = "") {
  if (/버거|패스트푸드|토스트/.test(category)) return "burger";
  if (/피자/.test(category)) return "pizza";
  if (/초밥|회|횟집|스시/.test(category)) return "sushi";
  if (/치킨|통닭|닭/.test(category)) return "chicken";
  if (/카페|커피|까페|찻집|떡카페|떡\/|빵|아이스크림/.test(category)) return "cup";
  if (/주점|호프|맥주|대포집|술/.test(category)) return "beer";
  if (/국수|면|멘|파스타|베트남|중국|중국집|마라/.test(category)) return "noodle";
  if (/국\/|국밥|탕|찌개|전골|샤브|떡볶이/.test(category)) return "soup";
  return "rice";
}
export function Dish({ category, size = 72 }) {
  const kind = kindOf(category);
  if (WHOLE[kind]) return <svg className="dish" aria-hidden="true" width={size} height={size} viewBox="0 0 80 80" stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">{WHOLE[kind]}</svg>;
  return (
    <svg className="dish" aria-hidden="true" width={size} height={size} viewBox="0 0 80 80">
      {kind === "cup" || kind === "beer" ? (
        <>
          <path d="M58 36h7a7 7 0 0 1 7 7v4a9 9 0 0 1-9 9h-6" fill="none" stroke={INK} strokeWidth="3" />
          <path d={kind === "beer" ? "M20 26h38v44H20z" : "M18 32h42l-4 34a5 5 0 0 1-5 4H27a5 5 0 0 1-5-4z"} fill="#FFD84D" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          {kind === "beer"
            ? <path d="M16 28c-2-8 6-12 11-9 3-7 15-7 18 0 8-3 17 2 15 9-1 6-8 5-10 3-3 5-10 5-12 0-3 5-9 4-11 0-3 4-10 3-11-3z" fill="#fff" stroke={INK} strokeWidth="3" />
            : <path d="M32 24q-4-5 0-11M46 24q-4-5 0-11" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
          {FACE}
        </>
      ) : (
        <>{TOPS[kind]}<path d="M10 40h60c0 17-10 28-20 30H30C20 68 10 57 10 40z" fill="#FFD84D" stroke={INK} strokeWidth="3" strokeLinejoin="round" />{FACE}</>
      )}
    </svg>
  );
}
