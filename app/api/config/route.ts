import { NextResponse } from "next/server";
import { stage3Voice, elevenAgentId } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ voice: stage3Voice() && !!elevenAgentId() });
}
