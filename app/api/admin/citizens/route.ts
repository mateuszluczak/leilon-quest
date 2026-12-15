import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { citizens } from "@/lib/schema";
import { createCitizen } from "@/lib/create-citizen";
import {
  rollRace, rollGender, rollAge, rollRole,
  pickFirstName, pickLastName,
} from "@/lib/names";

export async function POST(req: NextRequest) {
  const body = await req.json() as {
    random?: boolean;
    firstName?: string;
    lastName?: string;
    race?: string;
    gender?: string;
    age?: number;
    role?: string;
    draft?: boolean;
  };

  let firstName: string;
  let lastName: string;
  let race: string;
  let gender: string;
  let age: number;
  let role: "citizen" | "homemaker";
  const draft = body.draft ? 1 : 0;

  if (body.random) {
    const r = rollRace();
    const g = rollGender();
    const a = rollAge();
    race = r;
    gender = g;
    age = a;
    const people = db.select({ firstName: citizens.firstName, lastName: citizens.lastName }).from(citizens).all();
    firstName = pickFirstName(r, g, people);
    lastName = pickLastName(r, people);
    role = rollRole(a, g);
  } else {
    firstName = (body.firstName ?? "").trim() || "Unknown";
    lastName  = (body.lastName  ?? "").trim() || "Citizen";
    race   = body.race   ?? "human";
    gender = body.gender ?? "male";
    age    = Math.max(0, Math.min(120, typeof body.age === "number" ? body.age : 20));
    role   = body.role === "homemaker" ? "homemaker" : "citizen";
  }

  const inserted = createCitizen({ firstName, lastName, race, gender, age, role, draft });
  return NextResponse.json({ ok: true, citizen: inserted });
}
