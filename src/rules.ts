export type Question = {kind:'unique'; text:string; accepted:Record<string,string>} | {kind:'closest';text:string;target:number;unit:string} | {kind:'majority';text:string;options:string[]};
export type Answer={player:string;value:string};
export function normalize(value:string){return value.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).trim().replace(/\s+/g,' ')}
export function score(q:Question, answers:Answer[]):Record<string,number>{
 const result:Record<string,number>=Object.create(null); const seen=new Set<string>(); const valid:{player:string;key:string;distance:number}[]=[];
 for(const a of answers){if(seen.has(a.player))continue;seen.add(a.player);result[a.player]=0;const value=normalize(a.value);if(!value)continue;
 if(q.kind==='unique'){const key=Object.entries(q.accepted).find(([alias])=>normalize(alias)===value)?.[1];if(key)valid.push({player:a.player,key,distance:0})}
 else if(q.kind==='majority'){if(q.options.includes(a.value))valid.push({player:a.player,key:a.value,distance:0})}
 else {if(!/^[+-]?\d+(\.\d+)?$/.test(value))continue;const n=Number(value);if(Number.isFinite(n))valid.push({player:a.player,key:value,distance:Math.abs(n-q.target)})}}
 if(!valid.length)return result;
 const counts=new Map<string,number>();for(const a of valid)counts.set(a.key,(counts.get(a.key)??0)+1);
 const max=Math.max(...counts.values()),min=Math.min(...valid.map(a=>a.distance));
 for(const a of valid)result[a.player]=Number(q.kind==='unique'?counts.get(a.key)===1:q.kind==='majority'?counts.get(a.key)===max:a.distance===min);
 return result;
}