const db=window.db, auth=window.auth;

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
function button(label,fn,cls='small-button'){const b=document.createElement('button');b.textContent=label;b.className=cls;if(/削除|^外す$/.test(label))b.classList.add('action-delete');else if(/編集|変更/.test(label))b.classList.add('action-edit');else if(/新しい料理を作成/.test(label))b.classList.add('action-add');if(label==='すべての料理')b.classList.add('library-button');b.onclick=fn;return b;}
function pathName(){let f=findFolder(folderId), names=[], seen=new Set();while(f&&!seen.has(f.id)){seen.add(f.id);names.unshift(f.name);f=findFolder(f.parentId);}return ['料理カテゴリー',...names].join(' / ');}
function navigate(id){folderId=id;renderHome();}
function navigation(container){container.replaceChildren();if(folderId!==null&&!findFolder(folderId))folderId=null;if(folderId!==null){const h=document.createElement('h3');h.textContent=pathName();container.append(h);}if(folderId!==null)container.append(button('← 上のフォルダ',()=>navigate(findFolder(folderId)?.parentId??null)));}

let currentDish=null, currentMediaUrls=[], ready=false, busy=false, stops=[], pending=Promise.resolve();
function report(e){console.error(e);alert('操作に失敗しました: '+e.message);}
async function run(fn){if(!ready||busy||!auth.currentUser)return;busy=true;try{await fn();}catch(e){report(e);}finally{busy=false;}}
let allMode=false;
const allDishes=()=>sorted(data.dishes);
// 共通の並び替えボタン
function moveItem(items, from, to) {
  items.splice(to, 0, items.splice(from, 1)[0]);
}
function makeOrderControls(index, length, onMove) {
  const group = document.createElement('div');
  group.className = 'order-controls';
  for (const [label, target] of [['⤒ 先頭',0],['↑',index-1],['↓',index+1],['⤓ 末尾',length-1]]) {
    const b = button(label, () => onMove(target));
    b.disabled = target === index || target < 0 || target >= length;
    b.setAttribute('aria-label', {'↑':'上へ移動','↓':'下へ移動','⤒ 先頭':'先頭へ移動','⤓ 末尾':'末尾へ移動'}[label]);
    group.append(b);
  }
  return group;
}
function orderButtons(row, items, index, key) {
  row.append(makeOrderControls(index, items.length, target => run(async () => {
    const next = [...items];
    moveItem(next, index, target);
    if (next.length > 500) throw Error('500件を超える並び替えは未対応です。');
    const batch = db.batch();
    next.forEach((x,i) => batch.update(refs[key].doc(x.id), {sortOrder:i}));
    await batch.commit();
  })));
}
function folderPath(id){const names=[],seen=new Set();while(id&&!seen.has(id)){seen.add(id);const f=findFolder(id);if(!f)break;names.unshift(f.name);id=f.parentId;}return names.join(' / ');}
function deleteDishBody(d){run(async()=>{await pending;const snap=await refs.folderDishLinks.where('dishId','==',d.id).get({source:'server'});const names=snap.docs.map(x=>folderPath(x.data().folderId)||x.data().folderId);if(!confirm('「'+d.name+'」を完全削除します。材料・工程・写真・チェックも消えます。\n登録先：'+(names.join('、')||'なし')))return;if(prompt('確認のため料理名を入力してください。')!==d.name)return;if(snap.size+1>500)throw Error('登録先が多すぎます。');const batch=db.batch();snap.docs.forEach(x=>batch.delete(x.ref));batch.delete(refs.dishes.doc(d.id));await batch.commit();});}
function renderHome(){updatePhotoUsage();renderHomeSearch();const c=document.getElementById('categoryList');navigation(c);if(allMode){c.replaceChildren();c.append(button('← カテゴリー一覧',()=>{allMode=false;folderId=null;renderHome();}));const h=document.createElement('h3');h.textContent='すべての料理';c.append(h);const items=allDishes();items.forEach((d,i)=>{const r=document.createElement('div');r.className='dish-item';r.append(button(d.name,()=>openDish(d.id),'dish'),button('名前編集',()=>renameDish(d)),button('完全削除',()=>deleteDishBody(d)));orderButtons(r,items,i,'dishes');c.append(r);});return;}if(folderId===null)c.append(button('すべての料理',()=>{allMode=true;renderHome();},'add-dish'));const fs=children();fs.forEach((f,i)=>{const r=document.createElement('section');r.className='category';r.append(button('📁 '+f.name,()=>navigate(f.id),'dish'),button('編集',()=>editFolder(f)),button('翻訳',()=>editTranslations(f,true)),button('削除',()=>deleteFolder(f)));orderButtons(r,fs,i,'folders');c.append(r);});if(folderId===null)return;const ls=links();ls.forEach((l,i)=>{const d=findDish(l.dishId);if(!d)return;const r=document.createElement('div');r.className='dish-item';r.append(button(d.name,()=>openDish(d.id),'dish'),button('名前編集',()=>renameDish(d)),button('外す',()=>unlink(l)));orderButtons(r,ls,i,'folderDishLinks');c.append(r);});c.append(button('＋ 料理を追加',showSearch,'add-dish'));}
function renderCategories(){renderHome();}
function addCategory(){if(allMode)return alert("カテゴリー一覧に戻ってください。");run(async()=>{const name=prompt('フォルダ名');if(!name?.trim())return;await refs.folders.add({name:name.trim(),parentId:folderId,sortOrder:Date.now(),createdAt:stamp(),updatedAt:stamp()});});}
function editFolder(f){run(async()=>{const name=prompt('フォルダ名',f.name);if(name?.trim())await refs.folders.doc(f.id).update({name:name.trim(),updatedAt:stamp()});});}
function deleteFolder(f){run(async()=>{const [a,b]=await Promise.all([refs.folders.where('parentId','==',f.id).limit(1).get(),refs.folderDishLinks.where('folderId','==',f.id).limit(1).get()]);if(!a.empty||!b.empty)return alert('中のフォルダ・料理を先に外してください。');if(confirm('空のフォルダを削除しますか？'))await refs.folders.doc(f.id).delete();});}
function renameDish(d){run(async()=>{const name=prompt('全フォルダ共通の料理名',d.name);if(name?.trim())await refs.dishes.doc(d.id).update({name:name.trim(),updatedAt:stamp()});});}
function unlink(l){run(async()=>{if(confirm('このフォルダから外しますか？料理本体は残ります。'))await refs.folderDishLinks.doc(l.id).delete();});}
function showSearch(){const target=folderId;const dialog=document.createElement('dialog');const input=document.createElement('input');input.placeholder='料理名を検索';const list=document.createElement('div');function draw(){list.replaceChildren();for(const d of allDishes().filter(d=>d.name.toLowerCase().includes(input.value.toLowerCase()))){const b=button(d.name,()=>run(async()=>{await refs.folderDishLinks.doc(encodeURIComponent(target)+'__'+encodeURIComponent(d.id)).set({folderId:target,dishId:d.id,sortOrder:Date.now(),createdAt:stamp()});dialog.close();}));b.disabled=data.folderDishLinks.some(l=>l.folderId===target&&l.dishId===d.id);list.append(b);}}input.oninput=draw;dialog.append(input,button('新しい料理を作成',()=>run(async()=>{const name=prompt('新しい料理名',input.value);if(!name?.trim())return;const d=refs.dishes.doc();const batch=db.batch();batch.set(d,{name:name.trim(),sortOrder:Date.now(),details:{materials:[],steps:[],checks:[],media:[]},createdAt:stamp(),updatedAt:stamp()});batch.set(refs.folderDishLinks.doc(encodeURIComponent(target)+'__'+encodeURIComponent(d.id)),{folderId:target,dishId:d.id,sortOrder:Date.now(),createdAt:stamp()});await batch.commit();dialog.close();})),button('閉じる',()=>dialog.close()),list);dialog.onclose=()=>dialog.remove();document.body.append(dialog);draw();dialog.showModal();}
function openDish(id){const d=findDish(id);if(!d)return;currentDish=JSON.parse(JSON.stringify(d));currentDish.details={materials:[],steps:[],checks:[],media:[],...currentDish.details};selectedStepPhoto='';for(const id of ['materialName','materialAmount','stepTitle','stepDescription','stepPhoto','checkName'])document.getElementById(id).value='';document.getElementById('stepPhotoPreview').replaceChildren();document.getElementById('homePage').style.display='none';document.getElementById('detailPage').style.display='block';document.getElementById('detailDishName').textContent=d.name;renderDetails();}
function saveData(){if(!currentDish||!ready||!auth.currentUser)return Promise.resolve(false);const id=currentDish.id, details=JSON.parse(JSON.stringify(currentDish.details));if(new Blob([JSON.stringify({...currentDish,translations:findDish(id)?.translations,details})]).size>900000 || new Blob([JSON.stringify(details)]).size>850000){alert('写真を含む料理データが大きすぎます。写真を減らしてください。');return Promise.resolve(false);}pending=pending.then(()=>refs.dishes.doc(id).update({details,updatedAt:stamp()})).then(()=>true).catch(e=>{report(e);return false;});return pending;}
async function saveDishDetails(){if(await saveData())alert('保存しました。');}
async function goHome(){if(currentDish&&!(await saveData()))return;currentDish=null;document.getElementById('detailPage').style.display='none';document.getElementById('homePage').style.display='block';renderHome();}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, function(char) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char];
  });
}

