
const $ = id => document.getElementById(id);
let stream = null;
let latestRecommendation = "";
let historyItems = [];
let screenshot = null;

$("imageInput").addEventListener("change", e => {
 const file=e.target.files?.[0];
 if(!file)return;
 screenshot=file;
 $("preview").src=URL.createObjectURL(file);
 $("preview").style.display="block";
 $("status").textContent="● SCREENSHOT LOADED";
});

function availableCards(){
 return [...document.querySelectorAll("#deck input:checked")].map(x=>x.value);
}

function choose(cards, preferred){
 return preferred.find(x=>cards.includes(x)) || cards[0] || null;
}

function getRecommendation(){
 const enemy=$("enemy").value;
 const elixir=Number($("elixir").value);
 const lane=$("lane").value;
 const distance=$("distance").value;
 const cards=availableCards();

 if(!cards.length){
  show("NO CARDS SELECTED","Select your available cards first.");
  return;
 }

 const strategies={
  "Hog Rider":{
   preferred:["Tesla","Barbarians","Mini P.E.K.K.A"],
   reason:"Defend with a building or high-damage troop."
  },
  "Giant":{
   preferred:["Barbarians","Mini P.E.K.K.A","Tesla"],
   reason:"Stop the tank before it reaches your tower."
  },
  "Balloon":{
   preferred:["Musketeer","Tesla","Barbarians"],
   reason:"Prioritize an available air-targeting defender."
  },
  "Mega Knight":{
   preferred:["Barbarians","Mini P.E.K.K.A","Bowler"],
   reason:"Defend with damage and avoid clustering your troops."
  },
  "Skeleton Army":{
   preferred:["Arrows","Giant Snowball","Bowler"],
   reason:"Use splash damage or a spell to clear the swarm."
  },
  "Minions":{
   preferred:["Arrows","Musketeer","Giant Snowball"],
   reason:"Choose an available air counter."
  },
  "Princess":{
   preferred:["Arrows","Fireball","Bowler"],
   reason:"Remove the ranged threat if you can do so efficiently."
  },
  "Unknown":{
   preferred:["Tesla","Bowler","Barbarians"],
   reason:"Identify the troop before committing too much elixir."
  }
 };

 const strategy=strategies[enemy];
 const card=choose(cards,strategy.preferred);
 let explanation=strategy.reason;

 if(!strategy.preferred.includes(card)){
  explanation="No ideal counter is selected. "+explanation;
 }
 if(elixir<4){
  explanation+=" Elixir is low; avoid overspending.";
 }
 if(distance==="near"){
  explanation+=" The threat is near your tower, so prioritize defending.";
 }
 if(distance==="far"){
  explanation+=" You may have time to prepare.";
 }

 show("PLAY "+card.toUpperCase(),explanation);
 latestRecommendation="Recommended card: "+card+". "+explanation;
 drawPlacement(lane,distance);
 addHistory(latestRecommendation);
 $("status").textContent="● MANUAL ANALYSIS COMPLETE";
}

function show(move,reason){
 $("move").textContent=move;
 $("reason").textContent=reason;
}

function drawPlacement(lane,distance){
 const x=lane==="left"?"25%":lane==="right"?"75%":"50%";
 const y=distance==="near"?"78%":distance==="middle"?"62%":"29%";
 $("placement").style.left=x;
 $("placement").style.top=y;
 $("placementText").textContent=
 "Suggested area: "+lane+" lane, "+distance+" distance. Confirm placement in the game.";
}

function addHistory(item){
 historyItems.unshift(item);
 historyItems=historyItems.slice(0,8);
 $("history").innerHTML=historyItems.map(x=>
  "<div class='history-item'></div>"
 ).join("");
 [...$("history").children].forEach((el,i)=>{
  el.textContent=historyItems[i];
  el.style.padding="9px 0";
 });
}

$("manualAnalyze").addEventListener("click",getRecommendation);

$("speak").addEventListener("click",()=>{
 if(!latestRecommendation){
  latestRecommendation="Choose a threat and analyze the battle first.";
 }
 if(!("speechSynthesis" in window)){
  alert(latestRecommendation);return;
 }
 speechSynthesis.cancel();
 speechSynthesis.speak(new SpeechSynthesisUtterance(latestRecommendation));
});

$("shareScreen").addEventListener("click",async()=>{
 if(!navigator.mediaDevices?.getDisplayMedia){
  $("screenStatus").textContent="Screen sharing is unsupported in this browser.";
  return;
 }
 try{
  stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
  $("screenVideo").srcObject=stream;
  $("screenVideo").style.display="block";
  $("screenStatus").textContent="Screen shared. Frames are not automatically analyzed.";
  stream.getVideoTracks()[0].addEventListener("ended",stopScreen);
 }catch(error){
  $("screenStatus").textContent="Screen sharing unavailable: "+error.message;
 }
});

function stopScreen(){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;
 $("screenVideo").srcObject=null;
 $("screenVideo").style.display="none";
 $("screenStatus").textContent="Screen capture stopped.";
}
$("stopScreen").addEventListener("click",stopScreen);

$("saveSettings").addEventListener("click",()=>{
 const url=$("apiUrl").value.trim();
 if(!url.startsWith("https://")){
  $("apiStatus").textContent="Enter a valid HTTPS backend URL.";
  return;
 }
 try{
  localStorage.setItem("sawyerBackend",url);
  $("apiStatus").textContent="Backend URL saved on this device.";
 }catch(e){
  $("apiStatus").textContent="Could not save this setting.";
 }
});

$("apiUrl").value=localStorage.getItem("sawyerBackend")||"";

async function analyzeWithAI(){
 if(!screenshot){
  $("apiStatus").textContent="Upload a screenshot first.";
  return;
 }
 const url=localStorage.getItem("sawyerBackend");
 if(!url){
  $("apiStatus").textContent="Connect a backend first.";
  return;
 }

 $("apiStatus").textContent="Sending screenshot for analysis...";
 try{
  const form=new FormData();
  form.append("image",screenshot);
  const response=await fetch(url,{
   method:"POST",
   body:form
  });
  if(!response.ok)throw new Error("Server returned "+response.status);
  const data=await response.json();
  if(typeof data.recommendation!=="string" ||
     typeof data.explanation!=="string"){
   throw new Error("Unexpected AI response format.");
  }
  show(data.recommendation,data.explanation);
  latestRecommendation=data.recommendation+". "+data.explanation;
  if(data.lane)drawPlacement(data.lane,"middle");
  addHistory(latestRecommendation);
  $("apiStatus").textContent="AI analysis received.";
  $("status").textContent="● VISION RESPONSE RECEIVED";
 }catch(error){
  $("apiStatus").textContent="AI request failed: "+error.message;
 }
}
$("analyzeImage").addEventListener("click",analyzeWithAI);

$("clearHistory").addEventListener("click",()=>{
 historyItems=[];
 $("history").textContent="No recommendations yet.";
});

if("serviceWorker" in navigator && location.protocol.startsWith("http")){
 navigator.serviceWorker.register("/sw.js").catch(()=>{});
}

