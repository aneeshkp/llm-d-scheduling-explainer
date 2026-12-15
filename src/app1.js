const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
let codeN=0;
function hlYaml(y){return y.split('\n').map(l=>/^\s*#/.test(l)?'<span class="cm">'+esc(l)+'</span>':esc(l)).join('\n');}
function code(title,y){const id='code'+(++codeN);return '<div class="codehead"><span>'+title+'</span><button class="copy" type="button" data-copy="'+id+'">Copy</button></div><pre id="'+id+'">'+hlYaml(y)+'</pre>';}
document.addEventListener('click',e=>{const b=e.target.closest('button.copy[data-copy]');if(!b)return;const pre=$(b.dataset.copy);if(!pre)return;
 const t=pre.textContent;const done=()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1400);};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>{});});
/* theme */
(()=>{const b=$('theme'),r=document.documentElement;const set=t=>{r.dataset.theme=t;b.textContent=t==='dark'?'Light':'Dark';};
 b.addEventListener('click',()=>set(r.dataset.theme==='dark'?'light':'dark'));set(r.dataset.theme||'dark');})();
/* tabs */
(()=>{const bs=[...document.querySelectorAll('.tabs button')];bs.forEach(b=>b.addEventListener('click',()=>{bs.forEach(x=>{const on=x===b;x.setAttribute('aria-selected',on);$(x.dataset.t).hidden=!on;});}));})();
/* request order */
const STEPS=[
{k:1,t:'Parse',s:'Read the body and headers',h:'<p>A <b>parser</b> turns the body into model, prompt and messages. Header plugins read the <b>fairness ID</b> (<code>x-llm-d-inference-fairness-id</code>) and the <b>objective</b> (<code>x-llm-d-inference-objective</code>), which sets priority.</p><p>A GET such as a model list can be answered here by a responder without going further.</p>'},
{k:2,t:'Flow control',s:'Wait, go, or 429',h:'<p>If flow control is on, the request joins the queue for its priority band and flow, and leaves when the saturation detector says there is room. It can be rejected with a 429 if it waits past its time to live.</p><p>If flow control is off, it goes straight on, unless the pool is full and its priority is below 0; then it gets a 429.</p>'},
{k:1,t:'Find pods',s:'List candidate endpoints',h:'<p>The router lists the pods in the InferencePool that could serve this request. Nothing has been scored yet.</p>'},
{k:1,t:'Produce data',s:'Tokens, cache, load, latency',h:'<p><b>Data producers</b> compute facts once for everyone: token count, how much of the prompt each pod has cached, in-flight load, predicted latency. The approximate prefix producer and the token estimator are added automatically when a plugin needs them.</p>'},
{k:1,t:'Screen and admit',s:'Drop pods, shed early',h:'<p><b>Screeners</b> remove pods for this request; if none are left the client gets a 503. Then <b>admitters</b> may reject the request, but only when its priority is below 0. Example: <code>latency-slo-admitter</code> sheds a sheddable request no pod can serve in time.</p>'},
{k:3,t:'Profile handler',s:'Choose which profiles run',h:'<p>The <b>profile handler</b> picks the profiles. With one profile it just runs it. With prefill/decode it runs decode, then asks a decider whether to also run prefill.</p>'},
{k:4,t:'Scheduling profile',s:'Filter, score, pick',h:'<p>For each profile: <b>filters</b> remove pods (the hidden utilization filter is one of them), <b>scorers</b> each give 0 to 1 times their weight and the totals rank the pods, and the <b>picker</b> chooses. The handler then marks which result the request is sent to.</p>'},
{k:4,t:'Send and learn',s:'Forward, then watch the reply',h:'<p>Pre-request hooks set headers, for example which prefill pod the routing sidecar should use, and record what was sent where. As the response streams back, response hooks update in-flight counts and train the latency predictor.</p>'}];
(()=>{const ol=$('ord'),det=$('orddet');const names={1:'Request handler',2:'Flow control',3:'Profile handler',4:'Scheduling profile'};
 ol.innerHTML=STEPS.map((x,i)=>'<li><button type="button" role="tab" class="k'+x.k+'" aria-selected="'+(i===0)+'" data-i="'+i+'"><span class="i">'+(i+1)+'</span>'+x.t+'<small>'+x.s+'</small></button></li>').join('');
 const show=i=>{const x=STEPS[i];det.innerHTML='<p class="tag" style="margin:0 0 8px"><span class="dotk k'+x.k+'"></span>'+names[x.k]+'</p><h3>'+(i+1)+'. '+x.t+'</h3>'+x.h;
  ol.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',b.dataset.i==i));};
 ol.addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(+b.dataset.i);});show(0);})();
