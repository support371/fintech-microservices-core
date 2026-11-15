import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/src/server/auth";
import { config } from "@/src/server/config";
import { mockStore } from "@/src/server/supabase";

export const dynamic = "force-dynamic";

/**
 * GET /api/exchange/orders — List the authenticated user's exchange orders.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);

    if (config.mockMode) {
      const orders = mockStore.getExchangeOrdersByUserId(user.id);
      return NextResponse.json({ orders });
    }

    const { getServerSupabase } = await import("@/src/server/supabase");
    const supabase = getServerSupabase();
    const { data, error } = await supabase
      .from("exchange_orders")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    return NextResponse.json({ orders: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    console.error("[exchange/orders]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
