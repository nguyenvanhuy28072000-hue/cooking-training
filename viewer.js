
const base = window.db.collection('manuals').doc('cookingTraining');
const refs = Object.fromEntries(['folders','dishes','folderDishLinks'].map(k=>[k,base.collection(k)]));
let data = {folders:[],dishes:[],folderDishLinks:[]};
let folderId = null;
let lang='ja';try{lang=localStorage.getItem('cookingLanguage')||'ja'}catch(e){}if(!['ja',...Object.keys(languageNames)].includes(lang))lang='ja';
const tr=(d,s)=>translated(d,s,lang);
const ui=(ja,vi,en,zh)=>({ja,vi,en,'zh-CN':zh}[lang]||ja);
const sorted = a => [...a].sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.id.localeCompare(b.id));
const stamp = () => firebase.firestore.FieldValue.serverTimestamp();
const rows = snap => snap.docs.map(d=>({...d.data(),id:d.id}));
const children = () => sorted(data.folders.filter(f=>f.parentId===folderId));
const links = () => sorted(data.folderDishLinks.filter(l=>l.folderId===folderId));
const findDish = id => data.dishes.find(d=>d.id===id);
const findFolder = id => data.folders.find(f=>f.id===id);
function button(label,fn,cls='small-button'){const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b;}
function pathName(){let f=findFolder(folderId), names=[], seen=new Set();while(f&&!seen.has(f.id)){seen.add(f.id);names.unshift(tr(f,f.name));f=findFolder(f.parentId);}return [ui('料理カテゴリー','Danh mục','Categories','菜品分类'),...names].join(' / ');}
function navigate(id){folderId=id;renderHome();}
function navigation(container){container.replaceChildren();if(folderId!==null&&!findFolder(folderId))folderId=null;if(folderId!==null){const h=document.createElement('h3');h.textContent=pathName();container.append(h);}if(folderId!==null)container.append(button(ui('← 上のフォルダ','← Thư mục trên','← Parent folder','← 上级文件夹'),()=>navigate(findFolder(folderId)?.parentId??null)));}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

let currentViewerDishId=null;
function renderHome(){renderHomeSearch();const c=document.getElementById('categoryList');navigation(c);for(const f of children())c.append(button('📁 '+tr(f,f.name),()=>navigate(f.id),'dish-button'));for(const l of links()){const d=findDish(l.dishId);if(d)c.append(button(tr(d,d.name),()=>openDish(d.id),'dish-button'));}}
function openDish(dishId){currentViewerDishId=dishId;const selected=findDish(dishId);if(!selected){goHome();return;}
  const d = selected.details || {
    materials: [],
    steps: [],
    checks: [],
    media: []
  };

  document.getElementById("homePage").style.display = "none";
  document.getElementById("detailPage").style.display = "block";
  document.getElementById("dishName").textContent = tr(selected,selected.name);
  const cover=document.getElementById('dishCover'),open=document.getElementById('coverOpen');
  const valid=typeof d.coverPhoto==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.coverPhoto);
  open.hidden=!valid;
  if(valid){cover.src=d.coverPhoto;cover.alt=tr(selected,selected.name);open.setAttribute('aria-label',cover.alt);}else cover.removeAttribute('src');

  document.getElementById("materials").innerHTML =
    (d.materials || []).map(item => `
      <div class="item">
        <strong>${escapeHTML(tr(selected,item.name))}</strong>
        ：${escapeHTML(tr(selected,item.amount))}
      </div>
    `).join("") || `<p class="empty">${ui('材料は未登録です。','Chưa có nguyên liệu.','No ingredients.','暂无食材。')}</p>`;

  
document.getElementById("steps").innerHTML =
  (d.steps || []).map((item, index) => `
    <div class="item">

      <div class="step-number">
        STEP ${index + 1}
      </div>

      <strong>${escapeHTML(tr(selected,item.title))}</strong>

      <p>${escapeHTML(tr(selected,item.description))}</p>

      ${item.photo ? `
        <img
          src="${item.photo}"
          class="media"
          alt="${escapeHTML(tr(selected,item.title))}"
        >
      ` : ""}

    </div>
  `).join("") ||
  `<p class="empty">${ui('工程は未登録です。','Chưa có bước chế biến.','No steps.','暂无步骤。')}</p>`;


