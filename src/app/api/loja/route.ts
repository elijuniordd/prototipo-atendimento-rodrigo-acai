import { NextResponse } from "next/server";
import { rota } from "@/server/http";
import { lerLoja } from "@/server/loja";

export const dynamic = "force-dynamic";

export const GET = rota(async ({ db }) => NextResponse.json(await lerLoja(db)));
