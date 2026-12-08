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
function button(label,fn,cls='small-button'){const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b;}
function pathName(){let f=findFolder(folderId), names=[], seen=new Set();while(f&&!seen.has(f.id)){seen.add(f.id);names.unshift(f.name);f=findFolder(f.parentId);}return ['料理カテゴリー',...names].join(' / ');}
function navigate(id){folderId=id;renderHome();}
function navigation(container){container.replaceChildren();if(folderId!==null&&!findFolder(folderId))folderId=null;const h=document.createElement('h3');h.textContent=pathName();container.append(h);if(folderId!==null)container.append(button('← 上のフォルダ',()=>navigate(findFolder(folderId)?.parentId??null)));}

let currentDish=null, currentMediaUrls=[], ready=false, busy=false, stops=[], pending=Promise.resolve();
function report(e){console.error(e);alert('操作に失敗しました: '+e.message);}
async function run(fn){if(!ready||busy||!auth.currentUser)return;busy=true;try{await fn();}catch(e){report(e);}finally{busy=false;}}
let allMode=false;
const allDishes=()=>sorted(data.dishes);
function orderButtons(row,items,index,key){for(const delta of [-1,1]){const b=button(delta<0?'↑':'↓',()=>run(async()=>{const other=index+delta;if(other<0||other>=items.length)return;const next=[...items];[next[index],next[other]]=[next[other],next[index]];if(next.length>500)throw Error('500件を超える並び替えは未対応です。');const batch=db.batch();next.forEach((x,i)=>batch.update(refs[key].doc(x.id),{sortOrder:i}));await batch.commit();}));b.disabled=index+delta<0||index+delta>=items.length;row.append(b);}}
function folderPath(id){const names=[],seen=new Set();while(id&&!seen.has(id)){seen.add(id);const f=findFolder(id);if(!f)break;names.unshift(f.name);id=f.parentId;}return names.join(' / ');}
function deleteDishBody(d){run(async()=>{await pending;const snap=await refs.folderDishLinks.where('dishId','==',d.id).get({source:'server'});const names=snap.docs.map(x=>folderPath(x.data().folderId)||x.data().folderId);if(!confirm('「'+d.name+'」を完全削除します。材料・工程・写真・チェックも消えます。\n登録先：'+(names.join('、')||'なし')))return;if(prompt('確認のため料理名を入力してください。')!==d.name)return;if(snap.size+1>500)throw Error('登録先が多すぎます。');const batch=db.batch();snap.docs.forEach(x=>batch.delete(x.ref));batch.delete(refs.dishes.doc(d.id));await batch.commit();});}
function renderHome(){const c=document.getElementById('categoryList');navigation(c);if(allMode){c.replaceChildren();c.append(button('← カテゴリー一覧',()=>{allMode=false;folderId=null;renderHome();}));const h=document.createElement('h3');h.textContent='すべての料理';c.append(h);const items=allDishes();items.forEach((d,i)=>{const r=document.createElement('div');r.className='dish-item';r.append(button(d.name,()=>openDish(d.id),'dish'),button('名前編集',()=>renameDish(d)),button('完全削除',()=>deleteDishBody(d)));orderButtons(r,items,i,'dishes');c.append(r);});return;}if(folderId===null)c.append(button('すべての料理',()=>{allMode=true;renderHome();},'add-dish'));const fs=children();fs.forEach((f,i)=>{const r=document.createElement('section');r.className='category';r.append(button('📁 '+f.name,()=>navigate(f.id),'dish'),button('編集',()=>editFolder(f)),button('削除',()=>deleteFolder(f)));orderButtons(r,fs,i,'folders');c.append(r);});if(folderId===null)return;const ls=links();ls.forEach((l,i)=>{const d=findDish(l.dishId);if(!d)return;const r=document.createElement('div');r.className='dish-item';r.append(button(d.name,()=>openDish(d.id),'dish'),button('名前編集',()=>renameDish(d)),button('外す',()=>unlink(l)));orderButtons(r,ls,i,'folderDishLinks');c.append(r);});c.append(button('＋ 料理を追加',showSearch,'add-dish'));}
function renderCategories(){renderHome();}
function addCategory(){if(allMode)return alert("カテゴリー一覧に戻ってください。");run(async()=>{const name=prompt('フォルダ名');if(!name?.trim())return;await refs.folders.add({name:name.trim(),parentId:folderId,sortOrder:Date.now(),createdAt:stamp(),updatedAt:stamp()});});}
function editFolder(f){run(async()=>{const name=prompt('フォルダ名',f.name);if(name?.trim())await refs.folders.doc(f.id).update({name:name.trim(),updatedAt:stamp()});});}
function deleteFolder(f){run(async()=>{const [a,b]=await Promise.all([refs.folders.where('parentId','==',f.id).limit(1).get(),refs.folderDishLinks.where('folderId','==',f.id).limit(1).get()]);if(!a.empty||!b.empty)return alert('中のフォルダ・料理を先に外してください。');if(confirm('空のフォルダを削除しますか？'))await refs.folders.doc(f.id).delete();});}
function renameDish(d){run(async()=>{const name=prompt('全フォルダ共通の料理名',d.name);if(name?.trim())await refs.dishes.doc(d.id).update({name:name.trim(),updatedAt:stamp()});});}
function unlink(l){run(async()=>{if(confirm('このフォルダから外しますか？料理本体は残ります。'))await refs.folderDishLinks.doc(l.id).delete();});}
function showSearch(){const target=folderId;const dialog=document.createElement('dialog');const input=document.createElement('input');input.placeholder='料理名を検索';const list=document.createElement('div');function draw(){list.replaceChildren();for(const d of allDishes().filter(d=>d.name.toLowerCase().includes(input.value.toLowerCase()))){const b=button(d.name,()=>run(async()=>{await refs.folderDishLinks.doc(encodeURIComponent(target)+'__'+encodeURIComponent(d.id)).set({folderId:target,dishId:d.id,sortOrder:Date.now(),createdAt:stamp()});dialog.close();}));b.disabled=data.folderDishLinks.some(l=>l.folderId===target&&l.dishId===d.id);list.append(b);}}input.oninput=draw;dialog.append(input,button('新しい料理を作成',()=>run(async()=>{const name=prompt('新しい料理名',input.value);if(!name?.trim())return;const d=refs.dishes.doc();const batch=db.batch();batch.set(d,{name:name.trim(),sortOrder:Date.now(),details:{materials:[],steps:[],checks:[],media:[]},createdAt:stamp(),updatedAt:stamp()});batch.set(refs.folderDishLinks.doc(encodeURIComponent(target)+'__'+encodeURIComponent(d.id)),{folderId:target,dishId:d.id,sortOrder:Date.now(),createdAt:stamp()});await batch.commit();dialog.close();})),button('閉じる',()=>dialog.close()),list);dialog.onclose=()=>dialog.remove();document.body.append(dialog);draw();dialog.showModal();}
function openDish(id){const d=findDish(id);if(!d)return;currentDish=JSON.parse(JSON.stringify(d));currentDish.details={materials:[],steps:[],checks:[],media:[],...currentDish.details};selectedStepPhoto='';for(const id of ['materialName','materialAmount','stepTitle','stepDescription','stepPhoto','checkName'])document.getElementById(id).value='';document.getElementById('stepPhotoPreview').replaceChildren();document.getElementById('homePage').style.display='none';document.getElementById('detailPage').style.display='block';document.getElementById('detailDishName').textContent=d.name;renderDetails();}
function saveData(){if(!currentDish||!ready||!auth.currentUser)return Promise.resolve(false);const id=currentDish.id, details=JSON.parse(JSON.stringify(currentDish.details));if(new Blob([JSON.stringify(details)]).size>850000){alert('写真を含む料理データが大きすぎます。写真を減らしてください。');return Promise.resolve(false);}pending=pending.then(()=>refs.dishes.doc(id).update({details,updatedAt:stamp()})).then(()=>true).catch(e=>{report(e);return false;});return pending;}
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

