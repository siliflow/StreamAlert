import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Cron / API 라우트에서 RLS를 우회해 전체 구독자를 조회할 때 사용하는 서버 전용 클라이언트
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
