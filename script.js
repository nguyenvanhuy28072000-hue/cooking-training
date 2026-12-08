// Firebase接続確認
const db = window.db;
const auth = window.auth;

console.log("script.js 読み込み成功");
console.log("Firebase db:", db);
console.log("Firebase auth:", auth);

// カテゴリーデータ
let categories = [];

const manualRef = db
  .collection("manuals")
  .doc("cookingTraining");

// Firestoreに保存
function saveData() {
  if (!auth.currentUser) {
    alert("管理者ログインが必要です。");
    return;
  }
 
  manualRef.set({
    categories: categories,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).catch(error => {
    console.error(error);
    alert("保存に失敗しました。");
  });
}




function createId() {
  return Date.now().toString() +
    Math.random().toString(36).slice(2, 7);
}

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

// カテゴリー一覧を表示
function renderCategories() {
  const container = document.getElementById("categoryList");

  container.innerHTML = categories.map(category => {
    
const dishesHTML = category.dishes.length
  ? category.dishes.map(dish => `
      <div class="dish-item">
        <button class="dish"
          onclick="openDish('${dish.id}')">
          ${escapeHTML(dish.name)}
        </button>

        <button class="dish-edit"
          onclick="editDish('${category.id}', '${dish.id}')">
          編集
        </button>

        <button class="dish-delete"
          onclick="deleteDish('${category.id}', '${dish.id}')">
          削除
        </button>
      </div>
    `).join("")
  : `<div class="empty">まだ料理が登録されていません。</div>`;

    return `
      <section class="category">

        <div class="category-header">
          <div class="category-title">
            ${escapeHTML(category.name)}
          </div>

          <div class="category-actions">
            <button class="small-button"
              onclick="editCategory('${category.id}')">
              編集
            </button>

            <button class="small-button"
              onclick="deleteCategory('${category.id}')">
              削除
            </button>
          </div>
        </div>

        <div class="dish-list">
          ${dishesHTML}
        </div>

        <button class="add-dish"
          onclick="addDish('${category.id}')">
          ＋ 料理を追加
        </button>

      </section>
    `;
  }).join("");
}

// カテゴリー追加
function addCategory() {
  const name = prompt("カテゴリー名を入力してください。");

  if (!name || !name.trim()) return;

  categories.push({
    id: createId(),
    name: name.trim(),
    dishes: []
  });

  saveData();
  renderCategories();
}

// カテゴリー編集
function editCategory(id) {
  const category = categories.find(item => item.id === id);
  if (!category) return;

  const name = prompt("新しいカテゴリー名", category.name);

  if (!name || !name.trim()) return;

  category.name = name.trim();

  saveData();
  renderCategories();
}

// カテゴリー削除
function deleteCategory(id) {
  const category = categories.find(item => item.id === id);
  if (!category) return;

  if (!confirm(
    `「${category.name}」と中の料理を削除しますか？`
  )) return;

  categories = categories.filter(item => item.id !== id);

  saveData();
  renderCategories();
}

// 料理追加
function addDish(categoryId) {
  const category = categories.find(item => item.id === categoryId);
  if (!category) return;

  const name = prompt("料理名を入力してください。");

  if (!name || !name.trim()) return;

  category.dishes.push({
    id: createId(),
    name: name.trim()
  });

  saveData();
  renderCategories();
}

// 料理を開く

let currentDish = null;
let currentMediaUrls = [];

function openDish(dishId) {
  currentDish = null;

  for (const category of categories) {
    const dish = category.dishes.find(
      item => item.id === dishId
    );

    if (dish) {
      currentDish = dish;
      break;
    }
  }

  if (!currentDish) return;

  // 古いデータにも対応
  if (!currentDish.details) {
    currentDish.details = {
      materials: [],
      steps: [],
      checks: [],
      media: []
    };
  }
  if (!currentDish.details.media) {
  currentDish.details.media = [];
}

  document.getElementById("homePage").style.display = "none";
  document.getElementById("detailPage").style.display = "block";

  document.getElementById("detailDishName").textContent =
    currentDish.name;

  renderDetails();
}


// ホームに戻る
function goHome() {
  document.getElementById("detailPage").style.display = "none";
  document.getElementById("homePage").style.display = "block";
}

function editDish(categoryId, dishId) {
  const category = categories.find(item => item.id === categoryId);
  if (!category) return;

  const dish = category.dishes.find(item => item.id === dishId);
  if (!dish) return;

  const name = prompt("料理名を変更してください。", dish.name);

  if (!name || !name.trim()) return;

  dish.name = name.trim();

  saveData();
  renderCategories();
}

function deleteDish(categoryId, dishId) {
  const category = categories.find(item => item.id === categoryId);
  if (!category) return;

  const dish = category.dishes.find(item => item.id === dishId);
  if (!dish) return;

  if (!confirm(`「${dish.name}」を削除しますか？`)) return;

  category.dishes = category.dishes.filter(
    item => item.id !== dishId
  );

  saveData();
  renderCategories();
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
function enableReordering(container, array) {

  if (!container || !array) return;

  const items = container.querySelectorAll(".saved-item");

  items.forEach(item => {

    const handle = item.querySelector(".drag-handle");
    if (!handle) return;

    let timer = null;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    // 並び替え処理
    function moveItem(x, y) {

      const target = document.elementFromPoint(x, y);
      if (!target) return;

      const targetItem = target.closest(".saved-item");

      if (
        !targetItem ||
        targetItem === item ||
        targetItem.parentElement !== container
      ) return;

      const rect = targetItem.getBoundingClientRect();

      if (y < rect.top + rect.height / 2) {
        container.insertBefore(item, targetItem);
      } else {
        container.insertBefore(item, targetItem.nextSibling);
      }
    }

    // ドラッグ終了・保存
    function finishDrag() {

      clearTimeout(timer);

      if (!dragging) return;

      dragging = false;
      item.classList.remove("dragging");

      const newArray = Array.from(
        container.querySelectorAll(".saved-item")
      ).map(element => {
        return array[Number(element.dataset.index)];
      });

      array.splice(0, array.length, ...newArray);

      saveData();
      renderDetails();
    }

    // 長押し開始
    function startDrag(x, y) {

      startX = x;
      startY = y;

      timer = setTimeout(() => {
        dragging = true;
        item.classList.add("dragging");
      }, 400);
    }

    // スマホ・iPad用
    handle.addEventListener("touchstart", function(e) {

      const touch = e.touches[0];

      startDrag(touch.clientX, touch.clientY);

    }, { passive: true });

    handle.addEventListener("touchmove", function(e) {

      const touch = e.touches[0];

      if (!dragging) {

        const distance = Math.abs(touch.clientY - startY);

        if (distance > 10) {
          clearTimeout(timer);
        }

        return;
      }

      e.preventDefault();

      moveItem(touch.clientX, touch.clientY);

    }, { passive: false });

    handle.addEventListener("touchend", finishDrag);
    handle.addEventListener("touchcancel", finishDrag);

    // パソコン用
    handle.addEventListener("mousedown", function(e) {

      if (e.button !== 0) return;

      startDrag(e.clientX, e.clientY);

    });

    document.addEventListener("mousemove", function(e) {

      if (!dragging) {

        if (
          Math.abs(e.clientY - startY) > 10 ||
          Math.abs(e.clientX - startX) > 10
        ) {
          clearTimeout(timer);
        }

        return;
      }

      e.preventDefault();

      moveItem(e.clientX, e.clientY);

    });

    document.addEventListener("mouseup", finishDrag);

  });
}


/* 写真・動画の追加 */
function addMedia(input) {
  const files = Array.from(input.files || []);

  files.forEach(file => {
    if (!file.type.startsWith("image/") &&
        !file.type.startsWith("video/")) {
      return;
    }

    const isImage = file.type.startsWith("image/");

    if (isImage) {
      const reader = new FileReader();

      reader.onload = function(event) {
        currentDish.details.media.push({
          name: file.name,
          type: "image",
          data: event.target.result
        });

        saveAndRender();
      };

      reader.readAsDataURL(file);

    } else {
      const url = URL.createObjectURL(file);

      currentMediaUrls.push(url);

      currentDish.details.media.push({
        name: file.name,
        type: "video",
        data: url
      });

      renderMedia();
    }
  });

  input.value = "";
}

/* 写真・動画の変更 */
function replaceMedia(index) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,video/*";

  input.onchange = function() {
    const file = input.files[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      alert("画像または動画を選択してください。");
      return;
    }

    if (isImage) {
      const reader = new FileReader();

      reader.onload = function(event) {
        currentDish.details.media[index] = {
          name: file.name,
          type: "image",
          data: event.target.result
        };

        saveAndRender();
      };

      reader.readAsDataURL(file);

    } else {
      const url = URL.createObjectURL(file);
      currentMediaUrls.push(url);

      currentDish.details.media[index] = {
        name: file.name,
        type: "video",
        data: url
      };

      renderMedia();
    }
  };

  input.click();
}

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
function goHome() {
  currentMediaUrls.forEach(url => URL.revokeObjectURL(url));
  currentMediaUrls = [];

  document.getElementById("detailPage").style.display = "none";
  document.getElementById("homePage").style.display = "block";

  renderCategories();
}

let selectedStepPhoto = "";

function previewStepPhoto(input) {
  const file = input.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("画像ファイルを選択してください。");
    return;
  }

  const reader = new FileReader();

  reader.onload = function(event) {
    selectedStepPhoto = event.target.result;

    document.getElementById("stepPhotoPreview").innerHTML = `
      <img
        src="${selectedStepPhoto}"
        class="step-photo-preview"
      >
    `;
  };

  reader.readAsDataURL(file);
}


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
function replaceStepPhoto(index) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";

  input.onchange = function() {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(event) {
      currentDish.details.steps[index].photo =
        event.target.result;

      saveAndRender();
    };

    reader.readAsDataURL(file);
  };

  input.click();
}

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

// ログイン状態を確認
auth.onAuthStateChanged(async user => {
  const loginPage = document.getElementById("loginPage");
  const homePage = document.getElementById("homePage");
  const detailPage = document.getElementById("detailPage");

  if (user) {
    loginPage.style.display = "none";

        let errorStage = "Firestore読み込み";

    try {
      const snapshot = await manualRef.get();

      console.log("読み込み成功:", snapshot.exists);

      if (snapshot.exists) {
        categories = snapshot.data().categories || [];

      } else {
        errorStage = "初回データ保存";

        console.log("ログイン中のUID:", user.uid);

        categories = [];

        await manualRef.set({
          categories: categories,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        console.log("初回保存成功");
      }

      renderCategories();
      homePage.style.display = "block";
      detailPage.style.display = "none";

    } catch (error) {
      alert(
        "失敗した処理：" + errorStage +
        "\nコード：" + error.code +
        "\n内容：" + error.message
      );

      console.error(error);
    }

  } else {
    loginPage.style.display = "block";
    homePage.style.display = "none";
    detailPage.style.display = "none";
  }
});

// ==================================
// Firestoreバックアップ（一時機能）
// ==================================
function downloadFirestoreBackup() {

  if (!auth.currentUser) {
    alert("管理者ログインが必要です。");
    return;
  }

  manualRef.get().then(snapshot => {

    if (!snapshot.exists) {
      alert("バックアップするデータがありません。");
      return;
    }

    const data = snapshot.data();

    const backup = {
      backupDate: new Date().toISOString(),
      documentPath: "manuals/cookingTraining",
      data: data
    };

    const json = JSON.stringify(backup, null, 2);

    const blob = new Blob(
      [json],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download =
      "cookingTraining-backup-" +
      new Date().toISOString().slice(0, 10) +
      ".json";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    alert("バックアップファイルを保存しました。");

  }).catch(error => {
    console.error(error);
    alert("バックアップに失敗しました。");
  });
}

/* =========================================
   旧データ → 新データ構造への移行
   一度だけ実行する
========================================= */

async function migrateCookingDataV1() {

  if (!auth.currentUser) {
    alert("管理者ログインが必要です。");
    return;
  }

  const confirmed = confirm(
    "既存の料理データを新しい保存形式へ移行します。\n" +
    "旧データは削除しません。\n\n" +
    "移行を開始しますか？"
  );

  if (!confirmed) return;

  try {

    // 最新の旧データを取得
    const oldSnapshot = await manualRef.get();

    if (!oldSnapshot.exists) {
      alert("既存データが見つかりません。");
      return;
    }

    const oldCategories =
      oldSnapshot.data().categories || [];

    if (!oldCategories.length) {
      alert("移行するカテゴリーがありません。");
      return;
    }

    const baseRef = db
      .collection("manuals")
      .doc("cookingTraining");

    const foldersRef = baseRef.collection("folders");
    const dishesRef = baseRef.collection("dishes");
    const linksRef = baseRef.collection("folderDishLinks");

    const migrationRef = baseRef
      .collection("migration")
      .doc("v1");

    // 二重移行を防止
    const migrationSnapshot = await migrationRef.get();

    if (migrationSnapshot.exists) {
      alert("このデータはすでに移行済みです。");
      return;
    }

    // 新しい保存先にデータがないことを確認
    const foldersSnapshot = await foldersRef.limit(1).get();
    const dishesSnapshot = await dishesRef.limit(1).get();
    const linksSnapshot = await linksRef.limit(1).get();

    if (
      !foldersSnapshot.empty ||
      !dishesSnapshot.empty ||
      !linksSnapshot.empty
    ) {
      alert(
        "新しい保存先にすでにデータがあります。\n" +
        "安全のため移行を中止しました。"
      );
      return;
    }

    // IDの重複・不正を確認
    const folderIds = new Set();
    const dishIds = new Set();

    for (const category of oldCategories) {

      if (
        !category.id ||
        typeof category.id !== "string" ||
        category.id.includes("/")
      ) {
        throw new Error("カテゴリーIDが不正です。");
      }

      if (folderIds.has(category.id)) {
        throw new Error("カテゴリーIDが重複しています。");
      }

      folderIds.add(category.id);

      for (const dish of category.dishes || []) {

        if (
          !dish.id ||
          typeof dish.id !== "string" ||
          dish.id.includes("/")
        ) {
          throw new Error("料理IDが不正です。");
        }

        if (dishIds.has(dish.id)) {
          throw new Error(
            "料理IDが重複しています: " + dish.name
          );
        }

        dishIds.add(dish.id);
      }
    }

    // Firestore batchは500操作まで
    const operationCount =
      oldCategories.length +
      dishIds.size +
      oldCategories.reduce(
        (total, category) =>
          total + (category.dishes || []).length,
        0
      ) + 1;

    if (operationCount > 500) {
      throw new Error(
        "データ件数が500操作を超えています。分割移行が必要です。"
      );
    }

    const batch = db.batch();

    // カテゴリーをフォルダとして登録
    oldCategories.forEach((category, index) => {

      const folderRef = foldersRef.doc(category.id);

      batch.set(folderRef, {
        name: category.name || "名称未設定",
        parentId: null,
        sortOrder: index,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // 料理本体とフォルダへのリンク
      (category.dishes || []).forEach((dish, dishIndex) => {

        const dishRef = dishesRef.doc(dish.id);

        const details = dish.details || {};

        batch.set(dishRef, {
          name: dish.name || "名称未設定",
          details: {
            materials: Array.isArray(details.materials)
              ? details.materials : [],
            steps: Array.isArray(details.steps)
              ? details.steps : [],
            checks: Array.isArray(details.checks)
              ? details.checks : [],
            media: Array.isArray(details.media)
              ? details.media : []
          },
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        const linkId =
          encodeURIComponent(category.id) +
          "__" +
          encodeURIComponent(dish.id);

        const linkRef = linksRef.doc(linkId);

        batch.set(linkRef, {
          folderId: category.id,
          dishId: dish.id,
          sortOrder: dishIndex,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

      });
    });

    // 移行完了記録
    batch.set(migrationRef, {
      version: 1,
      categoryCount: oldCategories.length,
      dishCount: dishIds.size,
      completedAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    await batch.commit();

    alert(
      "移行が完了しました。\n\n" +
      "カテゴリー：" + oldCategories.length + "\n" +
      "料理：" + dishIds.size
    );

  } catch (error) {

    console.error("移行エラー:", error);

    alert(
      "移行に失敗しました。\n" +
      error.message +
      "\n\n旧データは削除していません。"
    );

  }
}
