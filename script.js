
const STORAGE_KEY = "cookingTrainingData";

const initialData = [
  {
    id: "cat1",
    name: "逸品",
    dishes: []
  },
  {
    id: "cat2",
    name: "揚げ物",
    dishes: []
  },
  {
    id: "cat3",
    name: "焼き物",
    dishes: []
  },
  {
    id: "cat4",
    name: "ご飯・麺",
    dishes: []
  }
];

let categories = loadData();

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : initialData;
  } catch (error) {
    return initialData;
  }
}

function saveData() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(categories)
  );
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

  // 材料表示
  document.getElementById("materialList").innerHTML =
    d.materials.map((item, index) => `
      <div class="saved-item">
        <strong>${escapeHTML(item.name)}</strong>
        ：${escapeHTML(item.amount)}
        <button onclick="removeMaterial(${index})">削除</button>
      </div>
    `).join("");

  // 調理工程表示
  
document.getElementById("stepList").innerHTML =
  d.steps.map((item, index) => `
    <div class="saved-item">

      <strong>
        ${index + 1}. ${escapeHTML(item.title)}
      </strong>

      <p>${escapeHTML(item.description)}</p>

      ${item.photo ? `
        <img
          src="${item.photo}"
          class="step-photo"
        >
      ` : ""}

      <button onclick="removeStep(${index})">
        削除
      </button>

    </div>
  `).join("");


  // 完了チェック表示
  document.getElementById("checkList").innerHTML =
    d.checks.map((item, index) => `
      <div class="saved-item">
        <label>
          <input type="checkbox"
            ${item.done ? "checked" : ""}
            onchange="toggleCheck(${index}, this.checked)">
          ${escapeHTML(item.name)}
        </label>
        <button onclick="removeCheck(${index})">削除</button>
      </div>
    `).join("");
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

// 材料削除
function removeMaterial(index) {
  currentDish.details.materials.splice(index, 1);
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


// 工程削除
function removeStep(index) {
  currentDish.details.steps.splice(index, 1);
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

// チェック削除
function removeCheck(index) {
  currentDish.details.checks.splice(index, 1);
  saveAndRender();
}

// 写真・動画追加
function addMedia(input) {
  const files = Array.from(input.files || []);

  files.forEach(file => {
    const url = URL.createObjectURL(file);

    currentMediaUrls.push(url);

    const item = document.createElement("div");
    item.className = "saved-item";

    let preview;

    if (file.type.startsWith("image/")) {
      preview = document.createElement("img");
    } else if (file.type.startsWith("video/")) {
      preview = document.createElement("video");
      preview.controls = true;
    } else {
      return;
    }

    preview.src = url;
    preview.className = "media-preview";

    const name = document.createElement("p");
    name.textContent = file.name;

    item.appendChild(preview);
    item.appendChild(name);

    document.getElementById("mediaList").appendChild(item);
  });

  input.value = "";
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

// 初期表示
renderCategories();
