/* tiny YAML writer: keys starting with # become comments */
function ysc(x){if(typeof x!=='string')return String(x);return /^[\s\d\-?]|[:#@{}\[\],&*!|>'"%`]|\s$|^(true|false|null|yes|no|on|off|~)$/i.test(x)?'"'+x.replace(/"/g,'\\"')+'"':x;}
function yobj(o,ind){return Object.entries(o).filter(([,x])=>x!==undefined).map(([k,x])=>k[0]==='#'?ind+'# '+x:ind+k+':'+yval(x,ind)).join('\n');}
function yval(x,ind){
 if(Array.isArray(x))return '\n'+x.map(e=>{if(e&&typeof e==='object'){const s=yobj(e,ind+'  ');return ind+'- '+s.slice(ind.length+2);}return ind+'- '+ysc(e);}).join('\n');
 if(x&&typeof x==='object')return '\n'+yobj(x,ind+'  ');
 return ' '+ysc(x);}
const yaml=o=>yobj(o,'');
const GH='https://github.com/llm-d/llm-d/tree/main/guides/';
const CHART='https://github.com/llm-d/llm-d-router/blob/main/config/charts/routerlib/templates/_config.yaml';
const Q=[
{id:'api',l:'What do requests look like?',h:'The router reads OpenAI, Anthropic and vLLM bodies. Anything else is opaque to it.',o:[['parsed','A normal LLM API'],['opaque','Something it cannot read']]},
{id:'prompt',l:'Prompts',h:'Shared prefixes: system prompts, RAG context, agent history, long multi-turn chats.',o:[['short','Short, mostly unique'],['shared','Long, or sharing prefixes']],need:'parsed'},
{id:'cache',l:'How should the router know what is cached?',h:'Precise needs vLLM KV events and an exact tokenizer.',o:[['approx','Estimate it (default)'],['precise','Precise, from vLLM events']],need:'parsed'},
{id:'lat',l:'Latency goals',h:'Predicting latency needs the latency predictor sidecars.',o:[['none','Just balance load'],['predict','Route by predicted latency'],['slo','Meet per-request TTFT/TPOT targets']],need:'parsed'},
{id:'pd',s:'P/D split',l:'Prefill/decode split',h:'Separate pods for the prompt pass and for generating tokens.',o:[['off','No'],['always','Every request'],['long','Only long uncached prompts']],need:'parsed'},
{id:'traffic',l:'Traffic mix',h:'Who should go first when pods are full?',o:[['one','One class of traffic'],['priority','Chat before batch'],['tenants','Fair share between tenants'],['both','Both']]},
{id:'lora',s:'LoRA',l:'LoRA adapters',h:'Requests name adapters that pods load on demand.',o:[['no','No'],['yes','Yes']],need:'parsed'},
{id:'sess',s:'Sessions',l:'Keep a session on one pod',h:'Only offered for opaque payloads; uses an Alpha plugin.',o:[['no','No'],['yes','Yes']],need:'opaque'}];
const PRESETS=[
['Chat app','Short prompts, one class',{api:'parsed',prompt:'short',cache:'approx',lat:'none',pd:'off',traffic:'one',lora:'no',sess:'no'}],
['RAG or agents','Long shared prefixes',{api:'parsed',prompt:'shared',cache:'approx',lat:'none',pd:'off',traffic:'one',lora:'no',sess:'no'}],
['Chat plus batch','Batch waits for chat',{api:'parsed',prompt:'short',cache:'approx',lat:'none',pd:'off',traffic:'priority',lora:'no',sess:'no'}],
['Many tenants','Fair share, shared prompts',{api:'parsed',prompt:'shared',cache:'approx',lat:'none',pd:'off',traffic:'tenants',lora:'no',sess:'no'}],
['Strict latency targets','TTFT and TPOT per request',{api:'parsed',prompt:'shared',cache:'approx',lat:'slo',pd:'off',traffic:'one',lora:'no',sess:'no'}],
['Big model, P/D split','Only long prompts split',{api:'parsed',prompt:'shared',cache:'approx',lat:'none',pd:'long',traffic:'one',lora:'no',sess:'no'}],
['Precise cache','vLLM KV events',{api:'parsed',prompt:'shared',cache:'precise',lat:'none',pd:'off',traffic:'one',lora:'no',sess:'no'}],
['Opaque payload','Router cannot read body',{api:'opaque',prompt:'short',cache:'approx',lat:'none',pd:'off',traffic:'one',lora:'no',sess:'yes'}]];
const S=Object.assign({},PRESETS[1][2]);
const C=t=>'<code>'+esc(t)+'</code>';
function build(s){
 const op=s.api==='opaque',pr=!op&&s.cache==='precise',lat=op?'none':s.lat,pd=op?'off':s.pd,lora=!op&&s.lora==='yes',shared=!op&&s.prompt==='shared';
 const PL=[],PRF=[],why=[],watch=[],helm=[],guides=[];let parsers,dl,fg,fc,objs=[],alpha=false;
 const add=p=>{PL.push(p);return p.name||p.type;};
 const PN='precise-prefix-cache-producer',pfx=pr?{prefixMatchInfoProducerName:PN}:{};
 const rows={rh:'',fc:'',ph:'',sp:[]};
 const prof=(name,refs)=>{PRF.push({name,plugins:refs});rows.sp.push([name,refs]);};
 if(pr){
  add({type:'token-producer','#':'Exact tokens are required for precise matching: the default estimate backend is refused.',parameters:{modelName:'<your-model>',vllm:{url:'http://<your-vllm-render-service>:8000'}}});
  add({type:'endpoint-notification-source'});
  add({type:PN,parameters:{tokenProcessorConfig:{blockSizeTokens:64,hashAlgorithm:'xxh64'},kvEventsConfig:{engineType:'vllm',topicFilter:'kv@',discoverPods:true,podDiscoveryConfig:{'#1':'The port vLLM publishes KV events on (--kv-events-config).',socketPort:5557}}}});
  dl={sources:[{pluginRef:'endpoint-notification-source',extractors:[{pluginRef:PN}]}]};
  why.push('vLLM tells the router which KV blocks each pod holds, so cache hits are known, not guessed.');
  watch.push('Start vLLM with prefix caching on and '+C('--kv-events-config')+' publishing on the same port.');
  watch.push('The token producer needs a vLLM render endpoint for your model. Replace the two placeholders.');
  guides.push(['precise-prefix-cache-routing',GH+'precise-prefix-cache-routing']);
 }
 let decider;
 if(pd!=='off'){
  if(pd==='always'){decider=add({type:'always-disagg-pd-decider'});why.push('Every request is split: the prompt pass runs on a prefill pod, tokens are generated on a decode pod.');}
  else{decider=add({type:'prefix-based-pd-decider','#':'Default nonCachedTokens is 0, which never splits. 512 is the README example; tune it to your prompts.',parameters:Object.assign({nonCachedTokens:512},pfx)});
   why.push('Only prompts with at least 512 tokens not already cached on the decode pod go through a prefill pod. Short or cached prompts stay on one pod.');
   watch.push('Leaving '+C('nonCachedTokens')+' unset turns splitting off without any error.');}
  add({type:'disagg-profile-handler',parameters:{deciders:{prefill:decider}}});
  add({type:'prefill-filter'});add({type:'decode-filter'});
  rows.ph=C('disagg-profile-handler')+' with '+C(decider)+'. Decode always runs; prefill runs when the decider says so.';
  watch.push('Pods need the '+C('llm-d.ai/role')+' label, and decode pods need the routing sidecar.');
 }else rows.ph=C('single-profile-handler')+', added for you.';
 const loraRef=lora&&lat==='none'?[{pluginRef:'lora-affinity-scorer'}]:[];
 let mode;
 if(op){
  mode='opaque';parsers=[{pluginRef:'passthrough-parser'}];
  add({type:'passthrough-parser'});add({type:'active-request-scorer'});
  const refs=[{pluginRef:'active-request-scorer',weight:1}];
  if(s.sess==='yes'){add({type:'session-affinity-scorer'});refs.push({pluginRef:'session-affinity-scorer',weight:1});alpha=true;
   why.push('The session scorer prefers the pod a session used before. The router returns an '+C('x-session-token')+' header and the client sends it back.');}
  prof('default',refs);
  rows.rh=C('passthrough-parser')+' only. The body is forwarded unread.';
  why.unshift('The router cannot read the prompt, so prefix and token plugins have nothing to work with. It balances on requests in flight, which it counts itself.');
  guides.push(['Helm chart: payload-agnostic.yaml',CHART]);
 }else if(lat!=='none'){
  mode='latency';
  if(!pr)add({type:'approx-prefix-cache-producer',parameters:{'#1':'131072 suits most GPU setups; the TPU guide raises it to 262144 for very long prompts.',maxPrefixTokensToMatch:131072}});
  const lp=Object.assign({},pfx);if(lat==='slo'||pd!=='off')lp.streamingMode=true;
  add(Object.keys(lp).length?{type:'predicted-latency-producer',parameters:lp}:{type:'predicted-latency-producer'});
  const aff=(name,th)=>add({type:'prefix-cache-affinity-filter',name,parameters:Object.assign({affinityThreshold:th,ttftSource:'latencyPredictor',maxTTFTPenaltyMs:5000},pfx)});
  helm.push('router.latencyPredictor.enabled: true');
  why.push('A small model learns how long each pod takes from real traffic and predicts TTFT and TPOT for this request; the picker samples pods weighted by that prediction.');
  watch.push('Needs the latency predictor training and prediction servers ('+C('router.latencyPredictor.enabled: true')+' in Helm).');
  if(lora)watch.push('No llm-d guide combines LoRA with predicted latency, so the LoRA scorer is left out here.');
  if(pd!=='off'){
   aff('loose-affinity-filter',0.8);
   add({type:'latency-scorer',name:'ttft-scorer',parameters:Object.assign({ttftWeight:1,tpotWeight:0},pfx)});
   add({type:'latency-scorer',name:'tpot-scorer',parameters:Object.assign({ttftWeight:0,tpotWeight:1},pfx)});
   add({type:'weighted-random-picker'});
   prof('prefill',[{pluginRef:'prefill-filter'},{pluginRef:'loose-affinity-filter'},{pluginRef:'ttft-scorer'},{pluginRef:'weighted-random-picker'}]);
   prof('decode',[{pluginRef:'decode-filter'},{pluginRef:'tpot-scorer'},{pluginRef:'weighted-random-picker'}]);
   why.push('Prefill pods are ranked on predicted TTFT, decode pods on predicted TPOT.');
   if(lat==='slo')watch.push('No llm-d guide enforces SLO headers together with a prefill/decode split. This config routes on predicted latency and leaves out the SLO filter and admitter.');
   guides.push(['predicted-latency-routing (P/D values)',GH+'predicted-latency-routing']);
  }else if(lat==='slo'){
   aff('strict-affinity-filter',0.99);aff('loose-affinity-filter',0.8);
   add({type:'latency-scorer',...(pr?{parameters:pfx}:{})});add({type:'weighted-random-picker'});
   add({type:'slo-headroom-tier-filter'});add({type:'latency-slo-admitter'});
   prof('default',[{pluginRef:'strict-affinity-filter'},{pluginRef:'slo-headroom-tier-filter'},{pluginRef:'loose-affinity-filter'},{pluginRef:'latency-scorer'},{pluginRef:'weighted-random-picker'}]);
   why.push('Pods predicted to miss the request\'s targets are filtered out first. If no pod can make it, '+C('latency-slo-admitter')+' sheds requests with priority below 0 with a 429.');
   watch.push('Clients send '+C('x-llm-d-slo-ttft-ms')+' and '+C('x-llm-d-slo-tpot-ms')+'. A TPOT target needs '+C('"stream": true')+'.');
   guides.push(['predicted-latency-routing (SLO values)',GH+'predicted-latency-routing']);
  }else{
   aff('loose-affinity-filter',0.8);add({type:'latency-scorer',...(pr?{parameters:pfx}:{})});add({type:'weighted-random-picker'});
   prof('default',[{pluginRef:'loose-affinity-filter'},{pluginRef:'latency-scorer'},{pluginRef:'weighted-random-picker'}]);
   watch.push('If your clients stream, set '+C('streamingMode: true')+' on the producer so it learns from token timings.');
   guides.push(['predicted-latency-routing',GH+'predicted-latency-routing']);
  }
  rows.rh='Default parsers. '+C('predicted-latency-producer')+(pr?' with the precise prefix producer':' with the approximate prefix producer')+(lat==='slo'&&pd==='off'?'; '+C('latency-slo-admitter')+' sheds sheddable requests that cannot meet their target.':'.');
 }else if(shared||pr||pd!=='off'){
  mode='affinity';
  if(!pr)add(pd!=='off'?{type:'approx-prefix-cache-producer',parameters:{maxPrefixTokensToMatch:131072}}:{type:'approx-prefix-cache-producer'});
  add(pr?{type:'inflight-load-producer',parameters:pfx}:{type:'inflight-load-producer'});
  const ap=Object.assign({},pfx);if(pr&&pd==='off')ap['#1']='Default peakPrefillThroughput (15928) was measured on the guide\'s GPUs. Measure yours.';if(pd!=='off'){ap['#1']='Measured on the P/D guide\'s GPUs (gpt-oss-120b on H200). Measure yours.';ap.peakPrefillThroughput=33821;}
  add(Object.keys(ap).length?{type:'prefix-cache-affinity-filter',parameters:ap}:{type:'prefix-cache-affinity-filter','#':'Default peakPrefillThroughput (15928) was measured on the guide\'s GPUs. Measure yours.'});
  add({type:'token-load-scorer'});
  if(lora)add({type:'lora-affinity-scorer'});
  if(pd!=='off'){
   add({type:'active-request-scorer'});add({type:'max-score-picker'});
   prof('prefill',[{pluginRef:'prefill-filter'},{pluginRef:'prefix-cache-affinity-filter'},{pluginRef:'token-load-scorer'},...loraRef,{pluginRef:'max-score-picker'}]);
   prof('decode',[{pluginRef:'decode-filter'},{pluginRef:'active-request-scorer'},...loraRef,{pluginRef:'max-score-picker'}]);
   why.push('Prefill is limited by prompt tokens, so it keeps prefixes on warm pods and balances on token load. Decode is limited by concurrent requests, so it picks the least busy pod.');
   guides.push(['pd-disaggregation',GH+'pd-disaggregation']);
  }else{
   prof('default',[{pluginRef:'prefix-cache-affinity-filter'},{pluginRef:'token-load-scorer'},...loraRef]);
   if(!pr)guides.push(['optimized-baseline',GH+'optimized-baseline']);
  }
  why.unshift('The affinity filter keeps a request on pods that already hold most of its prompt, unless they are so busy that recomputing elsewhere is faster. Then the least loaded pod wins on tokens in flight.');
  watch.push(C('peakPrefillThroughput')+' sets when a warm pod counts as too busy. It depends on your GPU and model; the guides have a calibration recipe.');
  watch.push('In-flight token counts are per router replica. The P/D guide runs one replica for this reason.');
  rows.rh='Default parsers. '+(pr?'Exact tokenizer and precise KV-event producer':'Approximate prefix producer')+' plus '+C('inflight-load-producer')+'.';
 }else{
  mode='blend';
  add({type:'queue-scorer'});add({type:'kv-cache-utilization-scorer'});add({type:'prefix-cache-scorer'});if(lora)add({type:'lora-affinity-scorer'});
  prof('default',[{pluginRef:'queue-scorer',weight:2},{pluginRef:'kv-cache-utilization-scorer',weight:2},{pluginRef:'prefix-cache-scorer',weight:3},...(lora?[{pluginRef:'lora-affinity-scorer',weight:1}]:[])]);
  why.unshift('Short, unique prompts gain little from cache affinity, so a blend of queue length, KV cache use and prefix hits spreads load well. This is the router\'s own default.');
  watch.push('With '+C('max-score-picker')+' a strong prefix score can pile repeated prompts on one pod. If prompts grow or share prefixes, switch to the affinity setup.');
  rows.rh='Default parsers. The approximate prefix producer is added for you.';
  guides.push(['Helm chart default (default-plugins.yaml)',CHART]);
 }
 if(lora){if(mode!=='latency')why.push(C('lora-affinity-scorer')+' prefers pods that already have the adapter loaded (1.0) or have a free slot (0.8).');}
 // flow control
 if(s.traffic==='one'){rows.fc='Off (default). When pods are full, only requests with priority below 0 get a 429.';}
 else{
  fg=['flowControl'];const fair=s.traffic!=='priority',prio=s.traffic!=='tenants';
  if(fair)add({type:'round-robin-fairness-policy'});
  const b0={priority:0};if(fair)b0.fairnessPolicyRef='round-robin-fairness-policy';
  const bands=[b0];
  if(prio){const b={priority:-10,'#1':'A small queue for sheddable work: when it fills, more batch requests get a 429 at once.',maxRequests:'50'};if(fair)b.fairnessPolicyRef='round-robin-fairness-policy';bands.push(b);
   objs.push({apiVersion:'llm-d.ai/v1',kind:'InferenceObjective',metadata:{name:'batch'},spec:{priority:-10,poolRefs:[{name:'<your-inference-pool>'}]}});}
  fc={defaultRequestTTL:'60s',priorityBands:bands};
  rows.fc='On. '+(prio?'Band 0 for chat (no header needed), band -10 for batch. ':'One band. ')+(fair?'Round robin between tenants by '+C('x-llm-d-inference-fairness-id')+'.':'Inside a band, first come first served.');
  if(prio){why.push('Batch requests send '+C('x-llm-d-inference-objective: batch')+'. They wait in band -10 and are released only when band 0 has nothing waiting.');
   watch.push('Strict bands mean batch can wait a long time while chat is busy. After 60 s in the queue it gets a 429, so the batch client must retry. '+C('priority-holdback-policy')+' is the knob for keeping room for chat earlier.');}
  if(fair)why.push('Each tenant sends '+C('x-llm-d-inference-fairness-id')+'. Round robin gives each tenant a turn, so one busy tenant cannot fill the queue for everyone.');
  guides.push(['flow-control',GH+'flow-control']);
 }
 watch.push('Every profile also gets the hidden utilization filter (5 waiting requests, 80% KV cache, metrics older than 200 ms).');
 if(alpha){helm.push('router.epp.flags.allow-experimental-plugins: true');watch.unshift(C('session-affinity-scorer')+' is Alpha: the router refuses it without '+C('--allow-experimental-plugins')+'.');}
 const cfg={'#0':'EndpointPickerConfig built by the combination picker (llm-d-router v1.1.0)',apiVersion:'llm-d.ai/v1',kind:'EndpointPickerConfig'};
 if(fg)cfg.featureGates=fg;
 cfg.plugins=PL;
 if(parsers)cfg.requestHandler={parsers};
 if(dl)cfg.dataLayer=dl;
 cfg.schedulingProfiles=PRF;
 if(fc)cfg.flowControl=fc;
 return {mode,rows,why,watch,helm,guides,y:yaml(cfg),obj:objs.map(yaml).join('\n---\n'),cfg};
}
