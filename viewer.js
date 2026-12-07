
const STORAGE_KEY = "cookingTrainingData";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

let sharedCategories = [];
let currentViewerDishId = null;

function getData() {
  return sharedCategories;
}

function renderHome() {
  const categories = getData();

  document.getElementById("categoryList").innerHTML =
    categories.map(category => `
      <section class="category">
        <h2>${escapeHTML(category.name)}</h2>

        ${
          category.dishes && category.dishes.length
          ? category.dishes.map(dish => `
              <button class="dish-button"
                onclick="openDish('${dish.id}')">
                ${escapeHTML(dish.name)}　›
              </button>
            `).join("")
          : `<p class="empty">料理はまだ登録されていません。</p>`
        }
      </section>
    `).join("") || `<p class="empty">料理が登録されていません。</p>`;
}

function openDish(dishId) {
  currentViewerDishId = dishId;
  let selected = null;

  for (const category of getData()) {
    selected = (category.dishes || []).find(
      dish => dish.id === dishId
    );
    if (selected) break;
  }

  if (!selected) return;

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


  // 現在の管理画面の一時メディアはここには表示されません。
  document.getElementById("mediaList").innerHTML =
    `<p class="empty">写真・動画の共有保存機能は今後追加します。</p>`;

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


const viewerManualRef = db
  .collection("manuals")
  .doc("cookingTraining");

// Firestoreのリアルタイム監視
viewerManualRef.onSnapshot(snapshot => {

  if (!snapshot.exists) {
    sharedCategories = [];
  } else {
    sharedCategories = snapshot.data().categories || [];
  }

  renderHome();

  // 詳細画面を開いている場合も更新
  if (
    currentViewerDishId &&
    document.getElementById("detailPage").style.display === "block"
  ) {
    openDish(currentViewerDishId);
  }

}, error => {
  console.error(error);
  document.getElementById("categoryList").textContent =
    "マニュアルを読み込めませんでした。";
});