function renderDetails(){updatePhotoUsage();
  if (!currentDish) return;

  const d = currentDish.details;
  renderCoverPhoto();

  // 材料
  document.getElementById("materialList").innerHTML =
    (d.materials || []).map((item, index) => `
      <div class="saved-item" data-index="${index}">

        <strong>${escapeHTML(item.name)}</strong>
        ：${escapeHTML(item.amount)}

        <div class="item-actions">
          <button class="action-edit" onclick="editMaterial(${index})">編集</button>
          <button class="action-delete" onclick="removeMaterial(${index})">削除</button>
        </div>
      </div>
    `).join("");

  enableReordering(
    document.getElementById("materialList"),
    d.materials
  );

  // 調理工程
  document.getElementById("stepList").innerHTML =
    (d.steps || []).map((item, index) => `
      <div class="saved-item" data-index="${index}">

        <strong>${index + 1}. ${escapeHTML(item.title)}</strong>

        <p>${escapeHTML(item.description)}</p>

        ${item.photo ? `
          <img src="${item.photo}" class="step-photo">
        ` : ""}

        <div class="item-actions">
          <button class="action-edit" onclick="editStep(${index})">編集</button>
          <button class="action-edit" onclick="replaceStepPhoto(${index})">写真変更</button>
          <button class="action-delete" onclick="deleteStepPhoto(${index})">写真削除</button>
          <button class="action-delete" onclick="removeStep(${index})">工程削除</button>
        </div>
      </div>
    `).join("");

  enableReordering(
    document.getElementById("stepList"),
    d.steps
  );

  // 完了チェック
  document.getElementById("checkList").innerHTML =
    (d.checks || []).map((item, index) => `
      <div class="saved-item" data-index="${index}">

        <label>
          <input type="checkbox"
            ${item.done ? "checked" : ""}
            onchange="toggleCheck(${index}, this.checked)">
          ${escapeHTML(item.name)}
        </label>

        <div class="item-actions">
          <button class="action-edit" onclick="editCheck(${index})">編集</button>
          <button class="action-delete" onclick="removeCheck(${index})">削除</button>
        </div>
      </div>
    `).join("");

  enableReordering(
    document.getElementById("checkList"),
    d.checks
  );

  renderMedia();
}

