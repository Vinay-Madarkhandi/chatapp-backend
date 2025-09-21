import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

const results = await axios.post(
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
  {
    contents: [
      {
        parts: [
          {
            text: "So how are you doing today can u tell me things which u face in ypu day today life ",
          },
        ],
      },
    ],
  },
  {
    headers: {
      "X-goog-api-key": apiKey,
      "Content-Type": "application / json",
    },
  }
);
const responseText = results.data.candidates[0].content.parts[0].text;
console.log("AI says:", responseText);
