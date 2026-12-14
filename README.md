# Posture Care — 姿勢健康與行走安全監測平台

[開啟 Posture Care](https://ianhung221.github.io/MedicalPosture/) · [v1.0.0 版本說明](docs/RELEASE_NOTES_v1.0.0.md) · [技術架構](docs/ARCHITECTURE.md) · [已知限制](docs/KNOWN_LIMITATIONS.md)

Posture Care 起源於全國醫療工程創意競賽，後續透過高中自主學習持續開發。研究從青少年的電腦坐姿延伸到行走安全：有攝影機時可分析坐姿，也能用手機測試相對姿態與行走提醒。

這是研究與概念驗證用的輔助工具，不是經臨床驗證的醫療診斷設備，不能診斷、治療或保證預防疾病與事故。手機量到的是手機方向，並非直接量測頭部；尚未整合頭戴式硬體。

## 如何使用

1. **電腦 AI**：在「偵測」選「開始 AI」，依提示允許攝影機。自然坐正，讓頭和雙肩入鏡，等待 45 個有效畫面完成個人校正。MediaPipe Pose 會顯示骨架、姿勢與即時提醒。
2. **手機 IMU**：選擇手機 IMU，依提示啟用感測器並授權。保持預計使用方向穩定約 3 秒。校正後可查看相對 Pitch、Roll、Yaw 與 3D 頭部示意。取得動作資料後，系統會結合行走特徵與持續低頭狀態提供畫面提醒。行走時請優先注意路況。
3. **智慧模式**：在偵測頁查看建議，按需要檢查攝影機或啟用動作感測。按下開始後，資訊足夠時可採用建議；不足時由你選擇。監測中改用另一種方式前需要確認。
4. **監測控制**：可暫停、繼續或結束。繼續時依提示重新授權或校正。設定中的跨頁選項只管理平台內切頁，不保證背景或鎖屏持續監測。
5. **回顧**：有有效觀測的工作階段結束後可查看摘要及儲存結果。「紀錄」依選擇模式篩選；「統計」可查看總覽、近七天偵測時間、所選模式及實際使用方式。

## 資料與隱私

影像、關鍵點與感測資料在裝置端處理。執行時會使用記憶體暫存，包括暫停前的畫面；應用程式不將攝影機影像持久保存或上傳。完成紀錄存於目前瀏覽器的 localStorage，沒有帳號或雲端同步。「紀錄」中確認清除只移除完成紀錄，保留偏好設定。清除瀏覽器網站資料則可能一併失去紀錄及偏好。

## 快速開始

此專案採用瀏覽器原生 ES Modules，無需建置工具。請以本機 HTTP 伺服器開啟，勿直接雙擊 `index.html`：

```powershell
cd MedicalPosture
py -m http.server 8080
```

瀏覽 `http://localhost:8080`。以上使用 Windows Python 3 啟動器。手機請使用 HTTPS 展示站。支援的瀏覽器可安裝 PWA；必要資源已快取時，部分功能可離線使用。

本機驗證使用 Node.js 24.19.0，在專案根目錄執行 `node --test "tests/**/*.test.mjs"`。測試範圍以該副本內的檔案為準。原生 HTML、CSS、JavaScript 與隨附的模型、WASM、Three.js 不需 npm 安裝或編譯。GitHub Pages 直接提供靜態網站。

## 專案結構

```
MedicalPosture/
├─ index.html                 # App 入口與基本 SEO / PWA 設定
├─ manifest.webmanifest        # 安裝至裝置的 PWA 描述檔
├─ service-worker.js           # 離線快取策略（App Shell）
├─ assets/
│  ├─ icons/                   # PWA 圖示
│  └─ images/                  # 靜態圖片資產
├─ src/
│  ├─ app.js                   # 啟動、路由與 service worker 註冊
│  ├─ config/                  # 環境與功能旗標
│  ├─ components/              # Header、Bottom Nav、Card 等共用 UI
│  ├─ pages/                   # 首頁、統計、偵測與摘要、紀錄、設定
│  ├─ ai/、imu/                # 影像與手機姿態處理
│  ├─ context/、posture/       # 活動判斷、模式建議與提醒
│  ├─ state/                   # 工作階段、歷史紀錄與偏好
│  ├─ styles/                  # Token、reset、layout、components、pages
│  └─ utils/                   # 通用工具函式
└─ docs/                       # 整合與架構文件
```

## 設計原則

- UI 與感測/雲端服務分離，日後可替換實作。
- 每個頁面為獨立 ES module，由 `src/app.js` 集中路由。
- CSS 依序載入設計 token、基底、版面、元件與頁面樣式，避免全域樣式失控。
- PWA 先快取 App Shell；大型 AI 與 3D 資源分開管理。

## 開發注意事項

請勿把金鑰、個資或裝置診斷資料寫入版本控制。iOS 感測器授權需由使用者操作觸發。
