
const base = window.db.collection('manuals').doc('cookingTraining');
const refs = Object.fromEntries(['folders','dishes','folderDishLinks'].map(k=>[k,base.collection(k)]));
let data = {folders:[],dishes:[],folderDishLinks:[]};
let folderId = null;
const sorted = a => [...a].sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.id.localeCompare(b.id));
const stamp = () => firebase.firestore.FieldValue.serverTimestamp();
const rows = snap => snap.docs.map(d=>({...d.data(),id:d.id}));
const children = () => sorted(data.folders.filter(f=>f.parentId===folderId));
const links = () => sorted(data.folderDishLinks.filter(l=>l.folderId===folderId));
const findDish = id => data.dishes.find(d=>d.id===id);
const findFolder = id => data.folders.find(f=>f.id===id);
function button(label,fn,cls='small-button'){const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b;}
function pathName(){let f=findFolder(folderId), names=[], seen=new Set();while(f&&!seen.has(f.id)){seen.add(f.id);names.unshift(f.name);f=findFolder(f.parentId);}return ['料理カテゴリー',...names].join(' / ');}
function navigate(id){folderId=id;renderHome();}
function navigation(container){container.replaceChildren();if(folderId!==null&&!findFolder(folderId))folderId=null;const h=document.createElement('h3');h.textContent=pathName();container.append(h);if(folderId!==null)container.append(button('← 上のフォルダ',()=>navigate(findFolder(folderId)?.parentId??null)));}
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
function renderHome(){const c=document.getElementById('categoryList');navigation(c);for(const f of children())c.append(button('📁 '+f.name,()=>navigate(f.id),'dish-button'));for(const l of links()){const d=findDish(l.dishId);if(d)c.append(button(d.name,()=>openDish(d.id),'dish-button'));}}
function openDish(dishId){currentViewerDishId=dishId;const selected=findDish(dishId);if(!selected){goHome();return;}
  const d = selected.details || {
    materials: [],
    steps: [],
    checks: [],
    media: []
  };

  document.getElementById("homePage").style.display = "none";
  document.getElementById("detailPage").style.display = "block";
  document.getElementById("dishName").textContent = selected.name;

  document.getElementById("materials").innerHTML =
    (d.materials || []).map(item => `
      <div class="item">
        <strong>${escapeHTML(item.name)}</strong>
        ：${escapeHTML(item.amount)}
      </div>
    `).join("") || `<p class="empty">材料は未登録です。</p>`;

  
document.getElementById("steps").innerHTML =
  (d.steps || []).map((item, index) => `
    <div class="item">

      <div class="step-number">
        STEP ${index + 1}
      </div>

      <strong>${escapeHTML(item.title)}</strong>

      <p>${escapeHTML(item.description)}</p>

      ${item.photo ? `
        <img
          src="${item.photo}"
          class="media"
          alt="${escapeHTML(item.title)}"
        >
      ` : ""}

    </div>
  `).join("") ||
  `<p class="empty">工程は未登録です。</p>`;


document.getElementById('mediaList').replaceChildren();for(const item of d.media||[]){if(item.type==='image'&&/^data:image\//.test(item.data)){const img=document.createElement('img');img.src=item.data;img.className='media';document.getElementById('mediaList').append(img);}}
  document.getElementById("checks").innerHTML =
    (d.checks || []).map(item => `
      <div class="item">
        <label>
          <input type="checkbox">
          ${escapeHTML(item.name)}
        </label>
      </div>
    `).join("") || `<p class="empty">チェック項目は未登録です。</p>`;
}

function goHome() {
  document.getElementById("detailPage").style.display = "none";
  document.getElementById("homePage").style.display = "block";
}


const loaded=new Set();for(const k of Object.keys(refs))refs[k].onSnapshot(s=>{data[k]=rows(s);loaded.add(k);if(loaded.size===3){renderHome();if(currentViewerDishId&&document.getElementById('detailPage').style.display==='block')openDish(currentViewerDishId);}},e=>{console.error(e);document.getElementById('categoryList').textContent='読み込みに失敗しました。';});