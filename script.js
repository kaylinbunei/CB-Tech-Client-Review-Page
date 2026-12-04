// 1. Set this to where reviews should be sent (Google Apps Script web app,
//    Formspree, or your own API). Leave empty to test without a backend.
const ENDPOINT = "";

// Build star radios
document.querySelectorAll(".stars").forEach(g=>{
  const n=g.dataset.name;
  for(let i=5;i>=1;i--){
    g.insertAdjacentHTML("beforeend",
      `<input type="radio" name="${n}" id="${n}${i}" value="${i}"><label for="${n}${i}" title="${i} star${i>1?"s":""}" aria-label="${i} star${i>1?"s":""}">&#9733;</label>`);
  }
});

// Show repair follow-up for repair / on-site visits
const f=document.getElementById("f"), err=document.getElementById("err");
f.addEventListener("change",()=>{
  const s=f.service.value;
  document.getElementById("fix").classList.toggle("on", s==="repair"||s==="onsite");
});

// Pre-select service from link, e.g. ?service=repair
const q=new URLSearchParams(location.search).get("service");
if(q){const el=f.querySelector(`[name=service][value="${CSS.escape(q)}"]`);if(el){el.checked=true;f.dispatchEvent(new Event("change"));}}

f.addEventListener("submit",async e=>{
  e.preventDefault(); err.textContent="";
  if(f.website.value) return;                       // spam trap
  if(!f.service.value) return err.textContent="Choose what we helped you with.";
  if(!f.overall.value) return err.textContent="Give an overall star rating.";
  const d=Object.fromEntries(new FormData(f)); delete d.website;
  d.publish=!!f.publish.checked; d.submittedAt=new Date().toISOString();
  d.ref=new URLSearchParams(location.search).get("ref")||"";
  const b=document.getElementById("go"); b.disabled=true; b.textContent="Sending...";
  try{
    if(ENDPOINT){
      // no-cors: works with Google Apps Script; the response cannot be read,
      // but network failures still throw and show the error message.
      await fetch(ENDPOINT,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain"},body:JSON.stringify(d)});
    } else console.log("Review (no ENDPOINT set):",d);
    f.style.display="none";
    const ok=document.getElementById("ok"); ok.classList.add("on"); ok.style.display="block"; ok.focus();
  }catch(_){
    err.textContent="Could not send your review. Check your connection and try again.";
    b.disabled=false; b.textContent="Send review";
  }
});
