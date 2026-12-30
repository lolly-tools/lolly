# 個人資料

姓名與聯絡方式只要輸入一次，工具就會自動填入：名片、電子郵件簽名檔、名牌或證書都可以。你的個人資料留在你的裝置上，也不需要帳號。

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## 個人資料包含什麼

開啟**設定 → 偏好設定 → 你的資料**，填寫你想要的欄位，再按下**儲存個人資料**。每個欄位都是選填。

![「設定」中的「你的資料」](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **你的資料** - 姓名、電子郵件、電話、城市、國家與大頭照。
- <!--i:sliders--> **你的偏好** - 主題、配色方案、無障礙與[其他設定](/info/dashboard.html)。
- <!--i:folder--> **你的作品** - 已儲存的工作階段、上傳的圖片與活動計數。

<!--i:eti-pen-->
## 工具如何使用你的個人資料

**填寫欄位。** 需要姓名的工具會先帶入你的姓名。你可以在工具中更改，個人資料不會因此改變。

**標示你的署名。** 開啟**使用我的資料來建立**後，你的姓名與聯絡方式會寫入匯出的檔案，以及 Lolly Batch 的執行記錄。這個開關預設為關閉。關閉時，檔案仍會記錄它是以 Lolly 製作的。

<!--i:eti-users-->
## 你、團隊或角色

個人資料可以代表你、團隊或某個角色。若是團隊，請使用共用名稱、群組信箱與標誌，再將同一份個人資料檔案傳給所有人。若是角色，例如活動經理，請在活動期間載入該份個人資料，結束後再換回自己的。

<!--i:eti-copy-->
## 保留多份，一次使用一份

Lolly 一次只使用一份個人資料。若要切換，請前往**設定 → 偏好設定 → 儲存空間**：

::: steps
- <!--i:eti-download--> **儲存目前這份** 按下**匯出我的資料**，再以個人資料的名稱為 `.zip` 檔案命名。
- <!--i:eti-trash--> **清空應用程式** 按下**清除我的所有資料**。
- <!--i:eti-upload--> **載入另一份** 按下**匯入資料…**，選擇它的檔案。
:::

::: warning 清除之前先匯出
**清除我的所有資料**會從這部裝置移除你儲存的作品。匯出的檔案就是你的副本。
:::

::: details 同時使用兩份個人資料，以及不清除直接匯入
若要同時使用兩份，請使用第二個瀏覽器設定檔、使用者帳號，或另外安裝的網頁應用程式。

如果沒有清除就匯入，兩份資料會合併。工作階段與圖片會加進來；兩邊都有的項目，會保留較晚儲存的那一份。你自己的資料會保留，空白欄位則採用檔案中的內容。[將作品移到另一部裝置](/info/find-your-work.html#move-your-work-to-another-device)列出檔案包含的內容。
:::

<!--i:eti-lock-->
## 隱私

你的個人資料儲存在這部裝置上。在備份或同步副本中、在你分享或匯出的內容中，以及註冊 Content Credentials 時，你的資料可能會離開裝置。

**清除我的所有資料**會清除這部裝置，但不會刪除儲存服務供應商或組織那裡的副本。請見[隱私權政策](/info/privacy.html)。

::: details 在使用 Lolly Work 的組織中的個人資料
登入[組織的 Lolly](/info/organisation.html) 後，組織的政策可以填入或鎖定個人資料欄位。鎖定的欄位會顯示掛鎖。

團隊的個人資料檔案不會讓任何人取得成員資格，也不能取代工作帳號。**使用我的資料來建立**控制匯出檔中的署名。登入、共用作品、使用統計與稽核記錄[另有規定](/info/privacy.html#organisation-services-with-lolly-work)。
:::

::: details 個人資料、設計系統與功能

- **個人資料** - 你、你的團隊或你的角色。
- **設計系統** - 每個工具使用的色彩、字型與標誌。請見 [Lolly Design System Setup](/info/brand-studio.html)。
- **功能** - 應用程式中的各項功能與工具。
- **內容設定檔** - 一項建置設定，決定部署包含哪些工具與目錄。請見[詞彙表](/info/glossary.html)。
- **連結中的 `profile`** - 匯出檔的[色彩描述檔](/info/url-parameters.html#print)。
- **已驗證的身分** - 選用的憑證，將你的電子郵件與簽署過的匯出檔連結起來。是否嵌入由**使用我的資料來建立**決定。請見 [Content Credentials](/info/content-credentials-identity.html)。

工具作者可以閱讀 [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) 與 [`host.profile`](/info/host-api.html#host-profile)。
:::
