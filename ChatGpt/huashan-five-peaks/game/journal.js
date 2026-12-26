// Reference notebook. The CSV and the in-game player use the same observations,
// plan stations and directions, including the three out-and-back sections.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.HuaJournal=make();
})(globalThis,()=>{
 'use strict';
 const clock=t=>[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
 const url=r=>'https://www.bilibili.com/video/BV1V11vBBEqb?t='+r.time;
 const surface=r=>r.lane&&r.floor==='stone'?'双行石梯 · 分隔链':r.lane?(r.lane===1?'块石坡 · 右侧窄阶':'块石坡 · 左侧窄阶'):
  ({court:'石板铺地',cobble:'不规则块石坡',wood:r.stairs?'木梯':'横铺木栈道',
   span:'石板桥面',cut:r.stairs?'岩槽凿阶':'岩槽平台',stone:r.stairs?'石阶':'石板路'})[r.floor];
 function csv(road){
  const head=['原片时间','视频里程(km)','视频海拔(m)','显示坡度(%)','画面观察','游戏起点','游戏终点',
   '沿途累计平距(m)','游戏海拔(m)','局部坡度(%)','路面全宽(m)','游戏铺装','路段标识','正向桩距(m)','行进方向','沿坡累计距离(m)','原片链接'];
  const lines=road.log.map(r=>[clock(r.time),r.km.toFixed(2),r.alt,r.slope,r.note,
   road.nodes[r.from].name,road.nodes[r.to].name,r.distance.toFixed(1),r.level.toFixed(1),
   r.grade.toFixed(1),r.width.toFixed(2),surface(r),r.edge.id,r.s.toFixed(1),r.sign===1?'正向':'反向',r.distance3.toFixed(1),url(r)]);
  return '\ufeff'+[head,...lines].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
 }
 function mount(road,preview){
  const $=s=>document.querySelector(s),{log,nodes}=road,total=log.length;
  const panel=$('#journal'),plot=$('#profilePlot'),input=$('#findLog'),list=$('#readings');
  const {min,max,round,abs}=Math;
  let selected=0,previous,visible=[],padding=0;
  const name=id=>nodes[id].name;
  const title=r=>name(r.from)+' → '+name(r.to);
  const buttons=log.map(r=>{
   const b=document.createElement('button'),time=document.createElement('time'),area=document.createElement('span');
   time.textContent=clock(r.time);
   b.dataset.index=r.index;area.textContent=title(r);b.append(time,area);
   b.title=r.note;
   b.onclick=()=>select(r.index);
   list.append(b);return b;
  });
  const searchable=log.map(r=>[clock(r.time),title(r),r.note,surface(r),r.km.toFixed(2)].join(' '));
  function filter(){
   const search=input.value.trim().replaceAll('：',':').split(/\s+/);
   visible=[];
   buttons.forEach((b,i)=>{
    b.hidden=!search.every(s=>searchable[i].includes(s));
    if(!b.hidden)visible.push(i);
   });
   $('#matchCount').textContent=visible.length+' 条';
   list.classList.toggle('empty',!visible.length);
   $('#testWalk').disabled=!visible.length;
   $('#observation').style.visibility=visible.length?'':'hidden';
   if(!visible.includes(selected)&&visible.length)select(visible[0]);
   else select(selected);
  }
  function draw(){
   if(!panel.open)return;
   const W=plot.clientWidth,H=plot.clientHeight,dpr=Math.min(2,devicePixelRatio);
   if(!W||!H)return;
   plot.width=round(W*dpr);plot.height=round(H*dpr);
   const ctx=plot.getContext('2d');ctx.scale(dpr,dpr);
   const L=padding=37,R=W-13,B=H-23;
   const x=i=>L+(R-L)*i/(total-1),y=height=>B-(B-11)*(height-300)/1980;
   ctx.font='11px "Microsoft YaHei",sans-serif';
   ctx.textAlign='right';ctx.textBaseline='middle';
   for(const h of H<111?[400,1200,2100]:[400,1000,1600,2100]){
    const q=y(h);ctx.fillStyle='#adc1b8';ctx.fillText(h,L-8,q);
    ctx.beginPath();ctx.moveTo(L,q);ctx.lineTo(R,q);ctx.strokeStyle='#b6e8d524';ctx.lineWidth=1;ctx.stroke();
   }
   const ticks=W<500?[0,80,160,263]:[0,40,80,120,160,200,230,263];
   for(const i of ticks){
    ctx.textAlign=i===0?'left':i===263?'right':'center';
    ctx.fillText(clock(log[i].time).slice(0,5),x(i),H-8);
   }
   function line(key){
    ctx.beginPath();
    log.forEach((r,i)=>i?ctx.lineTo(x(i),y(r[key])):ctx.moveTo(x(i),y(r[key])));
   }
   const fill=ctx.createLinearGradient(0,0,0,B);fill.addColorStop(0,'#78d5bd41');fill.addColorStop(1,'#78d5bd03');
   line('level');ctx.lineTo(R,B);ctx.lineTo(L,B);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
   line('level');ctx.lineWidth=2.3;ctx.strokeStyle='#88dccc';ctx.stroke();
   line('alt');ctx.lineWidth=1.55;ctx.setLineDash([4,3]);ctx.strokeStyle='#ffd58a';ctx.stroke();
   ctx.setLineDash([]);const m=x(selected);
   ctx.beginPath();ctx.moveTo(m,5);ctx.lineTo(m,B+1);ctx.strokeStyle='#fff4cb8a';ctx.lineWidth=1;ctx.stroke();
   for(const [h,c,radius] of [[log[selected].level,'#88dccc',5.5],[log[selected].alt,'#ffd58a',3.1]]){
    ctx.beginPath();ctx.arc(m,y(h),radius,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle='#132d30';ctx.stroke();
   }
  }
  function select(i){
   selected=max(0,min(total-1,i));
   const r=log[selected],b=buttons[selected],n=visible.indexOf(selected);
   if(previous&&previous!==b)previous.removeAttribute('aria-current');
   b.setAttribute('aria-current','true');previous=b;
   $('#recordNumber').textContent=(selected+1)+' / '+total;
   $('#recordTime').textContent=clock(r.time);
   $('#recordPlace').textContent=title(r);
   $('#recordKm').textContent=r.km.toFixed(2)+' km';
   $('#recordHeight').textContent=r.alt+' m';
   $('#recordSlope').textContent=r.slope+'%';
   $('#fieldNote').textContent=r.note;
   const g=round(r.grade);
   $('#modelNote').textContent='游戏内　'+surface(r)+' · 沿坡 '+(r.distance3/1000).toFixed(2)+' km · 海拔 '+round(r.level)+' m · 局部坡度 '+(g>0?'+':'')+g+'%';
   $('#sourceFrame').href=url(r);
   $('#prevRecord').disabled=n<=0;
   $('#nextRecord').disabled=n<0||n>=visible.length-1;
   if(!b.hidden&&panel.open){
    const y=b.offsetTop-list.scrollTop;
    if(y<1||y+b.offsetHeight>list.clientHeight-1)
     list.scrollTop=b.offsetTop-(list.clientHeight-b.offsetHeight)*.5;
   }
   draw();
  }
  function seek(d){
   const n=visible.indexOf(selected);
   if(n>=0&&visible[n+d]!=null)select(visible[n+d]);
  }
  $('#prevRecord').onclick=()=>seek(-1);
  $('#nextRecord').onclick=()=>seek(1);
  $('#testWalk').onclick=()=>preview(selected);
  $('#exportLog').onclick=()=>{
   const a=document.createElement('a');
   a.download='华山行·30秒实景对照.csv';
   a.href=URL.createObjectURL(new Blob([csv(road)],{type:'text/csv;charset=utf-8'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  input.oninput=filter;
  panel.addEventListener('keydown',e=>{
   if(e.target===input||e.altKey||e.metaKey||e.ctrlKey)return;
   if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();seek(e.key==='ArrowLeft'?-1:1);
   }
  });
  function plotAt(e){
   const x=e.clientX-plot.getBoundingClientRect().left;
   if(input.value){input.value='';filter()}
   select(round((x-padding)*(total-1)/(plot.clientWidth-padding-13)));
  }
  plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);plotAt(e)};
  plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))plotAt(e)};
  new ResizeObserver(draw).observe(plot);
  // Use the closest point on this particular branch. Only use spatial
  // proximity for the optional spurs that the reference does not visit.
  function closest(h){
   const p=h.pos;
   let best=Infinity,match=0;
   for(const r of log){
    const a=r.edge.at(r.s);
    const diff=Math.hypot(a.x-p.x,a.z-p.z,a.y-p.y)+
     (r.edge===p.edge?0:63)+(r.from===h.checkpoint||r.to===h.goal?0:4);
    if(diff<best){best=diff;match=r.index}
   }
   return match;
  }
  return {show(h,index){
   input.value='';selected=index??closest(h);filter();
   requestAnimationFrame(()=>{if(panel.open)select(selected)});
  }};
 }
 return {clock,csv,mount,surface};
});