// 材料追加
function addMaterial() {
  const name = document.getElementById("materialName").value.trim();
  const amount = document.getElementById("materialAmount").value.trim();

  if (!name) {
    alert("材料名を入力してください。");
    return;
  }

  currentDish.details.materials.push({
    name: name,
    amount: amount
  });

  document.getElementById("materialName").value = "";
  document.getElementById("materialAmount").value = "";

  saveAndRender();
}


// 調理工程追加

function addStep() {
  const title =
    document.getElementById("stepTitle").value.trim();

  const description =
    document.getElementById("stepDescription").value.trim();

  if (!title) {
    alert("工程名を入力してください。");
    return;
  }

  currentDish.details.steps.push({
    title: title,
    description: description,
    photo: selectedStepPhoto
  });

  document.getElementById("stepTitle").value = "";
  document.getElementById("stepDescription").value = "";
  document.getElementById("stepPhoto").value = "";
  document.getElementById("stepPhotoPreview").innerHTML = "";

  selectedStepPhoto = "";

  saveAndRender();
}

// 完了チェック追加
function addCheck() {
  const name = document.getElementById("checkName").value.trim();

  if (!name) {
    alert("確認項目を入力してください。");
    return;
  }

  currentDish.details.checks.push({
    name: name,
    done: false
  });

  document.getElementById("checkName").value = "";

  saveAndRender();
}

