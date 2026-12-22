// Supabase에 접속하는 클라이언트를 한 번만 만들어 여러 곳에서 같이 씁니다.
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
