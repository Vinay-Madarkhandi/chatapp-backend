import { WebSocketServer } from "ws";
import WebSocket from "ws";
import "dotenv/config";

const PORT = 8080;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

if (!GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY missing. Please add it in .env file.");
  process.exit(1);
}
const MODEL = "models/gemini-2.0-flash-exp";
const GEMINI_WEBSOCKET_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

const wss = new WebSocketServer({ port: PORT });
console.info(`🚀 WebSocket proxy server started on ws://localhost:${PORT}`);

// --- Event handler for new client connections ---
wss.on("connection", (clientWs, req) => {
  console.info("✅ client connected.");

  // When a client connects to our server, we establish a new connection to the Gemini API.
  // We pass the API key as a custom header for authentication.
  const geminiWs = new WebSocket(GEMINI_WEBSOCKET_URL, {
    headers: {
      "x-goog-api-key": GEMINI_API_KEY,
    },
  });

  // --- Event Handlers for the connection TO GEMINI ---
  geminiWs.on("open", () => {
    console.info("🔗 Successfully connected to Gemini Live API.");
    const setupMessage = {
      setup: {
        model: MODEL,
        generation_config: {
          response_modalities: ["text"],
          temperature: 0.7,
          max_output_tokens: 1000,
        },
        system_instruction: {
          parts: [
            {
              text: "You are a helpful AI assistant. Respond conversationally.",
            },
          ],
        },
      },
    };

    console.info("::Send initial setup", JSON.stringify(setupMessage, null, 2));
    geminiWs?.send(JSON.stringify(setupMessage));
  });

  geminiWs.on("message", (data) => {
    // Message received from Gemini. Relay it directly to the connected Next.js client.
    console.info("⬅️ Received from Gemini:", data.toString());

    try {
      const parsedData = JSON.parse(data.toString());

      // Check if this is an error response
      if (parsedData.error) {
        console.error("Gemini API Error:", parsedData.error);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              error: "Gemini API Error: " + JSON.stringify(parsedData.error),
            })
          );
        }
        return;
      }

      // Check if this is a setup confirmation
      if (parsedData.setupComplete) {
        console.info("✅ Gemini setup complete, ready to receive messages");
        return;
      }

      // Check for actual content response
      if (parsedData.serverContent || parsedData.candidates) {
        console.info("📨 Got content response from Gemini");
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(data.toString());
        }
        return;
      }

      // Forward any other message to client
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data.toString());
      }
    } catch (error) {
      console.error("Error parsing Gemini response:", error);
      // Still forward raw data in case it's not JSON
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data.toString());
      }
    }
  });
  geminiWs.on("close", (code, reason) => {
    console.info(
      `Disconnected from Gemini Live API. Code: ${code}, Reason: ${reason?.toString()}`
    );
    // Close the connection with the client when the Gemini connection closes.
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.close();
    }
  });

  geminiWs.on("error", (error) => {
    console.error("💥 Error with Gemini WebSocket:", error);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.close(1011, "An internal server error occurred.");
    }
  });

  // --- Event Handlers for the connection FROM THE CLIENT ---
  clientWs.on("message", (message) => {
    console.info(
      `📤 Client message received. Gemini WebSocket readyState = ${geminiWs.readyState} (OPEN=${WebSocket.OPEN})`
    );

    if (geminiWs.readyState === WebSocket.OPEN) {
      try {
        // Validate message is valid JSON
        const messageStr = message.toString();
        const parsedMessage = JSON.parse(messageStr);

        // Ensure the message has the correct format for Gemini Live API
        let geminiMessage;
        if (parsedMessage.clientContent) {
          // Message is already in correct format
          geminiMessage = parsedMessage;
        } else {
          // Transform simple message to Gemini format
          geminiMessage = {
            clientContent: {
              turns: [
                {
                  parts: [{ text: parsedMessage.text || messageStr }],
                },
              ],
              endOfTurn: true,
            },
          };
        }

        console.info("📤 Sending to Gemini:", JSON.stringify(geminiMessage));
        geminiWs.send(JSON.stringify(geminiMessage));
      } catch (error) {
        console.error("❌ Invalid message format from client:", error.message);
        clientWs.send(
          JSON.stringify({
            error: "Invalid message format. Please send valid JSON.",
          })
        );
      }
    } else {
      console.warn(
        "⚠️ Tried to send message, but Gemini WebSocket is not open."
      );
      clientWs.send(
        JSON.stringify({
          error: "Connection to Gemini API is not ready. Please try again.",
        })
      );
    }
  });

  clientWs.on("close", () => {
    console.info("👋 Next.js client disconnected.");
    if (geminiWs.readyState === WebSocket.OPEN) {
      geminiWs.close();
    }
  });

  clientWs.on("error", (error) => {
    console.error("💥 Error with client WebSocket:", error);
    if (geminiWs.readyState === WebSocket.OPEN) {
      geminiWs.close();
    }
  });
});