// チェック状態変更
function toggleCheck(index, checked) {
  currentDish.details.checks[index].done = checked;
  saveData();
}


/* 写真・動画一覧の表示 */
function renderMedia() {
  const container = document.getElementById("mediaList");
  const media = currentDish.details.media || [];

  container.innerHTML = "";

  media.forEach((item, index) => {
    const box = document.createElement("div");
    box.className = "saved-item";
    box.dataset.index = index;

    const name = document.createElement("p");
    name.textContent = item.name;
    box.appendChild(name);

    let preview;

    if (item.type === "image") {
      preview = document.createElement("img");
      preview.src = item.data;
    } else {
      preview = document.createElement("video");
      preview.src = item.data;
      preview.controls = true;
    }

    preview.className = "media-preview";
    box.appendChild(preview);

    const editButton = document.createElement("button");
    editButton.textContent = "ファイル変更";
    editButton.className = "action-edit";
    editButton.onclick = () => replaceMedia(index);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "削除";
    deleteButton.className = "action-delete";
    deleteButton.onclick = () => deleteMedia(index);

    box.appendChild(editButton);
    box.appendChild(deleteButton);

    container.appendChild(box);
  });

  enableReordering(container, media);
}

// 詳細項目の並び替え（ボタンのみ）
function enableReordering(container, array) {
  for (const item of container.querySelectorAll('.saved-item')) {
    const index = Number(item.dataset.index);
    item.prepend(makeOrderControls(index, array.length, target => {
      moveItem(array, index, target);
      saveAndRender();
    }));
  }
}

/* 写真・動画の追加 */
async function compressPhoto(src){
 const img=new Image();img.src=src;await img.decode();const canvas=document.createElement('canvas');let size=Math.min(1280,Math.max(img.width,img.height));
 for(let attempt=0;attempt<15;attempt++){const ratio=Math.min(1,size/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.8,.65,.5,.35]){const result=canvas.toDataURL('image/jpeg',q);if(result.length<=100000)return result;}size=Math.max(1,Math.floor(size*.8));}throw Error('画像を圧縮できません');
}
async function readPhoto(file,apply){if(!file?.type.startsWith('image/'))return alert('画像を選択してください。');const dish=currentDish;const url=URL.createObjectURL(file);try{const result=await compressPhoto(url);if(currentDish===dish){apply(result);const el=document.getElementById('photoStatus');if(el)el.textContent='画像容量：'+Math.round(file.size/1024)+' KB → 保存用 '+Math.round(result.length/1024)+' KB';}}catch(e){alert('写真を読み込めません: '+e.message);}finally{URL.revokeObjectURL(url);}}
function addMedia(input){for(const file of Array.from(input.files||[]))readPhoto(file,result=>{currentDish.details.media.push({name:file.name,type:'image',data:result});saveAndRender();});input.value='';}
function replaceMedia(index){const input=document.createElement('input');input.type='file';input.accept='image/*';const dish=currentDish,item=dish.details.media[index];input.onchange=()=>readPhoto(input.files[0],result=>{if(currentDish!==dish)return;const i=dish.details.media.indexOf(item);if(i<0)return;dish.details.media[i]={name:input.files[0].name,type:'image',data:result};saveAndRender();});input.click();}
/* 写真・動画の削除 */
function deleteMedia(index) {
  if (!confirm("この写真・動画を削除しますか？")) return;

  currentDish.details.media.splice(index, 1);

  saveAndRender();
}


// 保存して再表示
function saveAndRender() {
  saveData();
  renderDetails();
}

// 料理ページから戻る
let selectedStepPhoto = "";

