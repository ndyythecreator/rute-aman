(function(root){
const nodes={A:[0,0],B:[0,100],C:[120,100],D:[250,100],E:[250,0],F:[120,0],G:[120,-100],H:[250,-100],I:[0,-100],J:[370,100],K:[370,0],L:[370,-100]};
const edges=[['A','B',1],['B','C',1],['C','D',1],['D','E',1],['A','F',0],['F','E',0],['F','G',0],['A','I',1],['I','G',1],['G','H',1],['H','E',1],['D','J',1],['J','K',1],['K','L',1],['L','H',1],['E','K',0],['C','F',1]];
const destinations={halte:{node:'D',name:'Halte Gedung Pertamina'},kosan:{node:'L',name:'Area kosan sekitar kampus'},spbu:{node:'K',name:'SPBU bp Teuku Nyak Arief'}};
const havens=[{node:'B',name:'Pos Satpam Universitas Pertamina',hours:'Belum diverifikasi'},{node:'K',name:'SPBU bp Teuku Nyak Arief',hours:'Belum diverifikasi'},{node:'I',name:'Warung Sinabung',hours:'Belum diverifikasi'}];
const blind=[120,0]; const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function nearest(p){return Object.keys(nodes).sort((a,b)=>dist(p,nodes[a])-dist(p,nodes[b]))[0]}
function route(start,end,brightOnly=false){const q=new Set(Object.keys(nodes)),cost={},prev={};for(const n of q)cost[n]=Infinity;cost[start]=0;while(q.size){const u=[...q].sort((a,b)=>cost[a]-cost[b])[0];q.delete(u);if(!Number.isFinite(cost[u])||u===end)break;for(const [a,b,lit] of edges){if(brightOnly&&!lit)continue;const v=a===u?b:b===u?a:null;if(!v||!q.has(v))continue;const alt=cost[u]+dist(nodes[u],nodes[v])*(lit?1:5);if(alt<cost[v]){cost[v]=alt;prev[v]=u}}}if(!Number.isFinite(cost[end]))return null;const path=[end];while(path[0]!==start)path.unshift(prev[path[0]]);let meters=0,dim=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],d=dist(nodes[a],nodes[b]);meters+=d;if(!edges.find(e=>(e[0]===a&&e[1]===b)||(e[1]===a&&e[0]===b))[2])dim+=d}return {path,meters,dim}}
const api={nodes,edges,destinations,havens,blind,dist,nearest,route};if(typeof module!=='undefined')module.exports=api;else root.G=api;
})(globalThis);
