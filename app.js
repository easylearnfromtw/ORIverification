(function () {
  'use strict';
  const data = window.ORI_DATA;
  const logic = window.ORILogic;
  if (!data || !logic) return;
  const $ = id => document.getElementById(id);
  const polls = data.polls;
  const events = data.events;
  if(document.getElementById('coverage-body')) document.getElementById('coverage-body').innerHTML=(data.institution_registry||[]).map(x=>'<tr><td><strong>'+String(x.name).replace(/&/g,'&amp;')+'</strong></td><td>'+x.type+'</td><td>'+x.records+'</td><td>'+x.roleCounts.publisher+'</td><td>'+x.roleCounts.sponsor+'</td><td>'+x.roleCounts.executor+'</td><td>'+x.status+'／未確認全量</td></tr>').join('');
  const verifiedArchive = polls.filter(p=>p.kind==='recall'&&p.name==='鏡新聞').map(p=>({target:p.recall.target,race:p.race.replace(/^罷免｜/,''),yes:p.support['同意罷免'],no:p.support['不同意罷免'],likelyYes:p.recall.likely_yes,likelyNo:p.recall.likely_no,sample:p.sample,source_url:p.source_url,mae:p.mae}));
  const allInstitutions = logic.summarize(polls);
  const allNames = allInstitutions.map(x => x.name);
  const state = { institution: '鏡新聞' };
  const f2 = n => Number.isFinite(Number(n)) ? Number(n).toFixed(2) : '—';
  const fp = n => Number.isFinite(Number(n)) ? `${Number(n).toFixed(1)}%` : '—';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const signed = n => `${Number(n) > 0 ? '+' : ''}${f2(n)}`;
  const safeUrl = value => { try { const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : ''; } catch (_) { return ''; } };
  const opts = (values, selected) => values.map(v => `<option value="${esc(v)}"${String(v)===String(selected)?' selected':''}>${esc(v)}</option>`).join('');
  const pp = p => `${p.year} ${p.race}`;
  const badge = grade => grade === '資料不足' ? 'insufficient' : grade === '完全不準確' || grade === '常有誤差' ? 'caution' : '';
  const totalAvg = polls.reduce((s,p) => s+p.mae,0)/polls.length;
  // Accuracy is always evaluated against official vote returns, never against another pollster.
  const actualWinner = p => Object.keys(p.actual_norm||{}).sort((a,b)=>p.actual_norm[b]-p.actual_norm[a])[0];
  const predictedWinner = p => Object.keys(p.normalized||{}).sort((a,b)=>p.normalized[b]-p.normalized[a])[0];
  const directionHit = p => logic.outcomeHit(p) === true;

  $('hero-mae').innerHTML = `${f2(totalAvg)}<small> pp</small>`;
  $('metric-polls').textContent = polls.length;
  $('metric-races').textContent = new Set(polls.map(p => `${p.year}|${p.race}`)).size;
  $('metric-institutions').textContent = allNames.length;
  $('metric-hit').textContent = fp(polls.filter(directionHit).length/polls.length*100);

  // The editorial overview is generated from the real candidate observations.
  const heroCounts=new Map();
  for(const p of polls){const key=`${p.year}|${p.race}`;heroCounts.set(key,(heroCounts.get(key)||0)+1);}
  const heroPoints=[];
  for(const p of polls)for(const name of Object.keys(p.normalized))heroPoints.push({x:p.normalized[name],y:p.actual_norm[name],w:1/(heroCounts.get(`${p.year}|${p.race}`)*Object.keys(p.normalized).length)});
  const heroFit=logic.regression(heroPoints),hx=v=>5+v*3.5,hy=v=>160-v*1.45;
  $('hero-plot').innerHTML=`<defs><clipPath id="hero-clip"><rect x="5" y="15" width="350" height="145"/></clipPath></defs><path class="hero-ideal" d="M${hx(0)} ${hy(0)} L${hx(100)} ${hy(100)}"/>${heroFit?`<path class="hero-reg" clip-path="url(#hero-clip)" d="M${hx(0)} ${hy(heroFit.intercept)} L${hx(100)} ${hy(heroFit.intercept+heroFit.slope*100)}"/>`:''}<g clip-path="url(#hero-clip)">${heroPoints.map(p=>`<circle cx="${hx(p.x)}" cy="${hy(p.y)}" r="1.8"/>`).join('')}</g>`;

  const years = [...new Set(polls.map(p=>p.year))].sort((a,b)=>b-a);
  const races = [...new Set(polls.map(p=>p.race))].sort((a,b)=>a==='總統'?-1:b==='總統'?1:a.localeCompare(b,'zh-Hant'));
  $('filter-year').insertAdjacentHTML('beforeend',opts(years,''));
  $('filter-race').insertAdjacentHTML('beforeend',opts(races,''));
  $('compare-a').innerHTML=opts(allNames,'TVBS');
  $('compare-b').innerHTML=opts(allNames,'聯合報');
  $('election-year').innerHTML=opts([...new Set(events.map(e=>e.year))].sort((a,b)=>b-a),2024);


  // Research rounds are database-inclusion cohorts, not newly conducted surveys.
  const rounds=Array.isArray(data.research_rounds)?data.research_rounds:[];
  function scopedPolls(){
    const selected=$('research-round-filter')?.value;
    const round=rounds.find(r=>r.id===selected);
    if(!round)return polls;
    const ids=new Set(round.added_ids);
    return polls.filter(p=>ids.has(p.id));
  }
  function renderResearchRounds(){
    if(!rounds.length||!$('rankings'))return;
    const latest=rounds[rounds.length-1];
    const section=document.createElement('section');
    section.id='research-rounds';
    section.className='section shell';
    section.innerHTML='<div class="section-top"><div><div class="kicker">ORI / RESEARCH EDITIONS</div><h2>研究輪次 <span class="ink-accent">歷史民調增補</span></h2><p>依資料庫版本差異追蹤新增與修訂；原始民調調查日期不變，不代表本站重新抽樣。</p></div></div><div class="comparison-controls"><label><span>研究批次</span><select id="research-round-select"></select></label><label><span>紀錄類型</span><select id="research-round-type"><option value="added">本輪新增計分紀錄</option><option value="revised">本輪修訂既有紀錄</option></select></label><button class="plain-button" id="research-round-ranking" type="button">只看本輪新增排名 →</button><button class="plain-button" id="research-round-export" type="button">下載本輪 CSV ↗</button></div><div id="research-round-stats" class="compare-summary" aria-live="polite"></div><p class="table-caption" id="research-round-note"></p><div class="table-scroll"><table class="data-table"><thead><tr><th>來源／案號</th><th>調查截止</th><th>原始支持率</th><th>選前天數</th><th>樣本數</th><th>MAE</th><th>方向</th><th>來源</th></tr></thead><tbody id="research-round-body"></tbody></table></div><p class="table-caption">同一調查不同案號為不同個案紀錄，不是獨立抽樣；修訂原 ID 不增加計分份數。早期民意觀測與選前短期預測不可等同。多數方向吻合不代表法定公投通過預測。</p>';
    $('rankings').before(section);
    const nav=document.querySelector('header nav');
    if(nav){const link=document.createElement('a');link.href='#research-rounds';link.textContent='研究輪次';nav.appendChild(link);}
    const filtersNode=$('filter-kind')?.closest('.filters');
    if(filtersNode){const label=document.createElement('label');label.innerHTML='<span>資料輪次</span><select id="research-round-filter"><option value="">全部累計資料</option></select>';filtersNode.appendChild(label);$('research-round-filter').insertAdjacentHTML('beforeend',rounds.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+'（僅新增）</option>').join(''));$('research-round-filter').addEventListener('change',renderRankings);}
    $('research-round-select').innerHTML=rounds.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+'</option>').join('');
    $('research-round-select').value=latest.id;
    const currentRound=()=>rounds.find(r=>r.id===$('research-round-select').value)||latest;
    const selectedEntries=()=>{const r=currentRound(),ids=new Set($('research-round-type').value==='revised'?r.revised_ids:r.added_ids);return polls.filter(p=>ids.has(p.id)).sort((a,b)=>String(a.end_date).localeCompare(String(b.end_date))||a.race.localeCompare(b.race,'zh-Hant'));};
    const render=()=>{
      const r=currentRound(),entries=selectedEntries(),evaluated=entries.map(logic.outcomeHit).filter(x=>x!==null),maes=entries.filter(p=>Number.isFinite(p.mae));
      const mean=maes.length?maes.reduce((a,p)=>a+p.mae,0)/maes.length:NaN;
      $('research-round-stats').innerHTML='<span>基準 <strong>'+r.baseline_stats.records+'</strong> 筆</span><span>累計 <strong>'+r.snapshot_stats.records+'</strong> 筆</span><span>新增 <strong>'+r.added_ids.length+'</strong> 筆／'+r.wave_ids.length+' 波</span><span>修訂 <strong>'+r.revised_ids.length+'</strong> 筆</span><span>目前清單 MAE <strong>'+f2(mean)+'</strong> pp</span><span>方向命中 <strong>'+(evaluated.length?fp(evaluated.filter(Boolean).length/evaluated.length*100):'—')+'</strong></span>';
      $('research-round-note').textContent=r.baseline_date+' → '+r.snapshot_date+'｜'+r.note+'（清單呈現現行紀錄；原始版本可由 GitHub commit 追溯。）';
      $('research-round-body').innerHTML=entries.map(p=>{const u=safeUrl(p.source_url),h=logic.outcomeHit(p);return '<tr><td><strong>'+esc(p.name)+'</strong><br>'+esc(p.race)+'</td><td>'+esc(p.end_date)+'</td><td>'+Object.entries(p.support||{}).map(([k,v])=>esc(k)+' '+f2(v)+'%').join(' / ')+'</td><td>'+esc(p.days??'待核')+'</td><td>'+esc(p.sample??'待核')+'</td><td>'+f2(p.mae)+' pp</td><td>'+(h===null?'待核':h?'命中':'未命中')+'</td><td>'+(u?'<a class="source-link" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">原始來源 ↗</a>':'待核')+'</td></tr>';}).join('');
    };
    $('research-round-select').addEventListener('change',render);
    $('research-round-type').addEventListener('change',render);
    $('research-round-ranking').addEventListener('click',()=>{if(!$('research-round-filter'))return;for(const id of ['filter-kind','filter-year','filter-race','source-search'])$(id).value='';$('research-round-filter').value=currentRound().id;renderRankings();$('rankings').scrollIntoView({behavior:'smooth'});});
    $('research-round-export').addEventListener('click',()=>{
      const r=currentRound(),type=$('research-round-type').value;
      const lines=[['研究輪次','紀錄類型','民調ID','調查波次','來源','委託','執行','選舉年','案號／選區','調查開始','調查截止','發布日','選前天數','樣本','方法','回答選項','原始支持率','比例化支持率','實際有效票率','MAE','方向命中','來源網址','證據註記']];
      for(const p of selectedEntries())for(const [k,v] of Object.entries(p.support||{})){const h=logic.outcomeHit(p);lines.push([r.id,type,p.id,p.wave_id,p.name,p.sponsor,p.executor,p.year,p.race,p.start_date,p.end_date,p.published_date,p.days,p.sample,p.method,k,v,p.normalized?.[k],p.actual_norm?.[k],p.mae,h===null?'待核':h?'命中':'未命中',p.source_url,p.evidence]);}
      const quote=v=>{let x=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
      const blob=new Blob(['\uFEFF'+lines.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
      const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=r.id+'-'+type+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    render();
  }

  function filters(includeQuery=true) {
    return {kind:$('filter-kind').value,year:$('filter-year').value,race:$('filter-race').value,query:includeQuery?$('source-search').value:''};
  }

  function renderRankings() {
    const selected=logic.selectPolls(scopedPolls(),filters());
    const summaries=logic.summarize(selected);
    const eligible=summaries.filter(s=>s.rating!=='資料不足').length;
    const rated=summaries.filter(s=>s.rating!=='資料不足');
    const provisional=summaries.filter(s=>s.rating==='資料不足').slice().sort((a,b)=>b.score-a.score);
    $('filter-summary').textContent=`依與實際開票第一名吻合率排名；完整顯示 ${summaries.length} 個來源系列（${selected.length} 份民調）；${eligible} 個達評級門檻，${summaries.length - eligible} 個資料不足、不列正式名次，但有暫定排序。公投與選舉建議分別篩選比較。`;
    // Every observed source is visible immediately, including those without enough data to grade.
    $('rank-body').innerHTML=[...rated,...provisional].map((s,i)=>`<tr class="${s.rating==='資料不足'?'rank-unrated':'rank-rated'}"><td class="rank-index">${s.rating==='資料不足'?'暫'+String(i-rated.length+1):String(i+1).padStart(2,'0')}</td><td><span class="source-name">${esc(s.name)}</span></td><td><span class="score-num">${fp(s.score*100)}</span></td><td>${s.n} 份 <span class="muted">/ ${s.years} 年</span></td><td>${f2(s.diagnosticMae)} pp</td><td><span class="pill ${badge(s.rating)}">${esc(s.rating)}</span></td><td><button class="row-link" type="button" data-institution="${esc(s.name)}" aria-label="查看 ${esc(s.name)} 的逐筆資料">查看 →</button></td></tr>`).join('');
    $('rank-empty').hidden=!!summaries.length;
    if (!summaries.some(s=>s.name===state.institution)) state.institution=summaries[0]?.name || '';
    $('institution-select').innerHTML=summaries.length?opts(summaries.map(s=>s.name),state.institution):'<option value="">沒有符合的資料</option>';
    renderInstitution(summaries.find(s=>s.name===state.institution));
    renderComparison();
  }

  function scatterPlot(entries) {
    if (!entries.length) return '<div class="empty-state">目前條件沒有可繪製的資料。</div>';
    const counts=new Map();
    for (const p of entries) {const k=`${p.year}|${p.race}`;counts.set(k,(counts.get(k)||0)+1);}
    const points=[];
    for (const p of entries) for (const name of Object.keys(p.normalized)) {
      points.push({x:p.normalized[name],y:p.actual_norm[name],w:1/(counts.get(`${p.year}|${p.race}`)*Object.keys(p.normalized).length),p,name});
    }
    const fit=entries.length>=3?logic.regression(points):null;
    const x0=52,y0=18,w=448,h=187,x=v=>x0+v/100*w,y=v=>y0+h-v/100*h;
    let grid='';
    for(let v=0;v<=100;v+=20){grid+=`<line class="grid-line" x1="${x(v)}" y1="${y0}" x2="${x(v)}" y2="${y0+h}"/><line class="grid-line" x1="${x0}" y1="${y(v)}" x2="${x0+w}" y2="${y(v)}"/><text x="${x(v)}" y="${y0+h+17}" text-anchor="middle">${v}</text><text x="${x0-9}" y="${y(v)+3}" text-anchor="end">${v}</text>`;}
    const line=fit?`<line class="fit-line" x1="${x(0)}" y1="${y(fit.intercept)}" x2="${x(100)}" y2="${y(fit.intercept+fit.slope*100)}" clip-path="url(#plot-clip)"/>`:'';
    const dots=points.map(z=>`<circle class="data-point" cx="${x(z.x)}" cy="${y(z.y)}" r="3.4"><title>${esc(pp(z.p))} ${esc(z.name)}：民調 ${f2(z.x)}%，開票 ${f2(z.y)}%</title></circle>`).join('');
    return `<svg viewBox="0 0 540 255" aria-hidden="true"><defs><clipPath id="plot-clip"><rect x="${x0}" y="${y0}" width="${w}" height="${h}"/></clipPath></defs>${grid}<line class="ideal-line" x1="${x(0)}" y1="${y(0)}" x2="${x(100)}" y2="${y(100)}"/>${line}${dots}<text x="${x0+w/2}" y="248" text-anchor="middle">比例化民調支持率（%）</text><text transform="translate(14 113) rotate(-90)" text-anchor="middle">比較用實際票率（%）</text></svg>${fit?'': '<p class="graph-foot">本範圍少於 3 份民調，未繪製回歸線。</p>'}`;
  }

  function yearBars(entries) {
    const years=new Map();
    for(const p of entries){if(!years.has(p.year))years.set(p.year,[]);years.get(p.year).push(p.mae);}
    const vals=[...years].map(([year,a])=>({year,avg:a.reduce((s,x)=>s+x,0)/a.length,n:a.length})).sort((a,b)=>b.year-a.year);
    const max=Math.max(8,...vals.map(x=>x.avg));
    return vals.length?vals.map(v=>`<div class="year-row" title="${v.n} 份民調"><span>${v.year}</span><span class="year-track"><i style="width:${Math.max(0,Math.min(100,v.avg/max*100))}%"></i></span><span class="year-value">${f2(v.avg)}</span></div>`).join(''):'<div class="empty-state">沒有符合的資料。</div>';
  }

  function pollDetail(p) {
    const candidates=Object.keys(p.normalized).sort((a,b)=>p.actual_norm[b]-p.actual_norm[a]);
    const recallContext=p.kind==='recall'&&p.recall?`<p class="evidence"><strong>數字口徑提醒：</strong>下表「原始支持率」為全體受訪者口徑，並非原報導強調的「一定會投票者」交叉分析。主排名以一定會投票者判斷方向；下表比例化誤差僅為輔助，不能視為新聞標題數字的誤差。${Number.isFinite(p.recall.likely_yes)?`一定會投票者贊成罷免：${f2(p.recall.likely_yes)}%；反對罷免：${f2(p.recall.likely_no)}%。`:''}不同母體不可直接混用，實際開票亦僅含投票者。</p>`:'';
    const url=safeUrl(p.source_url);
    return `<details class="record" id="record-${esc(p.id)}"><summary><span class="record-date">${esc(p.end_date)}</span><strong>${esc(pp(p))} · ${esc(p.name)}</strong><span class="record-mae">${logic.outcomeHit(p)===null?"待核":logic.outcomeHit(p)?"命中":"未命中"}</span><span class="record-arrow">＋</span></summary><div class="record-body"><div class="table-scroll"><table class="data-table candidate-table"><thead><tr><th>候選人</th><th>原始支持率</th><th>比例化民調</th><th>原始得票率</th><th>比較用票率</th><th>方向差</th></tr></thead><tbody>${candidates.map(name=>`<tr><td>${esc(name)}</td><td>${f2(p.support[name])}%</td><td>${f2(p.normalized[name])}%</td><td>${f2(p.actual[name])}%</td><td>${f2(p.actual_norm[name])}%</td><td>${signed(p.error[name])} pp</td></tr>`).join('')}</tbody></table></div>${recallContext}<div class="record-meta"><span>樣本：${p.sample?esc(p.sample)+' 人':'未查證'}</span><span>委託：${esc(p.sponsor||'未查證')}</span><span>執行：${esc(p.executor||'未查證')}</span></div>${url?`<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看資料來源 ↗</a>`:''}<p class="evidence">${esc(p.evidence||'原始發布時間與執行身分待核查。')}</p></div></details>`;
  }

  function renderInstitution(summary) {
    if(!summary){$('institution-name').textContent='無符合來源';$('institution-sub').textContent='請調整上方篩選條件。';$('institution-score').textContent='—';$('institution-grade').textContent='資料不足';$('institution-grade-note').textContent='';$('scatter').innerHTML='';$('year-bars').innerHTML='';$('records').innerHTML='';$('record-count').textContent='0 份';return;}
    const entries=summary.polls.slice().sort((a,b)=>b.year-a.year||String(b.end_date).localeCompare(String(a.end_date))||a.race.localeCompare(b.race,'zh-Hant'));
    $('institution-name').textContent=summary.name;
    $('institution-sub').textContent=`${summary.n} 份民調 · ${summary.years} 個選舉年份 · 第一名一致 ${fp(summary.hitRate*100)}`;
    $('institution-score').textContent=fp(summary.score*100);
    $('institution-grade').textContent=summary.rating;
    $('institution-grade-note').textContent=summary.rating==='資料不足'?'少於 4 份可判定投票方向民調的正式評級門檻；暫定排序僅供探索':'僅依目前樣本自訂';
    $('scatter').innerHTML=scatterPlot(entries);
    $('year-bars').innerHTML=yearBars(entries);
    $('record-count').textContent=`${entries.length} 份民調`;
    $('records').innerHTML=entries.map(pollDetail).join('');
  }

  function renderComparison() {
    const left=$('compare-a').value,right=$('compare-b').value;
    $('compare-head-a').textContent=left||'來源 A';$('compare-head-b').textContent=right||'來源 B';
    const shared=logic.commonRaces(logic.selectPolls(scopedPolls(),filters(false)),left,right);
    $('compare-empty').hidden=!!shared.length;
    if(!shared.length){$('compare-summary').textContent=left===right?'請選擇不同的兩個來源系列。':'目前篩選下沒有共同場次。';$('compare-body').innerHTML='';return;}
    const a=shared.reduce((s,x)=>s+x.left.mae,0)/shared.length,b=shared.reduce((s,x)=>s+x.right.mae,0)/shared.length;
    $('compare-summary').innerHTML=`<span>共同選舉 <strong>${shared.length}</strong></span><span>${esc(left)} 平均 <strong>${f2(a)}</strong> pp</span><span>${esc(right)} 平均 <strong>${f2(b)}</strong> pp</span>`;
    $('compare-body').innerHTML=shared.map(x=>{const dif=x.left.mae-x.right.mae;const win=Math.abs(dif)<0.005?'接近':dif<0?left:right;return `<tr><td><strong class="source-name">${esc(pp(x))}</strong></td><td><strong>${f2(x.left.mae)}</strong> pp<span class="date-sub">${x.left.count} 份調查平均</span></td><td><strong>${f2(x.right.mae)}</strong> pp<span class="date-sub">${x.right.count} 份調查平均</span></td><td class="better">${esc(win)}</td></tr>`;}).join('');
  }

  function updateElectionRaces() {
    const year=Number($('election-year').value);
    const values=events.filter(e=>e.year===year).map(e=>e.race).sort((a,b)=>a==='總統'?-1:b==='總統'?1:a.localeCompare(b,'zh-Hant'));
    $('election-race').innerHTML=opts(values,values.includes('總統')?'總統':values[0]);
    updateElectionPolls();
  }
  function updateElectionPolls() {
    const year=Number($('election-year').value),race=$('election-race').value;
    const entries=polls.filter(p=>p.year===year&&p.race===race).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'));
    $('election-poll').innerHTML=entries.length?entries.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.end_date)}</option>`).join(''):'<option value="">本次未納入民調</option>';
    $('election-poll').disabled=!entries.length;
    renderElection();
  }
  function bar(label,value,actual=false){const width=Math.max(0,Math.min(100,Number(value)||0));return `<div class="bar-row ${actual?'actual':''}"><span>${label}</span><div class="candidate-track"><i style="width:${width}%"></i></div><b>${f2(value)}%</b></div>`;}
  function renderElection() {
    const year=Number($('election-year').value),race=$('election-race').value,entry=events.find(e=>e.year===year&&e.race===race),p=polls.find(z=>z.id===$('election-poll').value);
    if(!entry)return;
    $('election-title').textContent=`${year} ${race==='總統'?'總統選舉':entry.kind==='referendum'?'全國性'+race:entry.kind==='recall'?race:race+'首長選舉'}`;
    $('election-badge').textContent=p?'民調 × 開票':'僅開票資料';
    $('election-caption').textContent=p?`${p.name} · 資料日期 ${p.end_date} · 平均絕對差 ${f2(p.mae)} 個百分點`:'此場次尚未納入符合條件的民調';
    if(p){const names=Object.keys(p.normalized).sort((a,b)=>p.actual_norm[b]-p.actual_norm[a]);$('candidate-bars').innerHTML=names.map(n=>`<div class="candidate-line"><div class="candidate-name">${esc(n)}<small>原始有效票 ${f2(p.actual[n])}%</small></div><div class="bar-pair">${bar('民調比例化',p.normalized[n])}${bar('實際比例化',p.actual_norm[n],true)}</div></div>`).join('');$('election-note').textContent=`${p.kind==='recall'?'罷免民調為全體受訪者態度，非「一定會投票者」子樣本；實際票率僅來自投票者，兩者不可視為同一母體。 ':''}圖中僅比較此研究納入的主要候選人，涵蓋 ${f2(p.result_coverage)}% 的有效票。實際與民調均按相同候選人比例化；未表態分配是假設。`;}
    else{$('candidate-bars').innerHTML=entry.results.map(c=>`<div class="candidate-line"><div class="candidate-name">${esc(c.name)}<small>${esc(c.party)}</small></div><div class="bar-pair">${bar('實際得票',c.percent,true)}</div></div>`).join('');$('election-note').textContent='本研究目前沒有納入此場次的可比民調，不代表當時沒有進行或公布民調。';}
    $('election-all').innerHTML=`<details class="record"><summary><strong>查看全部候選人開票數字</strong><span></span><span></span><span class="record-arrow">＋</span></summary><div class="record-body"><div class="table-scroll"><table class="data-table candidate-table"><thead><tr><th>候選人</th><th>政黨</th><th>得票數</th><th>有效票率</th><th>來源</th></tr></thead><tbody>${entry.results.map(c=>{const u=safeUrl(c.source);return `<tr><td>${esc(c.name)}</td><td>${esc(c.party)}</td><td>${Number(c.votes).toLocaleString('zh-TW')}</td><td>${f2(c.percent)}%</td><td>${u?`<a class="source-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">來源 ↗</a>`:'待核'}</td></tr>`;}).join('')}</tbody></table></div><p class="evidence">地方開票部分為二手轉錄，仍須逐筆核對；公投案以中選會結果為準。</p></div></details>`;
  }

  function renderParty(){ $('party-body').innerHTML=data.paired.map(m=>`<tr><td>${esc(m.event[0])} ${esc(m.event[1])}</td><td>${signed(m.dpp_gap)}</td><td>${signed(m.kmt_gap)}</td><td class="better">${signed(m.difference)}</td></tr>`).join(''); }
  function downloadCsv() {
    const header=['民調ID','來源系列','選舉年','選區','資料日期','候選人','原始支持率','比例化民調','原始得票率','比較用實際率','方向差（百分點）','單份平均絕對差','樣本數','委託者','執行者','來源網址','資料品質註記'];
    const lines=[header];
    for(const p of polls)for(const name of Object.keys(p.support))lines.push([p.id,p.name,p.year,p.race,p.end_date,name,p.support[name],p.normalized[name],p.actual[name],p.actual_norm[name],p.error[name],p.mae,p.sample??'',p.sponsor||'',p.executor||'',p.source_url||'',p.evidence||'']);
    const quoteCell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const blob=new Blob(['\uFEFF'+lines.map(row=>row.map(quoteCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='ori-poll-records.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  for(const id of ['filter-kind','filter-year','filter-race'])$(id).addEventListener('change',()=>{renderRankings();});
  $('source-search').addEventListener('input',()=>{renderRankings();});
  $('mirror-quick-filter')?.addEventListener('click',()=>{if($('research-round-filter'))$('research-round-filter').value='';$('filter-kind').value='recall';$('filter-year').value='2025';$('filter-race').value='';$('source-search').value='鏡新聞';renderRankings();$('rankings').scrollIntoView({behavior:'smooth'});});
  $('reset-filters').addEventListener('click',()=>{for(const id of ['filter-kind','filter-year','filter-race','source-search','research-round-filter'])if($(id))$(id).value='';renderRankings();});
  $('rank-body').addEventListener('click',e=>{const button=e.target.closest('[data-institution]');if(!button)return;state.institution=button.dataset.institution;$('institution-select').value=state.institution;renderInstitution(logic.summarize(logic.selectPolls(scopedPolls(),filters())).find(x=>x.name===state.institution));$('institution').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
  $('institution-select').addEventListener('change',()=>{state.institution=$('institution-select').value;renderInstitution(logic.summarize(logic.selectPolls(scopedPolls(),filters())).find(x=>x.name===state.institution));});
  $('compare-a').addEventListener('change',renderComparison);$('compare-b').addEventListener('change',renderComparison);
  $('election-year').addEventListener('change',updateElectionRaces);$('election-race').addEventListener('change',updateElectionPolls);$('election-poll').addEventListener('change',renderElection);
  $('download-csv').addEventListener('click',downloadCsv);
  function renderRecallCalculator() {
    const names=['recall-poll-yes','recall-poll-no','recall-vote-yes','recall-vote-no','recall-electors'];
    if(names.some(id=>$(id).value.trim()==='')) { $('recall-output').textContent='請填寫同一罷免案的全部五項數字。'; return; }
    const values=names.map(id=>Number($(id).value));
    const r=logic.evaluateRecall({pollYes:values[0],pollNo:values[1],voteYes:values[2],voteNo:values[3],electors:values[4]});
    $('recall-output').textContent=r?`民調同意票率（已表態比例化）${f2(r.pollShare)}% ｜實際同意有效票率 ${f2(r.actualShare)}% ｜絕對誤差 ${f2(r.absoluteError)} 個百分點 ｜同意票門檻 ${r.threshold.toLocaleString('zh-TW')} 票 ｜實際結果：${r.passed?'罷免通過':'罷免未通過'}。`:'輸入無效：比例需介於 0–100%，票數須為非負整數，且有效票數不能超過選舉人總數。';
  }
  for(const id of ['recall-poll-yes','recall-poll-no','recall-vote-yes','recall-vote-no','recall-electors'])$(id).addEventListener('input',renderRecallCalculator);
  if($('verified-archive')) {
    $('verified-archive').innerHTML='<table class="data-table"><thead><tr><th>選區／罷免對象</th><th>全體贊成</th><th>全體反對</th><th>一定投票者贊成</th><th>一定投票者反對</th><th>樣本數</th><th>誤差 pp</th><th>原文</th></tr></thead><tbody>'+verifiedArchive.map(p=>'<tr><td>'+esc(p.race)+'<br><strong>'+esc(p.target)+'</strong></td><td>'+f2(p.yes)+'%</td><td>'+f2(p.no)+'%</td><td>'+f2(p.likelyYes)+'%</td><td>'+f2(p.likelyNo)+'%</td><td>'+p.sample+'</td><td>'+f2(p.mae)+'</td><td><a class="source-link" target="_blank" rel="noopener noreferrer" href="'+esc(p.source_url)+'">原始報導 ↗</a></td></tr>').join('')+'</tbody></table><p class="table-caption">鏡新聞 2025 年 7 月新北、桃園、臺中三波調查；全體支持率的比例化誤差僅供輔助，不是原報導主要預測口徑。樣本數缺值表示尚未核實；「一定會投票」子群組才是本研究鏡新聞罷免方向命中率的主要口徑，原始全體數值與 MAE 僅供輔助。</p>';
  }
  renderResearchRounds();renderRankings();updateElectionRaces();renderParty();
})();
