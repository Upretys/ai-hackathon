"use client";

import { createClient } from "@supabase/supabase-js";
import { ShiftSignupAdminRow } from "@/lib/types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: ReturnType<typeof createClient> | null = null;

const getClient = () => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase env variables are missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return client;
};

export const supabaseShiftSignups = {
  async listActive(limit = 200): Promise<ShiftSignupAdminRow[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("shift_signups")
      .select(
        "id,user_id,shift_id,org_id,status,created_at,users(name,phone),shifts(day_of_week,start_time,end_time,org_id),orgs(name,address)"
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as ShiftSignupAdminRow[];
  }
};
