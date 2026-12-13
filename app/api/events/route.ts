import { sseEmitter } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET() {
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const sendCity = () => {
        try {
          controller.enqueue(encoder.encode("event: city-update\ndata: {}\n\n"));
        } catch {
          sseEmitter.off("city-update", sendCity);
        }
      };
      const sendPortrait = () => {
        try {
          controller.enqueue(encoder.encode("event: portrait-update\ndata: {}\n\n"));
        } catch {
          sseEmitter.off("portrait-update", sendPortrait);
        }
      };

      sseEmitter.on("city-update", sendCity);
      sseEmitter.on("portrait-update", sendPortrait);

      // Send a heartbeat comment every 30s to keep the connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 30_000);

      return () => {
        sseEmitter.off("city-update", sendCity);
        sseEmitter.off("portrait-update", sendPortrait);
        clearInterval(heartbeat);
      };
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
