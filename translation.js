
const languageNames={vi:'Tiếng Việt',en:'English','zh-CN':'简体中文'};
function translationFields(d,folder=false){
 const a=[['名称',String(d.name||'')]];
 if(!folder){const x=d.details||{};for(const m of x.materials||[])a.push(['材料',String(m.name||'')],['分量',String(m.amount||'')]);for(const s of x.steps||[])a.push(['工程',String(s.title||'')],['説明',String(s.description||'')]);for(const c of x.checks||[])a.push(['チェック',String(c.name||'')]);}
 return a;
}
function translated(d,source,lang){if(lang==='ja'||!source)return source;const entry=(d.translations?.[lang]||[]).find(x=>x.source===source);return entry?.text||source;}
