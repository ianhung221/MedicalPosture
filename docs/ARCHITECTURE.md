# Posture Care v1 技術架構

瀏覽器從 `index.html` 載入 `src/app.js`。Hash 路由將首頁、統計、偵測、紀錄和設定交給各頁模組，App Shell 組合頁首、底部導覽與全域控制艙。偵測入口由 `assessment.page.js` 轉出 `assessment-v3.page.js`；完成摘要也是偵測頁的一個狀態。

## 工作階段與模式決策

`src/state/monitoring-session.js` 統一管理選擇模式、目前方式、執行狀態、計時、待確認建議及完成摘要。頁面與控制艙讀取同一份狀態。跨頁設定開啟時，離開偵測頁不等於結束工作階段；關閉時離頁暫停。手機 IMU 在頁面進入背景時停止監聽，恢復後重新校正。

`src/context/context-engine.js` 彙整裝置能力、權限和活動證據。`smart-mode-rules.js` 在有移動或行走證據時可建議 IMU；僅確認攝影機可用時也能建議 AI，並不代表已判定靜止。首次明確開始可採用足夠可信的建議；資料不足時由使用者決定。監測中的方式變更需確認。

## 從觀測到提醒

- **影像**：攝影機 → MediaPipe Tasks Vision（專案設定 1.0.1，預設 Full）→ 鼻、雙耳、雙肩及雙腕共七個關鍵點 → 20 筆滑動平均 → 姿勢特徵。校正以 45 個有效結果建立個人耳肩比例門檻，再由分類器及 15 筆投票輸出穩定狀態。缺失畫面另有寬限與離席／下沉判斷。見 `src/ai/pose-pipeline.js`、`ai-monitoring-engine.js`。
- **手機姿態**：DeviceOrientation → 正規化與螢幕方向補償 → 約 3 秒穩定基準 → 相對四元數 → 平滑。平滑結果一方面轉為 Pitch、Roll、Yaw 供姿態判斷與讀值，另一方面驅動 Three.js r185 頭部與方向示意。這是手機姿態，並非頭戴裝置的直接量測。見 `src/imu/imu-monitoring-engine.js`、`imu-head-renderer.js`。
- **行走安全**：DeviceMotion → 活動觀察窗與步行特徵 → Context 狀態 → `safety-walking-stabilizer.js`。IMU 引擎將穩定行走證據、低頭狀態、時間與觀測有效性送入 `walking-safety-policy.js`。僅有移動建議不等於已觸發行走安全警示。
- **呈現**：`src/posture/` 的姿勢事件與提醒規則處理持續觀測；工作階段整合風險，偵測頁及控制艙呈現目前狀態。即時事件計數不等於歷史總數。

## 結束與保存

`endMonitoring()` 在有有效觀測且時間合法時建立 CompletedSession。摘要由工作階段直接提供，另由 `completed-session-history.js` 驗證並寫入 localStorage。儲存失敗時顯示提示；看到摘要不等於寫入成功。首頁、紀錄與統計從已保存的歷史讀取。

| 欄位 | 意義 |
|---|---|
| schemaVersion、id | 格式版本 1、工作階段識別碼 |
| startedAt、endedAt | 開始與結束時間戳（毫秒）；今日與七日統計按結束時的本機日期歸類 |
| activeDurationMs | 啟動與校正計入，暫停排除；不是有效姿勢觀測時間 |
| selectedMode | 使用者選擇的 smart、ai 或 imu，也是紀錄篩選依據 |
| methodsUsed | 校正後有有效觀測的去重方式清單；同一筆可同時計入 AI 和 IMU |
| finalMethod | 結束時的方式 ai、imu，或無監測方式時的 null |

鍵名為 `posture-care:completed-sessions:v1`。例如選智慧模式但只有 AI 有效觀測，紀錄歸在「智慧模式」，使用方式則計入 AI。此格式不含影像、原始感測樣本或長期姿勢事件。

## 靜態發布

GitHub Pages 提供原生 ES Modules。Service Worker 分開管理介面外殼、AI 模型與 WASM、3D 資源。安裝外殼不代表所有大型資源都已下載。