function previewStepPhoto(input){readPhoto(input.files[0],result=>{selectedStepPhoto=result;const img=document.createElement('img');img.src=result;img.className='step-photo-preview';document.getElementById('stepPhotoPreview').replaceChildren(img);});}
/* 材料の編集 */
function editMaterial(index) {
  const item = currentDish.details.materials[index];

  const name = prompt("材料名", item.name);
  if (name === null || !name.trim()) return;

  const amount = prompt("分量", item.amount);
  if (amount === null) return;

  item.name = name.trim();
  item.amount = amount.trim();

  saveAndRender();
}

/* 材料の削除 */
function removeMaterial(index) {
  if (!confirm("この材料を削除しますか？")) return;

  currentDish.details.materials.splice(index, 1);
  saveAndRender();
}

/* 調理工程の編集 */
function editStep(index) {
  const item = currentDish.details.steps[index];

  const title = prompt("工程名", item.title);
  if (title === null || !title.trim()) return;

  const description = prompt("調理方法・説明", item.description);
  if (description === null) return;

  item.title = title.trim();
  item.description = description.trim();

  saveAndRender();
}

/* 工程の削除 */
function removeStep(index) {
  if (!confirm("この調理工程を削除しますか？")) return;

  currentDish.details.steps.splice(index, 1);
  saveAndRender();
}

/* 工程写真の変更 */
function replaceStepPhoto(index){const input=document.createElement('input');input.type='file';input.accept='image/*';const dish=currentDish,item=dish.details.steps[index];input.onchange=()=>readPhoto(input.files[0],result=>{if(currentDish===dish&&dish.details.steps.includes(item)){item.photo=result;saveAndRender();}});input.click();}
/* 工程写真の削除 */
function deleteStepPhoto(index) {
  if (!confirm("この工程の写真を削除しますか？")) return;

  currentDish.details.steps[index].photo = "";

  saveAndRender();
}

/* 完了チェックの編集 */
function editCheck(index) {
  const item = currentDish.details.checks[index];

  const name = prompt("チェック項目", item.name);
  if (name === null || !name.trim()) return;

  item.name = name.trim();

  saveAndRender();
}

/* 完了チェックの削除 */
function removeCheck(index) {
  if (!confirm("このチェック項目を削除しますか？")) return;

  currentDish.details.checks.splice(index, 1);

  saveAndRender();
}



function loginAdmin() {
  const email =
    document.getElementById("loginEmail").value.trim();

  const password =
    document.getElementById("loginPassword").value;

  auth.signInWithEmailAndPassword(email, password)
    .catch(error => {
      document.getElementById("loginError").textContent =
        "ログインできませんでした。メールアドレスとパスワードを確認してください。";
      console.error(error);
    });
}

function logoutAdmin() {
  auth.signOut();
}



const homeDishSearch = document.getElementById('homeDishSearch');
const homeSearchResults = document.getElementById('homeSearchResults');
function renderHomeSearch(){
  const root = folderId === null && !allMode;
  document.getElementById('homeSearch').hidden = !root;
  homeSearchResults.replaceChildren();
  if(!root)return;
  const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ja');
  const q = normalize(homeDishSearch.value).trim();
  if(!q)return;
  const matches = sorted(data.dishes).filter(d=>(normalize(d.name).includes(q)||Object.keys(languageNames).some(l=>normalize(translated(d,d.name,l)).includes(q))));
  const status = document.createElement('p');
  status.textContent = matches.length ? matches.length+'件の料理' : '該当する料理がありません。';
  homeSearchResults.append(status);
  for(const d of matches)homeSearchResults.append(button(d.name,()=>openDish(d.id),'dish'));
}
homeDishSearch.addEventListener('input',renderHomeSearch);
document.getElementById('clearHomeSearch').addEventListener('click',()=>{homeDishSearch.value='';renderHomeSearch();homeDishSearch.focus();});

