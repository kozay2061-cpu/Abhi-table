(function(){
  if(document.getElementById('clrBox')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="clrBox">
<div id="clrPanel" hidden>
<label>ခေါင်းစဉ် <input type="color" data-k="head" value="#f5be1d"></label>
<label>စာပိုဒ် <input type="color" data-k="text" value="#efecfb"></label>
<label>နောက်ခံ <input type="color" data-k="bg" value="#100f24"></label>
<button type="button" id="clrReset">မူလအရောင် ပြန်ထား</button>
</div>
<button type="button" id="clrBtn" aria-label="အရောင်ပြောင်းရန်">🎨</button>
<style id="clrHead"></style></div>`);
})();
(function(){
  var KEY='abhiColors', saved={}, root=document.documentElement.style;
  try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  function mix(hex,to,p){
    var n=parseInt(hex.slice(1),16);
    return 'rgb('+[16,8,0].map(function(b){var c=n>>b&255;return Math.round(c+(to-c)*p)}).join(',')+')';
  }
  function apply(){
    ['--ink','--mu','--bg','--sf','--tint'].forEach(function(v){root.removeProperty(v)});
    if(saved.text){root.setProperty('--ink',saved.text);root.setProperty('--mu',saved.text)}
    if(saved.bg){
      var n=parseInt(saved.bg.slice(1),16);
      var light=((n>>16)*299+(n>>8&255)*587+(n&255)*114)/1000>140;
      var to=light?0:255;
      root.setProperty('--bg',saved.bg);
      root.setProperty('--sf',mix(saved.bg,to,.04));
      root.setProperty('--tint',mix(saved.bg,to,.09));
    }
    document.getElementById('clrHead').textContent=saved.head?
      'h3,.box h3,summary,.ce-group-title,.citta-main-title,.dict-item-word{color:'+saved.head+' !important}':'';
  }
  var panel=document.getElementById('clrPanel'), inputs=panel.querySelectorAll('input'), defaults=[];
  inputs.forEach(function(i,x){
    defaults[x]=i.value;
    if(saved[i.dataset.k]) i.value=saved[i.dataset.k];
    i.addEventListener('input',function(){
      saved[i.dataset.k]=i.value;
      try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(e){}
      apply();
    });
  });
  document.getElementById('clrBtn').onclick=function(){panel.hidden=!panel.hidden};
  document.getElementById('clrReset').onclick=function(){
    saved={};
    try{localStorage.removeItem(KEY)}catch(e){}
    inputs.forEach(function(i,x){i.value=defaults[x]});
    apply();
  };
  apply();
})();
