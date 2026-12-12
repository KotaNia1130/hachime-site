# 素材來源與授權

目前網站使用的素材如下。歷史插圖、版本變更、取得方式與校驗記錄見 [素材沿革](docs/archive/ASSET_CREDITS_HISTORY.md)。

## 跳蛛照片

照片是物種參考，不是八目的在售或在養個體；原檔未編輯，網頁依版面裁切顯示。

| 本地檔案 | 攝影者／來源 | 授權 |
|---|---|---|
| [regius.jpg](assets/photos/regius.jpg) | [spidereyes2020 — Female Phidippus regius](https://commons.wikimedia.org/wiki/File:Female_Phidippus_regius_-_51291758782.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [audax.jpg](assets/photos/audax.jpg) | [Kaldari — Phidippus audax](https://commons.wikimedia.org/wiki/File:Kaldari_Phidippus_audax_01.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [hyllus.jpg](assets/photos/hyllus.jpg) | [Doreen — Hyllus diardi](https://commons.wikimedia.org/wiki/File:Hyllus_diardi_281266755.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

本站老虎狗對應 Hyllus diardi／斑腹蠅象；獅子狗對應 H. giganteus，尚無照片。對照依據見 [名稱研究](docs/HYLLUS_NAME_VERIFICATION.md)。圖片取得資訊見 [sources.json](assets/photos/sources.json) 與 [Commons 中繼資料](assets/photos/commons-metadata.json)。

## 插圖、字體與程式

- 獅子狗的暫用一般蜘蛛圖：[OpenMoji](https://openmoji.org/)（作者 OpenMoji），[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，原 SVG 未修改。這不是該物種的外觀；[本地檔](assets/openmoji-spider.svg)、[授權全文](assets/OPENMOJI-LICENSE.txt)。
- 本地手寫字體：[LXGW WenKai TC](https://github.com/google/fonts/tree/main/ofl/lxgwwenkaitc)，Copyright 2024 The LXGW WenKai Project Authors，SIL OFL 1.1；[授權全文](assets/FIELD-FONT-OFL.txt)、[取得紀錄](assets/field-materials.json)。
- 大標：[源樣明體 TW SemiBold](https://github.com/ButTaiwan/genyo-font)，[授權](assets/fonts/title-OFL.txt)；內文：[芫荽](https://github.com/ButTaiwan/iansui)，[授權](assets/fonts/text-OFL.txt)；照片旁註：[辰宇落雁體 Thin](https://github.com/Chenyu-otf/chenyuluoyan_thin)，[授權](assets/fonts/margin-OFL.txt)。三者以 fontTools 保留站內使用字元、改名為 HachimeFieldTitle、HachimeFieldText、HachimeFieldMargin 並輸出 WOFF。手帖樣張的便條、紙籤和操作提示另用辰宇落雁體 Thin 製作 HachimeNotebookHand 字型子集。
- 網頁另從 Google Fonts 載入 Huninn、Noto Sans TC、Zen Maru Gothic 等字體；樣式保留的早期手寫字體來源見素材沿革。
- 舊版翻頁程式（已停止載入，保留來源與授權）：[StPageFlip 2.0.7](https://github.com/Nodlik/StPageFlip)，Copyright © 2020 Nodlik，MIT；[本地授權](assets/vendor/page-flip/LICENSE) 與 [修改紀錄](assets/vendor/page-flip/README.md)。
- 現行折角翻頁、八目標誌、A1 概念圖、跳蛛後備示意 SVG、紙張與裝飾為專案原創。A1 插圖是設計草圖，並非完成樣品；分享圖由 [render-share.cjs](scripts/render-share.cjs) 使用專案素材產生。

## 維護

網站上的照片署名與授權連結應和本文件一致。新增素材時同時補上作者、來源、授權及修改方式。沒有照片的物種保留空位，不使用其他物種或不明授權圖片代替。