auth.onAuthStateChanged(async user=>{stops.forEach(f=>f());stops=[];ready=false;currentDish=null;folderId=null;allMode=false;homeDishSearch.value='';homeSearchResults.replaceChildren();document.getElementById('homePage').style.display='none';document.getElementById('detailPage').style.display='none';document.getElementById('loginPage').style.display=user?'none':'block';if(!user)return;try{const m=await base.collection('migration').doc('v1').get();if(!m.exists)throw Error('移行記録がありません');if(auth.currentUser?.uid!==user.uid)return;const loaded=new Set();for(const k of Object.keys(refs))stops.push(refs[k].onSnapshot(s=>{data[k]=rows(s);loaded.add(k);if(loaded.size===3){ready=true;if(!currentDish)document.getElementById('homePage').style.display='block';renderHome();}},e=>{ready=false;report(e);}));}catch(e){report(e);document.getElementById('loginPage').style.display='block';}});
async function downloadFirestoreBackup(){try{await pending;const entries=await Promise.all(Object.keys(refs).map(async k=>[k,rows(await refs[k].get({source:'server'}))]));const blob=new Blob([JSON.stringify({backupDate:new Date().toISOString(),data:Object.fromEntries(entries)},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cookingTraining-v2-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){report(e);}}

async function translateText(source,lang){
 if(new Blob([source]).size>500)throw Error('500バイトを超える文章は手動で翻訳してください。');
 const url=new URL('https://api.mymemory.translated.net/get');url.searchParams.set('q',source);url.searchParams.set('langpair','ja|'+lang);
 const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('翻訳サービスに接続できません');
 const j=await r.json();if(Number(j.responseStatus)!==200||!j.responseData?.translatedText)throw Error('翻訳制限または通信エラー');
 const t=document.createElement('textarea');t.innerHTML=j.responseData.translatedText;return t.value;
}
function editTranslations(record,folder=false){
 if(!ready||!auth.currentUser)return;
 const dialog=document.createElement('dialog');dialog.style.cssText='width:min(94vw,680px);max-height:85vh;overflow:auto';
 const heading=document.createElement('h3');heading.textContent='翻訳：'+record.name;
 const select=document.createElement('select');for(const [k,v] of Object.entries(languageNames))select.add(new Option(v,k));
 const list=document.createElement('div'),status=document.createElement('p');let fields=[],working=false;
 const auto=button('未翻訳を自動翻訳',async()=>{
 if(working||!confirm('未翻訳の文章を外部翻訳サービス MyMemory に送信します。よろしいですか？'))return;
 working=true;toggle(true);try{for(const x of fields){if(x.input.value.trim())continue;status.textContent='翻訳中：'+x.source; x.input.value=await translateText(x.source,select.value);}status.textContent='翻訳を確認して保存してください。';}catch(e){status.textContent=e.message+'。残りは手動入力できます。';}finally{working=false;toggle(false);}
 });
 const save=button('確認して翻訳を保存',async()=>{
 if(working||!auth.currentUser)return;working=true;toggle(true);
 try{await pending;const ref=refs[folder?'folders':'dishes'].doc(record.id);const lang=select.value;const entries=fields.filter(x=>x.input.value.trim()).map(x=>({source:x.source,text:x.input.value.trim()}));
 await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)throw Error('削除済みです');const latest=snap.data();if(JSON.stringify(translationFields(latest,folder))!==JSON.stringify(translationFields(record,folder)))throw Error('原文が変更されました。開き直してください。');const translations={...latest.translations,[lang]:entries};if(new Blob([JSON.stringify({...latest,translations})]).size>900000)throw Error('料理データの容量上限です');tx.update(ref,{translations,updatedAt:stamp()});});
 dialog.close();
 }catch(e){status.textContent=e.message;}finally{working=false;toggle(false);}
 });
 const close=button('閉じる',()=>dialog.close());
 function toggle(v){select.disabled=auto.disabled=save.disabled=close.disabled=v;fields.forEach(x=>x.input.disabled=v);}
 function draw(){list.replaceChildren();fields=[];const seen=new Set();for(const [label,source] of translationFields(record,folder)){if(!source||seen.has(source))continue;seen.add(source);const wrap=document.createElement('label');wrap.style.cssText='display:block;margin:12px 0';const title=document.createElement('div');title.textContent=label+'：'+source;const input=document.createElement('textarea');input.style.width='100%';input.value=(record.translations?.[select.value]||[]).find(x=>x.source===source)?.text||'';wrap.append(title,input);list.append(wrap);fields.push({source,input});}}
 select.onchange=()=>{if(fields.some(x=>x.input.value!==(record.translations?.[select.dataset.previous]||[]).find(y=>y.source===x.source)?.text && x.input.value.trim())&&!confirm('未保存の入力を破棄しますか？')){select.value=select.dataset.previous;return;}select.dataset.previous=select.value;draw();};select.dataset.previous=select.value;dialog.oncancel=e=>{if(working)e.preventDefault();};dialog.onclose=()=>dialog.remove();dialog.append(heading,select,auto,status,list,save,close);document.body.append(dialog);draw();dialog.showModal();
}
async function translateCurrentDish(){try{if(!currentDish||!(await saveData()))return;const snap=await refs.dishes.doc(currentDish.id).get();if(snap.exists)editTranslations({...snap.data(),id:snap.id});}catch(e){report(e);}}

