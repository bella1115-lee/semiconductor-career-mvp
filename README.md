# 半導體職涯探索平台（MVP 第一版）

本專案採用純 **HTML + CSS + 原生 JavaScript** 開發，無須安裝額外套件、資料庫或後端伺服器，解壓縮後即可直接以瀏覽器開啟預覽與修改。

## 檔案結構

```text
semiconductor-career-mvp/
├── index.html         # 網站畫面骨架（首頁探索、職業深度頁、思考筆記抽屜）
├── styles.css         # 現代科技感外觀樣式與電腦／手機響應式排版（RWD）
├── careers-data.js    # 【獨立資料檔】所有職業介紹、薪資數據、資料來源與引導問題
├── app.js             # 搜尋、產業鏈篩選、薪資切換、本機筆記儲存與匯出邏輯
└── README.md          # 本說明文件
```

## 如何在電腦開啟及預覽網站

1. 將下載的 `semiconductor-career-mvp.zip` 解壓縮到任意資料夾。
2. 進入資料夾後，直接雙擊 **`index.html`**（或右鍵選擇「以 Chrome / Edge / Safari 開啟」）。
3. 網頁會立即在瀏覽器中運作，不需啟動伺服器，也不需連網。

## 日後如何修改文字或新增第二個職業

- 所有文字、數據與思考題目都獨立放在 **`careers-data.js`**，修改時**完全不需動到 `index.html`、`styles.css` 或 `app.js`**。
- 若要新增第二個完整職業：
  1. 用記事本或 VS Code 打開 `careers-data.js`。
  2. 複製 `id: "process-engineer"` 的整個區塊，貼到 `CAREERS_DATA` 陣列中。
  3. 更改 `id`、`name`、`chainStage`、七大模組內容與 `reflections`，並將 `status` 設為 `"available"`，存檔後重新整理瀏覽器即可看到新職業。
