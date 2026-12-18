const titles={checklist:"Checklist",expenses:"Expenses",calendar:"Calendar",plans:"Plan your day"};
const pad=n=>String(n).padStart(2,"0");
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
const date=s=>new Date(s+"T12:00");
const clock=t=>new Date(t).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
const money=n=>Number(n).toLocaleString("en-IN",{style:"currency",currency:"INR"});
let selected=iso(new Date()), month=selected.slice(0,7);
function occurs(e,s){
  if(e.date===s)return true;
  if(!e.repeat||e.date>s)return false;
  const d=date(s),a=date(e.date),last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  if(e.repeat==="Daily")return true;
  if(e.repeat==="Weekly")return a.getDay()===d.getDay();
  return (e.repeat==="Monthly"||e.repeat==="Yearly"&&a.getMonth()===d.getMonth())&&d.getDate()===Math.min(a.getDate(),last);
}
function time24(t){
  const m=String(t).match(/^(\d+):(\d+)(?:\s*([AP])M)?/i);
  return m?pad(m[3]?+m[1]%12+(/p/i.test(m[3])?12:0):+m[1])+":"+m[2]:"";
}
export function organiser(view,key,rows,mutate,h,head,auth){
  const uid=auth.currentUser.uid, cal=key==="calendar",exp=key==="expenses",plan=key==="plans";
  const field=plan?"entries":"items", noun=cal?"event":exp?"expense":plan?"plan":"list";
  const actions=[];
  const bind=fn=>' data-org="'+(actions.push(fn)-1)+'"';
  const btn=(label,fn,cls="mini")=>'<button class="'+cls+'"'+bind(fn)+'>'+h(label)+'</button>';
  const line=(...parts)=>'<div class="oLine">'+parts.join("")+'</div>';
  const box=s=>'<section class="oBox">'+s+'</section>';
  const redraw=()=>organiser(view,key,rows,mutate,h,head,auth);
  const commit=(old,next)=>{
    if(auth.currentUser?.uid!==uid)return false;
    return mutate(key,list=>{
      if(!old)return [next,...list];
      const current=list.find(r=>r.id===old.id);
      if(JSON.stringify(old)!==JSON.stringify(current))throw Error("This item changed. Reopen it and try again.");
      return next?list.map(r=>r.id===old.id?next:r):list.filter(r=>r.id!==old.id);
    });
  };
  function edit(old,child){
    const nested=child!==undefined,r=(nested?child:old)||{};
    const dialog=document.createElement("dialog");
    const input=(name,label,value="",type="text",attrs="required")=>'<label>'+label+'<input type="'+type+'" name="'+name+'" value="'+h(value)+'" '+attrs+'></label>';
    const select=(name,label,value,opts)=>'<label>'+label+'<select name="'+name+'">'+[...new Set([...opts,value])].map(o=>'<option value="'+h(o)+'" '+(o===value?"selected":"")+'>'+h(o||"Never")+'</option>').join("")+'</select></label>';
    const text=(name,label,value)=>'<label>'+label+'<textarea name="'+name+'">'+h(value)+'</textarea></label>';
    let fields;
    if(exp)fields=input("a","Amount (₹)",r.a,"number",'required min="0.01" max="99999999999" step="0.01"')+
      select("c","Category",r.c||"Food",["Food","Travel","Shopping","Bills","Health","Education","Entertainment","Other"])+input("n","Note",r.n,"text","")+
      input("date","Date",r.t?iso(new Date(r.t)):month===iso(new Date()).slice(0,7)?iso(new Date()):month+"-01","date");
    else if(cal)fields=input("title","Event",r.title)+input("date","Start date",r.date||selected,"date")+input("time","Time",time24(r.time)||"09:00","time")+
      select("repeat","Repeat",r.repeat||"",["","Daily","Weekly","Monthly","Yearly"])+input("category","Category",r.category||"Work")+text("description","Description",r.description);
    else if(nested)fields=plan?select("type","Type",r.type||"task",["task","note","habit","goal","date","alert"])+input("title","Title",r.title)+input("date","Day",r.time?iso(new Date(r.time)):iso(new Date()),"date")+input("time","Time",r.time?time24(clock(r.time)):"09:00","time")+text("detail","Details",r.detail):input("t","Item",r.t);
    else fields=input(plan?"category":"title",plan?"Plan name":"List name",plan?r.category:r.title)+(old?"":text("lines",plan?"Tasks, one per line":"Items, one per line",""));
    dialog.innerHTML='<form><h3>'+((nested?child:old)?"Edit ":"New ")+(nested?"item":noun)+'</h3>'+fields+'<div class="oLine"><button type="button" class="mini">Cancel</button><button class="btn">Save</button></div></form>';
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    dialog.querySelector("button").onclick=()=>dialog.close();
    dialog.onsubmit=async e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(e.target));
      for(const el of e.target.elements)if(el.required&&!el.value.trim()){el.focus();return}
      const now=Date.now(),next={id:now,...r,...values};
      if(exp){
        next.a=Number(values.a);next.t=r.t&&iso(new Date(r.t))===values.date?r.t:+date(values.date);delete next.date;
      }else if(cal){
        next.time=clock(date(values.date).setHours(...values.time.split(":")));next.reminder??="None";
      }else if(nested){
        if(plan){next.time=+new Date(values.date+"T"+values.time);delete next.date}
        else next.d??=false;
      }else if(!old){
        next[field]=values.lines.split("\n").map(t=>t.trim()).filter(Boolean).map((t,i)=>({id:now+i+1,...(plan?{title:t,type:"task",time:0}:{t,d:false})}));
        delete next.lines;
        if(plan)next.createdAt=now;
      }
      const record=nested?{...old,[field]:child?old[field].map(x=>x.id===child.id?next:x):[...old[field],next]}:next;
      if(key==="checklist")record.u=now;
      e.submitter?.setAttribute("disabled","");
      if(await commit(old,record)){
        dialog.close();
        if(exp||cal){if(exp)month=values.date.slice(0,7);else selected=values.date;
          if(location.hash==="#"+key&&auth.currentUser?.uid===uid)window.dispatchEvent(new Event("hashchange"))}
      }else e.submitter?.removeAttribute("disabled");
    };
    dialog.showModal();
  }
  let html=line("<div>"+head(titles[key],cal?"Events sync with Trakey on your phone when sync is enabled.":plan?"Saved to your web account. Plan entries do not trigger reminders.":"Saved to your web account. Phone changes are separate.")+"</div>",btn("+ New "+noun,()=>edit(),"btn"));
  let visible=rows;
  if(cal){
    const d=date(selected),y=d.getFullYear(),m=d.getMonth(),first=new Date(y,m,1);
    const shift=n=>{selected=iso(new Date(y,m+n,1));redraw()};
    let grid=["Su","Mo","Tu","We","Th","Fr","Sa"].map(s=>"<small>"+s+"</small>").join("")+"<i></i>".repeat(first.getDay());
    for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
      const s=iso(new Date(y,m,i));
      grid+=btn(i,()=>{selected=s;redraw()},(s===selected?"active ":"")+(rows.some(e=>occurs(e,s))?"mark":""));
    }
    html+=box(line("<b>"+first.toLocaleDateString("en",{month:"long",year:"numeric"})+"</b>",btn("‹",()=>shift(-1)),btn("Today",()=>{selected=iso(new Date());redraw()}),btn("›",()=>shift(1)))+'<div class="oGrid">'+grid+'</div>')+"<b>"+d.toDateString()+"</b>";
    visible=rows.filter(e=>occurs(e,selected)).sort((a,b)=>time24(a.time).localeCompare(time24(b.time)));
  }
  if(exp){
    visible=rows.filter(r=>iso(new Date(r.t)).startsWith(month)).sort((a,b)=>b.t-a.t);
    const totals=new Map();
    for(const r of visible)totals.set(r.c,(totals.get(r.c)||0)+Number(r.a));
    html+=box(line("<h2>"+money(visible.reduce((a,r)=>a+Number(r.a),0))+"</h2>",'<input type="month" aria-label="Expense month" value="'+month+'">')+[...totals].map(([c,a])=>line("<small>"+h(c)+"</small>",money(a))).join(""));
  }
  if(!visible.length)html+=box("No "+noun+"s "+(cal?"on this day.":exp?"this month.":"yet."));
  for(const r of visible){
    const title=exp?money(r.a)+" · "+h(r.c):h(plan?r.category:r.title);
    const remove=()=>{if(confirm(cal&&r.repeat?"Delete the entire series?":"Delete this "+noun+"?"))commit(r,null)};
    let content=line("<b>"+title+"</b>",btn(cal&&r.repeat?"Edit series":"Edit",()=>edit(r)),btn("Delete",remove));
    if(exp)content+=h(iso(new Date(r.t))+" · "+r.n);
    else if(cal)content+=h([r.time,r.category,r.repeat,r.description].filter(Boolean).join(" · "));
    else{
      const items=r[field],done=items.filter(x=>x.d).length;
      content+=line("<small>"+done+" of "+items.length+" done</small>",btn("+ Add item",()=>edit(r,null)))+'<progress value="'+done+'" max="'+(items.length||1)+'"></progress>';
      for(const x of items){
        const update=arr=>commit(r,{...r,u:Date.now(),[field]:arr});
        const label='<label><input type="checkbox" '+(x.d?"checked":"")+bind(()=>update(items.map(i=>i===x?{...i,d:!i.d}:i)))+'>'+(x.d?"<s>":"")+h(plan?x.title:x.t)+(x.d?"</s>":"")+(plan?"<br><small>"+h([x.type,x.time?new Date(x.time).toLocaleString():"",x.detail].filter(Boolean).join(" · "))+"</small>":"")+"</label>";
        content+=line(label,btn("Edit",()=>edit(r,x)),btn("Remove",()=>{if(confirm("Remove this item?"))update(items.filter(i=>i!==x))}));
      }
    }
    html+=box(content);
  }
  view.innerHTML=html;
  view.querySelectorAll("[data-org]").forEach(el=>el.onclick=async()=>{if(await actions[el.dataset.org]()===false&&el.type==="checkbox")el.checked=!el.checked});
  if(exp)view.querySelector("input").onchange=e=>{if(e.target.value){month=e.target.value;redraw()}};
}