document.getElementById('mediaList').replaceChildren();for(const item of d.media||[]){if(item.type==='image'&&/^data:image\//.test(item.data)){const img=document.createElement('img');img.src=item.data;img.className='media';document.getElementById('mediaList').append(img);}}
  document.getElementById("checks").innerHTML =
    (d.checks || []).map(item => `
      <div class="item">
        <label>
          <input type="checkbox">
          ${escapeHTML(tr(selected,item.name))}
        </label>
      </div>
    `).join("") || `<p class="empty">${ui('チェック項目は未登録です。','Chưa có mục kiểm tra.','No checklist.','暂无检查项。')}</p>`;
}

function goHome() {
  currentViewerDishId=null;
  document.getElementById("detailPage").style.display = "none";
  document.getElementById("homePage").style.display = "block";
}



const homeDishSearch = document.getElementById('homeDishSearch');
const homeSearchResults = document.getElementById('homeSearchResults');
function renderHomeSearch(){
  const root = folderId === null ;
  document.getElementById('homeSearch').hidden = !root;
  homeSearchResults.replaceChildren();
  if(!root)return;
  const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ja');
  const q = normalize(homeDishSearch.value).trim();
  if(!q)return;
  const matches = sorted(data.dishes).filter(d=>data.folderDishLinks.some(l=>l.dishId===d.id && findFolder(l.folderId))).filter(d=>(normalize(d.name).includes(q)||Object.keys(languageNames).some(l=>normalize(translated(d,d.name,l)).includes(q))));
  const status = document.createElement('p');
  status.textContent = matches.length ? matches.length+' '+ui('件の料理','món','dishes','道菜') : ui('該当する料理がありません。','Không tìm thấy món.','No matching dishes.','未找到菜品。');
  homeSearchResults.append(status);
  for(const d of matches)homeSearchResults.append(button(tr(d,d.name),()=>openDish(d.id),'dish-button'));
}
homeDishSearch.addEventListener('input',renderHomeSearch);
document.getElementById('clearHomeSearch').addEventListener('click',()=>{homeDishSearch.value='';renderHomeSearch();homeDishSearch.focus();});

const loaded=new Set();for(const k of Object.keys(refs))refs[k].onSnapshot(s=>{data[k]=rows(s);loaded.add(k);if(loaded.size===3){renderHome();if(currentViewerDishId&&document.getElementById('detailPage').style.display==='block')openDish(currentViewerDishId);}},e=>{console.error(e);document.getElementById('categoryList').textContent='読み込みに失敗しました。';});
const langSelect=document.getElementById('viewerLanguage');langSelect.value=lang;
function localizeUI(){
 document.documentElement.lang=lang;
 const labels=[['header p',ui('スタッフ用 調理マニュアル','Hướng dẫn nấu ăn','Staff cooking manual','员工烹饪手册')],['#homePage h2',ui('料理カテゴリー','Danh mục món ăn','Categories','菜品分类')],['#homeSearch label',ui('料理検索','Tìm món ăn','Search dishes','搜索菜品')],['#clearHomeSearch',ui('クリア','Xóa','Clear','清除')],['.back-button',ui('← 料理一覧に戻る','← Danh sách món','← Back to dishes','← 返回菜品列表')]];
 for(const [q,t] of labels)document.querySelector(q).textContent=t;
 const titles=[ui('① 材料・分量','① Nguyên liệu và lượng','① Ingredients','① 食材与用量'),ui('② 調理工程','② Các bước chế biến','② Cooking steps','② 烹饪步骤'),ui('③ 動画・写真','③ Hình ảnh','③ Photos','③ 图片'),ui('④ 完了チェック','④ Kiểm tra','④ Checklist','④ 完成检查')];
 document.querySelectorAll('.section h3').forEach((h,i)=>h.textContent=titles[i]);
 homeDishSearch.placeholder=ui('料理名を入力して検索...','Nhập tên món ăn','Enter dish name','输入菜名');
 document.getElementById('translationNotice').textContent=lang==='ja'?'':ui('','Mục chưa dịch hiển thị tiếng Nhật.','Untranslated items appear in Japanese.','未翻译内容显示日语。');
}
langSelect.onchange=()=>{lang=langSelect.value;try{localStorage.setItem('cookingLanguage',lang)}catch(e){}localizeUI();renderHome();if(currentViewerDishId)openDish(currentViewerDishId);};localizeUI();

const coverDialog=document.getElementById('coverDialog');
document.getElementById('coverOpen').onclick=()=>{
 const img=document.getElementById('dishCover'),large=document.getElementById('coverLarge');
 large.src=img.src;large.alt=img.alt;
 if(typeof coverDialog.showModal==='function')coverDialog.showModal();
};
document.getElementById('coverClose').onclick=()=>coverDialog.close();
coverDialog.onclick=e=>{if(e.target===coverDialog)coverDialog.close();};
