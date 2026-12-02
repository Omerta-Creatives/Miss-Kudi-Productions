import { auth, ensureBetterAuthTables } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest } from "next/server";

const handler = toNextJsHandler(auth);

export async function GET(request: NextRequest) {
  await ensureBetterAuthTables();
  return handler.GET(request);
}

export async function POST(request: NextRequest) {
  await ensureBetterAuthTables();
  return handler.POST(request);
}
