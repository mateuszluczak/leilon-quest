import { z } from "zod";
import { isPlayerAuthenticated } from "@/lib/auth";
import { applicationKey, subscribeGazette, unsubscribeGazette } from "@/lib/gazette-push";

const schema = z.object({
  endpoint:z.string().url().max(2048).refine(value=>{
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return url.protocol==="https:" && !url.port && !url.username && !url.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/.test(url.hostname);
  }),
  keys:z.object({auth:z.string().regex(/^[\w-]{22}$/),p256dh:z.string().regex(/^[\w-]{87}$/)}),
  language:z.enum(["pl","en"]),
});
export async function GET() {
  if (!await isPlayerAuthenticated()) return new Response(null,{status:401});
  return Response.json({publicKey:applicationKey()},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request) {
  if (!await isPlayerAuthenticated()) return new Response(null,{status:401});
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null,{status:415});
  const result=schema.safeParse(await request.json().catch(()=>null));
  if (!result.success) return new Response(null,{status:400});
  const {endpoint,keys,language}=result.data;
  if (request.method==="DELETE") unsubscribeGazette(endpoint,keys.auth);
  else subscribeGazette({endpoint,...keys,language});
  return new Response(null,{status:204});
}
export { POST as DELETE };
