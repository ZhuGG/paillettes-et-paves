// Micro panique — 120 BPM. Each pair of bars answers the preceding phrase.
const words = ['PIF','PAF','BOUM'];
const colors = ['#ff4394','#639dff','#ffda32'];
const paper = '#fff9e9', ink='#161514';
const phrases = [
  '0---1---2---2---', '0---1---2-1-0---', '1---1-2---1-0---',
  '0-0-1---2-2-1---', '2---1-0---2-0-1-', '0-1-2-1-0---2---',
  '2-2-0-1---1-2---', '0-1-0-2-1-2-1-0-', '1--20-1---2-2-0-',
  '2-1-0-1-2--10---', '0-1-2-0-1-2-2---'
];
const notes = phrases.join('').split('').flatMap((ch,index) => ch==='-'?[]:[{ lane:+ch, t:2+index*.25, gold:index%16===12 }]);
const windowSec = .165;
function player() {return {index:0,combo:0,held:[false,false,false],tag:'',effect:0,lane:1};}
export function create({duo, sprites, sound=()=>{}}) {
  const people=duo?[player(),player()]:[player()];
  let time=0;
  const game={
    scores:[0,0], remaining:45, done:false,
    step(dt,inputs) {
      if(game.done) return;
      time+=dt;
      people.forEach((p,i)=>{
        p.effect=Math.max(0,p.effect-dt);
        const miss = () => {
          p.combo=0; p.effect=.21; p.tag='AÏE'; sound('bad');
        };
        while(notes[p.index]?.t < time-windowSec) {
          p.index++;
          miss();
        }
        let pressed=-1;
        for(let lane=0;lane<3;lane++){
          if(inputs[i][lane] && !p.held[lane]) pressed=pressed===-1?lane:-2;
          p.held[lane]=inputs[i][lane];
        }
        if(pressed===-1) return;
        const note=notes[p.index];
        if(!note || note.t>time+windowSec) { miss(); return; }
        p.index++;
        if(pressed!==note.lane) { miss(); return; }
        const perfect=Math.abs(note.t-time)<.073;
        p.combo++;
        p.effect=.28; p.lane=pressed; p.tag=note.gold?'×2 !':perfect?'PILE !':'OUI !';
        game.scores[i]+=(perfect?100:60)*(note.gold?2:1)*Math.min(4,1+Math.floor(p.combo/8));
        sound(words[pressed].toLowerCase());
      });
      game.remaining=Math.max(0,45-time);
      if(game.remaining<1e-8) {game.remaining=0;game.done=true;}
    },
    draw(ctx,w,h,i){
      draw(ctx,w,h,people[i],i,sprites,time);
    }
  };
  return game;
}
function draw(c,w,h,p,id,sprites,time){
  const u=Math.min(w/3,h*.48), target=h*.80, groove=(1-time*2%1)**3;
  c.fillStyle='#242022';c.fillRect(0,0,w,h);
  c.textAlign='center'; c.textBaseline='middle';
  for(let lane=0;lane<3;lane++){
    const x=(lane+.5)*w/3;
    c.fillStyle=colors[lane];
    c.globalAlpha=.13+.05*groove;
    c.fillRect(lane*w/3+2,0,w/3-4,h);
    // Spinning footlights and a screen-printed cone per sound.
    c.globalAlpha=.13+groove*.1;
    const swing = Math.cos(time*2+lane)*u*.2;
    c.beginPath();
    c.moveTo(x-u*.13,0);c.lineTo(x+u*.13,0);
    c.lineTo(x+u*.58+swing,h);c.lineTo(x-u*.58+swing,h);c.fill();
    c.globalAlpha=1;
    c.fillStyle=ink;c.fillRect(x-u*.18,0,u*.36,u*.06);
    c.fillStyle=colors[lane];
    for(let k=-1;k<=1;k++){
      c.beginPath();c.arc(x+k*u*.1,u*.04,u*.035,0,Math.PI*2);c.fill();
    }
    c.globalAlpha=.25;
    for(let n=0;n<12;n++){
      const size=(.32+.16*Math.sin(n+time*5))*(1+groove);
      c.fillRect((lane+n/12)*w/3+3,h,w/40,-size*u);
    }
    c.globalAlpha=1;
    c.strokeStyle=paper;c.lineWidth=2;
    c.strokeRect(x-u*.405,target-u*.144,.81*u,.288*u);
  }
  c.fillStyle=paper;c.fillRect(0,target-2,w,4);
  const size=Math.min(u*.92,h*.34);
  c.imageSmoothingEnabled=false;
  for(let side=0;side<2;side++){
    c.save();
    c.translate(side?w-size*.13:size*.13,h*.29+groove*size*.05);
    c.scale(side?-1:1,1);
    c.rotate(.31);
    c.drawImage(sprites,(p.effect && p.combo?3:2)*128,id*128,128,128,-size*.42,-size/2,size,size);
    c.restore();
  }
  const span=time<25?1.62:Math.max(1.12,1.62-(time-25)*.033);
  for(let j=p.index;j<notes.length;j++){
    const n=notes[j], y=target-(n.t-time)*target/span;
    if(y<-.2*u) break;
    c.save();
    c.translate((n.lane+.5)*w/3,y);c.rotate(j%2?.035:-.035);
    if(n.gold){
      c.fillStyle=colors[2];
      c.fillRect(-u*.415,-u*.18,u*.83,u*.38);
    }
    c.fillStyle=ink;c.fillRect(-u*.38,-u*.145,u*.76,u*.315);
    c.fillStyle=colors[n.lane];c.fillRect(-u*.36,-u*.126,u*.72,u*.252);
    c.fillStyle=ink;c.font=u*.18+'px Anton';c.fillText(words[n.lane],0,1);
    if(n.gold){
      c.fillStyle=colors[2]; c.fillRect(u*.215,-u*.25,u*.20,u*.17);
      c.fillStyle=ink;c.font=u*.125+'px Anton';c.fillText('×2',u*.315,-u*.16);
    }
    c.restore();
  }
  c.font=u*.135+'px Anton';
  c.fillStyle=paper;
  c.fillText('COMBO '+p.combo,w/2,h*.94);
  if(p.effect>0){
    c.fillStyle=p.combo?colors[p.lane]:'#ff647c';
    if (p.combo) {
      const t=1-p.effect/.28;
      c.globalAlpha=1-t;
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        c.save();c.translate((p.lane+.5)*w/3+Math.cos(a)*u*(.24+.34*t),target+Math.sin(a)*u*(.12+.32*t));
        c.rotate(a+t*3); c.fillRect(-u*.03,-u*.02,u*.08,u*.045);c.restore();
      }
      c.globalAlpha=1;
    }
    c.fillText(p.tag,(p.lane===0?.18:.82)*w,h*.94);
  }
}
