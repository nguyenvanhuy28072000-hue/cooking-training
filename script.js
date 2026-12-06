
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
function openDish(dishId) {
  let selectedDish = null;

  for (const category of categories) {
    selectedDish = category.dishes.find(
      dish => dish.id === dishId
    );

    if (selectedDish) break;
  }

  if (!selectedDish) return;

  document.getElementById("homePage").style.display = "none";
  document.getElementById("detailPage").style.display = "block";

  document.getElementById("detailDishName").textContent =
    selectedDish.name;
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

// 初期表示
renderCategories();
