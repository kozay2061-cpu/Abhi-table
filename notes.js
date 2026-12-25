(function(){
  var API='https://abhi-notes.sback0065.workers.dev/notes';
  var get=function(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
  var set=function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  var id=get('abhi-note-id',''); if(!id){id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);set('abhi-note-id',id)}
  var approved=get('abhi-note-ok',{}), timer, busy=false;
  function post(url,body){
    return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j})});
  }
  function el(tag,text,css){var e=document.createElement(tag);if(text)e.textContent=text;if(css)e.style.cssText=css;return e}

  /* ကျောင်းသား: ရိုက်တာရပ်ပြီး ၅ စက္ကန့်အကြာ ပို့ */
  function flush(){
    var out=get('abhi-note-out',{}), term=Object.keys(out)[0];
    if(busy||term===undefined) return;
    busy=true; var text=out[term];
    post(API,{id:id,term:term,text:text}).then(function(){
      var o=get('abhi-note-out',{}); if(o[term]===text){delete o[term];set('abhi-note-out',o)}
      busy=false; flush();
    }).catch(function(){busy=false});
  }
  document.addEventListener('input',function(e){
    if(e.target.id!=='gnote'||GCUR==null) return;
    var out=get('abhi-note-out',{}); out[GCUR]=e.target.value; set('abhi-note-out',out);
    clearTimeout(timer); timer=setTimeout(flush,5000);
  },true);
  addEventListener('online',flush);

  /* အတည်ပြုပြီး မှတ်စုများ ပြရန် */
  function show(){
    var area=document.getElementById('gnote'); if(!area||GCUR==null) return;
    var box=area.closest('.box')||area.parentNode;
    var old=document.getElementById('okNotes'); if(old) old.remove();
    var wrap=el('div'); wrap.id='okNotes';
    var list=Object.values(approved[GCUR]||{});
    if(list.length){
      var card=el('div'); card.className='box'; card.appendChild(el('h3','ဆရာ အတည်ပြုပြီး မှတ်စုများ'));
      list.forEach(function(t){card.appendChild(el('p',t,'white-space:pre-wrap'))});
      wrap.appendChild(card);
    }
    box.after(wrap);
  }
  var seen=null;
  new MutationObserver(function(){var a=document.getElementById('gnote'); if(a&&a!==seen){seen=a;show()}})
    .observe(document.body,{childList:true,subtree:true});
  fetch(API).then(function(r){return r.json()}).then(function(j){if(j.approved){approved=j.approved;set('abhi-note-ok',approved);show()}}).catch(function(){});
  flush();

  /* ဆရာ: လိပ်စာနောက်တွင် ?admin ထည့်၍ ဝင်ပါ */
  var key=get('abhi-admin-key','');
  var isAdminUrl=/[?&]admin/.test(location.search);
  if(!key&&!isAdminUrl) return;
  if(!key){key=prompt('Admin PIN')||''; if(!key) return}
  var btn=el('button','🔔','position:fixed;right:12px;bottom:70px;z-index:9999;padding:10px 14px;border-radius:999px;border:0;background:#c62828;color:#fff;font-weight:700');
  var panel=el('div','','position:fixed;inset:0;z-index:10000;overflow:auto;padding:16px;background:var(--bg);color:var(--ink);display:none');
  document.body.append(btn,panel);
  var data={pending:[],approved:{}};
  function admin(extra){
    return post(API+'/admin',Object.assign({key:key},extra||{})).then(function(j){
      set('abhi-admin-key',key); data=j; btn.textContent='🔔 '+j.pending.length; render();
    });
  }
  function action(label,body){
    var b=el('button',label,'margin:6px 8px 0 0;padding:8px 14px'); b.className='chip';
    b.onclick=function(){
      if(body.action!=='ok'&&b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='သေချာလား? ထပ်နှိပ်ပါ';return}
      admin(body).catch(function(e){alert(e.message);admin()});
    };
    return b;
  }
  function item(title,text,buttons){
    var c=el('div'); c.className='box';
    c.append(el('h3',title),el('p',text,'white-space:pre-wrap'));
    buttons.forEach(function(b){c.appendChild(b)}); panel.appendChild(c);
  }
  function render(){
    panel.textContent='';
    var close=el('button','✕ ပိတ်'); close.className='chip'; close.onclick=function(){panel.style.display='none'};
    panel.append(close,el('h3','စောင့်ဆိုင်းနေသော မှတ်စု ('+data.pending.length+')'));
    data.pending.forEach(function(p){item(p.term,p.text,[action('✅ အတည်ပြု',{action:'ok',k:p.k,t:p.t}),action('🗑 ဖျက်',{action:'no',k:p.k,t:p.t})])});
    panel.appendChild(el('h3','အတည်ပြုပြီးသား'));
    Object.keys(data.approved).forEach(function(term){
      Object.keys(data.approved[term]).forEach(function(a){item(term,data.approved[term][a],[action('🗑 ဖျက်',{action:'remove',term:term,author:a})])});
    });
  }
  btn.onclick=function(){panel.style.display='block';admin().catch(function(e){alert(e.message)})};
  function check(){admin().catch(function(e){if(e.message==='wrong key'){try{localStorage.removeItem('abhi-admin-key')}catch(x){}alert('PIN မှားနေပါသည်')}})}
  check(); setInterval(function(){if(!document.hidden&&panel.style.display==='none')check()},120000);
})();
