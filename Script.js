
const enemy = document.getElementById("enemy");
const elixir = document.getElementById("elixir");
const lane = document.getElementById("lane");
const move = document.getElementById("move");
const reason = document.getElementById("reason");
const target = document.getElementById("target");

document.getElementById("imageInput").addEventListener("change",e=>{
 const file=e.target.files[0];
 if(!file)return;
 const preview=document.getElementById("preview");
 preview.src=URL.createObjectURL(file);
 preview.style.display="block";
 document.getElementById("status").textContent=
 "SCREENSHOT LOADED — MANUAL ANALYSIS";
});

document.getElementById("analyze").addEventListener("click",()=>{
 const threat=enemy.value;
 const energy=Number(elixir.value);
 let card="Tesla";
 let explanation="";

 switch(threat){
  case "Hog Rider":
   card="Tesla";
   explanation="Use Tesla to pull and defend against the Hog Rider.";
   break;
  case "Giant":
   card="Barbarians";
   explanation="Use high damage to stop the Giant before it reaches your tower.";
   break;
  case "Balloon":
   card="Musketeer";
   explanation="Use an air-targeting defender if available.";
   break;
  case "Mega Knight":
   card="Barbarians";
   explanation="Defend carefully and avoid placing troops too close together.";
   break;
  case "Skeleton Army":
   card="Arrows";
   explanation="Use splash damage or a spell to clear the swarm.";
   break;
  case "Minions":
   card="Arrows";
   explanation="Use an available air counter.";
   break;
  default:
   card="Wait and identify the threat";
   explanation="Avoid spending elixir before identifying the enemy.";
 }

 if(energy<4){
  explanation+=" Your elixir is low; consider saving elixir if possible.";
 }

 move.textContent="RECOMMENDED: "+card;
 reason.textContent=explanation;
 target.style.left=lane.value==="Left"?"25%":
 lane.value==="Right"?"75%":"50%";
 document.getElementById("status").textContent="ANALYSIS COMPLETE";
});

document.getElementById("voice").addEventListener("click",()=>{
 const message=move.textContent+". "+reason.textContent;
 if(!("speechSynthesis" in window)){
  alert(message);return;
 }
 speechSynthesis.cancel();
 speechSynthesis.speak(new SpeechSynthesisUtterance(message));
});
