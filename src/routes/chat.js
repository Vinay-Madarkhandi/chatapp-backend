import express from "express";
import axios from "axios";
const router = express.Router();

router.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    const { text } = req.body;

    const results = await axios.post(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
      {
        contents: [
          {
            parts: [{ text }],
          },
        ],
      },
      {
        headers: {
          "X-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
      }
    );
    const responseText = results.data.candidates[0].content.parts[0].text;

    res.status(200).json({
      message: responseText,
    });
  } catch (error) {
    res.status(403);
    res.json({
      success: false,
      message: "Something went wrong please try again",
    });
    console.error(error.response?.data || error.message);
  }
});

export default router;
