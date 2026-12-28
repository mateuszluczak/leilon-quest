import * as webpush from "web-push";
import { db } from "./db";

type Subscription = {endpoint:string; auth:string; p256dh:string; language:string; seen:number};

function prepare() {
  db.$client.exec(`CREATE TABLE IF NOT EXISTS gazette_push_keys (
    id INTEGER PRIMARY KEY CHECK(id=1), publicKey TEXT NOT NULL, privateKey TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS gazette_subscriptions (
    endpoint TEXT PRIMARY KEY, auth TEXT NOT NULL, p256dh TEXT NOT NULL,
    language TEXT NOT NULL, seen INTEGER NOT NULL
  )`);
}
function keys() {
  return db.$client.prepare("SELECT publicKey,privateKey FROM gazette_push_keys WHERE id=1").get() as webpush.VapidKeys | undefined;
}
export function applicationKey() {
  prepare();
  if (!keys()) db.$client.prepare("INSERT OR IGNORE INTO gazette_push_keys VALUES(1,@publicKey,@privateKey)").run(webpush.generateVAPIDKeys());
  return keys()!.publicKey;
}
function latest() {
  return db.$client.prepare("SELECT coalesce(max(id),0) as id FROM town_records WHERE type NOT IN ('experience','relationships','time_advance')").pluck().get() as number;
}
export function subscribeGazette(sub: Omit<Subscription,"seen">) {
  prepare();
  db.$client.prepare("INSERT OR REPLACE INTO gazette_subscriptions VALUES(@endpoint,@auth,@p256dh,@language,@seen)").run({...sub,seen:latest()});
}
export function unsubscribeGazette(endpoint:string, auth:string) {
  db.$client.prepare("DELETE FROM gazette_subscriptions WHERE endpoint=? AND auth=?").run(endpoint,auth);
}

let sending = false;
let pending = false;
export async function publishGazette() {
  if (sending) { pending = true; return; }
  sending = true;
  try {
    if (!db.$client.prepare("SELECT 1 FROM sqlite_master WHERE name='gazette_subscriptions'").get()) return;
    const pair = keys();
    if (!pair) return;
    do {
      pending = false;
      const id = latest();
      const subscribers = db.$client.prepare("SELECT * FROM gazette_subscriptions WHERE seen < ?").all(id) as Subscription[];
      for (let i=0; i<subscribers.length; i+=10) {
        await Promise.all(subscribers.slice(i,i+10).map(async ({endpoint,auth,p256dh,language,seen}) => {
          try {
            await webpush.sendNotification({endpoint,keys:{auth,p256dh}},JSON.stringify({language}),{
              vapidDetails:{...pair,subject:process.env.VAPID_SUBJECT || "https://observant-vibrancy-production-b91f.up.railway.app"},
              TTL:86400,topic:"leilon-gazette",timeout:10000,
            });
            db.$client.prepare("UPDATE gazette_subscriptions SET seen=? WHERE endpoint=? AND seen=?").run(id,endpoint,seen);
          } catch (error) {
            const status = (error as {statusCode?:number}).statusCode;
            if (status===404 || status===410) unsubscribeGazette(endpoint,auth);
            else console.warn("Gazette push failed",status);
          }
        }));
      }
    } while (pending);
  } finally { sending = false; }
}
