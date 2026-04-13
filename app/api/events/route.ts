import { sseEmitter } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET() {
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = () => {
        try {
          controller.enqueue(encoder.encode("event: city-update\ndata: {}\n\n"));
        } catch {
          // Controller already closed — remove the dead listener
          sseEmitter.off("city-update", send);
        }
      };

      sseEmitter.on("city-update", send);

      // Send a heartbeat comment every 30s to keep the connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 30_000);

      return () => {
        sseEmitter.off("city-update", send);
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
