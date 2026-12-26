// Only speak on a user gesture. A new card, route change or hidden page cancels the old queue.
const synth=window.speechSynthesis;
let scrollTimer,generation=0,active=null,timer,current;
export function stopReading(){
  clearTimeout(scrollTimer);
  generation++;
  clearTimeout(timer);
  if(active){
    active.setAttribute("aria-pressed","false");
    active.title="Read card";
    active=null;
    synth?.cancel();
  }
  current=null;
}
export function speakerButton(index){
  return `<button class="mini readCard" type="button" title="Read card" aria-label="Read card ${index+1} or stop" aria-pressed="false" data-speak="${index}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5q6 7 0 14"/></svg><span>Stop</span></button>`;
}
export function readerPanel(scroll){
  return `${scroll?'<label class="autoRead"><input type="checkbox" data-voice="auto"> Read as I scroll</label>':""}<details class="voicePanel"><summary>Read aloud settings</summary>
    <div class="btnrow"><label><input type="checkbox" data-voice="loop"> Repeat this card</label>
    <label><input type="checkbox" data-voice="answer"> Include answer</label>
    <label>Speed <select data-voice="rate">${[0.75,1,1.25,1.5].map(v=>`<option value="${v}">${v}×</option>`).join("")}</select></label>
    <label>Voice <select data-voice="voice"></select></label></div>
    <small>Uses browser voices. Some voices may send text to their speech service. Choose a local voice for private cards.</small></details>`;
}
export function wireReader(view,items,prefs,save,notify,onPosition,start=false){
  const options={auto:true,rate:1,answer:true,loop:false,voice:"",...prefs};
  const deck=view.querySelector(".scrollDeck"),auto=view.querySelector('[data-voice="auto"]');
  const position=()=>Math.max(0,Math.min(items.length-1,Math.round((deck?.scrollTop||0)/((deck?.children[1]?.offsetTop-deck?.children[0]?.offsetTop)||1))));
  function readCurrent(){
    if(!deck?.isConnected||!options.auto||document.hidden||document.querySelector("dialog[open]"))return;
    const button=deck.children[position()]?.querySelector("[data-speak]");
    if(button&&button!==active)button.onclick();
  }
  const voices=()=>synth?.getVoices?.()||[];
  const picker=view.querySelector('[data-voice="voice"]');
  if(!picker)return;
  const fill=()=>{
    picker.replaceChildren(new Option("Automatic",""));
    for(const v of voices())picker.add(new Option(v.name+" · "+v.lang+(v.localService?" · local":""),v.voiceURI));
    picker.value=options.voice;
    if(picker.selectedIndex<0&&options.voice)picker.add(new Option("Voice unavailable",options.voice,true,true));
  };
  fill();
  if(synth)synth.onvoiceschanged=fill;
  for(const el of view.querySelectorAll("[data-voice]")){
    const name=el.dataset.voice;
    if(el.type==="checkbox")el.checked=options[name];
    if(name==="rate")el.value=options.rate;
    el.onchange=()=>{
      stopReading();
      options[name]=el.type==="checkbox"?el.checked:name==="rate"?Number(el.value):el.value;
      save({...options});
      readCurrent();
    };
  }
  for(const b of view.querySelectorAll("[data-speak]"))b.onclick=()=>{
    const prev=active;
    stopReading();
    if(prev===b){
      if(auto&&options.auto){options.auto=auto.checked=false;save({...options})}
      return;
    }
    const item=items[+b.dataset.speak];
    if(!item||!synth||!window.SpeechSynthesisUtterance)return notify("Speech is unavailable in this browser.");
    const voice=voices().find(v=>v.voiceURI===options.voice);
    if(options.voice&&!voice)return notify("Select an available voice in Read aloud settings.");
    const parts=[item.front,...(options.answer?[item.back]:[])].filter(Boolean);
    if(!parts.length)return;
    const id=generation;
    active=b;b.setAttribute("aria-pressed","true");b.title="Stop reading";
    function say(n){
      if(id!==generation)return;
      if(!b.isConnected||document.hidden)return stopReading();
      current=new SpeechSynthesisUtterance(parts[n]);
      current.rate=options.rate;
      if(voice){current.voice=voice;current.lang=voice.lang}
      else current.lang=/[\u0900-\u097F]/.test(parts[n])?"hi-IN":"en-IN";
      current.onend=()=>{
        if(id!==generation)return;
        if(n+1<parts.length)timer=setTimeout(()=>say(n+1),800);
        else if(options.loop)timer=setTimeout(()=>say(0),1300);
        else stopReading();
      };
      current.onerror=()=>{if(id===generation){stopReading();notify("Could not play speech. Check the browser voice settings.")}};
      synth.speak(current);
    }
    say(0);
  };
  if(deck){
    let last=position(),pending=false;
    deck.onscroll=()=>{
      const i=position();
      if(i!==last){
        last=i;stopReading();onPosition(i);pending=true;
      }
      if(pending){
        clearTimeout(scrollTimer);
        scrollTimer=setTimeout(()=>{pending=false;readCurrent()},220);
      }
    };
    if(start)readCurrent();
  }
}
window.addEventListener("hashchange",stopReading);
window.addEventListener("pagehide",stopReading);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopReading()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")stopReading()});
