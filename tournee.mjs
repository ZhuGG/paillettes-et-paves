// L'ordre fait alterner précision, réflexes et adresse, avec le micro en rappel.
export const order=[3,2,4,1,5,0];
export const levels=[
  [2400,6000,12500], [2,4,5], [500,1800,3900],
  [300,900,1800], [900,1800,3000], [3000,8000,16000]
];
export function stars(game,score){
  return levels[game].filter(n=>score>=n).length;
}
export function tour(duo){
  const rounds=[], totals=[0,0];
  return {
    rounds, totals,
    get next(){return order[rounds.length];},
    get finished(){return rounds.length===order.length;},
    record(index,[a,b]){
      if(this.finished || index!==this.next)throw Error('Acte hors programme');
      const points=duo?[Number(a>b),Number(a<b)]:[stars(index,a),0];
      rounds.push({index,scores:[a,b],points});
      points.forEach((v,i)=>totals[i]+=v);
    }
  };
}