function renderDetails() {
  if (!currentDish) return;

  const d = currentDish.details;

  // 材料
  document.getElementById("materialList").innerHTML =
    (d.materials || []).map((item, index) => `
      <div class="saved-item" data-index="${index}">
        <span class="drag-handle">☰</span>

        <strong>${escapeHTML(item.name)}</strong>
        ：${escapeHTML(item.amount)}

        <div class="item-actions">
          <button onclick="editMaterial(${index})">編集</button>
          <button onclick="removeMaterial(${index})">削除</button>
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
        <span class="drag-handle">☰</span>

        <strong>${index + 1}. ${escapeHTML(item.title)}</strong>

        <p>${escapeHTML(item.description)}</p>

        ${item.photo ? `
          <img src="${item.photo}" class="step-photo">
        ` : ""}

        <div class="item-actions">
          <button onclick="editStep(${index})">編集</button>
          <button onclick="replaceStepPhoto(${index})">写真変更</button>
          <button onclick="deleteStepPhoto(${index})">写真削除</button>
          <button onclick="removeStep(${index})">工程削除</button>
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
        <span class="drag-handle">☰</span>

        <label>
          <input type="checkbox"
            ${item.done ? "checked" : ""}
            onchange="toggleCheck(${index}, this.checked)">
          ${escapeHTML(item.name)}
        </label>

        <div class="item-actions">
          <button onclick="editCheck(${index})">編集</button>
          <button onclick="removeCheck(${index})">削除</button>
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

    // 並び替え用のマーク
    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.textContent = "☰";
    box.appendChild(handle);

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
    editButton.onclick = () => replaceMedia(index);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "削除";
    deleteButton.onclick = () => deleteMedia(index);

    box.appendChild(editButton);
    box.appendChild(deleteButton);

    container.appendChild(box);
  });

  enableReordering(container, media);
}

// ドラッグによる並び替え

// ドラッグによる並び替え
function enableReordering(container,array){for(const item of container.querySelectorAll('.saved-item')){const index=Number(item.dataset.index);const handle=item.querySelector('.drag-handle');if(!handle)continue;for(const delta of [-1,1]){const b=button(delta<0?'↑':'↓',()=>{const j=index+delta;if(j<0||j>=array.length)return;[array[index],array[j]]=[array[j],array[index]];saveAndRender();});b.disabled=index+delta<0||index+delta>=array.length;handle.after(b);}let active=false;handle.onpointerdown=e=>{if(e.button!==0)return;active=true;handle.setPointerCapture(e.pointerId);item.classList.add('dragging');};handle.onpointermove=e=>{if(!active)return;const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.saved-item');if(t&&t!==item&&t.parentElement===container){const r=t.getBoundingClientRect();container.insertBefore(item,e.clientY<r.top+r.height/2?t:t.nextSibling);}};handle.onpointerup=()=>{if(!active)return;active=false;const next=[...container.querySelectorAll('.saved-item')].map(x=>array[Number(x.dataset.index)]);array.splice(0,array.length,...next);saveAndRender();};handle.onpointercancel=()=>{active=false;renderDetails();};}}

/* 写真・動画の追加 */
function readPhoto(file,apply){if(!file?.type.startsWith('image/'))return alert('画像を選択してください。動画共有は未対応です。');if(file.size>500000)return alert('500KB以下の画像を選択してください。');const dish=currentDish;const reader=new FileReader();reader.onload=()=>{if(currentDish===dish)apply(reader.result);};reader.readAsDataURL(file);}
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


auth.onAuthStateChanged(async user=>{stops.forEach(f=>f());stops=[];ready=false;currentDish=null;folderId=null;document.getElementById('homePage').style.display='none';document.getElementById('detailPage').style.display='none';document.getElementById('loginPage').style.display=user?'none':'block';if(!user)return;try{const m=await base.collection('migration').doc('v1').get();if(!m.exists)throw Error('移行記録がありません');if(auth.currentUser?.uid!==user.uid)return;const loaded=new Set();for(const k of Object.keys(refs))stops.push(refs[k].onSnapshot(s=>{data[k]=rows(s);loaded.add(k);if(loaded.size===3){ready=true;if(!currentDish)document.getElementById('homePage').style.display='block';renderHome();}},e=>{ready=false;report(e);}));}catch(e){report(e);document.getElementById('loginPage').style.display='block';}});
async function downloadFirestoreBackup(){try{await pending;const entries=await Promise.all(Object.keys(refs).map(async k=>[k,rows(await refs[k].get({source:'server'}))]));const blob=new Blob([JSON.stringify({backupDate:new Date().toISOString(),data:Object.fromEntries(entries)},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cookingTraining-v2-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){report(e);}}
