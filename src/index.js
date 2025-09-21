import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import chat from "./routes/chat.js";
import "./websocket/geminiproxy.js";

const app = express();
app.use(express.json());

dotenv.config();

const corsOptions = {
  origin: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};
app.use(cors(corsOptions));

app.use("/api", chat);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.get("/test", (req, res) => {
  res.json({
    message: "Ok Backend is working properly!!",
  });
});

app.listen(5000, () => {
  console.log("Server is listening on port 5000!");
});
