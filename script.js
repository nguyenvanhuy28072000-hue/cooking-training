 
// =============================
// 鶏雑炊 調理講習アプリ
// JavaScript
// =============================

// 材料
const ingredients = [
  ["鶏肉", "店舗レシピを入力"],
  ["ご飯", "店舗レシピを入力"],
  ["卵", "店舗レシピを入力"],
  ["スープ", "店舗レシピを入力"],
  ["薬味", "店舗レシピを入力"]
];

// 調理工程
const steps = [
  {
    title: "調理器具・材料の準備",
    image: "🔪",
    description: "必要な材料と調理器具を準備します。材料の状態や分量を確認してください。"
  },
  {
    title: "スープを加熱する",
    image: "🍲",
    description: "鍋に店舗指定のスープを入れ、指定された火加減で加熱します。"
  },
  {
    title: "ご飯と具材を入れる",
    image: "🍚",
    description: "店舗のレシピに従って、ご飯と具材を入れます。"
  },
  {
    title: "卵を加えて仕上げる",
    image: "🥚",
    description: "指定の方法で卵を加え、火の通りを確認します。"
  },
  {
    title: "盛り付け",
    image: "🍲",
    description: "器に盛り付け、指定の薬味を添えます。"
  }
];

// 完成チェック
const finalItems = [
  "味付けは店舗の基準どおりか",
  "ご飯の状態は適切か",
  "卵の火の通りは適切か",
  "盛り付けは正しいか",
  "提供時の温度は適切か"
];

let currentStep = 0;
let checkedSteps = [];
let checkedFinal = [];
let videoUrl = null;

// 材料を表示
function showIngredients() {
  const area = document.getElementById("ingredients");

  area.innerHTML = ingredients.map(item => `
    <div class="check">
      <span>${item[0]}</span>
      <span>${item[1]}</span>
    </div>
  `).join("");
}

// 調理工程を表示
function showStep() {
  const step = steps[currentStep];

  document.getElementById("stepNumber").textContent =
    `STEP ${currentStep + 1} / ${steps.length}`;

  document.getElementById("stepTitle").textContent =
    step.title;

  document.getElementById("stepImage").textContent =
    step.image;

  document.getElementById("stepDescription").textContent =
    step.description;

  document.getElementById("stepCheck").checked =
    !!checkedSteps[currentStep];

  updateProgress();
}

// 次へ・戻る
function changeStep(direction) {

  checkedSteps[currentStep] =
    document.getElementById("stepCheck").checked;

  currentStep += direction;

  if (currentStep < 0) currentStep = 0;

  if (currentStep >= steps.length) {
    currentStep = steps.length - 1;
  }

  showStep();
}

// 工程確認
document.getElementById("stepCheck")
  .addEventListener("change", function() {

    checkedSteps[currentStep] = this.checked;

    updateProgress();
});

// 完成チェック表示
function showFinalChecks() {

  const area = document.getElementById("finalChecks");

  area.innerHTML = finalItems.map((item, i) => `
    <label class="check">
      <input type="checkbox"
        onchange="checkFinal(${i}, this.checked)">
      <span>${item}</span>
    </label>
  `).join("");
}

// 完成チェック変更
function checkFinal(index, checked) {

  checkedFinal[index] = checked;

  updateProgress();
}

// 進捗更新
function updateProgress() {

  const total = steps.length + finalItems.length;

  const done =
    checkedSteps.filter(Boolean).length +
    checkedFinal.filter(Boolean).length;

  const percent = done / total * 100;

  document.getElementById("progress").style.width =
    percent + "%";

  document.getElementById("progressText").textContent =
    `習得チェック ${done} / ${total}`;
}

// 動画読み込み
document.getElementById("videoFile")
  .addEventListener("change", function() {

    const file = this.files[0];

    if (!file) return;

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    videoUrl = URL.createObjectURL(file);

    const player = document.getElementById("videoPlayer");

    player.src = videoUrl;

    document.getElementById("videoMessage").textContent =
      "動画を読み込みました。";
});

// 初期表示
showIngredients();
showStep();
showFinalChecks();