function photoSlots(details){return [...(typeof details.coverPhoto==='string'&&details.coverPhoto.startsWith('data:image/')?[[details,'coverPhoto']]:[]),...(details.steps||[]).filter(x=>typeof x.photo==='string'&&x.photo.startsWith('data:image/')).map(x=>[x,'photo']),...(details.media||[]).filter(x=>typeof x.data==='string'&&x.data.startsWith('data:image/')).map(x=>[x,'data'])];}
function photoBytes(d){return photoSlots(d.details||{}).reduce((n,[x,k])=>n+x[k].length,0);}
function updatePhotoUsage(){const el=document.getElementById('photoUsage');if(el)el.textContent='全料理の画像保存容量（概算）：'+(data.dishes.reduce((n,d)=>n+photoBytes(d),0)/1024/1024).toFixed(2)+' MB';const detail=document.getElementById('dishPhotoUsage');if(detail)detail.textContent=currentDish?'この料理の画像保存容量：約 '+Math.round(photoBytes(currentDish)/1024)+' KB':'';}
function openMaintenance(mode){
 if(!ready||busy||!auth.currentUser)return;
 const dialog=document.createElement('dialog');dialog.style.cssText='width:min(94vw,680px);max-height:85vh;overflow:auto';
 const title=document.createElement('h3');title.textContent=mode==='photo'?'既存写真の一括圧縮':'一括翻訳';
 const note=document.createElement('p');note.textContent=mode==='photo'?'100KBを超える保存用画像を圧縮します。画質が低下する場合があります。事前にバックアップを保存してください。':'未翻訳項目のみMyMemoryへ送信し、自動保存・公開します。翻訳後に内容を確認してください。';
 const select=document.createElement('select');for(const [k,v] of Object.entries(languageNames))select.add(new Option(v,k));select.add(new Option('全言語','all'));
 const status=document.createElement('p');status.setAttribute('aria-live','polite');const progress=document.createElement('progress');progress.style.width='100%';progress.max=1;progress.value=0;
 let running=false,cancel=false;
 const stop=button('停止',()=>{cancel=true;status.textContent='停止処理中…';});stop.disabled=true;
 const close=button('閉じる',()=>dialog.close());
 const start=button('開始',async()=>{
 if(running||busy||!ready||!auth.currentUser||!confirm(note.textContent+' 開始しますか？'))return;
 running=true;busy=true;cancel=false;start.disabled=select.disabled=close.disabled=true;stop.disabled=false;
 const uid=auth.currentUser.uid;const active=()=>!cancel&&auth.currentUser?.uid===uid;let done=0,saved=0,skipped=0,reduction=0;const cache=new Map();
 try{await pending;const jobs=[];
 if(mode==='photo'){
 const snap=await refs.dishes.get({source:'server'});for(const doc of snap.docs)if(photoSlots(doc.data().details||{}).some(([x,k])=>x[k].length>100000))jobs.push({ref:doc.ref,record:doc.data()});
 }else{
 const langs=select.value==='all'?Object.keys(languageNames):[select.value];
 for(const kind of ['folders','dishes']){const snap=await refs[kind].get({source:'server'});for(const doc of snap.docs){const record=doc.data();for(const lang of langs)for(const source of new Set(translationFields(record,kind==='folders').map(x=>x[1]).filter(Boolean)))if(!(record.translations?.[lang]||[]).some(x=>x.source===source&&x.text?.trim()))jobs.push({ref:doc.ref,record,folder:kind==='folders',lang,source});}}
 }
 progress.max=Math.max(1,jobs.length);progress.value=0;
 for(const job of jobs){if(!active())break;status.textContent=done+'/'+jobs.length+'：'+job.record.name;
 if(mode==='photo'){
 const changes=new Map();for(const [x,k] of photoSlots(job.record.details||{})){if(!active())break;const old=x[k];if(old.length<=100000||changes.has(old))continue;try{const next=await compressPhoto(old);if(next.length<old.length)changes.set(old,next);}catch(e){skipped++;}}
 if(!active())break;
 const result=await db.runTransaction(async tx=>{const snap=await tx.get(job.ref);if(!snap.exists)return 0;const details=snap.data().details||{};let delta=0;for(const [x,k] of photoSlots(details)){const next=changes.get(x[k]);if(next){delta+=x[k].length-next.length;x[k]=next;}}if(delta)tx.update(job.ref,{details,updatedAt:stamp()});return delta;});if(result){saved++;reduction+=result;}else skipped++;
 }else{
 const {source,lang}=job;if(new Blob([source]).size>500){skipped++;done++;progress.value=done;continue;}
 const key=JSON.stringify([lang,source]);let value=cache.get(key);if(!value){value=(await translateText(source,lang)).trim();if(!value||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(value))throw Error('翻訳サービスの利用制限');cache.set(key,value);}if(!active())break;
 const written=await db.runTransaction(async tx=>{const snap=await tx.get(job.ref);if(!snap.exists)return false;const latest=snap.data();if(!translationFields(latest,job.folder).some(x=>x[1]===source))return false;const translations={...latest.translations};const entries=translations[lang]||[];if(entries.some(x=>x.source===source&&x.text?.trim()))return false;translations[lang]=entries.filter(x=>x.source!==source).concat({source,text:value});if(new Blob([JSON.stringify({...latest,translations})]).size>900000)return false;tx.update(job.ref,{translations,updatedAt:stamp()});return true;});if(written)saved++;else skipped++;
 }
 done++;progress.value=done;
 }
 status.textContent=(active()?'完了':'停止')+'：保存 '+saved+'、スキップ '+skipped+'、処理 '+done+'/'+jobs.length+(mode==='photo'?'、削減 約 '+Math.round(reduction/1024)+' KB':'。再実行で未翻訳から再開できます。');
 }catch(e){status.textContent='中断：'+e.message+'。保存済み '+saved+' 件は保持されます。';}
 finally{running=false;busy=false;start.disabled=select.disabled=close.disabled=false;stop.disabled=true;updatePhotoUsage();}
 });
 dialog.oncancel=e=>{if(running)e.preventDefault();};dialog.onclose=()=>dialog.remove();dialog.append(title,note);if(mode!=='photo')dialog.append(select);dialog.append(start,stop,progress,status,close);document.body.append(dialog);dialog.showModal();
}

function renderCoverPhoto(){
 const img=document.getElementById('coverPreview'),del=document.getElementById('coverDelete'),src=currentDish?.details?.coverPhoto;
 const valid=typeof src==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src);
 img.hidden=del.hidden=!valid;img.style.display=valid?'block':'none';del.style.display=valid?'':'none';
 if(valid)img.src=src;else img.removeAttribute('src');
}
async function changeCoverPhoto(dish,src){
 if(currentDish!==dish)return;
 const old=dish.details.coverPhoto;
 if(src)dish.details.coverPhoto=src;else delete dish.details.coverPhoto;
 if(!(await saveData())&&dish.details.coverPhoto===(src||undefined)){
 if(old)dish.details.coverPhoto=old;else delete dish.details.coverPhoto;
 }
 if(currentDish===dish)renderDetails();
}
function setCoverPhoto(input){
 const file=input.files[0],dish=currentDish;input.value='';
 if(file&&dish)readPhoto(file,result=>{changeCoverPhoto(dish,result);});
}
function deleteCoverPhoto(){if(currentDish&&confirm('完成写真を削除しますか？'))changeCoverPhoto(currentDish,'');}
