import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 3000;
const apiKey = process.env.OPENAI_API_KEY;

app.disable("x-powered-by");
app.use((req,res,next)=>{
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type,X-Coach-Context");
  if(req.method==="OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.static(__dirname));
app.get("/health",(req,res)=>res.json({ok:true,service:"SAWYER AI",visionConfigured:Boolean(apiKey)}));

app.post("/analyze",express.raw({type:["image/jpeg","image/png","image/webp"],limit:"6mb"}),async(req,res)=>{
  try {
    if(!apiKey) return res.status(503).json({error:"Server missing OPENAI_API_KEY environment variable."});
    if(!req.body || !req.body.length) return res.status(400).json({error:"Send a JPEG/PNG/WebP image body."});
    const mime = req.headers["content-type"] || "image/jpeg";
    if(!["image/jpeg","image/png","image/webp"].includes(mime)) return res.status(415).json({error:"Unsupported image type."});
    const client = new OpenAI({apiKey});
    const base64 = Buffer.from(req.body).toString("base64");
    const imageUrl = `data:${mime};base64,${base64}`;
    let extra = "";
    try { extra = decodeURIComponent(req.headers["x-coach-context"] || "").slice(0,500); } catch {}
    const prompt = `You are SAWYER, a cautious Clash Royale strategy coach. Analyze this single gameplay screenshot.
Identify only visible information. Do not invent cards, elixir, troop positions, or game state. Recommend one practical next move only if sufficiently clear; otherwise say what is uncertain and ask for a clearer screenshot.
Return ONLY valid JSON with these keys:
{"advice":"short actionable recommendation","card":"card name or Unknown","reason":"brief evidence and uncertainty","confidence":"High, Medium, or Low","x":0.5,"y":0.5}
x and y are normalized 0..1 coordinates for a suggested placement within the image. Include x/y only if the arena and placement are clearly visible; otherwise use null.
User context: ${extra || "None supplied"}.
Remember: the screenshot may be cropped or unclear. Never claim certainty when uncertain.`;
    const result = await client.responses.create({
      model:"gpt-4.1-mini",
      input:[{role:"user",content:[
        {type:"input_text",text:prompt},
        {type:"input_image",image_url:imageUrl}
      ]}]
    });
    const output = result.output_text || "";
    const cleaned = output.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim();
    let data;
    try { data = JSON.parse(cleaned); }
    catch { return res.status(502).json({error:"Vision model returned an unreadable response. Try another frame."}); }
    const response = {
      advice: typeof data.advice==="string" ? data.advice.slice(0,500) : "No reliable move identified.",
      card: typeof data.card==="string" ? data.card.slice(0,80) : "Unknown",
      reason: typeof data.reason==="string" ? data.reason.slice(0,700) : "",
      confidence: ["High","Medium","Low"].includes(data.confidence) ? data.confidence : "Low"
    };
    if(Number.isFinite(data.x) && Number.isFinite(data.y)) {
      response.x=Math.max(0,Math.min(1,data.x));
      response.y=Math.max(0,Math.min(1,data.y));
    }
    res.json(response);
  } catch(err) {
    console.error("Analyze error:",err);
    res.status(500).json({error:"Analysis failed. Check server logs and model/API access."});
  }
});

app.listen(port,()=>console.log(`SAWYER AI listening on ${port}`));
