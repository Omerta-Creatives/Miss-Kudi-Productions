import { auth, ensureBetterAuthTables } from "@/lib/auth";
import { guardSameOriginMutation } from "@/app/lib/auth-server";
import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest, NextResponse } from "next/server";

const handler = toNextJsHandler(auth);

export async function GET(request: NextRequest) {
  await ensureBetterAuthTables();
  return handler.GET(request);
}

export async function POST(request: NextRequest) {
  const blocked = guardSameOriginMutation(request);
  if (blocked) return blocked;

  const pathname = request.nextUrl.pathname.toLowerCase();
  if (pathname.includes("/sign-up")) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Public self-registration is disabled. Factory accounts must be provisioned by Plant Admin or Superadmin HQ.",
      },
      { status: 403 }
    );
  }

  await ensureBetterAuthTables();
  return handler.POST(request);
}
