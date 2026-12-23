// Six orchestrations. Une croche par pas, une grille de huit mesures.
// Les sons sont synthétisés après un geste du joueur.
const arrangements = [
  { bpm:120, transpose:0, bass:'walking', lead:'triangle', swing:0 },
  { bpm:136, transpose:3, bass:'ska', lead:'square', swing:.08 },
  { bpm:112, transpose:-2, bass:'ska', lead:'sawtooth', swing:.12 },
  { bpm:148, transpose:5, bass:'walking', lead:'triangle', swing:.04 },
  { bpm:106, transpose:2, bass:'flight', lead:'sine', swing:0 },
  { bpm:142, transpose:-4, bass:'walking', lead:'square', swing:0 }
];
// Sol mineur, mi bémol, do mineur, ré septième.
const chords = [[43,58,62,65],[43,58,62,65],[39,55,58,62],[38,54,57,60],
                [36,55,58,63],[43,58,62,65],[38,54,57,60],[43,55,58,62]];
const riff = [
  [67,0,70,72,74,0,0,72],[70,0,67,0,65,67,0,0],
  [63,0,67,0,70,0,74,75],[74,0,69,72,66,0,0,0],
  [67,0,72,0,75,0,74,72],[70,0,74,0,67,0,65,0],
  [66,69,72,0,74,0,72,69],[67,0,0,62,65,66,67,0]
];
const hz = note => 440 * 2**((note-69)/12);

export function orchestra(ctx) {
  const master=ctx.createGain(), limit=ctx.createDynamicsCompressor();
  master.gain.value=.78;
  master.connect(limit).connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
  let index=0, next=0, mix, zero, lastHit=-1;

  function envelope(source,t,len,volume,cutoff,attack=.006) {
    const gain=ctx.createGain();
    let output=source;
    if(cutoff){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.frequency.value=cutoff;
      source.connect(filter);output=filter;
    }
    output.connect(gain).connect(mix);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+len);
    source.start(t); source.stop(t+len+.01);
  }
  function tone(t,freq,len,v,wave='triangle',end=freq,cutoff=0) {
    const o=ctx.createOscillator();
    o.type=wave;
    o.frequency.setValueAtTime(freq,t);
    if(end!==freq) o.frequency.exponentialRampToValueAtTime(end,t+len*.65);
    envelope(o,t,len,v,cutoff);
  }
  function brush(t,len,volume,cutoff) {
    const src=ctx.createBufferSource();
    src.buffer=noise;
    envelope(src,t,len,volume,cutoff,.001);
  }
  function beat(t,n) {
    const {bpm,transpose,bass,lead,swing}=arrangements[index];
    const k=n%8, bar=Math.floor(n/8)%8, d=30/bpm, chord=chords[bar];
    if(k%2)t+=d*swing;
    if(k===0 || k===4 || (k===7 && bar%2)) tone(t,136,.24,.17,'sine',40);
    if(k===2 || k===6) {
      brush(t,.14,.065,5500);tone(t,185,.1,.047,'triangle',105);
    }
    brush(t,k===7?.11:.045,k%2?.027:.012,12000);
    if(k%2===0) {
      const offset=bass==='walking'?[0,7,12,7][k/2]:[0,12,7,12][k/2];
      tone(t,hz(chord[0]+transpose+offset),d*(k%4?1.25:2.4),.15,'triangle');
    }
    if(k%2 && (bass!=='flight'||k===3)){
      for(const note of chord.slice(1))tone(t,hz(note+transpose),bass==='flight'?.74:.18,.026,'sawtooth',undefined,1350);
    }
    const note=riff[bar][k];
    if(note && (index!==0 || bar%2)){
      const freq=hz(note+transpose+(bass==='flight'?12:0));
      tone(t,freq,d*(bass==='flight'?3.3:1.55),lead==='square'?.028:.058,lead,undefined,1750);
      if(bar>=4)tone(t+.018,freq/2,d*1.35,.032,'triangle');
    }
    if(bar===7 && k>4) brush(t,.12,.064,4200);
  }
  function stop(){
    if(!mix) return;
    const old=mix;
    old.gain.setTargetAtTime(0,ctx.currentTime,.009);
    setTimeout(()=>old.disconnect(),120);
    mix=null;
  }
  function start(game,elapsed=0){
    stop();
    mix=ctx.createGain();mix.connect(master);lastHit=-1;
    index=game;
    zero=ctx.currentTime+.015-elapsed;
    next=Math.ceil(elapsed*arrangements[index].bpm/30);
  }
  function update(elapsed){
    if(!mix)return;
    const d=30/arrangements[index].bpm;
    // Un ralentissement du navigateur ne doit pas décaler la partition.
    if(Math.abs(ctx.currentTime-zero-elapsed)>.09) start(index,elapsed);
    while(next*d<elapsed+.085){
      beat(Math.max(ctx.currentTime,zero+next*d),next++);
    }
  }
  function fx(kind){
    if(!mix) start(index);
    const t=ctx.currentTime;
    if(kind==='hit' && t-lastHit<.035)return;
    if(kind==='hit')lastHit=t;
    const tones={
      hit:[290,.105,.1,'triangle',120], jump:[295,.17,.08,'triangle',820],
      bad:[156,.18,.072,'sawtooth',66,850], good:[520,.16,.089,'sine',790],
      pif:[392,.23,.17],paf:[466,.23,.17],boum:[587,.25,.17],
      bonus:[660,.25,.09,'triangle',1320]
    };
    if(tones[kind])tone(t,...tones[kind]);
    if(kind==='bonus')tone(t+.075,988,.23,.12);
    if(kind==='final'){
      for(const [i,n] of [55,58,62,67,70,74,79].entries())tone(t+i*.065,hz(n),.68,.125);
      // Applaudissements, plusieurs mains légèrement décalées.
      for(let j=0;j<68;j++){
        const at=t+.18+Math.random()*1.08;
        brush(at,.05+Math.random()*.11,.05,1100+Math.random()*3900);
      }
    }
  }
  return {start,stop,update,fx};
}
