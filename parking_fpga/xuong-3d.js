'use strict';
const el=id=>document.getElementById(id);
const canvas=el('view'),ctx=canvas.getContext('2d');
const steps=[
 ['1 · Tấm đế và chân kê','Lắp bốn chân kê dưới đế. Đánh dấu sáu ô đỗ ở nửa trái, một làn xe chung và vùng điện tử ở nửa phải. Xoay sang Mặt đáy để xem chân kê.'],
 ['2 · FPGA và breadboard','Gắn FPGA trên trụ, cố định breadboard cạnh board và để trống rãnh giữa. Gắn nguồn servo ngoài cạnh breadboard.'],
 ['3 · Đường nguồn chung','Nối GND nguồn servo và GND FPGA về thanh GND. Đưa 3V3 đã xác nhận tới thanh dương. Đường dương 5 V của servo đi riêng.'],
 ['4 · Tám cảm biến','Gắn S1–S6 ở sáu ô. Đặt IN và OUT ở hai phía tay barie. Nối VCC, GND và DO từng module theo nhãn, kiểm tra DO đổi mức khi che.'],
 ['5 · Servo và barie','Cố định thân servo tại mép làn. Nối mass chung, nguồn riêng và dây SIG. Thử góc khi chưa gắn tay, sau đó gắn thanh chắn nhẹ.'],
 ['6 · OLED và thử toàn mạch','Cắm OLED bên breadboard, nối bốn dây theo nhãn module. Bấm từng ô hoặc cảm biến cổng để thử số chỗ trống và thời gian giữ barie.']
];
const colors={signal:'#147b68',vcc:'#cf562f',ground:'#465365',servo:'#b76c0b',i2c:'#6154be'};
const names={signal:'DO',vcc:'Nguồn',ground:'GND',servo:'PWM',i2c:'I²C'};
const spots=[[-95,-46],[-64,-46],[-33,-46],[-95,46],[-64,46],[-33,46]];
const sensors=[...spots.map(([x,y])=>[x,y+(y<0?-16:16)]),[-118,-10],[-80,10]];
const sensorNames=['S1','S2','S3','S4','S5','S6','IN','OUT'];
const pins=['slot_sensor[0]','slot_sensor[1]','slot_sensor[2]','slot_sensor[3]','slot_sensor[4]','slot_sensor[5]','entry_sensor','exit_sensor','servo_pwm','oled_scl','oled_sda'];
const header=i=>[17+i*5,-13,9];
const rail=(i,pos)=>[22+i*3.8,pos?56:60,6.3];
const wires=[];
function net(stage,kind,label,a,b,description){
 wires.push({stage,kind,label,a,b,description});
}
net(2,'vcc','FPGA 3V3 → thanh +',[85,-16,8],rail(16,true),'Chân nguồn 3,3 V đã xác nhận → thanh dương của breadboard.');
net(2,'ground','FPGA GND → thanh GND',[89,-16,8],rail(17,false),'Chân GND FPGA → thanh GND breadboard.');
net(2,'ground','Nguồn servo (−) → GND',[109,36,8],rail(18,false),'Cực âm của nguồn servo → mass chung.');
sensors.forEach(([x,y],i)=>{
 const n=sensorNames[i];
 net(3,'signal',n+' DO → '+pins[i],[x+4,y-2,6],header(i),'DO cảm biến '+n+' → input '+pins[i]+'. Với cấu hình hiện tại, mức thấp báo có xe.');
 net(3,'vcc',n+' VCC → 3V3',[x+4,y,6],rail(i,true),'VCC cảm biến '+n+' → thanh 3,3 V nếu module hỗ trợ.');
 net(3,'ground',n+' GND → GND',[x+4,y+2,6],rail(i,false),'GND cảm biến '+n+' → thanh mass chung.');
});
const motor=[-106,-16];
net(4,'servo','Servo SIG → servo_pwm',[-107,-23,7],header(8),'Dây tín hiệu servo → servo_pwm. Chu kỳ 20 ms, xung dự kiến 1 ms khi đóng và 2 ms khi mở.');
net(4,'vcc','Servo V+ → nguồn riêng',[-105,-23,7],[109,31,8],'V+ servo → cực dương nguồn riêng đúng điện áp và đủ dòng theo servo (minh họa 5 V).');
net(4,'ground','Servo GND → GND',[-103,-23,7],rail(10,false),'GND servo → thanh mass chung với FPGA.');
const oledPads=[[46,10,10],[51,10,10],[56,10,10],[61,10,10]];
net(5,'ground','OLED GND → GND',oledPads[0],rail(12,false),'OLED GND → thanh GND.');
net(5,'vcc','OLED VCC → 3V3',oledPads[1],rail(12,true),'OLED VCC → thanh 3,3 V nếu module hỗ trợ.');
net(5,'i2c','OLED SCL → oled_scl',oledPads[2],header(9),'OLED SCL → output oled_scl. Kiểm tra mức kéo lên phù hợp.');
net(5,'i2c','OLED SDA → oled_sda',oledPads[3],header(10),'OLED SDA → chân hai chiều oled_sda. Kiểm tra thứ tự chân theo chữ trên module.');
let stage=5,selection='all',yaw=.18,pitch=.88,zoom=1,items=[],labels=[],focusEnds=[],dirty=true;
let W,H,scale,layer=0; const busy=Array(6).fill(false);
let enter=false,leave=false,gate=false,until=0,angle=0,last=performance.now();
function project([x,y,z]){
 const u=x*Math.cos(yaw)-y*Math.sin(yaw),v=x*Math.sin(yaw)+y*Math.cos(yaw);
 return [W/2+scale*u,H*.53+scale*(v*Math.sin(pitch)-z*Math.cos(pitch)),v*Math.cos(pitch)+z*Math.sin(pitch)];
}
function tint(hex,f){const n=parseInt(hex.slice(1),16);return 'rgb('+[16,8,0].map(k=>Math.min(255,Math.round(((n>>k)&255)*f))).join(',')+')'}
function face(pts,fill,edge=null,bias=0){const xy=pts.map(project);items.push({xy,fill,edge,d:layer+xy.reduce((a,p)=>a+p[2],0)/xy.length+bias})}
function box(x,y,z,w,h,t,c){
 const pts=[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+t],[x+w,y,z+t],[x+w,y+h,z+t],[x,y+h,z+t]];
 const sets=[[0,1,2,3,.71],[0,1,5,4,.84],[1,2,6,5,.73],[2,3,7,6,.83],[3,0,4,7,.93],[4,5,6,7,1]];
 for(const [a,b,d,e,f] of sets)face([pts[a],pts[b],pts[d],pts[e]],tint(c,f));
}
function rod(a,b,color,width=1.6,bias=0){const xy=[project(a),project(b)];items.push({xy,edge:color,width,d:layer+(xy[0][2]+xy[1][2])/2+bias})}
function tag(p,text){labels.push([project(p),text])}
function cable(w,chosen){
 const {a,b}=w;const lift=chosen?14:7;
 let prev=a;for(let i=1;i<=22;i++){const t=i/22,arc=4*t*(1-t);
 const next=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+arc*3,a[2]+(b[2]-a[2])*t+lift*arc];
 rod(prev,next,colors[w.kind],chosen?3.3:1.35,chosen?200:1);prev=next}
 if(chosen)focusEnds=[a,b].map(project);
}
function build(){
 items=[];labels=[];focusEnds=[];layer=0;
 // The broad base is rendered first from above and last from below.
 box(-128,-72,-4,256,144,4,'#ceb687');
 for(const item of items)item.d=pitch>=0?-1000+item.d*.01:1000+item.d*.01;
 layer=pitch>=0?-2000:2000;
 for(const x of [-121,114])for(const y of [-66,59])box(x,y,-10,7,7,6,'#58594d');
 layer=0;
 if(pitch<0){tag([0,0,-5],'Mặt đáy • 4 chân kê');return}
 layer=-800;box(-126,-14,.1,123,28,.3,'#78817c');
 for(let x=-122;x<-8;x+=14)box(x,-.6,.5,7,1.2,.15,'#f2e9c8');
 layer=0;spots.forEach(([x,y],i)=>{
   for(const dx of [-13,13])box(x+dx,y-17,.2,.8,34,.3,'#f6efcf');
   box(x-13,y+(y<0?-17:17),.2,26,.8,.4,'#f6efcf');
   if(busy[i]&&stage===5){box(x-7,y-12,2,14,24,5,'#ca815e');box(x-5,y-6,7,10,12,3,'#66848a')}
   tag([x,y,6],String(i+1));
 });
 if(stage<1)return;
 for(const x of [16,87])for(const y of [-54,-18])box(x,y,0,3,3,4,'#b39762');
 layer=-500;box(12,-57,4,80,47,2,'#235449');layer=0;box(39,-44,6,23,21,3,'#343d3b');
 for(let i=0;i<11;i++){const [x,y,z]=header(i);box(x-1.3,y-1.3,6,2.6,2.6,2,'#293c37');box(x-.55,y-.55,8,1.1,1.1,2,'#b9ac82')}
 box(10,-45,6,10,10,4,'#a4aaa5');box(22,-40,6,8,15,5,'#242b26');
 tag([51,-48,10],'FPGA');
 layer=-500;box(12,1,0,86,63,6,'#f7f3e1');layer=-300;box(17,29,6,76,2,.3,'#b6b9aa');
 for(let row=0;row<19;row++)for(const y of [9,12,15,18,21,38,41,44,47,50,56,60]){
 const x=22+row*3.8;face([[x-.65,y-.65,6.2],[x+.65,y-.65,6.2],[x+.65,y+.65,6.2],[x-.65,y+.65,6.2]],'#676e63',null,1)}
 for(const [y,c] of [[54,'#c25e41'],[62,'#536c80']])rod([17,y,6.2],[91,y,6.2],c,1.4);
 layer=0;box(103,21,0,19,23,7,'#414e4a');box(106,28,7,7,12,2,'#388165');tag([113,47,6],'5 V');
 if(stage>=3)sensors.forEach(([x,y],i)=>{
 box(x-6,y-3.8,1,12,7.6,1.6,'#376884');box(x-4.6,y-2.7,2.6,2.2,2.2,4,'#bacbd2');box(x-4.6,y+.6,2.6,2.2,2.2,4,'#273b45');box(x-.8,y-2,2.6,3.4,4,2,'#7599ad');tag([x,y+(i<3?-7:7),4],sensorNames[i])});
 if(stage>=4){const [x,y]=motor;box(x-5,y-6,0,10,12,12,'#3672a1');box(x-3,y-3,12,6,6,2,'#dddac4');
 const end=[x,y+31*Math.cos(angle),14+31*Math.sin(angle)];
 for(let i=0;i<8;i++){const pos=t=>[x,y+(end[1]-y)*t,14+(end[2]-14)*t];rod(pos(i/8),pos((i+1)/8),i%2?'#fff8db':'#d16a4f',5,5)}}
 if(stage>=5){layer=30;box(40,6,7,28,19,2,'#335979');layer=60;box(42,12,9,24,11,1.7,'#123833');tag([54,18,12],'FREE: '+busy.filter(v=>!v).length)}
 layer=80;wires.forEach((w,i)=>{if(w.stage<=stage && (selection==='all'||selection===String(i)))cable(w,selection===String(i))});
}
function draw(){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);W=rect.width;H=rect.height;
 if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#e8ede4';ctx.fillRect(0,0,W,H);
 scale=Math.min(W/308,H/212)*zoom;build();items.sort((a,b)=>a.d-b.d);
 for(const item of items){ctx.beginPath();item.xy.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(item.fill){ctx.closePath();ctx.fillStyle=item.fill;ctx.fill()}if(item.edge){ctx.strokeStyle=item.edge;ctx.lineWidth=item.width||1;ctx.lineCap='round';ctx.stroke()}}
 ctx.font='600 '+Math.max(9,Math.min(12,scale*4.7))+'px Consolas,monospace';ctx.textAlign='center';
 for(const [[x,y],text] of labels){const w=ctx.measureText(text).width;ctx.fillStyle='#fffcefdd';ctx.fillRect(x-w/2-2,y-10,w+4,13);ctx.fillStyle='#21463c';ctx.fillText(text,x,y)}
 focusEnds.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#294944';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#15342f';ctx.fillText(i?'B':'A',x,y+4)});
}
function updateStep(n){
 stage=n; selection='all';el('step').value=n;el('stepText').textContent=steps[n][1];el('nets').replaceChildren(new Option('Toàn bộ dây của bước này','all'));
 wires.forEach((w,i)=>{if(w.stage<=stage)el('nets').add(new Option(w.label,String(i)))});
 el('nets').disabled=n<2;el('route').textContent=n<2?'Bước cơ khí, chưa đi dây.':'Chọn tên một dây để xem riêng đường đi A → B.';
 el('prev').disabled=n===0;el('next').disabled=n===5;el('testing').hidden=n!==5;dirty=true;
}
steps.forEach(([name],i)=>el('step').add(new Option(name,String(i))));
el('step').onchange=e=>updateStep(Number(e.target.value));el('prev').onclick=()=>updateStep(stage-1);el('next').onclick=()=>updateStep(stage+1);
el('legend').innerHTML=Object.entries(colors).map(([k,c])=>'<i style="background:'+c+'"></i>'+names[k]).join('　');
el('nets').onchange=e=>{selection=e.target.value;el('route').textContent=selection==='all'?'Tất cả đường dây đang hiển thị.':'A → B · '+wires[Number(selection)].description;if(selection!=='all'&&pitch<0)pitch=.9;dirty=true};
function camera(y,p){yaw=y;pitch=p;zoom=1;dirty=true}
el('iso').onclick=()=>camera(.18,.88);el('top').onclick=()=>camera(0,1.56);el('under').onclick=()=>camera(.18,-1.05);
el('left').onclick=()=>{yaw-=.3;dirty=true};el('right').onclick=()=>{yaw+=.3;dirty=true};
function magnify(f){zoom=Math.max(.65,Math.min(2.3,zoom*f));dirty=true}
el('out').onclick=()=>magnify(.85);el('zoom').onclick=()=>magnify(1.18);
let drag;canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.009;pitch=Math.max(-1.53,Math.min(1.56,pitch+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY];dirty=true};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;canvas.onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?1.1:.91)};
busy.forEach((_,i)=>{const b=document.createElement('button');b.textContent='Ô '+(i+1);b.setAttribute('aria-pressed','false');el('pads').append(b);b.onclick=()=>{busy[i]=!busy[i];b.classList.toggle('on',busy[i]);b.setAttribute('aria-pressed',busy[i]);dirty=true}});
function gateButton(id,set){const b=el(id);b.setAttribute('aria-pressed','false');b.onclick=()=>{const v=b.classList.toggle('on');set(v);b.setAttribute('aria-pressed',v);dirty=true}}
gateButton('enter',v=>enter=v);gateButton('exit',v=>leave=v);
function frame(now){
 const free=busy.filter(v=>!v).length,request=leave||(enter&&free>0);
 if(request)until=now+3000;gate=request||now<until;
 const target=gate?1.35:0;const dt=Math.min(now-last,100);last=now;
 if(angle!==target){angle+=Math.sign(target-angle)*Math.min(Math.abs(target-angle),dt*.003);dirty=true}
 const state='FREE: '+free+' · '+(gate?(request?'Barie mở':'Đóng sau '+Math.ceil((until-now)/1000)+' s'):(enter&&!free?'Bãi đầy · chặn lối vào':'Barie đóng'));
 if(el('readout').textContent!==state)el('readout').textContent=state;
 if(dirty){draw();dirty=false}
 requestAnimationFrame(frame);
}
new ResizeObserver(()=>{dirty=true}).observe(canvas);updateStep(5);requestAnimationFrame(frame);
