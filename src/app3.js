/* picker UI */
(()=>{
 const pre=$('presets'),qs=$('qs'),res=$('res');
 pre.innerHTML=PRESETS.map((p,i)=>'<button type="button" role="radio" aria-checked="false" data-i="'+i+'">'+p[0]+'<small>'+p[1]+'</small></button>').join('');
 qs.innerHTML=Q.map(q=>'<div class="qq" id="q-'+q.id+'"><span class="ql" id="ql-'+q.id+'">'+q.l+'</span><span class="qh">'+q.h+'</span><div class="opts" role="radiogroup" aria-labelledby="ql-'+q.id+'">'+q.o.map(o=>'<button type="button" role="radio" data-q="'+q.id+'" data-v="'+o[0]+'">'+o[1]+'</button>').join('')+'</div></div>').join('');
 const same=(p,c)=>Q.filter(q=>!q.need||q.need===p.api).every(q=>p[q.id]===c[q.id]);
 const label=(q,v)=>Q.find(x=>x.id===q).o.find(o=>o[0]===v)[1];
 function render(){
  Q.forEach(q=>{const box=$('q-'+q.id),off=q.need&&q.need!==S.api;box.setAttribute('aria-disabled',off?'true':'false');
   box.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-checked',S[q.id]===b.dataset.v?'true':'false');b.disabled=!!off;});});
  pre.querySelectorAll('button').forEach(b=>{const p=PRESETS[b.dataset.i][2];const eff=Object.assign({},S);
   b.setAttribute('aria-checked',same(p,eff)?'true':'false');});
  const r=build(S);
  const sp=r.rows.sp.map(([n,refs])=>'<b>'+n+'</b>: '+refs.map(x=>C(x.pluginRef)+(x.weight?' ×'+x.weight:'')).join(' → ')+(refs.some(x=>/picker$/.test(x.pluginRef))?'':' → '+C('max-score-picker')+' (added)')).join('<br>');
  const summary=Q.filter(q=>!q.need||q.need===S.api).map(q=>(q.s?q.s+': ':'')+label(q.id,S[q.id])).join(' · ');
  res.innerHTML='<div class="panel"><div class="rhead"><h3>Your combination</h3><small>'+esc(summary)+'</small></div>'+
   '<div class="rows" style="margin-top:12px">'+
   '<div class="row k1"><b>1 Request handler</b><div>'+r.rows.rh+'</div></div>'+
   '<div class="row k2"><b>2 Flow control</b><div>'+r.rows.fc+'</div></div>'+
   '<div class="row k3"><b>3 Profile handler</b><div>'+r.rows.ph+'</div></div>'+
   '<div class="row k4"><b>4 Scheduling profile'+(r.rows.sp.length>1?'s':'')+'</b><div>'+sp+'</div></div></div></div>'+
   '<div class="panel"><h4>Why</h4><ul>'+r.why.map(x=>'<li>'+x+'</li>').join('')+'</ul><h4 style="margin-top:12px">Watch out</h4><ul class="warn">'+r.watch.map(x=>'<li>'+x+'</li>').join('')+'</ul></div>'+
   '<div class="panel">'+code('EndpointPickerConfig',r.y)+(r.obj?code('InferenceObjective for batch requests',r.obj):'')+
   '<p class="guide" style="margin-top:12px">Put the config under '+C('router.epp.pluginsCustomConfig')+' in your Helm values and point '+C('router.epp.pluginsConfigFile')+' at it, as the guides do.'+(r.helm.length?' Also set '+r.helm.map(C).join(' and ')+'.':'')+'</p>'+
   '<p class="guide">Closest upstream setup: '+r.guides.map(g=>'<a href="'+g[1]+'">'+esc(g[0])+'</a>').join(', ')+'.</p></div>';
 }
 qs.addEventListener('click',e=>{const b=e.target.closest('button[data-q]');if(!b||b.disabled)return;S[b.dataset.q]=b.dataset.v;render();});
 pre.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;Object.assign(S,PRESETS[b.dataset.i][2]);render();});
 render();
})();
