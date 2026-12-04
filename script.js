const $ = id => document.getElementById(id);
let stream = null;
let frameBlob = null;
let frameTimer = null;
let requestBusy = false;
let voiceOn = true;
let lastSpoken = "";
let imageObjectUrl = null;

const video = $("screenVideo");
const image = $("screenImage");
const marker = $("targetMarker");

function status(message, connected=false) {
  $("shareStatus").textContent = message;
  $("shareDot").classList.toggle("on", connected);
}
function showTarget(x,y,label) {
  const media = video.style.display !== "none" ? video : image;
  const stage = $("stage").getBoundingClientRect();
  const rect = media.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  marker.style.display = "block";
  marker.style.left = `${rect.left-stage.left+rect.width*Math.max(0,Math.min(1,x))}px`;
  marker.style.top = `${rect.top-stage.top+rect.height*Math.max(0,Math.min(1,y))}px`;
  $("targetLabel").style.display = "block";
  $("targetLabel").textContent = label || "SAWYER TARGET";
}
function clearTarget() {
  marker.style.display = "none";
  $("targetLabel").style.display = "none";
}
function setMediaMode(mode) {
  $("empty").style.display = "none";
  video.style.display = mode === "video" ? "block" : "none";
  image.style.display = mode === "image" ? "block" : "none";
}
function backendBase() { return $("backendUrl").value.trim().replace(/\/+$/,""); }

async function startShare() {
  if (!window.isSecureContext) {
    status("Open this site over HTTPS to test screen capture.");
    $("compatNote").textContent = "Screen capture requires a secure browser context (HTTPS or localhost).";
    return;
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
    status("This browser does not provide screen capture.");
    $("compatNote").textContent = "Screen capture is not exposed by this browser session. HTML cannot enable it. Use screenshot upload, or a native iOS ReplayKit broadcast implementation.";
    return;
  }
  try {
    // Must be called directly from the user's button press. The browser controls the picker.
    stream = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:2,max:5}},audio:false});
    video.srcObject = stream;
    await video.play();
    setMediaMode("video");
    $("startShare").disabled = true;
    $("stopShare").disabled = false;
    status("Browser stream active — capture source is user-selected",true);
    $("compatNote").textContent = "A stream is active in the browser. This does not guarantee it is the Clash Royale app; check the preview. iOS may pause capture when Safari is backgrounded.";
    const track = stream.getVideoTracks()[0];
    track.addEventListener("ended", stopShare, {once:true});
    frameTimer = setInterval(captureAndAnalyze, 4500);
    captureAndAnalyze();
  } catch (err) {
    const detail = err?.name === "NotAllowedError" ? "Permission denied or picker cancelled." : `${err?.name || "Error"}: ${err?.message || "capture could not start"}`;
    status(`Share not started — ${detail}`);
    $("compatNote").textContent = "The browser did not start screen capture. No HTML change can bypass the iOS permission or browser capability limit.";
  }
}
function stopShare() {
  if (frameTimer) clearInterval(frameTimer);
  frameTimer = null;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  $("startShare").disabled = false;
  $("stopShare").disabled = true;
  status("Screen share stopped");
}
async function captureAndAnalyze() {
  if (!video.videoWidth || requestBusy) return;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1100 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  frameBlob = await new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",0.78));
  if (frameBlob) await analyzeFrame(false);
}
async function analyzeFrame(manual=true) {
  if (!frameBlob) {
    $("recommendation").textContent = "No frame available. Start a supported screen share or upload a screenshot.";
    return;
  }
  const base = backendBase();
  if (!base) {
    $("recommendation").textContent = "Frame captured. Add your backend URL to enable AI analysis.";
    $("reason").textContent = "The browser preview is not AI by itself. A running backend with a server-side model key is required.";
    return;
  }
  if (requestBusy) return;
  requestBusy = true;
  $("reason").textContent = "Sending a frame to SAWYER vision analysis…";
  try {
    const headers = {"Content-Type":"image/jpeg"};
    const notes = $("context").value.trim();
    if (notes) headers["X-Coach-Context"] = encodeURIComponent(notes.slice(0,500));
    const response = await fetch(`${base}/analyze`,{method:"POST",headers,body:frameBlob});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    $("recommendation").textContent = data.advice || "No move recommendation returned.";
    $("cardName").textContent = data.card || "Not confidently identified";
    $("confidence").textContent = data.confidence || "Unrated";
    $("reason").textContent = data.reason || "Check the board and elixir before acting.";
    if (Number.isFinite(data.x) && Number.isFinite(data.y)) showTarget(data.x,data.y,data.card || "Suggested placement");
    else clearTarget();
    if (voiceOn && data.advice && data.advice !== lastSpoken && "speechSynthesis" in window) {
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(data.advice));
      lastSpoken = data.advice;
    }
  } catch (err) {
    $("reason").textContent = `AI request failed: ${err.message}. Check server status, HTTPS, and CORS.`;
  } finally {
    requestBusy = false;
  }
}
$("startShare").addEventListener("click",startShare);
$("stopShare").addEventListener("click",stopShare);
$("analyzeNow").addEventListener("click",()=>analyzeFrame(true));
$("chooseShot").addEventListener("click",()=>$("shotFile").click());
$("shotFile").addEventListener("change",async e=>{
  const file=e.target.files?.[0];
  if(!file) return;
  if(imageObjectUrl) URL.revokeObjectURL(imageObjectUrl);
  imageObjectUrl=URL.createObjectURL(file);
  image.src=imageObjectUrl;
  setMediaMode("image");
  frameBlob=file;
  clearTarget();
  status("Screenshot loaded");
  await analyzeFrame(true);
});
$("voiceToggle").addEventListener("click",()=>{
  voiceOn=!voiceOn;
  $("voiceToggle").textContent=`VOICE: ${voiceOn?"ON":"OFF"}`;
  if(!voiceOn && "speechSynthesis" in window) speechSynthesis.cancel();
});
$("saveSettings").addEventListener("click",()=>{
  try {
    localStorage.setItem("sawyerBackendUrl",$("backendUrl").value.trim());
    $("backendStatus").textContent="Backend URL saved on this device.";
  } catch { $("backendStatus").textContent="Could not save in this browser."; }
});
try { $("backendUrl").value=localStorage.getItem("sawyerBackendUrl")||""; } catch {}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && stream) {
    status("Safari is in the background; iOS may pause or end this stream.",true);
    if(frameTimer) clearInterval(frameTimer);
    frameTimer=null;
  } else if(!document.hidden && stream && !frameTimer) {
    frameTimer=setInterval(captureAndAnalyze,4500);
    captureAndAnalyze();
    status("Returned to SAWYER — checking stream",true);
  }
});
window.addEventListener("beforeunload",()=>{if(stream)stream.getTracks().forEach(t=>t.stop());});
