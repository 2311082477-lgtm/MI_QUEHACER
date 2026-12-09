function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
function localDate(house={},now=Date.now()){return new Date(now+(house.dayOffsetMinutes??-360)*60000).toISOString().slice(0,10);}
function shiftDay(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function ageFromBirth(birth,today){if(!validDate(birth)||birth>today)return null;const [y,m,d]=birth.split('-').map(Number),[ty,tm,td]=today.split('-').map(Number);const age=ty-y-(tm<m||tm===m&&td<d?1:0);return age>=0&&age<=120?age:null;}
function ageMode(birth,today,override='auto'){const age=ageFromBirth(birth,today);if(['peque','nino'].includes(override))return override;if(override==='normal')return age!==null&&age<18?'adolescente':'adulto';return age===null?'adulto':age<=5?'peque':age<=12?'nino':age<=17?'adolescente':'adulto';}
function isLate(task,house,now=Date.now()){return !task.completada&&Number.isInteger(task.limiteMinutos)&&validDate(task.fecha)&&new Date(task.fecha+'T00:00:00Z').getTime()+task.limiteMinutos*60000-(house.dayOffsetMinutes??-360)*60000<now;}
function avatarValid(a){return a&&typeof a==='object'&&Object.keys(a).length===6&&Object.entries({piel:5,estilo:5,pelo:7,ropa:7,fondo:7,extra:3}).every(([k,max])=>Number.isInteger(a[k])&&a[k]>=0&&a[k]<=max);}
const RESCUE_BONUS=5,RESCUE_DAILY_LIMIT=2;
module.exports={validDate,localDate,shiftDay,ageFromBirth,ageMode,isLate,avatarValid,RESCUE_BONUS,RESCUE_DAILY_LIMIT};
