// 선으로 그린 아이콘과 밥공기 캐릭터 "냠냠이" (모두 직접 그린 그림)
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

const INK = "#3A2B17";
// 표정: 1 또가자(하트 눈) / 0 쏘쏘(덤덤) / -1 별로(시무룩, 땀방울) / hi 아직 기록 전. 색과 표정을 같이 바꿔서 한눈에 구분된다
const HEART = "M0 3.200C-4.500 0-3.200-3.600-.900-3.200-.300-3.100 0-2.500 0-2.100 0-2.500.300-3.100.900-3.200 3.200-3.600 4.500 0 0 3.200z";
const MOODS = {
  1: ["#FFD84D", <><path transform="translate(14 18) scale(1.500)" d={HEART} fill="#E8503F" /><path transform="translate(26 18) scale(1.500)" d={HEART} fill="#E8503F" /><path d="M13.500 25h13q-1 7.500-6.500 7.500T13.500 25z" fill={INK} /><path d="M16.500 30.500q3.500-2.500 7 0-1.500 2-3.500 2t-3.500-2z" fill="#FF9C86" /></>],
  hi: ["#FFF1B8", <><circle cx="14" cy="19" r="2" fill={INK} /><circle cx="26" cy="19" r="2" fill={INK} /><path d="M14.500 25.500q5.500 6 11 0" fill="none" stroke={INK} strokeWidth="2.400" strokeLinecap="round" /></>],
  0: ["#FFF6DC", <><circle cx="14" cy="19" r="2" fill={INK} /><circle cx="26" cy="19" r="2" fill={INK} /><path d="M15.500 27h9" fill="none" stroke={INK} strokeWidth="2.400" strokeLinecap="round" /></>],
  [-1]: ["#BFD9EC", <><path d="M10.500 18l5-2.500M29.500 18l-5-2.500" fill="none" stroke={INK} strokeWidth="2.200" strokeLinecap="round" /><circle cx="14.500" cy="21.500" r="1.900" fill={INK} /><circle cx="25.500" cy="21.500" r="1.900" fill={INK} /><path d="M15 30q5-5 10 0" fill="none" stroke={INK} strokeWidth="2.400" strokeLinecap="round" /><path d="M32.500 8c3 4 3.500 5.500 3.500 7a3.500 3.500 0 0 1-7 0c0-1.500.500-3 3.500-7z" fill="#fff" stroke={INK} strokeWidth="1.800" strokeLinejoin="round" /></>],
};
export const FaceIcon = ({ value, size = 24 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40">
    <circle cx="20" cy="21" r="16.500" fill={MOODS[value][0]} stroke={INK} strokeWidth="2.400" />
    <ellipse cx="9.500" cy="25" rx="2.600" ry="1.700" fill="#FF9C86" /><ellipse cx="30.500" cy="25" rx="2.600" ry="1.700" fill="#FF9C86" />
    {MOODS[value][1]}
  </svg>
);

// mood: happy(기본) / joy(활짝 웃음)
export function Bob({ width = 200, mood = "happy" }) {
  return (
    <svg className="bob" role="img" aria-label="밥공기 캐릭터 냠냠이" width={width} height={Math.round((width * 190) / 220)} viewBox="0 0 220 190">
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

// 메뉴 순위와 사진이 없는 가게에 쓰는 음식 그림. 모두 80×80 칸에 직접 그렸다
const FACE = <><circle cx="33" cy="52" r="2.3" fill={INK} stroke="none" /><circle cx="47" cy="52" r="2.3" fill={INK} stroke="none" /><path d="M37 55q3 3 6 0" fill="none" strokeWidth="2.300" /><ellipse cx="28" cy="56" rx="3" ry="2" fill="#FF9C86" stroke="none" /><ellipse cx="52" cy="56" rx="3" ry="2" fill="#FF9C86" stroke="none" /></>;
const face = (x, y) => <g transform={`translate(${x - 40} ${y - 52})`}>{FACE}</g>;
const STEAM = <path d="M28 22q-4-5 0-10M40 20q-4-5 0-10M52 22q-4-5 0-10" fill="none" />;
const STICKS = <path d="M44 28L62 6M51 30L70 10" fill="none" />;
const strands = (color) => <path d="M22 39c1-8 9-8 10 0M32 39c1-9 9-9 10 0M42 39c1-8 9-8 10 0" fill="none" stroke={color} strokeWidth="2.500" />;
const EGG = <><ellipse cx="54" cy="35" rx="7.500" ry="5.500" fill="#fff" strokeWidth="2.500" /><circle cx="54" cy="35" r="2.800" fill="#FFB03A" stroke="none" /></>;
const bowl = (inside, color = "#FFD84D") => <>{inside}<path d="M10 40h60c0 17-10 28-20 30H30C20 68 10 57 10 40z" fill={color} />{FACE}</>;
const noodles = (soup, top, line = "#E0B23A", color) => bowl(<><path d="M14 40c2-16 50-16 52 0z" fill={soup} />{strands(line)}{top}</>, color);
const plate = (food) => <><ellipse cx="40" cy="56" rx="33" ry="13" fill="#fff" /><ellipse cx="40" cy="54" rx="24" ry="7" fill="none" stroke="#E8DCC0" strokeWidth="2" />{food}</>;
const FOODS = {
  rice: bowl(<><path d="M16 40c0-10 8-10 10-16 6-8 22-8 26 0 4 4 12 6 12 16z" fill="#fff" /><path d="M40 12c6-6 12-4 14-4-1 7-6 10-14 9z" fill="#7DB85A" strokeWidth="2.500" /></>),
  soup: bowl(<>{STEAM}<path d="M14 40q26-18 52 0z" fill="#FFF3DC" /><circle cx="29" cy="36" r="3" fill="#7DB85A" stroke="none" /><circle cx="38" cy="33.500" r="2.500" fill="#7DB85A" stroke="none" /><path d="M46 37q4-5 9-1" fill="none" stroke="#B9774C" strokeWidth="4" /></>, "#C9895C"),
  stew: bowl(<>{STEAM}<path d="M14 40q26-18 52 0z" fill="#EF6B4A" /><path d="M25 32h9v7h-9z" fill="#fff" strokeWidth="2.200" /><circle cx="44" cy="35" r="3" fill="#7DB85A" stroke="none" /><circle cx="54" cy="37" r="2.500" fill="#FFD84D" stroke="none" /></>, "#C9895C"),
  shabu: <><path d="M12 46H5v-7h8M68 46h7v-7h-8" fill="none" />{STEAM}<path d="M13 38c2-6 8-8 12-5 2-7 11-8 14-1 3-6 12-6 14 1 5-3 12-1 14 5z" fill="#FFC2B5" /><path d="M20 36q3-4 7-1M34 34q4-4 8 0" fill="none" stroke="#fff" /><path d="M48 37c0-8 6-11 11-10 0 6-3 10-8 11z" fill="#7DB85A" strokeWidth="2.500" /><path d="M11 38h58v20c0 7-4 11-11 11H22c-7 0-11-4-11-11z" fill="#D9E3E6" />{FACE}</>,
  mara: noodles("#E8503F", <><path d="M52 38c1-9 7-13 12-13 0 7-4 12-10 13z" fill="#7DB85A" strokeWidth="2.500" /><path d="M17 33c3-5 7-5 10-2" fill="none" stroke="#8E1F14" strokeWidth="4" />{STICKS}</>, "#FFE08A"),
  noodle: noodles("#FFF3C4", <><path d="M27 32l5 3M50 34l4-2" stroke="#7DB85A" strokeWidth="4" />{STICKS}</>),
  ramen: noodles("#F4B860", <><path d="M14 38V21h11v15z" fill="#3F5B45" />{EGG}<path d="M40 27L54 6M46 28L63 9" fill="none" /></>),
  pho: noodles("#FBE9C6", <><path d="M52 38a9 9 0 0 1 16-8z" fill="#B7DB6B" strokeWidth="2.500" /><path d="M20 36c0-7 8-9 10-4 1 3-3 5-5 3" fill="none" stroke="#FF8A6B" strokeWidth="4" />{STICKS}</>, "#fff"),
  naengmyeon: noodles("#E3F1F5", <>{EGG}<path d="M20 27l7-3 3 7-7 3z" fill="#fff" strokeWidth="2.200" /><path d="M36 28h10" stroke="#7DB85A" strokeWidth="4" /></>, "#A98A6B", "#C4DDE6"),
  jjajang: noodles("#5B3A22", <><path d="M30 29l11 3M33 26l10 4" stroke="#8CC665" strokeWidth="3" />{EGG}</>, "#F1D28A"),
  pasta: plate(<><path d="M16 54c0-18 10-28 24-28s24 10 24 28c-8 6-40 6-48 0z" fill="#FFD97A" /><path d="M20 46q8-12 20-12t20 12M29 34q11-7 22 0" fill="none" stroke="#E0A93A" strokeWidth="2.500" /><path d="M28 29c2-9 22-9 25 0-6 5-19 5-25 0z" fill="#E8503F" /><path d="M39 22c1-7 7-9 11-8 0 6-4 9-11 8z" fill="#7DB85A" strokeWidth="2.500" />{face(40, 46)}</>),
  tteokbokki: plate(<><path d="M12 53c2-10 12-14 28-14s26 4 28 14c-10 8-46 8-56 0z" fill="#E8503F" /><g fill="#FFF3E6"><path d="M17 41l22-9a5 5 0 0 1 4 9l-21 9a5 5 0 0 1-5-9z" /><path d="M39 30l19 7a5 5 0 0 1-3 10l-19-7a5 5 0 0 1 3-10z" /></g><path d="M34 27l12-8 2 11z" fill="#F2B84B" strokeWidth="2.500" />{face(40, 51)}</>),
  donkatsu: plate(<><path d="M11 45c0-13 13-21 31-20 17 0 27 7 26 18-1 9-14 14-30 14-16-1-27-4-27-12z" fill="#D98E3F" /><path d="M24 29l-3 24M52 26l3 28" stroke="#FFE3B0" /><path d="M31 32l1 1M45 31l1 1M37 29l1 1M62 38l1 1M17 40l1 1" stroke="#FFE3B0" />{face(39, 42)}<path d="M60 58c0-5 8-8 13-5 1 5-7 9-13 5z" fill="#8CC665" strokeWidth="2.500" /></>),
  samgyeop: <><path d="M9 28c8-9 16 1 25-5s18-5 26-2 13 5 11 13l-3 21c-2 8-10 4-17 7s-15-1-22 3-19 2-19-7z" fill="#FF9C86" /><path d="M10 37c10-7 17 1 26-4s22-4 33 0M10 52c10-6 17 1 26-4s21-3 31 1" fill="none" stroke="#fff" strokeWidth="6" /><path d="M9 28c8-9 16 1 25-5s18-5 26-2 13 5 11 13l-3 21c-2 8-10 4-17 7s-15-1-22 3-19 2-19-7z" fill="none" />{face(40, 43)}</>,
  gopchang: <><ellipse cx="40" cy="52" rx="34" ry="17" fill="#6B6259" /><path d="M13 46h54M10 56h60M24 38v28M56 38v28" stroke="#A79C8F" strokeWidth="2" /><path d="M20 47c-8-12 5-24 16-17 4-9 20-7 21 3 11 1 12 16 1 18-3 8-15 8-18 2-5 6-17 4-20-6z" fill="#F0B27E" /><path d="M27 35q4-3 8 1M50 33q5 1 5 5" fill="none" stroke="#C9764A" />{face(40, 43)}</>,
  jokbal: plate(<><path d="M12 48c-1-14 8-23 19-22 3 7 3 16-3 25z" fill="#B9673C" /><path d="M24 50c-2-15 6-25 18-25 5 8 5 17-1 26z" fill="#C97B4B" /><path d="M36 52c-3-16 8-26 20-23 11 3 14 14 9 22-8 5-20 5-29 1z" fill="#DE9562" /><path d="M41 34q7-6 16-2" fill="none" stroke="#FFE3CF" strokeWidth="4" />{face(51, 44)}</>),
  gimbap: <><path d="M40 14c17 0 29 11 29 27S57 68 40 68 11 57 11 41s12-27 29-27z" fill="#3F5B45" /><circle cx="40" cy="41" r="21" fill="#fff" strokeWidth="2" /><path d="M30 27h9v8h-9z" fill="#FFD84D" strokeWidth="2" /><path d="M41 25h9v8h-9z" fill="#FF8A6B" strokeWidth="2" /><circle cx="36" cy="38.500" r="3.500" fill="#7DB85A" strokeWidth="2" /><path d="M42 35h9v6h-9z" fill="#B9673C" strokeWidth="2" />{face(40, 49)}</>,
  salad: bowl(<><path d="M13 40c-3-9 5-15 11-11 0-10 14-13 18-5 6-7 18-2 16 7 8-1 11 5 9 9z" fill="#8CC665" /><path d="M24 30l5 8M43 26l-2 10M58 32l-5 6" fill="none" stroke="#5E9A40" strokeWidth="2.500" /><circle cx="34" cy="33" r="5" fill="#E8503F" strokeWidth="2.500" /><circle cx="50" cy="35" r="4.500" fill="#FFF3C4" strokeWidth="2.500" /></>),
  burger: <><path d="M12 36c0-16 13-23 28-23s28 7 28 23z" fill="#F2B84B" /><path d="M10 42q7 7 15 0t15 0 15 0 15 0" fill="none" stroke="#7DB85A" strokeWidth="5" /><path d="M12 49h56v7H12z" fill="#A8653A" /><path d="M13 57h54c0 8-5 11-12 11H25c-7 0-12-3-12-11z" fill="#F2B84B" /><path d="M28 20l2 1M46 18l2 1M54 23l2 1" stroke="#fff" />{face(40, 29)}</>,
  sandwich: <><path d="M10 52L40 14l30 38z" fill="#F2C98A" /><path d="M10 52h60v5H10z" fill="#7DB85A" /><path d="M10 57h60v5H10z" fill="#FF9C86" /><path d="M10 62h60v7H10z" fill="#F2C98A" />{face(40, 42)}</>,
  pizza: <><path d="M12 24c16-12 40-12 56 0L40 70z" fill="#FFD84D" /><path d="M10 25c17-14 43-14 60 0" fill="none" strokeWidth="11" /><path d="M10 25c17-14 43-14 60 0" fill="none" stroke="#D9964A" strokeWidth="6" /><circle cx="26" cy="33" r="4.500" fill="#E8503F" /><circle cx="54" cy="33" r="4.500" fill="#E8503F" />{face(40, 43)}</>,
  sushi: <><path d="M14 46h52c4 14-2 20-10 20H24c-8 0-14-6-10-20z" fill="#fff" /><path d="M8 46c4-18 18-25 34-25 18 0 28 10 30 25-20 5-44 5-64 0z" fill="#FF9C86" /><path d="M28 27l-5 14M44 25l-4 16M58 29l-4 13" stroke="#FFE3DB" />{face(40, 55)}</>,
  fish: <><path d="M56 41l16-13c-3 9-3 17 0 26z" fill="#6FA8C9" /><path d="M6 42c8-17 21-23 34-21 10 2 17 9 20 20-4 12-12 19-22 20C26 63 13 57 6 42z" fill="#8CC3DF" /><path d="M36 21q6-9 15-7-2 7-5 11" fill="#6FA8C9" /><path d="M45 35q4 6 0 13M52 37q3 5 0 9" fill="none" stroke="#fff" />{face(27, 41)}</>,
  chicken: <><path d="M50 50l12 12" strokeWidth="11" /><path d="M50 50l12 12" stroke="#fff" strokeWidth="6" /><circle cx="64" cy="60" r="5" fill="#fff" /><circle cx="60" cy="65" r="5" fill="#fff" /><path d="M14 34c-2-16 14-24 28-19 14 5 20 21 12 33-6 9-14 6-22 5-9-1-17-7-18-19z" fill="#E39A3B" /><path d="M24 24l2 2M36 21l2 1M46 27l1 2" stroke="#FFE3B0" />{face(34, 35)}</>,
  cup: <><path d="M58 36h7a7 7 0 0 1 7 7v4a9 9 0 0 1-9 9h-6" fill="none" /><path d="M32 24q-4-5 0-11M46 24q-4-5 0-11" fill="none" /><path d="M18 32h42l-4 34a5 5 0 0 1-5 4H27a5 5 0 0 1-5-4z" fill="#FFD84D" />{FACE}</>,
  bread: <><path d="M11 38c-3-14 10-20 29-20s32 6 29 20c-1 4-4 6-6 7v17c0 4-2 6-6 6H23c-4 0-6-2-6-6V45c-2-1-5-3-6-7z" fill="#E0A45C" /><path d="M20 39c-3-9 7-13 20-13s23 4 20 13l-4 4v15c0 2-1 3-3 3H27c-2 0-3-1-3-3V43z" fill="#FFE9BD" stroke="none" />{face(40, 45)}</>,
  cake: <><path d="M10 43l44-20c10 2 16 10 16 20z" fill="#FFF3DC" /><path d="M10 43h60v25H10z" fill="#FFD9A0" /><path d="M10 43h60v7q-5 7-10 0-5 6-10 0-5 7-10 0-5 6-10 0-5 7-10 0-5 5-10 0z" fill="#fff" /><path d="M42 23c-3-8 3-13 9-12 6 0 10 6 6 12-4 5-12 5-15 0z" fill="#E8503F" />{face(40, 58)}</>,
  ice: <><path d="M23 42h34L42 73h-4z" fill="#E0A45C" /><path d="M30 44l9 20M50 44l-9 20" stroke="#B9774C" strokeWidth="2" /><path d="M17 42c-4-6 0-12 5-12-1-12 8-19 18-19s19 7 18 19c5 0 9 6 5 12-5 5-9 2-12 0-3 4-8 4-11 0-3 4-8 4-11 0-3 2-7 5-12 0z" fill="#FFC2B5" />{face(40, 29)}</>,
  beer: <><path d="M58 36h7a7 7 0 0 1 7 7v4a9 9 0 0 1-9 9h-6" fill="none" /><path d="M20 26h38v44H20z" fill="#FFC93A" /><path d="M16 28c-2-8 6-12 11-9 3-7 15-7 18 0 8-3 17 2 15 9-1 6-8 5-10 3-3 5-10 5-12 0-3 5-9 4-11 0-3 4-10 3-11-3z" fill="#fff" />{FACE}</>,
  wine: <><path d="M40 50v17M27 69h26" /><path d="M20 12h40c2 22-4 38-20 38S18 34 20 12z" fill="#fff" /><path d="M20 26h40c-1 14-8 22-20 22S21 40 20 26z" fill="#C2405A" stroke="none" /><path d="M20 12h40c2 22-4 38-20 38S18 34 20 12z" fill="none" /><g transform="translate(40 33)"><circle cx="-7" cy="0" r="2.300" fill="#fff" stroke="none" /><circle cx="7" cy="0" r="2.300" fill="#fff" stroke="none" /><path d="M-3 3q3 3 6 0" fill="none" stroke="#fff" strokeWidth="2.300" /></g></>,
};
// 메뉴 이름이나 업종에서 그림을 고른다. 위에서부터 먼저 맞는 것
const DISHES = [
  ["shabu", /샤브|전골/], ["mara", /마라|훠궈/], ["tteokbokki", /떡볶이/], ["gimbap", /김밥/], ["donkatsu", /돈까스|돈가스|카츠/],
  ["ramen", /라멘|라면|일본식라면/], ["pho", /쌀국수|베트남|아시안|태국/], ["naengmyeon", /냉면|밀면/], ["jjajang", /짜장|중국|중식/], ["pasta", /파스타|이탈리아|양식|스파게티/],
  ["gopchang", /곱창|막창|대창/], ["jokbal", /족발|보쌈/], ["chicken", /치킨|통닭|닭/], ["samgyeop", /삼겹|고기|구이|갈비|육류|식육/],
  ["burger", /버거|패스트푸드/], ["sandwich", /샌드위치|토스트/], ["salad", /샐러드|포케/], ["pizza", /피자/],
  ["fish", /해산물|해물|생선|장어|낙지|주꾸미|쭈꾸미|아귀|아구|조개/], ["sushi", /초밥|스시|횟집|회|일식|참치/],
  ["ice", /아이스크림|빙수/], ["cake", /케이크|디저트/], ["bread", /빵|베이커리|제과|과자|도넛/], ["cup", /카페|커피|까페|찻집|떡/],
  ["wine", /와인|바\(BAR\)|칵테일/], ["beer", /주점|호프|맥주|대포집|술|이자카야/],
  ["noodle", /국수|면|우동|소바|분식/], ["stew", /찌개|감자탕|짬뽕/], ["soup", /국|탕/],
];
export function Dish({ category = "", size = 72 }) {
  const kind = DISHES.find(([, words]) => words.test(category))?.[0] ?? "rice";
  return <svg className="dish" data-dish={kind} aria-hidden="true" width={size} height={size} viewBox="0 0 80 80" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">{FOODS[kind]}</svg>;
}
